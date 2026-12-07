import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAuth, errorResponse, type AuthRequest } from "./middleware.js";

const router = Router();

// ─── POST /api/v1/member/:id/watch/sync ──────────────────────────────────────
router.post("/:id/watch/sync", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { steps, calories, heartRate, sleepHours, platform } = req.body;

    // Upsert today's watch data record
    await pool.query(
      `INSERT INTO v1_watch_data (user_id, date, steps, calories, heart_rate, sleep_hours, synced_at)
       VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id, date) DO UPDATE SET
         steps = GREATEST(v1_watch_data.steps, EXCLUDED.steps),
         calories = GREATEST(v1_watch_data.calories, EXCLUDED.calories),
         heart_rate = EXCLUDED.heart_rate,
         sleep_hours = EXCLUDED.sleep_hours,
         synced_at = NOW()`,
      [id, steps ?? 0, calories ?? 0, heartRate ?? 0, sleepHours ?? 0]
    );

    // Update user watch platform if provided
    if (platform) {
      await pool.query(`UPDATE v1_users SET watch_platform = $1, last_active = NOW() WHERE id = $2`, [platform, id]);
    } else {
      await pool.query(`UPDATE v1_users SET last_active = NOW() WHERE id = $1`, [id]);
    }

    // Increment streak if not already incremented today
    // (Simple logic: check if yesterday had data, if yes bump streak, otherwise reset to 1)
    const yesterday = await pool.query(
      `SELECT id FROM v1_watch_data WHERE user_id = $1 AND date = CURRENT_DATE - INTERVAL '1 day'`,
      [id]
    );
    if (yesterday.rows.length > 0) {
      await pool.query(
        `UPDATE v1_users SET current_streak = current_streak + 1 WHERE id = $1 AND last_active::date < CURRENT_DATE`,
        [id]
      );
    }

    const today = new Date().toISOString().split("T")[0];
    res.json({ synced: true, date: today });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/member/:id/watch/today ──────────────────────────────────────
router.get("/:id/watch/today", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT steps, calories, heart_rate, sleep_hours, synced_at FROM v1_watch_data
       WHERE user_id = $1 AND date = CURRENT_DATE`,
      [id]
    );

    if (!result.rows[0]) {
      return res.json({ steps: 0, calories: 0, heartRate: 0, sleepHours: 0, synced: false });
    }

    const row = result.rows[0];
    res.json({
      steps: row.steps,
      calories: row.calories,
      heartRate: row.heart_rate,
      sleepHours: parseFloat(row.sleep_hours),
      syncedAt: row.synced_at,
      synced: true,
    });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/member/:id/watch/history ────────────────────────────────────
router.get("/:id/watch/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const days = Math.min(90, parseInt(String(req.query.days || "30")));
    const result = await pool.query(
      `SELECT date, steps, calories, heart_rate, sleep_hours FROM v1_watch_data
       WHERE user_id = $1 AND date >= CURRENT_DATE - INTERVAL '${days} days'
       ORDER BY date DESC`,
      [id]
    );
    res.json({ history: result.rows, days });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;
