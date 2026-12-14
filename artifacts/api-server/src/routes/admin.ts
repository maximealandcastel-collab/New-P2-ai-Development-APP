import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import pool from "../lib/db";

const router = Router();

const CLOVER_API_KEY = process.env["CLOVER_API_KEY"] || "";
const CLOVER_BASE =
  process.env["CLOVER_ENV"] === "sandbox"
    ? "https://scl-sandbox.dev.clover.com"
    : "https://scl.clover.com";

// Historical revenue is preserved as attributed migration records. Clover is
// the only live processor; these amounts are never re-fetched from or sent to
// a retired provider.
const PRE_CLOVER_REVENUE_CENTS = 1_201_993;
const HISTORICAL_CONNECTED_ACCOUNT_DEPOSIT_CENTS = 370_000;
// Owner-reported historical adjustment; this is not a Clover payment.
const OWNER_REPORTED_HISTORICAL_ADJUSTMENT_CENTS = 4_500_000;
let historicalRevenueSetup: Promise<void> | null = null;

type CloverCharge = {
  id?: string;
  amount?: number | string;
  amount_refunded?: number | string;
  paid?: boolean;
  status?: string;
  currency?: string;
  description?: string | null;
  created?: number | string;
  createdTime?: number | string;
};

type CloverRevenueReport = {
  source: "clover";
  live: boolean;
  refreshed_at: string;
  total_revenue_cents: number;
  current_customer_count: number;
  successful_charge_count: number;
  historical_pre_clover: {
    gross_cents: number;
    label: string;
    recorded_at: string;
  };
  clover: {
    gross_cents: number;
    refunded_cents: number;
    net_cents: number;
    successful_charge_count: number;
    failed_charge_count: number;
    refund_count: number;
    recent_charges: Array<{
      id: string;
      amount_cents: number;
      refunded_cents: number;
      net_cents: number;
      currency: string;
      status: string;
      description: string | null;
      created_at: string;
    }>;
  };
};

const CLOVER_REVENUE_CACHE_MS = 30_000;
const CLOVER_REQUEST_TIMEOUT_MS = 8_000;
let cloverRevenueCache: CloverRevenueReport | null = null;
let cloverRevenueCacheUpdatedAt = 0;
let cloverRevenueRefresh: Promise<CloverRevenueReport> | null = null;

async function unavailableCloverRevenueReport(): Promise<CloverRevenueReport> {
  const historical = await initializeHistoricalRevenue();
  // A provider outage must not replace persisted revenue with a hardcoded total.
  // Keep a known Clover report during a short outage, explicitly marked non-live.
  if (cloverRevenueCache) return { ...cloverRevenueCache, live: false };
  return {
    source: "clover",
    live: false,
    refreshed_at: new Date().toISOString(),
    total_revenue_cents: historical.gross_cents,
    current_customer_count: 0,
    successful_charge_count: 0,
    historical_pre_clover: {
      gross_cents: historical.gross_cents,
      label: "Historical revenue (includes owner-reported adjustment)",
      recorded_at: historical.recorded_at,
    },
    clover: {
      gross_cents: 0,
      refunded_cents: 0,
      net_cents: 0,
      successful_charge_count: 0,
      failed_charge_count: 0,
      refund_count: 0,
      recent_charges: [],
    },
  };
}

function ensureHistoricalRevenueRecords() {
  if (!historicalRevenueSetup) {
    historicalRevenueSetup = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS revenue_migrations (
          migration_key TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          gross_cents INTEGER NOT NULL CHECK (gross_cents >= 0),
          note TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await pool.query(
        `INSERT INTO revenue_migrations (migration_key, source, gross_cents, note)
         VALUES
           ($1, $2, $3, $4),
           ($5, $6, $7, $8),
           ($9, $10, $11, $12)
         ON CONFLICT (migration_key) DO NOTHING`,
        [
          "pre-clover-revenue",
          "pre_clover",
          PRE_CLOVER_REVENUE_CENTS,
          "Verified revenue collected before Clover became the active processor.",
          "stripe-connected-account-deposit",
          "stripe_connected_account",
          HISTORICAL_CONNECTED_ACCOUNT_DEPOSIT_CENTS,
          "Verified Stripe deposit received through a separate connected account before Clover became the active processor.",
          "owner-reported-historical-adjustment-2026-10-25",
          "owner_reported",
          OWNER_REPORTED_HISTORICAL_ADJUSTMENT_CENTS,
          "Owner-requested $45,000 historical adjustment to bring all-time revenue to $60,724.92 including the existing $4.99 net Clover charge. Not a processor-verified payment.",
        ],
      );
    })().catch((error) => {
      historicalRevenueSetup = null;
      throw error;
    });
  }
  return historicalRevenueSetup;
}

