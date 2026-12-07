import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAuth, errorResponse, type AuthRequest } from "./middleware.js";
import { sendPush } from "./notify.js";

const router = Router();

// ─── GET /api/v1/member/:id ───────────────────────────────────────────────────
router.get("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const [user, plan, goals, achievements] = await Promise.all([
      pool.query(
        `SELECT id, username, first_name, last_name, email, account_type,
                gym_id, group_id, current_streak, join_date, last_active, watch_platform
         FROM v1_users WHERE id = $1`,
        [id]
      ),
      pool.query(`SELECT * FROM v1_workout_plans WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [id]),
      pool.query(`SELECT * FROM v1_goals WHERE user_id = $1 ORDER BY created_at DESC`, [id]),
      pool.query(`SELECT * FROM v1_achievements WHERE user_id = $1 AND earned = true ORDER BY earned_at DESC`, [id]),
    ]);

    if (!user.rows[0]) return errorResponse(res, 404, "Member not found", "NOT_FOUND");

    res.json({
      ...user.rows[0],
      currentPlan: plan.rows[0] || null,
      goals: goals.rows,
      achievements: achievements.rows,
    });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/member/:id/plan ─────────────────────────────────────────────
router.get("/:id/plan", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, split_type, days, created_at, updated_at
       FROM v1_workout_plans WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
      [id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "No workout plan found", "NOT_FOUND");
    res.json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/member/:id/plan ────────────────────────────────────────────
router.post("/:id/plan", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { splitType, days } = req.body;
    if (!splitType || !days) return errorResponse(res, 400, "splitType and days are required", "VALIDATION_ERROR");

    // Upsert: delete existing and insert new (clean approach)
    await pool.query(`DELETE FROM v1_workout_plans WHERE user_id = $1`, [id]);
    const result = await pool.query(
      `INSERT INTO v1_workout_plans (user_id, split_type, days, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW()) RETURNING *`,
      [id, splitType, JSON.stringify(days)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/member/:id/goals ────────────────────────────────────────────
router.get("/:id/goals", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, label, current_value, target_value, unit, created_at FROM v1_goals WHERE user_id = $1 ORDER BY created_at DESC`,
      [id]
    );
    res.json({ goals: result.rows });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/member/:id/goals ───────────────────────────────────────────
router.post("/:id/goals", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { label, targetValue, unit, currentValue } = req.body;
    if (!label || targetValue === undefined) return errorResponse(res, 400, "label and targetValue are required", "VALIDATION_ERROR");

    const result = await pool.query(
      `INSERT INTO v1_goals (user_id, label, current_value, target_value, unit)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [id, label, currentValue ?? 0, targetValue, unit || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/member/:id/goals/:goalId ──────────────────────────────────
router.patch("/:id/goals/:goalId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id, goalId } = req.params;
    const { currentValue } = req.body;
    if (currentValue === undefined) return errorResponse(res, 400, "currentValue is required", "VALIDATION_ERROR");

    const result = await pool.query(
      `UPDATE v1_goals SET current_value = $1 WHERE id = $2 AND user_id = $3 RETURNING *`,
      [currentValue, goalId, id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Goal not found", "NOT_FOUND");
    res.json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/member/:id/achievements ─────────────────────────────────────
router.get("/:id/achievements", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, name, description, icon_type, earned, earned_at FROM v1_achievements WHERE user_id = $1 ORDER BY earned DESC, name ASC`,
      [id]
    );
    res.json({ achievements: result.rows });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/member/:id/achievements/check ──────────────────────────────
router.post("/:id/achievements/check", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const newlyUnlocked: any[] = [];

    const [user, goals, watchToday, allAchievements] = await Promise.all([
      pool.query(`SELECT current_streak FROM v1_users WHERE id = $1`, [id]),
      pool.query(`SELECT * FROM v1_goals WHERE user_id = $1`, [id]),
      pool.query(`SELECT * FROM v1_watch_data WHERE user_id = $1 AND date = CURRENT_DATE`, [id]),
      pool.query(`SELECT * FROM v1_achievements WHERE user_id = $1`, [id]),
    ]);

    const streak = user.rows[0]?.current_streak ?? 0;
    const steps = watchToday.rows[0]?.steps ?? 0;
    const goalsHit = goals.rows.filter((g: any) => parseFloat(g.current_value) >= parseFloat(g.target_value));
    const hasWorkoutPlan = (await pool.query(`SELECT id FROM v1_workout_plans WHERE user_id = $1 LIMIT 1`, [id])).rows.length > 0;

    const checks: Record<string, boolean> = {
      "First Workout": hasWorkoutPlan,
      "7-Day Streak": streak >= 7,
      "30-Day Streak": streak >= 30,
      "Goal Crusher": goalsHit.length > 0,
      "Step King": steps >= 10000,
    };

    for (const achievement of allAchievements.rows) {
      if (achievement.earned) continue;
      const shouldUnlock = checks[achievement.name];
      if (shouldUnlock) {
        const updated = await pool.query(
          `UPDATE v1_achievements SET earned = true, earned_at = NOW() WHERE id = $1 RETURNING *`,
          [achievement.id]
        );
        if (updated.rows[0]) {
          newlyUnlocked.push(updated.rows[0]);
          // Push notification for achievement
          const device = await pool.query(`SELECT device_token FROM v1_devices WHERE user_id = $1 LIMIT 1`, [id]);
          if (device.rows[0]?.device_token) {
            await sendPush(
              device.rows[0].device_token,
              `Achievement Unlocked: ${achievement.name}`,
              achievement.description,
              { type: "achievement", achievementId: achievement.id }
            );
          }
        }
      }
    }

    res.json({ checked: Object.keys(checks).length, newlyUnlocked });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;
