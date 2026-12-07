import { Request, Response } from "express";
import { JwtPayloadWithUser } from "../../middlewares/userVerification";
import {
  getMyPayments,
} from "./payment.service";

// ─────────────────────────────────────────────────────────────
// GET /payments/my
// User sees their payment history
// ─────────────────────────────────────────────────────────────

export const getMyPaymentsController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const result = await getMyPayments(userId);

    res.status(200).json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

