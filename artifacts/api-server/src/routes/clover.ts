import { randomUUID } from "crypto";
import { Router, type Request, type Response } from "express";
import pool from "../lib/db";
import { sendTrialPromoEmail } from "../emailService";

const router = Router();

const CLOVER_API_KEY       = process.env.CLOVER_API_KEY       || "";
const CLOVER_MERCHANT_ID   = process.env.CLOVER_MERCHANT_ID   || "";
const CLOVER_PUBLISHABLE_KEY = process.env.CLOVER_PUBLISHABLE_KEY || "";

// Switch CLOVER_ENV=sandbox for test mode
const CLOVER_BASE =
  process.env.CLOVER_ENV === "sandbox"
    ? "https://scl-sandbox.dev.clover.com"
    : "https://scl.clover.com";

// ── Plan catalog ───────────────────────────────────────────────────────────────
const PLANS: Record<string, { amount: number; label: string }> = {
  trial_access:  { amount: 499,   label: "P2P FitTech AI — 7-Day Trial Access"       },
  three_months:  { amount: 1999,  label: "P2P FitTech AI — 3-Month Access"            },
  annual:        { amount: 12000, label: "P2P FitTech AI — Annual Founding Member"    },
  affiliate:     { amount: 1000,  label: "P2P FitTech AI — Affiliate 6-Month Access"  },
  enterprise_core:  { amount: 4999,  label: "P2P FitTech AI — Enterprise Starter Monthly" },
  enterprise_elite: { amount: 30599, label: "P2P FitTech AI — Enterprise Pro Monthly"     },
};

// ── Ensure DB table ────────────────────────────────────────────────────────────
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS clover_orders (
      id                SERIAL PRIMARY KEY,
      email             TEXT NOT NULL,
      name              TEXT,
      plan              TEXT NOT NULL,
      amount_cents      INTEGER NOT NULL,
      clover_charge_id  TEXT,
      clover_customer_id TEXT,
      status            TEXT NOT NULL DEFAULT 'pending',
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}
ensureTable().catch(console.error);

// ── GET /api/clover/config — public keys for the iframe ───────────────────────
router.get("/config", (_req: Request, res: Response) => {
  res.json({
    publishableKey: CLOVER_PUBLISHABLE_KEY,
    merchantId:     CLOVER_MERCHANT_ID,
    // "sandbox" | "production" — tells the frontend which SDK URL to load
    env: process.env.CLOVER_ENV === "sandbox" ? "sandbox" : "production",
  });
});

