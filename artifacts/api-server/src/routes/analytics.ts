import { Router, type Request, type Response } from "express";
import pool from "../lib/db";

const router = Router();

// ── Create tables on startup ─────────────────────────────────────────────────
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS saas_events (
        id          SERIAL PRIMARY KEY,
        event_type  TEXT NOT NULL,
        page        TEXT,
        user_id     TEXT,
        email       TEXT,
        plan        TEXT,
        amount_cents INTEGER DEFAULT 0,
        metadata    JSONB DEFAULT '{}',
        created_at  TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_events (
        id               SERIAL PRIMARY KEY,
        event_type       TEXT NOT NULL,
        user_id          TEXT,
        trainer_id       TEXT,
        workout_id       TEXT,
        duration_seconds INTEGER DEFAULT 0,
        calories         INTEGER DEFAULT 0,
        metadata         JSONB DEFAULT '{}',
        platform         TEXT DEFAULT 'unknown',
        app_version      TEXT,
        created_at       TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id          SERIAL PRIMARY KEY,
        name        TEXT NOT NULL,
        key_hash    TEXT UNIQUE NOT NULL,
        scope       TEXT DEFAULT 'app',
        is_active   BOOLEAN DEFAULT TRUE,
        last_used_at TIMESTAMPTZ,
        created_at  TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log("Analytics tables ready");
  } catch (err) {
    console.error("Analytics table init error:", err);
  }
})();

// ── API Key Middleware ────────────────────────────────────────────────────────
async function requireApiKey(req: Request, res: Response, next: Function) {
  const key = req.headers["x-api-key"] as string;
  if (!key) { res.status(401).json({ error: "Missing X-Api-Key header" }); return; }
  const result = await pool.query(
    "SELECT id, scope FROM api_keys WHERE key_hash = $1 AND is_active = TRUE",
    [key]
  );
  if (result.rows.length === 0) { res.status(401).json({ error: "Invalid or inactive API key" }); return; }
  await pool.query("UPDATE api_keys SET last_used_at = NOW() WHERE key_hash = $1", [key]);
  (req as any).apiScope = result.rows[0].scope;
  next();
}

