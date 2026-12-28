import { payoutBalance, transferReference } from "../modules/withdrawal/payoutLedger";

describe("trainer payout ledger", () => {
  for (const status of ["pending", "approved", "paid", "rejected"]) {
    test(status, () => {
      const balance = payoutBalance(10000, [{ status, requestedAmountCents: 2500 }]);
      expect(balance.availableBalanceCents).toBe(status === "rejected" ? 10000 : 7500);
      expect(balance.pendingWithdrawalCents).toBe(["pending", "approved"].includes(status) ? 2500 : 0);
      expect(balance.totalWithdrawnCents).toBe(status === "paid" ? 2500 : 0);
    });
  }
  test("rejects malformed amounts and references", () => {
    expect(() => payoutBalance(500, [{ status: "pending", requestedAmountCents: 1.5 }])).toThrow();
    expect(() => transferReference("")).toThrow();
    expect(transferReference(" abc-123 ")).toBe("ABC-123");
  });
});
