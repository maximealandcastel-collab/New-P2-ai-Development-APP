import { Router } from "express";
import pool from "../lib/db";
import { sendFounderPurchaseNotification } from "../emailService";

const router = Router();

const BASE_URL = process.env.REPLIT_DOMAINS
  ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
  : "http://localhost:8080";
const WEBSITE_URL = `${BASE_URL}/p2p-website`;

const UNAMBIGUOUS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function genP2PWCode(): string {
  const seg = (len: number) =>
    Array.from({ length: len }, () => UNAMBIGUOUS[Math.floor(Math.random() * UNAMBIGUOUS.length)]).join("");
  return `P2PW-${seg(6)}-${seg(6)}`;
}

async function seedWebsiteCodes(count: number) {
  const BATCH = 500;
  let inserted = 0;
  const seen = new Set<string>();

  while (inserted < count) {
    const codes: string[] = [];
    while (codes.length < BATCH && inserted + codes.length < count) {
      const c = genP2PWCode();
      if (!seen.has(c)) { seen.add(c); codes.push(c); }
    }
    const vals = codes.map((_, i) => `($${i + 1},'website',1999,2,'WEB_BATCH_001','active')`).join(",");
    await pool.query(
      `INSERT INTO website_promo_codes (code,type,price_cents,access_months,batch_id,status)
       VALUES ${vals} ON CONFLICT (code) DO NOTHING`,
      codes
    );
    inserted += codes.length;
  }
}

async function initPromoSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS website_promo_codes (
      id                   SERIAL PRIMARY KEY,
      code                 TEXT UNIQUE NOT NULL,
      type                 TEXT NOT NULL DEFAULT 'website',
      price_cents          INTEGER NOT NULL DEFAULT 1999,
      access_months        INTEGER NOT NULL DEFAULT 2,
      batch_id             TEXT NOT NULL DEFAULT 'WEB_BATCH_001',
      status               TEXT NOT NULL DEFAULT 'active',
      redeemed_by_email    TEXT,
      redeemed_by_name     TEXT,
      redeemed_at          TIMESTAMPTZ,
      stripe_session_id    TEXT,
      stripe_transaction_id TEXT,
      created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_wpc_code   ON website_promo_codes(code);
    CREATE INDEX IF NOT EXISTS idx_wpc_status ON website_promo_codes(status);
    CREATE INDEX IF NOT EXISTS idx_wpc_batch  ON website_promo_codes(batch_id);
    CREATE INDEX IF NOT EXISTS idx_wpc_email  ON website_promo_codes(redeemed_by_email);
  `);

  const { rows } = await pool.query(`SELECT COUNT(*) FROM website_promo_codes`);
  if (parseInt(rows[0].count) === 0) {
    console.log("[PromoCode] Seeding 30,000 P2PW codes …");
    await seedWebsiteCodes(30000);
    console.log("[PromoCode] Seeding complete ✅");
  }
}

initPromoSchema().catch((err) =>
  console.error("[PromoCode] Schema init failed:", err)
);

// ── Validate a P2PW code (no side effects) ───────────────────────────────────
router.post("/promo/validate-code", async (req, res) => {
  const { code } = req.body as { code?: string };
  if (!code) return res.status(400).json({ valid: false, error: "code is required" });

  const normalized = code.trim().toUpperCase();

  try {
    const { rows } = await pool.query(
      `SELECT id, type, price_cents, access_months, batch_id, status
       FROM website_promo_codes WHERE code = $1`,
      [normalized]
    );

    if (rows.length === 0) return res.json({ valid: false, error: "Code not found" });
    const row = rows[0];

    if (row.type !== "website") return res.json({ valid: false, error: "Invalid code type" });
    if (row.status === "redeemed") return res.json({ valid: false, error: "Code already used" });
    if (row.status === "disabled") return res.json({ valid: false, error: "Code is disabled" });
    if (row.status === "expired")  return res.json({ valid: false, error: "Code has expired" });
    if (row.status !== "active")   return res.json({ valid: false, error: "Code is not active" });

    return res.json({
      valid: true,
      code: normalized,
      type: row.type,
      priceCents: row.price_cents,
      accessMonths: row.access_months,
      batchId: row.batch_id,
    });
  } catch (err: any) {
    console.error("[PromoCode] validate error:", err);
    return res.status(500).json({ valid: false, error: "Server error. Please try again." });
  }
});

router.post("/promo/checkout", (_req, res) => {
  res.status(503).json({ error: "Checkout is temporarily unavailable. Payment provider is being reconfigured." });
});

router.get("/promo/verify-session", (_req, res) => {
  res.status(503).json({ paid: false, error: "Payment verification is temporarily unavailable." });
});

// ── ADMIN ENDPOINTS ───────────────────────────────────────────────────────────

// List / search / filter codes
router.get("/promo/admin/codes", async (req, res) => {
  const {
    search = "",
    status = "all",
    batch = "all",
    page = "1",
    limit = "50",
  } = req.query as Record<string, string>;

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    params.push(`%${search.toUpperCase()}%`);
    conditions.push(`(UPPER(code) LIKE $${params.length} OR UPPER(redeemed_by_email) LIKE $${params.length})`);
  }
  if (status !== "all") {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (batch !== "all") {
    params.push(batch);
    conditions.push(`batch_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM website_promo_codes ${where}`,
      params
    );
    const total = parseInt(countRes.rows[0].count);

    params.push(parseInt(limit), offset);
    const dataRes = await pool.query(
      `SELECT id, code, type, price_cents, access_months, batch_id, status,
              redeemed_by_email, redeemed_by_name, redeemed_at,
              created_at
       FROM website_promo_codes ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const stats = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status='active')   AS active,
        COUNT(*) FILTER (WHERE status='redeemed') AS redeemed,
        COUNT(*) FILTER (WHERE status='disabled') AS disabled,
        COUNT(*) FILTER (WHERE status='expired')  AS expired,
        COUNT(*)                                  AS total
      FROM website_promo_codes
    `);

    return res.json({
      codes: dataRes.rows,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      stats: stats.rows[0],
    });
  } catch (err: any) {
    console.error("[PromoCode] admin/codes error:", err);
    return res.status(500).json({ error: err?.message });
  }
});

// Get all batch IDs
router.get("/promo/admin/batches", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT batch_id FROM website_promo_codes ORDER BY batch_id`
    );
    return res.json({ batches: rows.map((r) => r.batch_id) });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Disable a code
