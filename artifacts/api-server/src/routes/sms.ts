import { Router } from "express";

const router = Router();

const SENDBLUE_BASE = "https://api.sendblue.co/api";

router.post("/sms/send-keith", async (req, res) => {
  try {
    const { phone, message, imageIndex } = req.body as { phone?: string; message?: string; imageIndex?: string };
    if (!phone || !message) {
      res.status(400).json({ error: "phone and message are required" });
      return;
    }

    const apiKeyId     = process.env.SENDBLUE_API_KEY_ID;
    const apiSecretKey = process.env.SENDBLUE_API_SECRET_KEY;

    if (!apiKeyId || !apiSecretKey) {
      res.status(500).json({ error: "Sendblue credentials not configured" });
      return;
    }

    const digits = phone.replace(/\D/g, "");
    const e164   = digits.startsWith("1") ? `+${digits}` : `+1${digits}`;

    const domain = process.env.REPLIT_DEV_DOMAIN || "";
    const baseUrl = domain ? `https://${domain}` : "";

    const allImages = baseUrl ? [
      `${baseUrl}/screenshots/keith2.png`,
      `${baseUrl}/screenshots/keith3.png`,
    ] : [];

    // Pick a specific image if imageIndex provided, otherwise first
    const mediaUrl = imageIndex === "deposits"
      ? `${baseUrl}/screenshots/keith-deposits.jpg`
      : imageIndex === "contract"
      ? `${baseUrl}/screenshots/keith-contract.jpg`
      : imageIndex === "cap_table"
      ? `${baseUrl}/screenshots/cap-table.png`
      : imageIndex === "3"
      ? allImages[1]
      : allImages[0];

    const response = await fetch(`${SENDBLUE_BASE}/send-message`, {
      method: "POST",
      headers: {
        "Content-Type":      "application/json",
        "sb-api-key-id":     apiKeyId,
        "sb-api-secret-key": apiSecretKey,
      },
      body: JSON.stringify({
        number:      e164,
        content:     `P2P FitTech AI: ${message}`,
        from_number: process.env.SENDBLUE_FROM_NUMBER || "",
        ...(mediaUrl ? { media_url: mediaUrl } : {}),
      }),
    });

    const data = await response.json() as any;

    if (!response.ok) {
      console.error("[SMS] Sendblue error:", data);
      res.status(500).json({ error: data?.message || "Failed to send message" });
      return;
    }

    res.json({ success: true, messageId: data?.message_id || data?.id });
  } catch (err: any) {
    console.error("[SMS] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Sendblue webhook — fires when anyone replies to our number
router.post("/sms/webhook", async (req, res) => {
  try {
    const body = req.body as any;
    const from    = body?.number || body?.from_number || "unknown";
    const content = body?.content || body?.message || "(no content)";

    console.log(`[SMS WEBHOOK] Reply from ${from}: ${content}`);

    // Forward to owner's phone
    const apiKeyId     = process.env.SENDBLUE_API_KEY_ID;
    const apiSecretKey = process.env.SENDBLUE_API_SECRET_KEY;
    const fromNumber   = process.env.SENDBLUE_FROM_NUMBER || "";
    const ownerPhone   = "+19142242558";

    if (apiKeyId && apiSecretKey) {
      await fetch(`${SENDBLUE_BASE}/send-message`, {
        method: "POST",
        headers: {
          "Content-Type":      "application/json",
          "sb-api-key-id":     apiKeyId,
          "sb-api-secret-key": apiSecretKey,
        },
        body: JSON.stringify({
          number:      ownerPhone,
          content:     `📲 Reply from Keith (${from}):\n\n"${content}"`,
          from_number: fromNumber,
        }),
      });
    }

    res.json({ success: true });
  } catch (err: any) {
    console.error("[SMS WEBHOOK] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