// ── POST /api/analytics/saas — website events ─────────────────────────────────
router.post("/saas", async (req: Request, res: Response) => {
  try {
    const { event_type, page, user_id, email, plan, amount_cents, metadata } = req.body;
    if (!event_type) { res.status(400).json({ error: "event_type is required" }); return; }
    await pool.query(
      `INSERT INTO saas_events (event_type, page, user_id, email, plan, amount_cents, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [event_type, page || null, user_id || null, email || null, plan || null, amount_cents || 0, JSON.stringify(metadata || {})]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("saas track error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/analytics/saas/public-stats — safe website counter ───────────────
router.get("/saas/public-stats", async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS total_page_views,
        COUNT(*) FILTER (
          WHERE event_type = 'page_view'
            AND created_at >= NOW() - INTERVAL '24 hours'
        )::int AS views_today
      FROM saas_events
    `);
    res.setHeader("Cache-Control", "public, max-age=15, stale-while-revalidate=45");
    res.json({
      total_page_views: Number(result.rows[0]?.total_page_views || 0),
      views_today: Number(result.rows[0]?.views_today || 0),
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("public website stats error:", err);
    res.status(503).json({ error: "Website activity is temporarily unavailable." });
  }
});

// ── POST /api/analytics/app — mobile app events (requires API key) ────────────
router.post("/app", requireApiKey, async (req: Request, res: Response) => {
  try {
    const { event_type, user_id, trainer_id, workout_id, duration_seconds, calories, metadata, platform, app_version } = req.body;
    if (!event_type) { res.status(400).json({ error: "event_type is required" }); return; }
    await pool.query(
      `INSERT INTO app_events (event_type, user_id, trainer_id, workout_id, duration_seconds, calories, metadata, platform, app_version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [event_type, user_id || null, trainer_id || null, workout_id || null, duration_seconds || 0, calories || 0, JSON.stringify(metadata || {}), platform || "unknown", app_version || null]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("app track error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /api/analytics/app/batch — offline sync batch ───────────────────────
router.post("/app/batch", requireApiKey, async (req: Request, res: Response) => {
  try {
    const { events } = req.body;
    if (!Array.isArray(events) || events.length === 0) { res.status(400).json({ error: "events array is required" }); return; }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const evt of events) {
        await client.query(
          `INSERT INTO app_events (event_type, user_id, trainer_id, workout_id, duration_seconds, calories, metadata, platform, app_version)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [evt.event_type, evt.user_id || null, evt.trainer_id || null, evt.workout_id || null, evt.duration_seconds || 0, evt.calories || 0, JSON.stringify(evt.metadata || {}), evt.platform || "unknown", evt.app_version || null]
        );
      }
      await client.query("COMMIT");
      res.json({ success: true, inserted: events.length });
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("batch track error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/analytics/dashboard — admin: full analytics overview ─────────────
router.get("/dashboard", async (req: Request, res: Response) => {
  try {
    const requestedRange = typeof req.query["range"] === "string" ? req.query["range"] : "month";
    const ranges = {
      day: { interval: "24 hours", previous: "48 hours", bucket: "hour" },
      week: { interval: "7 days", previous: "14 days", bucket: "day" },
      month: { interval: "30 days", previous: "60 days", bucket: "day" },
      year: { interval: "365 days", previous: "730 days", bucket: "month" },
    } as const;
    const range = requestedRange in ranges
      ? requestedRange as keyof typeof ranges
      : "month";
    const config = ranges[range];

    const [
      saasTotal, appTotal,
      saasToday, appToday,
      saasBreakdown, appBreakdown,
      appPlatforms, appVersions,
      recentSaas, recentApp,
      workoutStats, dailyApp, dailySaas,
      currentApp, previousApp, currentSaas, previousSaas, purchaseLocations,
    ] = await Promise.all([
      pool.query("SELECT COUNT(*) as count FROM saas_events"),
      pool.query("SELECT COUNT(*) as count FROM app_events"),
      pool.query("SELECT COUNT(*) as count FROM saas_events WHERE created_at >= NOW() - INTERVAL '24 hours'"),
      pool.query("SELECT COUNT(*) as count FROM app_events WHERE created_at >= NOW() - INTERVAL '24 hours'"),
      pool.query(`SELECT event_type, COUNT(*) as count FROM saas_events GROUP BY event_type ORDER BY count DESC LIMIT 10`),
      pool.query(`SELECT event_type, COUNT(*) as count FROM app_events GROUP BY event_type ORDER BY count DESC LIMIT 10`),
      pool.query(`SELECT platform, COUNT(*) as count FROM app_events GROUP BY platform ORDER BY count DESC`),
      pool.query(`SELECT app_version, COUNT(*) as count FROM app_events WHERE app_version IS NOT NULL GROUP BY app_version ORDER BY count DESC LIMIT 5`),
      pool.query(`SELECT event_type, page, email, plan, amount_cents, created_at FROM saas_events ORDER BY created_at DESC LIMIT 40`),
      pool.query(`SELECT event_type, user_id, trainer_id, workout_id, duration_seconds, calories, platform, app_version, created_at FROM app_events ORDER BY created_at DESC LIMIT 40`),
      pool.query(`SELECT COUNT(*) as total_workouts, COALESCE(AVG(duration_seconds),0) as avg_duration, COALESCE(SUM(calories),0) as total_calories FROM app_events WHERE event_type = 'workout_completed'`),
      pool.query(`
        SELECT
          date_trunc('${config.bucket}', created_at) AS day,
          COUNT(*)::int AS count,
          COUNT(*) FILTER (WHERE trainer_id IS NOT NULL)::int AS trainer_activity,
          COUNT(*) FILTER (WHERE user_id IS NOT NULL)::int AS client_activity,
          COUNT(*) FILTER (WHERE event_type IN ('workout_assigned', 'workout_plan_assigned'))::int AS workouts_assigned,
          COUNT(*) FILTER (WHERE event_type = 'workout_completed')::int AS workouts_completed,
          COUNT(*) FILTER (WHERE event_type IN ('meal_assigned', 'meal_plan_assigned'))::int AS meals_assigned,
          COUNT(*) FILTER (WHERE event_type ILIKE '%content%' OR event_type ILIKE '%video%')::int AS content_activity,
          COUNT(*) FILTER (WHERE event_type ILIKE '%token%')::int AS token_usage
        FROM app_events
        WHERE created_at >= NOW() - INTERVAL '${config.interval}'
        GROUP BY day ORDER BY day
      `),
      pool.query(`
        SELECT
          date_trunc('${config.bucket}', created_at) AS day,
          COUNT(*)::int AS count,
          COUNT(*) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success'))::int AS payment_activity,
          COALESCE(SUM(amount_cents) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success')), 0)::int AS revenue_cents
        FROM saas_events
        WHERE created_at >= NOW() - INTERVAL '${config.interval}'
        GROUP BY day ORDER BY day
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS engagement,
          COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL)::int AS active_users,
          COUNT(*) FILTER (WHERE trainer_id IS NOT NULL)::int AS trainer_activity,
          COUNT(*) FILTER (WHERE user_id IS NOT NULL)::int AS client_activity,
          COUNT(*) FILTER (WHERE event_type IN ('workout_assigned', 'workout_plan_assigned'))::int AS workouts_assigned,
          COUNT(*) FILTER (WHERE event_type = 'workout_completed')::int AS workouts_completed,
          COUNT(*) FILTER (WHERE event_type IN ('meal_assigned', 'meal_plan_assigned'))::int AS meals_assigned,
          COUNT(*) FILTER (WHERE event_type ILIKE '%content%' OR event_type ILIKE '%video%')::int AS content_activity,
          COUNT(*) FILTER (WHERE event_type ILIKE '%token%')::int AS token_usage
        FROM app_events
        WHERE created_at >= NOW() - INTERVAL '${config.interval}'
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS engagement,
          COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL)::int AS active_users,
          COUNT(*) FILTER (WHERE trainer_id IS NOT NULL)::int AS trainer_activity,
          COUNT(*) FILTER (WHERE user_id IS NOT NULL)::int AS client_activity,
          COUNT(*) FILTER (WHERE event_type IN ('workout_assigned', 'workout_plan_assigned'))::int AS workouts_assigned,
          COUNT(*) FILTER (WHERE event_type = 'workout_completed')::int AS workouts_completed,
          COUNT(*) FILTER (WHERE event_type IN ('meal_assigned', 'meal_plan_assigned'))::int AS meals_assigned,
          COUNT(*) FILTER (WHERE event_type ILIKE '%content%' OR event_type ILIKE '%video%')::int AS content_activity,
          COUNT(*) FILTER (WHERE event_type ILIKE '%token%')::int AS token_usage
        FROM app_events
        WHERE created_at < NOW() - INTERVAL '${config.interval}'
          AND created_at >= NOW() - INTERVAL '${config.previous}'
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success'))::int AS payment_activity,
          COALESCE(SUM(amount_cents) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success')), 0)::int AS revenue_cents,
          COUNT(*)::int AS website_activity
        FROM saas_events
        WHERE created_at >= NOW() - INTERVAL '${config.interval}'
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success'))::int AS payment_activity,
          COALESCE(SUM(amount_cents) FILTER (WHERE event_type IN ('purchase', 'subscription', 'checkout_success')), 0)::int AS revenue_cents,
          COUNT(*)::int AS website_activity
        FROM saas_events
        WHERE created_at < NOW() - INTERVAL '${config.interval}'
          AND created_at >= NOW() - INTERVAL '${config.previous}'
      `),
      pool.query(`
        SELECT
          NULLIF(TRIM(COALESCE(
            metadata->>'state',
            metadata->>'region',
            metadata->'billing_address'->>'state',
            metadata->'customer_details'->'address'->>'state'
          )), '') AS state,
          NULLIF(TRIM(COALESCE(
            metadata->>'city',
            metadata->'billing_address'->>'city',
            metadata->'customer_details'->'address'->>'city'
          )), '') AS city,
          CASE
            WHEN LOWER(COALESCE(
              metadata->>'customer_type',
              metadata->>'account_type',
              metadata->>'buyer_type',
              ''
            )) ~ '(gym|facility|corporate|enterprise|clinic)' THEN 'gym'
            ELSE 'user'
          END AS buyer_type,
          COUNT(*)::int AS purchases,
          COALESCE(SUM(amount_cents), 0)::int AS revenue_cents
        FROM saas_events
        WHERE event_type IN ('purchase', 'subscription', 'checkout_success')
          AND created_at >= NOW() - INTERVAL '${config.interval}'
          AND COALESCE(
            metadata->>'state',
            metadata->>'region',
            metadata->'billing_address'->>'state',
            metadata->'customer_details'->'address'->>'state',
            metadata->>'city',
            metadata->'billing_address'->>'city',
            metadata->'customer_details'->'address'->>'city'
          ) IS NOT NULL
        GROUP BY state, city, buyer_type
        ORDER BY purchases DESC, revenue_cents DESC
        LIMIT 100
      `),
    ]);

    res.json({
      range,
      summary: {
        total_website_events: parseInt(saasTotal.rows[0].count),
        total_app_events: parseInt(appTotal.rows[0].count),
        website_events_today: parseInt(saasToday.rows[0].count),
        app_events_today: parseInt(appToday.rows[0].count),
        total_workouts: parseInt(workoutStats.rows[0]?.total_workouts || "0"),
        avg_workout_duration_mins: Math.round((workoutStats.rows[0]?.avg_duration || 0) / 60),
        total_calories_burned: parseInt(workoutStats.rows[0]?.total_calories || "0"),
      },
      current: { ...currentApp.rows[0], ...currentSaas.rows[0] },
      previous: { ...previousApp.rows[0], ...previousSaas.rows[0] },
      website_events: saasBreakdown.rows,
      app_events: appBreakdown.rows,
      platforms: appPlatforms.rows,
      app_versions: appVersions.rows,
      recent_website: recentSaas.rows,
      recent_app: recentApp.rows,
      daily_app: dailyApp.rows,
      daily_saas: dailySaas.rows,
      purchase_locations: purchaseLocations.rows,
      purchase_location_source: "Recorded checkout metadata",
    });
  } catch (err) {
    console.error("analytics dashboard error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
