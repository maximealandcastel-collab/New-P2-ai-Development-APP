import { Router, type Request, type Response } from "express";
import pool from "../lib/db";

const router = Router();

router.get("/config", (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payment provider is being reconfigured." });
});

// Resolve plan amount in cents
function planAmountCents(plan: string): number {
  if (plan === "premium") return 5700;
  return 777; // default: basic
}

function planDescription(plan: string): string {
  if (plan === "premium") return "P2P FitTech AI — Premium Plan ($57 / 6 months)";
  return "P2P FitTech AI — Basic Plan ($7.77 / 2 months)";
}

router.post("/setup-intent", (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payment provider is being reconfigured." });
});

// Ensure p2p_waitlist and p2p_charge_log tables exist
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_waitlist (
      id SERIAL PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      goal TEXT,
      card_last_four TEXT,
      card_expiry_month TEXT,
      card_expiry_year TEXT,
      name_on_card TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS p2p_charge_log (
      id SERIAL PRIMARY KEY,
      waitlist_id INTEGER REFERENCES p2p_waitlist(id),
      email TEXT NOT NULL,
      name TEXT,
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL,
      payment_intent_id TEXT,
      error_message TEXT,
      charged_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )
  `);
}
ensureTable().catch(console.error);

// POST /api/p2p/waitlist
// Stores a lead for later Clover checkout.
router.post("/waitlist", async (req: Request, res: Response) => {
  try {
    const {
      firstName, lastName, email, phone, goal, plan,
      // Legacy payment fields may still be sent by old clients, but are ignored.
    } = req.body;

    const selectedPlan = (plan === "premium" || plan === "basic") ? plan : "basic";
    const amountCents = planAmountCents(selectedPlan);
    const description = planDescription(selectedPlan);

    if (!firstName || !email) {
      res.status(400).json({ error: "firstName and email are required" });
      return;
    }

    const cardLastFour: string | null = null;
    const cardExpiryMonth: string | null = null;
    const cardExpiryYear: string | null = null;
    const nameOnCard: string | null = null;

    // Upsert into p2p_waitlist table
    const result = await pool.query(`
      INSERT INTO p2p_waitlist
        (first_name, last_name, email, phone, goal, card_last_four, card_expiry_month, card_expiry_year, name_on_card)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      ON CONFLICT (email) DO UPDATE SET
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        phone = COALESCE(EXCLUDED.phone, p2p_waitlist.phone),
        goal = COALESCE(EXCLUDED.goal, p2p_waitlist.goal),
        card_last_four = COALESCE(EXCLUDED.card_last_four, p2p_waitlist.card_last_four),
        card_expiry_month = COALESCE(EXCLUDED.card_expiry_month, p2p_waitlist.card_expiry_month),
        card_expiry_year = COALESCE(EXCLUDED.card_expiry_year, p2p_waitlist.card_expiry_year),
        name_on_card = COALESCE(EXCLUDED.name_on_card, p2p_waitlist.name_on_card)
      RETURNING *
    `, [
      firstName,
      lastName || null,
      email,
      phone || null,
      goal || null,
      cardLastFour,
      cardExpiryMonth,
      cardExpiryYear,
      nameOnCard,
    ]);

    const waitlistId = result.rows[0].id;

    res.json({ success: true, id: waitlistId, chargeStatus: "pending_clover_checkout" });
  } catch (err: any) {
    console.error("p2p waitlist error:", err);
    res.status(500).json({ error: "Failed to save signup" });
  }
});

// GET /api/p2p/waitlist — Admin: view all signups
router.get("/waitlist", async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT id, first_name, last_name, email, phone, goal,
             card_last_four, card_expiry_month, card_expiry_year,
             name_on_card, created_at
      FROM p2p_waitlist
      ORDER BY created_at DESC
    `);
    res.json({ signups: result.rows, total: result.rowCount });
  } catch (err) {
    console.error("p2p waitlist list error:", err);
    res.status(500).json({ error: "Failed to fetch signups" });
  }
});

// POST /api/p2p/charge — Admin: charge all (or specific) waitlist entries
// Body: { amount_cents?: number, email?: string } — defaults to 777 (Basic plan); email optional to target one person
// Returns: { charged, skipped_no_method, failed, results[] }
router.post("/charge", async (req: Request, res: Response) => {
  res.status(503).json({ error: "Use the Clover checkout flow to charge a customer." });
});

// GET /api/p2p/charge-log — Admin: view all charge history
router.get("/charge-log", async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT id, waitlist_id, email, name, amount_cents, status, payment_intent_id, error_message, charged_at
      FROM p2p_charge_log
      ORDER BY charged_at DESC
      LIMIT 200
    `);
    res.json({ logs: result.rows, total: result.rowCount });
  } catch (err) {
    console.error("charge log error:", err);
    res.status(500).json({ error: "Failed to fetch charge log" });
  }
});

export default router;