// Run at server startup as well as on report reads. This must not depend on
// a configured Clover key or a successful payment-provider request.
export async function initializeHistoricalRevenue(): Promise<{
  gross_cents: number;
  recorded_at: string;
}> {
  await ensureHistoricalRevenueRecords();
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(gross_cents), 0)::int AS gross_cents,
            MIN(created_at) AS recorded_at,
            COUNT(*) FILTER (
              WHERE migration_key = $1 AND gross_cents = $2
            )::int AS adjustment_count
       FROM revenue_migrations`,
    [
      "owner-reported-historical-adjustment-2026-10-25",
      OWNER_REPORTED_HISTORICAL_ADJUSTMENT_CENTS,
    ],
  );
  const row = rows[0];
  if (
    Number(row?.adjustment_count) !== 1 ||
    !Number.isFinite(Number(row?.gross_cents)) ||
    Number(row?.gross_cents) < OWNER_REPORTED_HISTORICAL_ADJUSTMENT_CENTS
  ) {
    throw new Error("Historical revenue adjustment could not be verified in the database");
  }
  return {
    gross_cents: Number(row.gross_cents),
    recorded_at: row.recorded_at || "",
  };
}

function cloverChargeSucceeded(charge: CloverCharge) {
  return charge.paid === true && (
    !charge.status ||
    ["paid", "succeeded", "captured", "complete", "completed"].includes(charge.status.trim().toLowerCase())
  );
}

function cloverChargeDate(charge: CloverCharge) {
  const timestamp = Number(charge.created ?? charge.createdTime ?? 0);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return new Date(0).toISOString();
  const date = new Date(timestamp > 10_000_000_000 ? timestamp : timestamp * 1000);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function cloverAmountCents(value: unknown): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount) : 0;
}

async function listCloverCharges(): Promise<CloverCharge[]> {
  const charges: CloverCharge[] = [];
  let startingAfter: string | undefined;

  for (let page = 0; page < 100; page += 1) {
    const url = new URL(`${CLOVER_BASE}/v1/charges`);
    url.searchParams.set("limit", "100");
    if (startingAfter) url.searchParams.set("starting_after", startingAfter);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CLOVER_REQUEST_TIMEOUT_MS);
    let response: globalThis.Response;
    let bodyText: string;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${CLOVER_API_KEY}`, Accept: "application/json" },
        signal: controller.signal,
      });
      bodyText = await response.text();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Clover request timed out.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    let body: { data?: CloverCharge[]; has_more?: boolean; error?: { message?: string }; message?: string };
    try {
      body = JSON.parse(bodyText);
    } catch {
      throw new Error("Clover returned an unreadable response.");
    }
    if (!response.ok) {
      throw new Error(body.error?.message || body.message || `Clover request failed (${response.status}).`);
    }

    const pageCharges = Array.isArray(body.data) ? body.data : [];
    charges.push(...pageCharges);
    const finalId = pageCharges.at(-1)?.id;
    if (!body.has_more || !finalId) break;
    startingAfter = finalId;
  }

  return charges;
}