// ── POST /api/clover/checkout ─────────────────────────────────────────────────
router.post("/checkout", async (req: Request, res: Response) => {
  const { token, plan, email, name, phone } = req.body as {
    token?: string; plan?: string; email?: string; name?: string; phone?: string;
  };

  if (!token)                      { res.status(400).json({ error: "Card token required" }); return; }
  if (!plan || !PLANS[plan])       { res.status(400).json({ error: "Invalid plan" });         return; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Valid email required" }); return;
  }

  const { amount, label } = PLANS[plan];
  const cleanEmail = email.toLowerCase().trim();
  const cleanName  = name?.trim() || null;

  try {
    // 1. Charge the card directly with the token (tokens are single-use — do NOT
    //    pass them to /v1/customers first or the charge will fail)
    const chargeRes = await fetch(`${CLOVER_BASE}/v1/charges`, {
      method:  "POST",
      headers: { Authorization: `Bearer ${CLOVER_API_KEY}`, "Content-Type": "application/json" },
      body:    JSON.stringify({
        amount,
        currency:      "usd",
        source:        token,
        description:   label,
        receipt_email: cleanEmail,
        captured:      true,
      }),
    });
    const chargeBody = await chargeRes.text();
    let charge: any;
    try { charge = JSON.parse(chargeBody); } catch { throw new Error(`Clover returned unexpected response: ${chargeBody.slice(0, 200)}`); }
    if (charge.error) throw new Error(charge.error.message || "Payment declined");
    if (!charge.paid)  throw new Error("Payment was not completed. Please try again.");

    // 2. Best-effort: create a Clover customer record using the charge's card source
    //    (the original token is consumed; use the card ID returned on the charge)
    let customerId: string | null = null;
    try {
      const cardSourceId = charge.source?.id ?? null;
      if (cardSourceId) {
        const custRes = await fetch(`${CLOVER_BASE}/v1/customers`, {
          method:  "POST",
          headers: { Authorization: `Bearer ${CLOVER_API_KEY}`, "Content-Type": "application/json" },
          body:    JSON.stringify({ email: cleanEmail, name: cleanName || cleanEmail, source: cardSourceId }),
        });
        const customer = await custRes.json() as any;
        if (!customer.error) customerId = customer.id ?? null;
      }
    } catch { /* non-fatal */ }

    // 3. Record in clover_orders
    await pool.query(
      `INSERT INTO clover_orders
         (email, name, plan, amount_cents, clover_charge_id, clover_customer_id, status)
       VALUES ($1,$2,$3,$4,$5,$6,'paid')`,
      [cleanEmail, cleanName, plan, amount, charge.id, customerId],
    );

    const isEnterprisePlan = plan === "enterprise_core" || plan === "enterprise_elite";

    // 4. Consumer plans grant app access. Enterprise purchases continue into
    //    the Gym claim and ownership-verification flow instead.
    if (!isEnterprisePlan) {
      const accessToken  = randomUUID();
      const trialEndsAt  =
        plan === "trial_access"
          ? new Date(Date.now() + 7   * 24 * 60 * 60 * 1000)
          : plan === "three_months"
          ? new Date(Date.now() + 90  * 24 * 60 * 60 * 1000)
          : plan === "affiliate"
          ? new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

      await pool.query(`ALTER TABLE trial_access ADD COLUMN IF NOT EXISTS promo_code TEXT`).catch(() => {});
      await pool.query(
        `INSERT INTO trial_access (email, name, token, status, trial_starts_at, trial_ends_at)
         VALUES ($1,$2,$3,'active',NOW(),$4)
         ON CONFLICT (email) DO UPDATE
           SET token           = EXCLUDED.token,
               name            = COALESCE(EXCLUDED.name, trial_access.name),
               status          = 'active',
               chat_used       = FALSE,
               trial_starts_at = NOW(),
               trial_ends_at   = EXCLUDED.trial_ends_at`,
        [cleanEmail, cleanName, accessToken, trialEndsAt],
      );
    }

    // 5. Track in email_subscribers
    await pool.query(
      `INSERT INTO email_subscribers (email, name, source)
       VALUES ($1,$2,'clover_checkout') ON CONFLICT (email) DO NOTHING`,
      [cleanEmail, cleanName],
    ).catch(() => {});

    // 6. Track analytics
    await pool.query(
      `INSERT INTO analytics_events (event_type, email, plan, page, meta)
       VALUES ('clover_payment','${cleanEmail}','${plan}','/enroll','{"chargeId":"${charge.id}"}')`,
    ).catch(() => {});

    // 7. Consumer purchases receive an app promo code. Enterprise purchases
    //    proceed through Gym ownership verification instead.
    const PLAN_PROMO: Record<string, { durationDays: number; priceCents: number; label: string; durationLabel: string }> = {
      trial_access: { durationDays: 7,   priceCents: 499,   label: "7-Day App Trial",    durationLabel: "7-day"   },
      three_months: { durationDays: 90,  priceCents: 1999,  label: "3-Month App Access", durationLabel: "3-month" },
      annual:       { durationDays: 365, priceCents: 12000, label: "Annual App Access",  durationLabel: "1-year"  },
      affiliate:    { durationDays: 180, priceCents: 1000,  label: "Affiliate App Access", durationLabel: "6-month" },
    };
    const promoPlan = PLAN_PROMO[plan] ?? PLAN_PROMO["trial_access"];

    let promoCode: string | null = null;
    if (!isEnterprisePlan) try {
      // Prefer explicit env var; localhost is the managed local workflow target.
      const appBackendUrl = process.env.APP_BACKEND_URL || "http://localhost:3000";
      const adminKey =
        process.env.APP_BACKEND_SHARED_SECRET ||
        process.env.SESSION_SECRET ||
        process.env.ADMIN_BYPASS_CODE;
      if (!adminKey) throw new Error("APP_BACKEND_SHARED_SECRET or SESSION_SECRET is required");
      const promoRes = await fetch(`${appBackendUrl}/api/v1/promo/issue-web-purchase`, {
        method: "POST",
        headers: { "x-admin-key": adminKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePurchaseId: charge.id,
          plan,
          amountCents: amount,
        }),
      });
      if (promoRes.ok) {
        const promoData = await promoRes.json() as { success: boolean; code: string; durationLabel?: string };
        if (promoData.success) {
          promoCode = promoData.code;
          // Store promo code in trial_access so mobile app can auto-claim on login
          await pool.query(
            `UPDATE trial_access SET promo_code = $1 WHERE email = $2`,
            [promoCode, cleanEmail],
          ).catch(() => {});
          await sendTrialPromoEmail({
            email:         cleanEmail,
            name:          cleanName || cleanEmail.split("@")[0],
            code:          promoCode,
            durationLabel: promoPlan.durationLabel,
          });
        }
      }
    } catch (err) {
      console.error("[Clover] promo generation error (non-fatal):", err);
    }

    res.json({
      success: true,
      chargeId: charge.id,
      promoCode,
      durationLabel: promoCode ? (PLAN_PROMO[plan]?.durationLabel ?? null) : null,
    });

  } catch (err: any) {
    console.error("[Clover] checkout error:", err);
    res.status(500).json({ error: err?.message || "Payment failed. Please try again." });
  }
});

// ── GET /api/clover/web-access/:email — mobile backend internal check ─────────
// Returns whether an email has a valid web purchase, and the promo code to auto-claim.
// Protected by x-admin-key header (same key as mobile backend admin routes).
router.get("/web-access/:email", async (req: Request, res: Response) => {
  const adminKey = req.headers["x-admin-key"] as string | undefined;
  const expectedKey = process.env.ADMIN_BYPASS_CODE || "2931";
  if (adminKey !== expectedKey) {
    res.status(401).json({ error: "Unauthorized" }); return;
  }

  const email = decodeURIComponent(String(req.params.email)).toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Invalid email" }); return;
  }

  try {
    // Ensure promo_code column exists before querying
    await pool.query(`ALTER TABLE trial_access ADD COLUMN IF NOT EXISTS promo_code TEXT`).catch(() => {});

    const result = await pool.query(
      `SELECT email, name, status, trial_ends_at, promo_code FROM trial_access WHERE email = $1`,
      [email],
    );

    if (result.rows.length === 0) {
      res.json({ hasAccess: false }); return;
    }

    const row = result.rows[0];
    const now = new Date();
    const expiresAt = row.trial_ends_at ? new Date(row.trial_ends_at) : null;
    const hasAccess = row.status === "active" && (!expiresAt || expiresAt > now);

    res.json({
      hasAccess,
      promoCode: row.promo_code ?? null,
      expiresAt: expiresAt?.toISOString() ?? null,
    });
  } catch (err: any) {
    console.error("[Clover] web-access check error:", err);
    res.status(500).json({ error: err?.message || "Internal error" });
  }
});

export default router;
