import { reconcileCapture } from "../marketplace.reconciliation";
const quote = {bookingId:"b1", merchantId:"m1", tenantId:"gym1", currency:"USD",
  priceCents:2501, feeCents:0, totalCents:2501};
const capture = {bookingId:"b1", merchantId:"m1", tenantId:"gym1", currency:"USD",
  paymentId:"p1", amountCents:2501, status:"captured"};
test("match exact cents and treat an identical retry as a replay", () => {
  expect(reconcileCapture(quote,capture,[])).toBe("match");
  expect(reconcileCapture(quote,capture,[capture])).toBe("replay");
});
test.each([{amountCents:2500},{amountCents:2502},{currency:"EUR"},{tenantId:null},
  {merchantId:"m2"},{bookingId:"b2"},{paymentId:" "},{status:"authorized"},{status:"refunded"}])(
  "reject a mismatched or incomplete capture %j", change => {
    expect(reconcileCapture(quote,{...capture,...change},[])).toBe("reject");
  });
test("reject inconsistent quotes and free bookings", () => {
  for (const change of [{totalCents:2500},{feeCents:1},{priceCents:0,totalCents:0}])
    expect(reconcileCapture({...quote,...change},capture,[])).toBe("reject");
});
test("reject reused references, second charges and ambiguous ledger history", () => {
  for (const entries of [[{...capture,bookingId:"b2"}],[{...capture,paymentId:"p2"}],[capture,capture]])
    expect(reconcileCapture(quote,capture,entries)).toBe("reject");
});
