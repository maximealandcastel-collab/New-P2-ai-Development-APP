import { Router } from "express";
import { readFileSync } from "fs";
import { join } from "path";
import pool from "../lib/db";

const DATA_DIR =
  process.env.NODE_ENV === "production"
    ? join(process.cwd(), "artifacts/api-server/dist/data")
    : join(process.cwd(), "artifacts/api-server/src/data");

const router = Router();

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function genCode(len = 8) {
  return Array.from({ length: len }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
}

// ── Schema init ───────────────────────────────────────────────────────────────
async function initAffiliateSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS affiliates (
      id          SERIAL PRIMARY KEY,
      code        TEXT UNIQUE NOT NULL,
      name        TEXT NOT NULL,
      email       TEXT,
      phone       TEXT,
      notes       TEXT,
      active      BOOLEAN NOT NULL DEFAULT TRUE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS affiliate_clicks (
      id              SERIAL PRIMARY KEY,
      affiliate_code  TEXT NOT NULL,
      ip              TEXT,
      user_agent      TEXT,
      referrer        TEXT,
      clicked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_aff_clicks_code ON affiliate_clicks(affiliate_code);
    CREATE INDEX IF NOT EXISTS idx_aff_clicks_at   ON affiliate_clicks(clicked_at);

    CREATE TABLE IF NOT EXISTS affiliate_conversions (
      id              SERIAL PRIMARY KEY,
      affiliate_code  TEXT NOT NULL,
      amount_cents    INTEGER NOT NULL DEFAULT 0,
      customer_email  TEXT,
      source          TEXT,
      stripe_session_id TEXT,
      converted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_aff_conv_code ON affiliate_conversions(affiliate_code);
    CREATE INDEX IF NOT EXISTS idx_aff_conv_at   ON affiliate_conversions(converted_at);
  `);

  // Seed TESTREF
  await pool.query(`
    INSERT INTO affiliates (code, name, email, active)
    VALUES ('TESTREF', 'Test Referral', 'redacted-2fb7b4d7d311@example.invalid', TRUE)
    ON CONFLICT (code) DO NOTHING;
  `);

  // Bulk-seed 30,000 affiliate codes from file (safe — ON CONFLICT DO NOTHING)
  try {
    const seedPath = join(DATA_DIR, "affiliate-codes-seed.json");
    const codes: string[] = JSON.parse(readFileSync(seedPath, "utf-8"));
    const CHUNK = 1000;
    for (let i = 0; i < codes.length; i += CHUNK) {
      const chunk = codes.slice(i, i + CHUNK);
      const values = chunk.map(c => `('${c.replace(/'/g, "''")}', 'P2P Affiliate', TRUE)`).join(",");
      await pool.query(`
        INSERT INTO affiliates (code, name, active)
        VALUES ${values}
        ON CONFLICT (code) DO NOTHING
      `);
    }
    console.log(`[Affiliates] Seeded ${codes.length} affiliate codes`);
  } catch (e) {
    console.warn("[Affiliates] Seed file not loaded:", (e as Error).message);
  }

  console.log("[Affiliates] Schema ready");
}

initAffiliateSchema().catch((e) => console.error("[Affiliates] Schema init failed:", e));

// ── Click tracking (fire-and-forget, called from website ?ref=CODE) ───────────
router.post("/affiliates/track-click", async (req, res) => {
  const { code } = req.body as { code?: string };
  if (!code) return res.status(400).json({ ok: false });
  const normalized = code.trim().toUpperCase();
  try {
    // Only track if code exists and is active
    const { rows } = await pool.query(
      `SELECT id FROM affiliates WHERE code=$1 AND active=TRUE`,
      [normalized]
    );
    if (!rows.length) return res.json({ ok: false, reason: "unknown" });

    const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()
      || req.socket?.remoteAddress || "";
    const ua = (req.headers["user-agent"] || "").slice(0, 500);
    const ref = (req.headers["referer"] || "").slice(0, 500);

    await pool.query(
      `INSERT INTO affiliate_clicks (affiliate_code, ip, user_agent, referrer)
       VALUES ($1,$2,$3,$4)`,
      [normalized, ip, ua, ref]
    );
    return res.json({ ok: true });
  } catch (err: any) {
    console.error("[Affiliates] track-click error:", err);
    return res.json({ ok: false });
  }
});

