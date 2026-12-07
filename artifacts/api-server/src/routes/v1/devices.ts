import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAuth, requireAdminKey, errorResponse, type AuthRequest } from "./middleware.js";
import { sendPush } from "./notify.js";

const router = Router();

// ─── POST /api/v1/devices/register ───────────────────────────────────────────
router.post("/register", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { deviceToken, platform } = req.body;
    if (!deviceToken) return errorResponse(res, 400, "deviceToken is required", "VALIDATION_ERROR");

    const userId = req.userId!;

    // Upsert device token
    await pool.query(
      `INSERT INTO v1_devices (user_id, device_token, platform, registered_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, device_token) DO UPDATE SET registered_at = NOW()`,
      [userId, deviceToken, platform || "ios"]
    );

    // Also update the legacy device_token on the user row
    await pool.query(
      `UPDATE v1_users SET device_token = $1, last_active = NOW() WHERE id = $2`,
      [deviceToken, userId]
    );

    res.json({ ok: true, registered: true });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/notifications/send (internal only — admin key required) ────
router.post("/notifications/send", requireAdminKey, async (req, res) => {
  try {
    const { deviceToken, title, body, data } = req.body;
    if (!deviceToken || !title || !body)
      return errorResponse(res, 400, "deviceToken, title, and body are required", "VALIDATION_ERROR");

    await sendPush(deviceToken, title, body, data || {});
    res.json({ ok: true, sent: true });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/notifications/broadcast (send to all users in a gym/group) ─
router.post("/notifications/broadcast", requireAdminKey, async (req, res) => {
  try {
    const { gymId, groupId, title, body, data } = req.body;
    if (!title || !body) return errorResponse(res, 400, "title and body are required", "VALIDATION_ERROR");

    let devicesQuery;
    if (gymId) {
      devicesQuery = await pool.query(
        `SELECT d.device_token FROM v1_devices d
         JOIN v1_users u ON u.id = d.user_id WHERE u.gym_id = $1`,
        [gymId]
      );
    } else if (groupId) {
      devicesQuery = await pool.query(
        `SELECT d.device_token FROM v1_devices d
         JOIN v1_users u ON u.id = d.user_id WHERE u.group_id = $1`,
        [groupId]
      );
    } else {
      return errorResponse(res, 400, "gymId or groupId is required", "VALIDATION_ERROR");
    }

    const tokens = devicesQuery.rows.map((r: any) => r.device_token).filter(Boolean);
    let sent = 0;
    for (const token of tokens) {
      await sendPush(token, title, body, data || {});
      sent++;
    }

    res.json({ ok: true, sent, total: tokens.length });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;
