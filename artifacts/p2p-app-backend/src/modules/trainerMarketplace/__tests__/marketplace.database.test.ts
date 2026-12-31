import { getMyNotification } from "../../notifications/notification.controller";
jest.mock("../../notifications/pushNotification/pushNotification.controller", () => ({}));
jest.mock("../../user/user.utils", () => ({
  findUserById: (id: string) => UserModel.findById(id).lean(),
}));
import { NotificationModel as inbox } from "../../notifications/notification.model";
import { randomUUID } from "crypto";
import express from "express";
import httpTest from "supertest";
import jwt from "jsonwebtoken";
import { TrainerMarketplaceRoutes } from "../marketplace.route";
import mongoose, { Types } from "mongoose";
import { UserModel } from "../../user/user.model";
import { TrainerModel } from "../../trainer/trainer.model";
import { SubscriptionModel } from "../../subscription/subscription.model";
import { TrainerBookingModel as bookings, TrainerOfferingModel as offerings } from "../marketplace.model";
import { bookingReceipt, changeBookingStatus, createBooking, rescheduleBooking } from "../marketplace.booking";
import { buildQuote, sandboxBookingFlow } from "../marketplace.booking";
import { openCaptureLedger, verifyBookingCapture } from "../marketplace.reconciliation";

// Explicit opt-in, loopback only. Never read an application database URI.
const port = process.env.FITTECH_TEST_MONGO_PORT;
const suite = port ? describe : describe.skip;
suite("booking transactions on a local replica set", () => {
  const name = "fittech_test_" + new Types.ObjectId();
  const viewer = (role = "user") => ({
    user: { _id: new Types.ObjectId(), role, isVerified: true, isDeleted: false },
    tenantId: null, tenant: null,
  });
  const a = viewer(), b = viewer(), coach = viewer("trainer");
  const trainer = new Types.ObjectId();
  const request = (slotId: string) => ({
    trainerId: String(trainer), slotId, venueCategory: "my_facility", idempotencyKey: randomUUID(),
  });
  const time = (minutes: number) => new Date(Date.now() + minutes * 60000);
  const slots = [60, 180, 300, 420, 540, 570, 660, 720, 960, 1080, 1200, 1320].map(start => ({
    id: randomUUID(), mode: "gym", startsAt: time(start), endsAt: time(start + 60),
  }));
  beforeAll(async () => {
    if (!port || !/^\d{4,5}$/.test(port) || mongoose.connection.readyState !== 0) throw Error("Invalid test database");
    await mongoose.connect(`mongodb://127.0.0.1:${port}/${name}?replicaSet=fittechTest`, {serverSelectionTimeoutMS: 8000});
    await Promise.all([inbox.init(), bookings.init(), offerings.init(), UserModel.init(), TrainerModel.init(), SubscriptionModel.init()]);
    await UserModel.collection.insertMany([a, b, coach].map(v => ({ ...v.user, email: String(v.user._id) + "@example.test" })));
    await TrainerModel.collection.insertOne({ _id: trainer, userId: coach.user._id, name: "Test Coach", isActive: true, isVerified: true });
    for (const v of [a, b]) await SubscriptionModel.collection.insertOne({
      userId: v.user._id, status: "active", startDate: time(-60), endDate: time(1440),
    });
    await offerings.create({ trainerId: trainer, enabled: true, venueName: "Demo", venueAddress: "Test venue",
      services: [{ mode: "gym", durationMinutes: 60, priceCents: 0, currency: "USD" }], slots });
  }, 30000);
  afterAll(async () => {
    if (mongoose.connection.name === name && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("authenticated map exposes only published venues within the viewport", async () => {
    const original = await offerings.collection.findOne({trainerId:trainer});
    const prior = process.env.SESSION_SECRET;
    const secret = randomUUID();
    process.env.SESSION_SECRET = secret;
    const app = express();
    app.use("/api/v1/trainer-marketplace", TrainerMarketplaceRoutes);
    const path = "/api/v1/trainer-marketplace/map?west=-75&east=-73&south=40&north=42";
    const token = jwt.sign({id:String(a.user._id),role:"user"}, secret, {expiresIn:60});
    const get = (url = path) => httpTest(app).get(url).set("Authorization","Bearer " + token);
    try {
      await httpTest(app).get(path).expect(401);
      expect((await get().expect(200)).body.data.pins).toEqual([]);
      await offerings.updateOne({trainerId:trainer}, {$set:{venuePublished:true,latitude:41,longitude:-74}});
      expect((await get().expect(200)).body.data.pins).toMatchObject([{id:String(trainer),lat:41,lng:-74}]);
      expect((await get(path + "&mode=home").expect(200)).body.data.pins).toEqual([]);
      expect((await get(path.replace("42","40.5")).expect(200)).body.data.pins).toEqual([]);
      await offerings.collection.updateOne({trainerId:trainer}, {$unset:{venueAddress:1}});
      expect((await get().expect(200)).body.data.pins).toEqual([]);
      await offerings.collection.updateOne({trainerId:trainer}, {$set:{venueAddress:"Test venue","services.1":null}});
      expect((await get().expect(200)).body.data.pins).toEqual([]);
    } finally {
      if (prior === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prior;
      await offerings.collection.updateOne({trainerId:trainer}, {$set:{services:original!.services}});
      await offerings.updateOne({trainerId:trainer}, {$set:{venuePublished:false,venueAddress:"Test venue"},$unset:{latitude:1,longitude:1}});
    }
  });

  test("same-slot race commits one booking and one reservation", async () => {
    const slotId = slots[0].id;
    const results = await Promise.allSettled([createBooking(a, request(slotId)), createBooking(b, request(slotId))]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find(r => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    const rows = await bookings.find({slotId}).lean();
    expect(rows).toHaveLength(1);
    expect(await inbox.countDocuments({bookingId: String(rows[0]._id)})).toBe(1);
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[0].reservedBy)).toBe(String(rows[0]._id));
  });

  test("simultaneous retries share one record and changed requests fail", async () => {
    const input = request(slots[1].id);
    const both = await Promise.all([createBooking(a, input), createBooking(a, input)]);
    expect(both[0].id).toBe(both[1].id);
    expect(await inbox.countDocuments({bookingId: both[0].id})).toBe(1);
    expect(await bookings.countDocuments({slotId: input.slotId})).toBe(1);
    await expect(createBooking(a, {...input, shareFitnessContext: true})).rejects.toMatchObject({status: 409});
  });

  test("confirmation, reschedule, receipt access, cancellation and reuse persist", async () => {
    const {id} = await createBooking(a, request(slots[2].id));
    await changeBookingStatus(coach, id, "confirmed");
    await rescheduleBooking(a, id, slots[3].id);
    expect(await bookings.findById(id).lean()).toMatchObject({status: "pending", slotId: slots[3].id});
    await changeBookingStatus(coach, id, "confirmed");
    await rescheduleBooking(a, id, slots[3].id);
    expect((await bookings.findById(id).lean())?.status).toBe("confirmed");
    const receipt = await bookingReceipt(a, id);
    expect(receipt).toMatchObject({bookingId: id, totalCents: 0, currency: "USD", paymentStatus: "not_required"});
    expect(await bookingReceipt(coach, id)).toEqual(receipt);
    await expect(bookingReceipt(b, id)).rejects.toMatchObject({status: 404});
    await changeBookingStatus(a, id, "cancelled");
    expect((await bookings.findById(id).lean())?.status).toBe("cancelled");
    const messages = await inbox.find({bookingId: id}).sort({_id: 1}).lean();
    expect(messages.map(n => n.status)).toEqual(["requested", "confirmed", "rescheduled", "confirmed", "cancelled"]);
    expect(messages.map(n => String(n.userId))).toEqual([coach, a, coach, a, coach].map(v => String(v.user._id)));
    expect(messages.every(n => n.isUserRead === false && !n.userMsg.includes("Test venue"))).toBe(true);
    await createBooking(b, request(slots[2].id));
    await createBooking(b, request(slots[3].id));
  });

  test("overlapping times with distinct slot IDs cannot both commit", async () => {
    const results = await Promise.allSettled([createBooking(a, request(slots[4].id)), createBooking(b, request(slots[5].id))]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find(r => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    expect(await bookings.countDocuments({slotId: {$in: slots.slice(4, 6).map(s => s.id)}})).toBe(1);
  });

  test("failed replacement preserves the confirmed time and its reservation", async () => {
    const old = request(slots[6].id);
    const {id} = await createBooking(b, old);
    await createBooking(a, request(slots[7].id));
    await changeBookingStatus(coach, id, "confirmed");
    await expect(rescheduleBooking(b, id, slots[7].id)).rejects.toMatchObject({status: 409});
    expect(await bookings.findById(id).lean()).toMatchObject({status: "confirmed", slotId: old.slotId});
    expect(String((await offerings.findOne({trainerId: trainer}).lean())?.slots[6].reservedBy)).toBe(id);
  });

  test("server quote reconciles a simulated merchant lookup once without unlocking checkout", async () => {
    const slotId = randomUUID();
    await offerings.updateOne({trainerId: trainer}, {
      $push: {slots: {id: slotId, mode: "gym", startsAt: time(1500), endsAt: time(1545)},
        services: {mode: "gym", durationMinutes: 45, priceCents: 3999, currency: "USD"}},
    });
    const q = await buildQuote(a, {trainerId: String(trainer), slotId, venueCategory:"my_facility"});
    expect(q.canBook).toBe(false);
    expect(q.totalCents).toBe(3999);
    const quote = { ...q, merchantId:"synthetic", tenantId:a.tenantId, bookingId:randomUUID() };
    const save = await openCaptureLedger(mongoose.connection);
    const lookup = async (merchantId:string, paymentId:string) => ({
      merchantId, paymentId, bookingId:quote.bookingId, tenantId:null,
      status:"captured", amountCents:3999, currency:"USD",
    });
    expect(await verifyBookingCapture(quote,"p",async () => null,save)).toBeNull();
    expect(await verifyBookingCapture(quote,"p",async () => lookup("synthetic","wrong"),save)).toBeNull();
    expect(await verifyBookingCapture(quote,"p",lookup,save)).toMatchObject({result:"recorded",totalCents:3999});
    expect(await verifyBookingCapture(quote,"p",lookup,save)).toMatchObject({result:"replay"});
    expect(await verifyBookingCapture(quote,"second",lookup,save)).toBeNull();
    expect(await bookings.countDocuments({slotId})).toBe(0);
  });

  test("sandbox paid booking, retry, participant receipts, cancellation and verified refund", async () => {
    const slotId = randomUUID(), next = randomUUID();
    await offerings.updateOne({trainerId:trainer},{$push:{
      slots:{$each:[slotId,next].map((id,i)=>({id,mode:"gym",startsAt:time(1800+i*120),endsAt:time(1875+i*120)}))},
      services:{mode:"gym",durationMinutes:75,priceCents:5900,currency:"USD"},
    }});
    let paid = false, refunded = 0;
    const flow = await sandboxBookingFlow({id:"demo",sandboxKey:"synthetic"},async url =>
      Response.json({id:String(url).split("/").pop(),livemode:false,paid,captured:paid,status:"succeeded",
        amount:5900,currency:"usd",refunded:refunded>0,amount_refunded:refunded}));
    const input = request(slotId), rival = request(slotId);
    const id = await flow.prepare(a,input,"chargeA");
    await expect(flow.prepare(a,input,"changed")).rejects.toMatchObject({status:409});
    await expect(flow.prepare(b,rival,"chargeA")).rejects.toMatchObject({status:409});
    const lost = await flow.prepare(b,rival,"chargeB");
    expect(await flow.prepare(a,input,"chargeA")).toBe(id);
    await expect(flow.complete(b,input,"chargeA")).rejects.toMatchObject({status:409});
    await expect(flow.complete(a,input,"chargeA")).rejects.toMatchObject({status:409});
    expect(await bookings.countDocuments({slotId})).toBe(0);
    paid = true;
    expect(await flow.complete(a,input,"chargeA")).toMatchObject({id,paymentStatus:"paid",status:"pending"});
    expect(await flow.complete(a,input,"chargeA")).toMatchObject({id});
    await expect(flow.complete(b,rival,"chargeB")).rejects.toMatchObject({status:409});
    expect(await bookings.countDocuments({slotId})).toBe(1);
    expect(await bookingReceipt(a,id)).toMatchObject({netCents:5900,refundedCents:0,environment:"sandbox"});
    await expect(bookingReceipt(b,id)).rejects.toMatchObject({status:404});
    await expect(flow.reconcileRefund(id)).rejects.toMatchObject({status:409});
    await changeBookingStatus(coach,id,"confirmed");
    await rescheduleBooking(a,id,next);
    await changeBookingStatus(a,id,"cancelled");
    expect(await changeBookingStatus(a,id,"cancelled")).toMatchObject({paymentStatus:"refund_pending"});
    const send = jest.fn(async () => {});
    const dispatched = await Promise.all([flow.requestRefund(id,send),flow.requestRefund(id,send)]);
    expect(dispatched.filter(Boolean)).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({chargeId:"chargeA",amountCents:5900,currency:"USD",idempotencyKey:"refund-"+id});
    await expect(flow.requestRefund(lost,async () => {throw Error("timeout");})).rejects.toThrow("timeout");
    expect(await flow.requestRefund(lost,send)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    refunded = 100;
    expect(await flow.reconcileRefund(id)).toBe("refund_pending");
    expect(await bookingReceipt(coach,id)).toMatchObject({paymentStatus:"refund_pending",refundedCents:100,netCents:5800});
    for (const stale of [50, -1, 6000, 0.5]) {
      refunded = stale;
      expect(await flow.reconcileRefund(id)).toBe("refund_pending");
      expect(await bookingReceipt(a,id)).toMatchObject({refundedCents:100,netCents:5800});
    }
    refunded = 5900;
    expect(await flow.reconcileRefund(id)).toBe("refunded");
    expect(await flow.reconcileRefund(id)).toBe("refunded");
    expect(await flow.reconcileRefund(lost)).toBe("refunded");
    expect(await bookingReceipt(a,id)).toMatchObject({paymentStatus:"refunded",netCents:0,refundedCents:5900});
    expect(await bookings.countDocuments({slotId:next})).toBe(1);
  });

  test("trainer decline releases a paid slot and a partial credit blocks another full refund", async () => {
    const slotId = randomUUID();
    await offerings.updateOne({trainerId:trainer},{$push:{
      slots:{id:slotId,mode:"gym",startsAt:time(2400),endsAt:time(2485)},
      services:{mode:"gym",durationMinutes:85,priceCents:8200,currency:"USD"},
    }});
    let credit = 0;
    const flow = await sandboxBookingFlow({id:"demo",sandboxKey:"synthetic"},async () =>
      Response.json({id:"decline",livemode:false,paid:true,captured:true,status:"succeeded",
        amount:8200,currency:"USD",refunded:credit===8200,amount_refunded:credit}));
    const input = request(slotId);
    const id = await flow.prepare(a,input,"decline");
    await flow.complete(a,input,"decline");
    await changeBookingStatus(coach,id,"rejected");
    expect(await changeBookingStatus(coach,id,"rejected")).toMatchObject({paymentStatus:"refund_pending"});
    const offering = await offerings.findOne({trainerId:trainer}).lean();
    expect(offering?.slots.find(s => s.id === slotId)?.reservedBy).toBeNull();
    credit = 2000;
    await flow.reconcileRefund(id);
    const send = jest.fn(async () => {});
    expect(await flow.requestRefund(id,send)).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(await bookingReceipt(a,id)).toMatchObject({refundedCents:2000,netCents:6200});
    credit = 8200;
    await flow.reconcileRefund(id);
    expect(await bookingReceipt(a,id)).toMatchObject({paymentStatus:"refunded",netCents:0});
  });

  test("paid requests leave no booking or reservation while checkout is disabled", async () => {
    const slotId = randomUUID();
    await offerings.updateOne({trainerId: trainer}, {
      $push: {slots: {id: slotId, mode: "gym", startsAt: time(840), endsAt: time(870)},
        services: {mode: "gym", durationMinutes: 30, priceCents: 4500, currency: "USD"}},
    });
    await expect(createBooking(a, request(slotId))).rejects.toMatchObject({status: 409});
    expect(await bookings.countDocuments({slotId})).toBe(0);
    const updated = await offerings.findOne({trainerId: trainer}).lean();
    expect(updated?.slots.find(s => s.id === slotId)?.reservedBy).toBeNull();
  });
  test("confirmation and cancellation retries preserve a replacement booking", async () => {
    const slot = slots[8];
    const {id} = await createBooking(a, request(slot.id));
    await changeBookingStatus(coach, id, "confirmed");
    expect((await changeBookingStatus(coach, id, "confirmed")).status).toBe("confirmed");
    await expect(changeBookingStatus(a, id, "confirmed")).rejects.toMatchObject({status: 409});
    await changeBookingStatus(a, id, "cancelled");
    const next = await createBooking(b, request(slot.id));
    expect((await changeBookingStatus(a, id, "cancelled")).status).toBe("cancelled");
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[8].reservedBy)).toBe(next.id);
  });
  test("only the trainer can decline and a repeated decline cannot free the next reservation", async () => {
    const slot = slots[9];
    const {id} = await createBooking(a, request(slot.id));
    await expect(changeBookingStatus(a, id, "rejected")).rejects.toMatchObject({status: 409});
    await expect(changeBookingStatus(b, id, "rejected")).rejects.toMatchObject({status: 404});
    await changeBookingStatus(coach, id, "rejected");
    const replacement = await createBooking(b, request(slot.id));
    expect((await changeBookingStatus(coach, id, "rejected")).status).toBe("rejected");
    await expect(changeBookingStatus(coach, id, "confirmed")).rejects.toMatchObject({status: 409});
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[9].reservedBy)).toBe(replacement.id);
    expect(await inbox.countDocuments({bookingId: id, userId: a.user._id, status: "rejected"})).toBe(1);
  });
  test("inbox failure rolls back both booking and reservation so retry succeeds", async () => {
    const input = request(slots[10].id);
    const failWrite = jest.spyOn(inbox, "create").mockRejectedValueOnce(new Error("Inbox unavailable"));
    try {
      await expect(createBooking(a, input)).rejects.toThrow("Inbox unavailable");
    } finally {
      failWrite.mockRestore();
    }
    expect(await bookings.countDocuments({slotId: input.slotId})).toBe(0);
    expect((await offerings.findOne({trainerId: trainer}).lean())?.slots[10].reservedBy).toBeNull();
    const {id} = await createBooking(a, input);
    expect(await inbox.countDocuments({bookingId: id, userId: coach.user._id})).toBe(1);
  });
  test("inbox API includes the booking ID for each participant and excludes outsiders", async () => {
    const {id} = await createBooking(a, request(slots[11].id));
    await changeBookingStatus(coach, id, "confirmed");
    const messages = (v: typeof a) => new Promise<any[]>((resolve, reject) => {
      const response = {
        status: () => response,
        json: (body: any) => resolve(body.data.notifications.filter((n: any) => n.bookingId === id)),
      };
      getMyNotification({ user: {id: String(v.user._id)}, query: {limit: "50"} } as any,
        response as any, reject);
    });
    expect(await messages(coach)).toEqual([expect.objectContaining({status: "requested", isRead: false})]);
    expect(await messages(a)).toEqual([expect.objectContaining({status: "confirmed", isRead: false})]);
    expect(await messages(b)).toEqual([]);
  });
});
