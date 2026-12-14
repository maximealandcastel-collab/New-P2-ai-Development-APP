import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAdminKey, errorResponse } from "./middleware.js";
import { sendEmail, sendPush, auditLog } from "./notify.js";

const router = Router();

// All routes in this file require admin key
router.use(requireAdminKey);

// ─── GET /api/v1/admin/pending ────────────────────────────────────────────────
router.get("/pending", async (_req, res) => {
  try {
    const [gyms, groups] = await Promise.all([
      pool.query(`SELECT * FROM v1_gyms WHERE status = 'pending' ORDER BY created_at DESC`),
      pool.query(`SELECT * FROM v1_groups WHERE status = 'pending' ORDER BY created_at DESC`),
    ]);
    res.json({ gyms: gyms.rows, groups: groups.rows });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/admin/gyms ───────────────────────────────────────────────────
router.get("/gyms", async (req, res) => {
  try {
    const { status } = req.query;
    const query = status
      ? `SELECT * FROM v1_gyms WHERE status = $1 ORDER BY created_at DESC`
      : `SELECT * FROM v1_gyms ORDER BY created_at DESC`;
    const params = status ? [status] : [];
    const result = await pool.query(query, params);
    res.json({ gyms: result.rows, total: result.rowCount });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/admin/groups ─────────────────────────────────────────────────
router.get("/groups", async (req, res) => {
  try {
    const { status } = req.query;
    const query = status
      ? `SELECT * FROM v1_groups WHERE status = $1 ORDER BY created_at DESC`
      : `SELECT * FROM v1_groups ORDER BY created_at DESC`;
    const params = status ? [status] : [];
    const result = await pool.query(query, params);
    res.json({ groups: result.rows, total: result.rowCount });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/admin/gyms/:id/approve ────────────────────────────────────
router.patch("/gyms/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE v1_gyms SET status = 'approved', approved_at = NOW() WHERE id = $1
       RETURNING id, name, owner_email, owner_name, status, member_access_code, approved_at`,
      [id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Gym not found", "NOT_FOUND");
    const gym = result.rows[0];

    await Promise.all([
      sendEmail(
        gym.owner_email,
        "🎉 Your Gym is Approved — You're Live on P2P FitTech AI!",
        `<p>Hi ${gym.owner_name || "there"},</p>
         <p>Great news — <strong>${gym.name}</strong> has been approved and is now live on P2P FitTech AI.</p>
         <p>Your members can join using this code: <strong style="font-size:18px;color:#FF6600">${gym.member_access_code}</strong></p>
         <p>Log in to your gym owner dashboard to manage trainers, members, and settings.</p>
         <p>Welcome to the platform!</p>`
      ),
      // Push to gym owner's device
      (async () => {
        const device = await pool.query(
          `SELECT d.device_token FROM v1_devices d
           JOIN v1_users u ON u.id = d.user_id
           WHERE u.gym_id = $1 LIMIT 1`,
          [id]
        );
        if (device.rows[0]) {
          await sendPush(
            device.rows[0].device_token,
            "You're Approved!",
            `${gym.name} is now live on P2P FitTech AI.`,
            { type: "gym_approved", gymId: id }
          );
        }
      })(),
      auditLog("gym_approved", "gym", id, "admin", { gymName: gym.name }),
    ]);

    res.json({ gymId: gym.id, status: gym.status, approvedAt: gym.approved_at });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/admin/gyms/:id/suspend ────────────────────────────────────
router.patch("/gyms/:id/suspend", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE v1_gyms SET status = 'suspended' WHERE id = $1
       RETURNING id, name, owner_email, owner_name, status`,
      [id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Gym not found", "NOT_FOUND");
    const gym = result.rows[0];

    await Promise.all([
      sendEmail(
        gym.owner_email,
        "Your Gym Account Has Been Suspended — P2P FitTech AI",
        `<p>Hi ${gym.owner_name || "there"},</p>
         <p>Your gym account for <strong>${gym.name}</strong> has been suspended.</p>
         <p>If you believe this is an error, contact redacted-8b7d8791d82d@example.invalid.</p>`
      ),
      auditLog("gym_suspended", "gym", id, "admin", { gymName: gym.name }),
    ]);

    res.json({ gymId: gym.id, status: "suspended" });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/admin/groups/:id/approve ──────────────────────────────────
router.patch("/groups/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE v1_groups SET status = 'approved', approved_at = NOW() WHERE id = $1
       RETURNING id, name, founder_email, founder_name, status, access_code, approved_at`,
      [id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Group not found", "NOT_FOUND");
    const group = result.rows[0];

    await Promise.all([
      sendEmail(
        group.founder_email,
        "🎉 Your Group is Approved — You're Live on P2P FitTech AI!",
        `<p>Hi ${group.founder_name},</p>
         <p>Great news — <strong>${group.name}</strong> has been approved and is now live!</p>
         <p>Member access code: <strong style="font-size:18px;color:#FF6600">${group.access_code}</strong></p>
         <p>Log in to your group dashboard to start adding content and managing members.</p>`
      ),
      auditLog("group_approved", "group", id, "admin", { groupName: group.name }),
    ]);

    res.json({ groupId: group.id, status: group.status, approvedAt: group.approved_at });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/admin/groups/:id/suspend ──────────────────────────────────
router.patch("/groups/:id/suspend", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE v1_groups SET status = 'suspended' WHERE id = $1
       RETURNING id, name, founder_email, founder_name, status`,
      [id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Group not found", "NOT_FOUND");
    const group = result.rows[0];
    await Promise.all([
      sendEmail(
        group.founder_email,
        "Your Group Account Has Been Suspended — P2P FitTech AI",
        `<p>Hi ${group.founder_name},</p>
         <p>Your group <strong>${group.name}</strong> has been suspended. Contact redacted-8b7d8791d82d@example.invalid if you think this is an error.</p>`
      ),
      auditLog("group_suspended", "group", id, "admin", { groupName: group.name }),
    ]);
    res.json({ groupId: group.id, status: "suspended" });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── DELETE /api/v1/admin/gyms/:id ───────────────────────────────────────────
router.delete("/gyms/:id", async (req, res) => {
  const { confirm } = req.body;
  if (!confirm) return errorResponse(res, 400, "Pass { confirm: true } to delete a gym", "VALIDATION_ERROR");
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM v1_gyms WHERE id = $1`, [id]);
    await auditLog("gym_deleted", "gym", id, "admin", {});
    res.json({ ok: true, deleted: id });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/admin/stats ──────────────────────────────────────────────────
router.get("/stats", async (_req, res) => {
  try {
    const [gyms, groups, users, watchToday] = await Promise.all([
      pool.query(`SELECT status, COUNT(*) as count FROM v1_gyms GROUP BY status`),
      pool.query(`SELECT status, COUNT(*) as count FROM v1_groups GROUP BY status`),
      pool.query(`SELECT COUNT(*) as total FROM v1_users`),
      pool.query(`SELECT COUNT(*) as synced_today FROM v1_watch_data WHERE date = CURRENT_DATE`),
    ]);
    res.json({
      gyms: gyms.rows,
      groups: groups.rows,
      totalUsers: parseInt(users.rows[0]?.total ?? "0"),
      watchSyncsToday: parseInt(watchToday.rows[0]?.synced_today ?? "0"),
    });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;
