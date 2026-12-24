import { Request, Response } from "express";
import { IUserPayload } from "../../middlewares/roleGuard";
import catchAsync from "../../utils/catchAsync";
import { creditMockWallet, mockWalletBalance, mockWalletEnabled, validMockRefill } from "./mockWallet.service";

export const getMockWallet = catchAsync(async (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  if (!mockWalletEnabled()) {
    res.status(404).json({ success: false, message: "Balance refills are unavailable." });
    return;
  }
  const balanceCents = await mockWalletBalance((req.user as IUserPayload).id);
  res.json({ success: true, data: { balanceCents, currency: "USD", mode: "mock" } });
});

export const refillMockWallet = catchAsync(async (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  if (!mockWalletEnabled()) {
    res.status(404).json({ success: false, message: "Balance refills are unavailable." });
    return;
  }
  const amountCents = req.body?.amountCents;
  const key = req.get("Idempotency-Key");
  if (!key || !validMockRefill(amountCents, key)) {
    res.status(400).json({ success: false, message: "Enter a mock refill of $1 to $200 and a valid request key." });
    return;
  }
  const result = await creditMockWallet((req.user as IUserPayload).id, amountCents, key);
  if (result.kind === "conflict" || result.kind === "limit") {
    res.status(409).json({
      success: false,
      message: result.kind === "conflict"
        ? "This refill key was already used for a different amount."
        : "The mock wallet limit was reached.",
    });
    return;
  }
  res.status(result.kind === "credited" ? 201 : 200).json({
    success: true,
    data: { balanceCents: result.balanceCents, currency: "USD", mode: "mock" },
  });
});