router.patch("/promo/admin/codes/:code/disable", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  if (!code) return res.status(400).json({ error: "code is required" });

  try {
    const { rowCount } = await pool.query(
      `UPDATE website_promo_codes
       SET status='disabled', updated_at=NOW()
       WHERE code=$1 AND status='active'`,
      [code]
    );
    if (!rowCount) return res.status(404).json({ error: "Code not found or not active" });
    return res.json({ success: true, code });
  } catch (err: any) {
    console.error("[PromoCode] disable error:", err);
    return res.status(500).json({ error: err?.message });
  }
});

// Re-enable a disabled code
router.patch("/promo/admin/codes/:code/enable", async (req, res) => {
  const code = req.params.code?.toUpperCase();
  try {
    const { rowCount } = await pool.query(
      `UPDATE website_promo_codes
       SET status='active', updated_at=NOW()
       WHERE code=$1 AND status='disabled'`,
      [code]
    );
    if (!rowCount) return res.status(404).json({ error: "Code not found or not disabled" });
    return res.json({ success: true, code });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Add a new batch of codes
router.post("/promo/admin/batch", async (req, res) => {
  const { batchId, quantity = 1000 } = req.body as { batchId?: string; quantity?: number };
  if (!batchId) return res.status(400).json({ error: "batchId is required" });
  if (quantity < 1 || quantity > 50000) return res.status(400).json({ error: "quantity must be 1–50000" });

  const BATCH = 500;
  let inserted = 0;
  const seen = new Set<string>();

  try {
    while (inserted < quantity) {
      const codes: string[] = [];
      while (codes.length < BATCH && inserted + codes.length < quantity) {
        const c = genP2PWCode();
        if (!seen.has(c)) { seen.add(c); codes.push(c); }
      }
      const vals = codes.map((_, i) => `($${i + 1},'website',1999,2,$${codes.length + 1},'active')`).join(",");
      const result = await pool.query(
        `INSERT INTO website_promo_codes (code,type,price_cents,access_months,batch_id,status)
         VALUES ${vals} ON CONFLICT (code) DO NOTHING`,
        [...codes, batchId]
      );
      inserted += result.rowCount ?? codes.length;
    }
    return res.json({ success: true, batchId, inserted });
  } catch (err: any) {
    console.error("[PromoCode] batch insert error:", err);
    return res.status(500).json({ error: err?.message });
  }
});

// Export redemption report as CSV
router.get("/promo/admin/export", async (req, res) => {
  const { status = "all", batch = "all" } = req.query as Record<string, string>;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status !== "all") { params.push(status); conditions.push(`status=$${params.length}`); }
  if (batch !== "all")  { params.push(batch);  conditions.push(`batch_id=$${params.length}`); }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const { rows } = await pool.query(
      `SELECT code, type, price_cents, access_months, batch_id, status,
              redeemed_by_email, redeemed_by_name, redeemed_at, created_at
       FROM website_promo_codes ${where} ORDER BY created_at DESC`,
      params
    );

    const header = "code,type,price_cents,access_months,batch_id,status,redeemed_by_email,redeemed_by_name,redeemed_at,created_at\n";
    const csv = rows.map((r) =>
      [r.code, r.type, r.price_cents, r.access_months, r.batch_id, r.status,
       r.redeemed_by_email || "", r.redeemed_by_name || "",
       r.redeemed_at ? new Date(r.redeemed_at).toISOString() : "",
       new Date(r.created_at).toISOString(),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="p2pw-codes-${Date.now()}.csv"`);
    return res.send(header + csv);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

export default router;
