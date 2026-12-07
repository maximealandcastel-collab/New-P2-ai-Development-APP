import { Router, type Request, type Response } from "express";
import pool from "../lib/db";

const router = Router();

const BASE_URL = process.env.REPLIT_DOMAINS
  ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
  : "http://localhost:8080";

const WEBSITE_URL = `${BASE_URL}/p2p-website`;

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS free_trials (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      name TEXT,
      stripe_customer_id TEXT,
      stripe_checkout_session_id TEXT,
      stripe_setup_intent_id TEXT,
      stripe_payment_method_id TEXT,
      trial_ends_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      charged_at TIMESTAMPTZ,
      access_code TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}
ensureTable().catch(console.error);

// ── POST /api/free-trial/start ────────────────────────────────────────────────
router.post("/start", async (req: Request, res: Response) => {
  const { email, name } = req.body;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Valid email required" });
    return;
  }
  try {
    const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO free_trials (email, name, trial_ends_at, status)
       VALUES ($1, $2, $3, 'pending')
       ON CONFLICT DO NOTHING`,
      [email.toLowerCase().trim(), name?.trim() || null, trialEndsAt]
    );
    await pool.query(
      `INSERT INTO email_subscribers (email, name, source)
       VALUES ($1, $2, 'free_trial_banner')
       ON CONFLICT (email) DO NOTHING`,
      [email.toLowerCase().trim(), name?.trim() || null]
    ).catch(() => {});
    res.json({ success: true, message: "Free trial registered. We will reach out with access details." });
  } catch (err: any) {
    console.error("[FreeTrial] start error:", err);
    res.status(500).json({ error: err?.message || "Failed to start trial" });
  }
});

router.post("/process-due", (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payment processing is handled through Clover checkout." });
});

export default router;
