import pool from "../../lib/db.js";

// ─── Email via Resend ─────────────────────────────────────────────────────────
export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) {
    console.log(`[V1 Notify] Email skipped (no RESEND_API_KEY): to=${to} subject="${subject}"`);
    return;
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from: "P2P FitTech AI <redacted-ca8f43712a7c@example.invalid>",
      to,
      subject,
      html,
    });
    console.log(`[V1 Notify] Email sent to ${to}: ${subject}`);
  } catch (err: any) {
    console.error(`[V1 Notify] Email failed: ${err.message}`);
  }
}

// ─── APNs Push Notification ───────────────────────────────────────────────────
export async function sendPush(deviceToken: string, title: string, body: string, data: Record<string, any> = {}): Promise<void> {
  if (!deviceToken) return;
  const keyId = process.env["APNS_KEY_ID"];
  const teamId = process.env["APNS_TEAM_ID"];
  const bundleId = process.env["APNS_BUNDLE_ID"] || "com.p2pfittech.app";
  const privateKey = process.env["APNS_PRIVATE_KEY"];

  if (!keyId || !teamId || !privateKey) {
    console.log(`[V1 Notify] Push skipped (no APNs credentials): "${title}" → ${deviceToken.slice(0, 8)}...`);
    return;
  }

  try {
    const jwt = await import("jsonwebtoken");
    const token = jwt.default.sign({ iss: teamId }, privateKey, {
      algorithm: "ES256",
      keyid: keyId,
      expiresIn: "1h",
    });

    const payload = JSON.stringify({
      aps: { alert: { title, body }, sound: "default", badge: 1 },
      ...data,
    });

    const host = "api.push.apple.com";
    const path = `/3/device/${deviceToken}`;

    const https = await import("https");
    const options = {
      hostname: host,
      path,
      method: "POST",
      headers: {
        "authorization": `bearer ${token}`,
        "apns-topic": bundleId,
        "apns-push-type": "alert",
        "content-type": "application/json",
        "content-length": Buffer.byteLength(payload),
      },
    };

    await new Promise<void>((resolve, reject) => {
      const req = https.default.request(options, (res) => {
        res.on("data", () => {});
        res.on("end", () => {
          if ((res.statusCode ?? 0) < 300) {
            console.log(`[V1 Notify] Push sent: "${title}"`);
            resolve();
          } else {
            console.error(`[V1 Notify] APNs returned ${res.statusCode}`);
            resolve();
          }
        });
      });
      req.on("error", reject);
      req.write(payload);
      req.end();
    });
  } catch (err: any) {
    console.error(`[V1 Notify] Push error: ${err.message}`);
  }
}

// ─── Push to admin (Maxime) ───────────────────────────────────────────────────
export async function notifyAdmin(title: string, body: string, data: Record<string, any> = {}): Promise<void> {
  const adminToken = process.env["ADMIN_DEVICE_TOKEN"];
  if (adminToken) await sendPush(adminToken, title, body, data);
  else console.log(`[V1 Notify] Admin push (no token): "${title}" — ${body}`);
}

// ─── Audit log ────────────────────────────────────────────────────────────────
export async function auditLog(action: string, entityType: string, entityId: string, performedBy: string, metadata?: any): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO v1_audit_log (action, entity_type, entity_id, performed_by, metadata) VALUES ($1, $2, $3, $4, $5)`,
      [action, entityType, entityId, performedBy, metadata ? JSON.stringify(metadata) : null]
    );
  } catch (err: any) {
    console.error("[V1 Audit] Log error:", err.message);
  }
}
