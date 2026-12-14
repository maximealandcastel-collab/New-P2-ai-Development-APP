import { Router, Request, Response } from "express";
import { protect } from "../../middlewares/auth";
import {
  sendPhoneVerification,
  verifyPhoneVerification,
  getPhoneStatus,
} from "./phoneVerification.service";

const router = Router();

/**
 * POST /api/v1/auth/phone/send
 * Authenticated. Sends a Sendblue SMS to the supplied phone number.
 * Body: { phone: "+12135551234" }
 */
router.post("/phone/send", protect, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { phone } = req.body;
    if (!phone) {
      res.status(400).json({ success: false, message: "phone is required" });
      return;
    }
    await sendPhoneVerification(String(userId), String(phone));
    res.json({ success: true, message: "Verification SMS sent — reply CONFIRM" });
  } catch (err: any) {
    console.error("phone/send error:", err?.message);
    res.status(500).json({ success: false, message: err?.message || "Failed to send SMS" });
  }
});

router.post("/phone/verify", protect, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const { code } = req.body;
    if (!code) {
      res.status(400).json({ success: false, message: "code is required" });
      return;
    }
    await verifyPhoneVerification(String(userId), String(code));
    res.json({ success: true, message: "Phone verified" });
  } catch (err: any) {
    res.status(err?.statusCode || 400).json({ success: false, message: err?.message || "Phone verification failed" });
  }
});

/**
 * GET /api/v1/auth/phone/status
 * Authenticated. Flutter polls this every few seconds.
 * Returns: { data: { verified: boolean, phone: string|null } }
 */
router.get("/phone/status", protect, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?._id;
    const status = await getPhoneStatus(String(userId));
    res.json({ success: true, data: status });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err?.message });
  }
});

export const PhoneVerificationRoutes = router;