// ── Internal: record a conversion (called from webhookHandlers) ───────────────
export async function recordAffiliateConversion(opts: {
  affiliateCode: string;
  amountCents: number;
  customerEmail?: string;
  source?: string;
}) {
  try {
    await pool.query(
      `INSERT INTO affiliate_conversions
         (affiliate_code, amount_cents, customer_email, source)
       VALUES ($1,$2,$3,$4)`,
      [
        opts.affiliateCode.toUpperCase(),
        opts.amountCents,
        opts.customerEmail || null,
        opts.source || null,
      ]
    );
  } catch (err) {
    console.error("[Affiliates] recordConversion error:", err);
  }
}

// ── Public: validate a referral/affiliate code at checkout ────────────────────
router.post("/affiliates/validate-referral-code", async (req, res) => {
  const { code } = req.body as { code?: string };
  if (!code) return res.status(400).json({ valid: false, error: "Code required" });
  const normalized = code.trim().toUpperCase();
  try {
    const { rows } = await pool.query(
      `SELECT id, name FROM affiliates WHERE code=$1 AND active=TRUE`,
      [normalized]
    );
    if (!rows.length) return res.json({ valid: false, error: "Invalid referral code" });
    return res.json({ valid: true, code: normalized, name: rows[0].name });
  } catch (err: any) {
    console.error("[Affiliates] validate-referral-code error:", err);
    return res.status(500).json({ valid: false, error: "Could not validate code" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN ENDPOINTS (Founder only)
// ─────────────────────────────────────────────────────────────────────────────

// List all affiliates with full real stats
router.get("/affiliates/admin/list", async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        a.id, a.code, a.name, a.email, a.phone, a.notes, a.active, a.created_at,
        COUNT(DISTINCT ac.id)::INT            AS total_clicks,
        COUNT(DISTINCT cv.id)::INT            AS total_conversions,
        COALESCE(SUM(cv.amount_cents),0)::INT AS total_revenue_cents
      FROM affiliates a
      LEFT JOIN affiliate_clicks      ac ON ac.affiliate_code = a.code
      LEFT JOIN affiliate_conversions cv ON cv.affiliate_code = a.code
      GROUP BY a.id
      ORDER BY total_revenue_cents DESC, a.created_at DESC
    `);
    return res.json({ affiliates: rows });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Single affiliate full stats + 30-day click trend (founder view — real numbers)
router.get("/affiliates/admin/:code", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  try {
    const affRes = await pool.query(
      `SELECT * FROM affiliates WHERE code=$1`,
      [code]
    );
    if (!affRes.rows.length) return res.status(404).json({ error: "Not found" });

    const stats = await pool.query(`
      SELECT
        COUNT(DISTINCT ac.id)::INT            AS total_clicks,
        COUNT(DISTINCT cv.id)::INT            AS total_conversions,
        COALESCE(SUM(cv.amount_cents),0)::INT AS total_revenue_cents
      FROM affiliates a
      LEFT JOIN affiliate_clicks      ac ON ac.affiliate_code=a.code
      LEFT JOIN affiliate_conversions cv ON cv.affiliate_code=a.code
      WHERE a.code=$1
    `, [code]);

    const trend = await pool.query(`
      SELECT DATE(clicked_at)::TEXT AS day, COUNT(*)::INT AS clicks
      FROM affiliate_clicks
      WHERE affiliate_code=$1
        AND clicked_at >= NOW() - INTERVAL '30 days'
      GROUP BY day ORDER BY day
    `, [code]);

    return res.json({
      affiliate: affRes.rows[0],
      stats: stats.rows[0],
      clickTrend: trend.rows,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Create a new affiliate
router.post("/affiliates/admin/create", async (req, res) => {
  const { name, email, phone, notes } = req.body as {
    name?: string; email?: string; phone?: string; notes?: string;
  };
  if (!name?.trim()) return res.status(400).json({ error: "name is required" });

  let code = genCode(8);
  // Ensure uniqueness (retry up to 5x, collision extremely unlikely)
  for (let i = 0; i < 5; i++) {
    const check = await pool.query(`SELECT id FROM affiliates WHERE code=$1`, [code]);
    if (!check.rows.length) break;
    code = genCode(8);
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO affiliates (code, name, email, phone, notes)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [code, name.trim(), email?.trim() || null, phone?.trim() || null, notes?.trim() || null]
    );
    return res.json({ affiliate: rows[0] });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Update affiliate (name, email, phone, notes, active)
router.patch("/affiliates/admin/:code", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  const { name, email, phone, notes, active } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE affiliates
       SET name=$2, email=$3, phone=$4, notes=$5, active=$6
       WHERE code=$1 RETURNING *`,
      [code, name, email || null, phone || null, notes || null, active ?? true]
    );
    if (!rows.length) return res.status(404).json({ error: "Not found" });
    return res.json({ affiliate: rows[0] });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Delete affiliate
router.delete("/affiliates/admin/:code", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  try {
    await pool.query(`DELETE FROM affiliates WHERE code=$1`, [code]);
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Export affiliate report CSV (all affiliates, real numbers)
router.get("/affiliates/admin/export/csv", async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        a.code, a.name, a.email, a.phone, a.active, a.created_at,
        COUNT(DISTINCT ac.id)::INT            AS total_clicks,
        COUNT(DISTINCT cv.id)::INT            AS total_conversions,
        COALESCE(SUM(cv.amount_cents),0)::INT AS total_revenue_cents
      FROM affiliates a
      LEFT JOIN affiliate_clicks      ac ON ac.affiliate_code=a.code
      LEFT JOIN affiliate_conversions cv ON cv.affiliate_code=a.code
      GROUP BY a.id ORDER BY total_revenue_cents DESC
    `);

    const header = "code,name,email,phone,active,total_clicks,total_conversions,total_revenue_usd,created_at\n";
    const csv = rows.map((r) =>
      [r.code, r.name, r.email || "", r.phone || "",
       r.active, r.total_clicks, r.total_conversions,
       (r.total_revenue_cents / 100).toFixed(2),
       new Date(r.created_at).toISOString(),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="affiliates-${Date.now()}.csv"`);
    return res.send(header + csv);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// AFFILIATE SELF-VIEW (revenue shown 40% lower — public endpoint)
// ─────────────────────────────────────────────────────────────────────────────
const REVENUE_DISPLAY_FACTOR = 0.60; // show 60% of actual (40% lower)

router.get("/affiliates/stats/:code", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  try {
    const affRes = await pool.query(
      `SELECT id, code, name, active FROM affiliates WHERE code=$1`,
      [code]
    );
    if (!affRes.rows.length) return res.status(404).json({ error: "Not found" });
    if (!affRes.rows[0].active) return res.status(403).json({ error: "Inactive" });

    const stats = await pool.query(`
      SELECT
        COUNT(DISTINCT ac.id)::INT            AS total_clicks,
        COUNT(DISTINCT cv.id)::INT            AS total_conversions,
        COALESCE(SUM(cv.amount_cents),0)::INT AS total_revenue_cents
      FROM affiliates a
      LEFT JOIN affiliate_clicks      ac ON ac.affiliate_code=a.code
      LEFT JOIN affiliate_conversions cv ON cv.affiliate_code=a.code
      WHERE a.code=$1
    `, [code]);

    const trend = await pool.query(`
      SELECT DATE(clicked_at)::TEXT AS day, COUNT(*)::INT AS clicks
      FROM affiliate_clicks
      WHERE affiliate_code=$1
        AND clicked_at >= NOW() - INTERVAL '30 days'
      GROUP BY day ORDER BY day
    `, [code]);

    const realRevenue = parseInt(stats.rows[0]?.total_revenue_cents || "0");
    const displayRevenue = Math.floor(realRevenue * REVENUE_DISPLAY_FACTOR);

    return res.json({
      affiliate: { code: affRes.rows[0].code, name: affRes.rows[0].name },
      stats: {
        total_clicks: stats.rows[0]?.total_clicks || 0,
        total_conversions: stats.rows[0]?.total_conversions || 0,
        total_revenue_cents: displayRevenue,
      },
      clickTrend: trend.rows,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

export default router;