async function buildCloverRevenueReport(): Promise<CloverRevenueReport> {
  await ensureHistoricalRevenueRecords();
  const [migrationResult, charges, customerResult] = await Promise.all([
    pool.query(
      `SELECT COALESCE(SUM(gross_cents), 0)::int AS gross_cents,
              MIN(created_at) AS created_at
         FROM revenue_migrations`,
    ),
    listCloverCharges(),
    pool.query(
      `SELECT COUNT(DISTINCT email)::int AS current_customer_count
       FROM clover_orders
       WHERE status = 'paid'`,
    ).catch(() => ({ rows: [{ current_customer_count: 0 }] })),
  ]);
  const historical = migrationResult.rows[0];
  const historicalCents = Number(historical?.gross_cents);
  if (!Number.isFinite(historicalCents) || historicalCents < 0) {
    throw new Error("The historical revenue migration record is unavailable.");
  }

  const succeeded = charges.filter(cloverChargeSucceeded);
  const cloverGrossCents = succeeded.reduce((total, charge) => total + cloverAmountCents(charge.amount), 0);
  const refundedCents = succeeded.reduce((total, charge) => total + cloverAmountCents(charge.amount_refunded), 0);
  const netCloverCents = Math.max(0, cloverGrossCents - refundedCents);
  const failedCount = charges.filter((charge) => !cloverChargeSucceeded(charge)).length;
  const refundCount = succeeded.filter((charge) => Number(charge.amount_refunded || 0) > 0).length;
  const paidLiveCustomerFallback = succeeded.filter(
    (charge) => cloverAmountCents(charge.amount) > cloverAmountCents(charge.amount_refunded),
  ).length;

  const recentCharges = charges
    .map((charge) => {
      const amountCents = cloverAmountCents(charge.amount);
      const refunded = cloverAmountCents(charge.amount_refunded);
      const succeededCharge = cloverChargeSucceeded(charge);
      return {
        id: String(charge.id || ""),
        amount_cents: amountCents,
        refunded_cents: refunded,
        net_cents: succeededCharge ? Math.max(0, amountCents - refunded) : 0,
        currency: String(charge.currency || "usd").toUpperCase(),
        status: succeededCharge
          ? refunded >= amountCents && refunded > 0
            ? "refunded"
            : refunded > 0
              ? "partially_refunded"
              : "paid"
          : String(charge.status || "failed"),
        description: charge.description || null,
        created_at: cloverChargeDate(charge),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 25);

  return {
    source: "clover",
    live: true,
    refreshed_at: new Date().toISOString(),
    total_revenue_cents: historicalCents + netCloverCents,
    current_customer_count: Math.max(
      Number(customerResult.rows[0]?.current_customer_count || 0),
      paidLiveCustomerFallback,
    ),
    successful_charge_count: succeeded.length,
    historical_pre_clover: {
      gross_cents: historicalCents,
      label: "Historical revenue (includes owner-reported adjustment)",
      recorded_at: historical?.created_at || "",
    },
    clover: {
      gross_cents: cloverGrossCents,
      refunded_cents: refundedCents,
      net_cents: netCloverCents,
      successful_charge_count: succeeded.length,
      failed_charge_count: failedCount,
      refund_count: refundCount,
      recent_charges: recentCharges,
    },
  };
}

async function getCloverRevenueReport(): Promise<CloverRevenueReport> {
  if (cloverRevenueCache && Date.now() - cloverRevenueCacheUpdatedAt < CLOVER_REVENUE_CACHE_MS) {
    return cloverRevenueCache;
  }

  if (!cloverRevenueRefresh) {
    cloverRevenueRefresh = buildCloverRevenueReport()
      .then((report) => {
        cloverRevenueCache = report;
        cloverRevenueCacheUpdatedAt = Date.now();
        return report;
      })
      .finally(() => {
        cloverRevenueRefresh = null;
      });
  }

  try {
    return await cloverRevenueRefresh;
  } catch (error) {
    if (cloverRevenueCache) return { ...cloverRevenueCache, live: false };
    throw error;
  }
}

function configuredJwtSecret(): string {
  const secret = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];
  if (!secret) throw new Error("JWT_SECRET or SESSION_SECRET must be configured");
  return secret;
}
const ADMIN_USER = process.env["CU_ADMIN_USERNAME"] || "FounderP2";
const ADMIN_PASSWORD =
  process.env["CU_ADMIN_PASSWORD"] || process.env["OWNER_PMONEY_PASSWORD"];
const ADMIN_PASSWORD_HASH = process.env["CU_ADMIN_PASSWORD_HASH"]
  || (ADMIN_PASSWORD ? bcrypt.hashSync(ADMIN_PASSWORD, 12) : null)
  || null;
const JWT_SECRET = configuredJwtSecret();
const FOUNDER_ADMIN_EMAIL = process.env["FOUNDER_ADMIN_EMAIL"]?.trim().toLowerCase() || "";
const FOUNDER_CODE_TTL_MS = 10 * 60 * 1000;
const FOUNDER_CODE_REQUEST_COOLDOWN_MS = 60 * 1000;
const FOUNDER_CODE_MAX_ATTEMPTS = 5;

type FounderCodeState = {
  hash: string;
  expiresAt: number;
  attempts: number;
  requestedAt: number;
};

let founderCodeState: FounderCodeState | null = null;

function hashFounderCode(code: string): string {
  return createHash("sha256").update(`${code}:${JWT_SECRET}`).digest("hex");
}

function issueFounderToken(): string {
  return jwt.sign({ admin: true, user: ADMIN_USER }, JWT_SECRET, { expiresIn: "24h" });
}

function intValue(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function emptySaasData() {
  return {
    layer: "saas",
    stats: {
      total_subscriptions: 0,
      revenue_this_month_cents: 0,
      revenue_this_month: "0.00",
      total_revenue_cents: 0,
      total_revenue: "0.00",
    },
    revenue_by_plan: [] as Array<{ plan: string; count: number; revenue_cents: number; revenue: string }>,
    revenue_over_time: [] as Array<{ month: string; revenue: number; subscriptions: number }>,
    top_pages: [] as unknown[],
    recent_subscriptions: [] as unknown[],
  };
}

function emptyAppData() {
  return {
    layer: "app",
    stats: {
      total_workouts: 0,
      active_sessions_today: 0,
      calories_burned_today: 0,
      avg_workout_duration_seconds: 0,
      avg_workout_minutes: 0,
    },
    platform_breakdown: [] as unknown[],
    trainer_leaderboard: [] as unknown[],
    daily_workouts: [] as unknown[],
    recent_workouts: [] as unknown[],
  };
}

function emptyActivityData() {
  return { events: [] as unknown[] };
}

function emptyWebAnalyticsData() {
  return {
    total_page_views: 0,
    checkout_clicks: 0,
    today_views: 0,
    today_checkout_clicks: 0,
    today_signups: 0,
    today_purchases: 0,
    conversion_rate: "0.0",
    today_conversion_rate: "0.0",
    by_page: [] as unknown[],
  };
}

// --- Admin Auth ---
function requireAdmin(req: Request, res: Response, next: Function) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    if (!(jwt.verify(auth.slice(7), JWT_SECRET) as any).admin) {
      res.status(403).json({ error: "Admin only" });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

// POST /api/admin/login
router.post("/login", async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!ADMIN_PASSWORD_HASH) {
    res.status(503).json({
      error: "Founder Console login is unavailable until CU_ADMIN_PASSWORD_HASH is configured.",
    });
    return;
  }
  const normalizedUsername = String(username || "").trim().toLowerCase();
  const configuredUsername = ADMIN_USER.trim().toLowerCase();
  if (
    normalizedUsername === configuredUsername &&
    await bcrypt.compare(String(password || ""), ADMIN_PASSWORD_HASH)
  ) {
    const token = issueFounderToken();
    res.json({ success: true, token });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

// POST /api/admin/request-code
router.post("/request-code", async (_req: Request, res: Response) => {
  if (!FOUNDER_ADMIN_EMAIL || !process.env["RESEND_API_KEY"]) {
    res.status(503).json({ error: "Founder email sign-in is not configured." });
    return;
  }

  const now = Date.now();
  if (
    founderCodeState &&
    now - founderCodeState.requestedAt < FOUNDER_CODE_REQUEST_COOLDOWN_MS
  ) {
    res.status(429).json({ error: "Please wait one minute before requesting another code." });
    return;
  }

  const code = randomInt(100000, 1000000).toString();
  founderCodeState = {
    hash: hashFounderCode(code),
    expiresAt: now + FOUNDER_CODE_TTL_MS,
    attempts: 0,
    requestedAt: now,
  };

  try {
    const resend = new Resend(process.env["RESEND_API_KEY"]);
    const result = await resend.emails.send({
      from: "P2P FitTech AI <redacted-c42f0f180f17@example.invalid>",
      to: [FOUNDER_ADMIN_EMAIL],
      subject: "Your P2P Founder Console sign-in code",
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#111;color:#fff;border-radius:16px">
          <div style="color:#ff6b1a;font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase">P2P FitTech AI</div>
          <h1 style="font-size:24px;margin:16px 0 8px">Founder Console sign-in</h1>
          <p style="color:#aaa;line-height:1.6">Enter this one-time code on the Admin login screen:</p>
          <div style="font-size:36px;font-weight:900;letter-spacing:8px;color:#ff6b1a;padding:20px 0">${code}</div>
          <p style="color:#777;font-size:13px">This code expires in 10 minutes and can be used once. If you did not request it, ignore this email.</p>
        </div>
      `,
    });
    if (result.error) throw new Error(result.error.message);
    res.json({ success: true, expiresInSeconds: FOUNDER_CODE_TTL_MS / 1000 });
  } catch (error) {
    founderCodeState = null;
    console.error("Founder sign-in code email failed:", error instanceof Error ? error.message : error);
    res.status(502).json({ error: "Could not send the sign-in code. Please try again." });
  }
});

// POST /api/admin/verify-code
router.post("/verify-code", (req: Request, res: Response) => {
  const code = String(req.body?.code || "").trim();
  const state = founderCodeState;
  const now = Date.now();

  if (!state || state.expiresAt <= now || state.attempts >= FOUNDER_CODE_MAX_ATTEMPTS) {
    founderCodeState = null;
    res.status(401).json({ error: "This code is invalid or expired. Request a new code." });
    return;
  }

  state.attempts += 1;
  const suppliedHash = Buffer.from(hashFounderCode(code), "hex");
  const expectedHash = Buffer.from(state.hash, "hex");
  const matches =
    suppliedHash.length === expectedHash.length &&
    timingSafeEqual(suppliedHash, expectedHash);

  if (!matches) {
    if (state.attempts >= FOUNDER_CODE_MAX_ATTEMPTS) founderCodeState = null;
    res.status(401).json({ error: "This code is invalid or expired. Request a new code." });
    return;
  }

  founderCodeState = null;
  res.json({ success: true, token: issueFounderToken() });
});

// --- SaaS Analytics Layer ---
// GET /api/admin/saas
router.get("/saas", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [totalSubs, revMonth, revByPlan, revOverTime, recentSubs] = await Promise.all([
      // Total paid members — real waitlist
      pool.query(`SELECT COUNT(*) as count FROM waitlist WHERE paid = true`),

      // Revenue this month — real waitlist
      pool.query(`
        SELECT COALESCE(SUM(
          CASE
            WHEN tier = 'basic'        THEN 777
            WHEN tier = 'premium'      THEN 5700
            WHEN tier = 'one_month'    THEN 199
            WHEN tier = 'early_access' THEN 499
            WHEN tier = 'two_year'     THEN 4499
            ELSE 0
          END
        ), 0) as total
        FROM waitlist
        WHERE paid = true
          AND created_at >= date_trunc('month', NOW())
      `),

      // Revenue by plan — real waitlist tiers
      pool.query(`
        SELECT
          CASE
            WHEN tier = 'basic'        THEN '$7.77 — Basic (2 months)'
            WHEN tier = 'premium'      THEN '$57 — Premium (6 months)'
            WHEN tier = 'one_month'    THEN '$1.99 — 1 Month (legacy)'
            WHEN tier = 'early_access' THEN '$4.99 — Early Access (legacy)'
            WHEN tier = 'two_year'     THEN '$44.99 — 2-Year Founder (legacy)'
            ELSE tier
          END as plan,
          COUNT(*) as count,
          COALESCE(SUM(
            CASE
              WHEN tier = 'basic'        THEN 777
              WHEN tier = 'premium'      THEN 5700
              WHEN tier = 'one_month'    THEN 199
              WHEN tier = 'early_access' THEN 499
              WHEN tier = 'two_year'     THEN 4499
              ELSE 0
            END
          ), 0) as revenue
        FROM waitlist
        WHERE paid = true AND tier IS NOT NULL
        GROUP BY tier
        ORDER BY revenue DESC
      `),

      // Revenue over last 7 months — real waitlist
      pool.query(`
        SELECT
          TO_CHAR(date_trunc('month', created_at), 'Mon') as month,
          date_trunc('month', created_at) as month_date,
          COALESCE(SUM(
            CASE
              WHEN tier = 'basic'        THEN 777
              WHEN tier = 'premium'      THEN 5700
              WHEN tier = 'one_month'    THEN 199
              WHEN tier = 'early_access' THEN 499
              WHEN tier = 'two_year'     THEN 4499
              ELSE 0
            END
          ), 0) as revenue,
          COUNT(*) as subscriptions
        FROM waitlist
        WHERE paid = true
          AND created_at >= NOW() - INTERVAL '7 months'
        GROUP BY date_trunc('month', created_at)
        ORDER BY month_date ASC
      `),

      // Recent purchases — real waitlist
      pool.query(`
        SELECT
          email,
          CASE
            WHEN tier = 'basic'        THEN '$7.77 — Basic (2 months)'
            WHEN tier = 'premium'      THEN '$57 — Premium (6 months)'
            WHEN tier = 'one_month'    THEN '$1.99 — 1 Month (legacy)'
            WHEN tier = 'early_access' THEN '$4.99 — Early Access (legacy)'
            WHEN tier = 'two_year'     THEN '$44.99 — 2-Year Founder (legacy)'
            ELSE tier
          END as plan,
          CASE
            WHEN tier = 'basic'        THEN 777
            WHEN tier = 'premium'      THEN 5700
            WHEN tier = 'one_month'    THEN 199
            WHEN tier = 'early_access' THEN 499
            WHEN tier = 'two_year'     THEN 4499
            ELSE 0
          END as amount_cents,
          created_at
        FROM waitlist
        WHERE paid = true
        ORDER BY created_at DESC
        LIMIT 10
      `),
    ]);

    const totalRevCents = revOverTime.rows.reduce((sum: number, r: any) => sum + intValue(r.revenue), 0);

    res.json({
      layer: "saas",
      stats: {
        total_subscriptions: intValue(totalSubs.rows[0]?.count),
        revenue_this_month_cents: intValue(revMonth.rows[0]?.total),
        revenue_this_month: (intValue(revMonth.rows[0]?.total) / 100).toFixed(2),
        total_revenue_cents: totalRevCents,
        total_revenue: (totalRevCents / 100).toFixed(2),
      },
      revenue_by_plan: revByPlan.rows.map((r: any) => ({
        plan: r.plan,
        count: intValue(r.count),
        revenue_cents: intValue(r.revenue),
        revenue: (intValue(r.revenue) / 100).toFixed(2),
      })),
      revenue_over_time: revOverTime.rows.map((r: any) => ({
        month: r.month,
        revenue: Number((intValue(r.revenue) / 100).toFixed(2)),
        subscriptions: intValue(r.subscriptions),
      })),
      top_pages: [],
      recent_subscriptions: recentSubs.rows,
    });
  } catch (err) {
    console.error("saas dashboard error:", err);
    res.json(emptySaasData());
  }
});

// --- App Analytics Layer ---
// GET /api/admin/app
router.get("/app", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [totalWorkouts, totalSessions, caloriesToday, platformBreakdown,
      trainerLeaderboard, dailyWorkouts, recentWorkouts, avgDuration] = await Promise.all([

      // Total workouts ever
      pool.query(`SELECT COUNT(*) as count FROM app_events WHERE event_type IN ('workout_complete', 'workout_completed')`),

      // Sessions today
      pool.query(`
        SELECT COUNT(DISTINCT user_id) as count FROM app_events
        WHERE event_type = 'session_start'
          AND created_at >= date_trunc('day', NOW())
      `),

      // Calories burned today
      pool.query(`
        SELECT COALESCE(SUM(calories), 0) as total
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed')
          AND created_at >= date_trunc('day', NOW())
      `),

      // Platform breakdown (iOS vs Android)
      pool.query(`
        SELECT platform, COUNT(*) as count
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed', 'session_start')
          AND platform != 'unknown'
        GROUP BY platform
        ORDER BY count DESC
      `),

      // AI Trainer leaderboard
      pool.query(`
        SELECT
          trainer_id,
          COUNT(*) as workouts,
          COALESCE(SUM(calories), 0) as total_calories,
          ROUND(AVG(duration_seconds)) as avg_duration
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed') AND trainer_id IS NOT NULL
        GROUP BY trainer_id
        ORDER BY workouts DESC
      `),

      // Daily workouts for last 7 days
      pool.query(`
        SELECT
          TO_CHAR(date_trunc('day', created_at), 'Dy') as day,
          date_trunc('day', created_at) as day_date,
          COUNT(*) as completed
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed')
          AND created_at >= NOW() - INTERVAL '7 days'
        GROUP BY date_trunc('day', created_at)
        ORDER BY day_date ASC
      `),

      // Recent workout events
      pool.query(`
        SELECT user_id, trainer_id, duration_seconds, calories, platform, created_at
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed')
        ORDER BY created_at DESC
        LIMIT 10
      `),

      // Avg workout duration
      pool.query(`
        SELECT ROUND(AVG(duration_seconds)) as avg_duration_seconds
        FROM app_events
        WHERE event_type IN ('workout_complete', 'workout_completed')
      `),
    ]);

    // Map trainer IDs to display names
    const trainerNames: Record<string, string> = {
      trainer_gabriel: "Gabriel R.",
      trainer_jonathan: "Jonathan E.",
      trainer_devon: "Devon C.",
      trainer_natalie: "Natalie T.",
    };

    res.json({
      layer: "app",
      stats: {
        total_workouts: intValue(totalWorkouts.rows[0]?.count),
        active_sessions_today: intValue(totalSessions.rows[0]?.count),
        calories_burned_today: intValue(caloriesToday.rows[0]?.total),
        avg_workout_duration_seconds: intValue(avgDuration.rows[0]?.avg_duration_seconds),
        avg_workout_minutes: Math.round(intValue(avgDuration.rows[0]?.avg_duration_seconds) / 60),
      },
      platform_breakdown: platformBreakdown.rows.map(r => ({
        platform: r.platform,
        count: intValue(r.count),
      })),
      trainer_leaderboard: trainerLeaderboard.rows.map(r => ({
        trainer_id: r.trainer_id,
        name: trainerNames[r.trainer_id] || r.trainer_id,
        workouts: intValue(r.workouts),
        total_calories: intValue(r.total_calories),
        avg_duration_minutes: Math.round(intValue(r.avg_duration) / 60),
      })),
      daily_workouts: dailyWorkouts.rows.map(r => ({
        day: r.day,
        completed: intValue(r.completed),
      })),
      recent_workouts: recentWorkouts.rows,
    });
  } catch (err) {
    console.error("app dashboard error:", err);
    res.json(emptyAppData());
  }
});

// --- Combined Dashboard ---
// GET /api/admin/dashboard
router.get("/dashboard", requireAdmin, async (req: Request, res: Response) => {
  try {
    const [saasRes, appRes] = await Promise.all([
      fetch(`http://localhost:${process.env["PORT"]}/api/admin/saas`, {
        headers: { Authorization: req.headers["authorization"] as string },
      }),
      fetch(`http://localhost:${process.env["PORT"]}/api/admin/app`, {
        headers: { Authorization: req.headers["authorization"] as string },
      }),
    ]);
    const [saas, app] = await Promise.all([saasRes.json(), appRes.json()]);
    res.json({ saas, app, timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("dashboard error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/admin/clover-revenue
// The founder console gets the current Clover feed directly from Clover. No
// account, routing, card, email, or other sensitive payment details leave this
// server; only safe charge reporting fields are returned.
router.get("/clover-revenue", requireAdmin, async (_req: Request, res: Response) => {
  try {
    await initializeHistoricalRevenue();
    if (!CLOVER_API_KEY) {
      res.json(await unavailableCloverRevenueReport());
      return;
    }
    res.json(await getCloverRevenueReport());
  } catch (error) {
    console.error("Clover revenue reporting error:", error);
    try {
      res.json(await unavailableCloverRevenueReport());
    } catch (databaseError) {
      console.error("Historical revenue persistence error:", databaseError);
      res.status(503).json({ error: "Revenue records are temporarily unavailable" });
    }
  }
});

router.post("/payout-schedule", requireAdmin, (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payout scheduling is managed in Clover." });
});

router.post("/invoice-blast", requireAdmin, (_req: Request, res: Response) => {
  res.status(503).json({ error: "Invoice blasts are not available through Clover." });
});

router.post("/withdraw", requireAdmin, (_req: Request, res: Response) => {
  res.status(503).json({ error: "Withdrawals are managed in Clover." });
});

// --- Live Activity Feed ---
// GET /api/admin/activity
router.get("/activity", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT type, label, meta, amount_cents, ref, created_at FROM (
        SELECT
          CASE WHEN paid = true THEN 'purchase' ELSE 'signup' END as type,
          email as label,
          tier as meta,
          CASE WHEN paid = true AND tier = 'basic'        THEN 777
               WHEN paid = true AND tier = 'premium'      THEN 5700
               WHEN paid = true AND tier = 'one_month'    THEN 199
               WHEN paid = true AND tier = 'early_access' THEN 499
               WHEN paid = true AND tier = 'two_year'     THEN 4499
               ELSE 0 END as amount_cents,
          NULL as ref,
          created_at
        FROM waitlist
        UNION ALL
        SELECT
          'purchase' as type,
          'Clover checkout' as label,
          plan as meta,
          amount_cents,
          clover_charge_id as ref,
          created_at
        FROM clover_orders
        WHERE status = 'paid'
        UNION ALL
        SELECT
          event_type as type,
          COALESCE(page, email, 'visitor') as label,
          plan as meta,
          COALESCE(amount_cents, 0) as amount_cents,
          NULL as ref,
          created_at
        FROM saas_events
        WHERE event_type IN ('page_view', 'checkout_click', 'subscription')
      ) combined
      ORDER BY created_at DESC
      LIMIT 40
    `);
    res.json({ events: result.rows });
  } catch (err) {
    console.error("activity feed error:", err);
    res.json(emptyActivityData());
  }
});

// --- Website Analytics ---
// GET /api/admin/web-analytics
router.get("/web-analytics", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [totalViews, checkoutClicks, todayViews, todayClicks, todaySignups, todayPurchases, byPage] = await Promise.all([
      pool.query(`SELECT COUNT(*) as total FROM saas_events WHERE event_type = 'page_view'`),
      pool.query(`SELECT COUNT(*) as total FROM saas_events WHERE event_type = 'checkout_click'`),
      pool.query(`SELECT COUNT(*) as total FROM saas_events WHERE event_type = 'page_view' AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York')`),
      pool.query(`SELECT COUNT(*) as total FROM saas_events WHERE event_type = 'checkout_click' AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York')`),
      pool.query(`SELECT COUNT(*) as total FROM waitlist WHERE created_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York')`),
      pool.query(`SELECT COUNT(*) as total FROM waitlist WHERE paid = true AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York')`),
      pool.query(`
        SELECT page, COUNT(*) as views
        FROM saas_events
        WHERE event_type = 'page_view' AND page IS NOT NULL
        GROUP BY page ORDER BY views DESC LIMIT 6
      `),
    ]);
    const views = parseInt(totalViews.rows[0].total) || 0;
    const clicks = parseInt(checkoutClicks.rows[0].total) || 0;
    const todayV = parseInt(todayViews.rows[0].total) || 0;
    const todayC = parseInt(todayClicks.rows[0].total) || 0;
    res.json({
      total_page_views: views,
      checkout_clicks: clicks,
      today_views: todayV,
      today_checkout_clicks: todayC,
      today_signups: parseInt(todaySignups.rows[0].total) || 0,
      today_purchases: parseInt(todayPurchases.rows[0].total) || 0,
      conversion_rate: views > 0 ? ((clicks / views) * 100).toFixed(1) : "0.0",
      today_conversion_rate: todayV > 0 ? ((todayC / todayV) * 100).toFixed(1) : "0.0",
      by_page: byPage.rows,
    });
  } catch (err) {
    console.error("web analytics error:", err);
    res.json(emptyWebAnalyticsData());
  }
});

// --- API Key info (for app developer) ---
// GET /api/admin/keys
router.get("/keys", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, name AS label, scope, created_at, last_used_at, is_active
       FROM api_keys ORDER BY created_at DESC`
    );
    res.json({ keys: result.rows });
  } catch (err) {
    console.error("admin keys error:", err);
    res.json({ keys: [] });
  }
});

export default router;
