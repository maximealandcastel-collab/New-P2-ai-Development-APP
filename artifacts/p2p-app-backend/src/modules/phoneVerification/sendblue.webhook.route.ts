import { Router, Request, Response } from "express";
import { handleSendblueWebhook } from "./phoneVerification.service";

const router = Router();

/**
 * POST /api/v1/sendblue/webhook
 * Public endpoint — Sendblue calls this when the user texts back.
 * No auth header required (Sendblue doesn't send one).
 */
router.post("/webhook", async (req: Request, res: Response) => {
  try {
    await handleSendblueWebhook(req.body);
    // Always return 200 quickly so Sendblue doesn't retry
    res.status(200).json({ received: true });
  } catch (err: any) {
    console.error("sendblue webhook error:", err?.message);
    res.status(200).json({ received: true }); // still 200 to suppress retries
  }
});

export const SendblueWebhookRoutes = router;
