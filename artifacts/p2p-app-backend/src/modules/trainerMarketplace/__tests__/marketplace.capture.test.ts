import mongoose, { Types } from "mongoose";
import { openSandboxPayments, sandboxVerifier } from "../marketplace.sandbox";
import { openCaptureLedger } from "../marketplace.reconciliation";

const port = process.env.FITTECH_TEST_MONGO_PORT;
(port ? describe : describe.skip)("sandbox capture ledger on local replica set", () => {
  const name = "fittech_test_" + new Types.ObjectId();
  const db = mongoose.createConnection();
  let save: Awaited<ReturnType<typeof openCaptureLedger>>;
  const quote = (bookingId: string) => ({ bookingId, merchantId: "store", tenantId: "gym",
    priceCents: 3499, feeCents: 0, totalCents: 3499, currency: "USD" });
  const paid = (bookingId: string, paymentId: string) => ({ bookingId, paymentId,
    merchantId: "store", tenantId: "gym", amountCents: 3499, currency: "USD", status: "captured" });
  beforeAll(async () => {
    if (!port || !/^\d{4,5}$/.test(port)) throw Error("Invalid local test port");
    await db.openUri(`mongodb://127.0.0.1:${port}/${name}?replicaSet=fittechTest`, {serverSelectionTimeoutMS:8000});
    save = await openCaptureLedger(db);
  }, 20000);
  afterAll(async () => {
    if (db.name === name && db.readyState === 1) await db.dropDatabase();
    await db.close();
  });
  test("callbacks use the persisted checkout binding and cannot reassign a payment", async () => {
    const merchant = {id:"store",sandboxKey:"synthetic"};
    const lookup = jest.fn(async () => Response.json({id:"p7",paid:true,captured:true,
      status:"succeeded",currency:"usd",amount:3499,amount_refunded:0,refunded:false,livemode:false}));
    const payments = await openSandboxPayments(db,merchant,lookup);
    expect(await payments.reconcile("unknown")).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
    await payments.bind(quote("seven"),"p7");
    await payments.bind(quote("seven"),"p7");
    await expect(payments.bind(quote("eight"),"p7")).rejects.toMatchObject({code:11000});
    const reopened = await openSandboxPayments(db,merchant,lookup);
    expect(await reopened.reconcile("p7")).toMatchObject({bookingId:"seven",result:"recorded"});
    expect(await payments.reconcile("p7")).toMatchObject({bookingId:"seven",result:"replay"});
    expect(await db.collection("trainer_booking_captures").countDocuments({paymentId:"p7"})).toBe(0);
    expect(await db.collection("trainer_sandbox_captures").countDocuments({paymentId:"p7"})).toBe(1);
  });
  test("sandbox lookup checks stored binding, rejects unsafe results and deduplicates callbacks", async () => {
    const attempt = { provider:"clover", environment:"sandbox", quote:quote("six"), chargeId:"p6" } as const;
    const good = {id:"p6", paid:true, captured:true, status:"succeeded", currency:"usd",
      amount:3499, amount_refunded:0, refunded:false, livemode:false};
    const lookup = jest.fn(async () => Response.json(good));
    const verify = sandboxVerifier({id:"store", sandboxKey:"synthetic"}, save, lookup);
    expect(await verify(attempt, "other")).toBeNull();
    expect(await verify({...attempt,quote:{...attempt.quote,merchantId:"other"}}, "p6")).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
    for (const change of [{id:"other"},{amount:34},{currency:"eur"},{paid:false},{captured:false},
      {livemode:true},{amount_refunded:1},{refunded:true},{status:"failed"}]) {
      lookup.mockResolvedValueOnce(Response.json({...good,...change}));
      expect(await verify(attempt,"p6")).toBeNull();
    }
    lookup.mockResolvedValueOnce(new Response(null,{status:503}));
    await expect(verify(attempt,"p6")).rejects.toThrow(/unavailable/);
    expect(await verify(attempt,"p6")).toMatchObject({result:"recorded"});
    expect(await verify(attempt,"p6")).toMatchObject({result:"replay"});
    expect(lookup).toHaveBeenCalledWith("https://scl-sandbox.dev.clover.com/v1/charges/p6",
      expect.objectContaining({method:"GET",redirect:"error"}));
  });
  test("eight simultaneous callbacks persist once and retry after reopening", async () => {
    const results = await Promise.all(Array.from({length:8}, () => save(quote("one"),paid("one","p1"))));
    expect(results.filter(r => r === "recorded")).toHaveLength(1);
    expect(results.filter(r => r === "replay")).toHaveLength(7);
    const reopened = await openCaptureLedger(db);
    expect(await reopened(quote("one"),paid("one","p1"))).toBe("replay");
  });
  test("two captures competing for a booking record only one", async () => {
    const results = await Promise.all(["p2","p3"].map(id => save(quote("two"),paid("two",id))));
    expect(results.sort()).toEqual(["recorded","reject"]);
  });
  test("one capture cannot settle two bookings", async () => {
    const results = await Promise.all(["three","four"].map(id => save(quote(id),paid(id,"p4"))));
    expect(results.sort()).toEqual(["recorded","reject"]);
  });
  test("invalid events do not consume a reference and extra payload is discarded", async () => {
    const event = {...paid("five","p5"), extraPayload:"synthetic"};
    expect(await save(quote("five"),{...event,amountCents:1})).toBe("reject");
    expect(await save(quote("five"),{...event,tenantId:"other"})).toBe("reject");
    expect(await save(quote("five"),event)).toBe("recorded");
    const row = await db.collection("trainer_booking_captures").findOne({ bookingId:"five" });
    expect(row?.amountCents).toBe(3499);
    expect(row).not.toHaveProperty("extraPayload");
  });
});
