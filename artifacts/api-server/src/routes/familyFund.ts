import { Router } from "express";
import pool from "../lib/db";

const router = Router();

const BASE_URL = process.env.REPLIT_DOMAINS
  ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
  : "http://localhost:8080";

const CG_URL = `${BASE_URL}/castel-garden-app`;

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS family_fund_transactions (
      id SERIAL PRIMARY KEY,
      type VARCHAR(20) NOT NULL,
      amount NUMERIC(12, 2) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      member_name TEXT NOT NULL,
      note TEXT,
      stripe_session_id TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS family_fund_bank_accounts (
      id SERIAL PRIMARY KEY,
      member_name TEXT NOT NULL UNIQUE,
      bank_name TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      routing_number TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_type VARCHAR(20) NOT NULL DEFAULT 'checking',
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )
  `);
}

ensureTable().catch((e) => console.error("[FamilyFund] Table init error:", e.message));

// GET /family-fund/balance
router.get("/family-fund/balance", async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'deposit'    AND status = 'completed' THEN amount ELSE 0 END), 0) AS total_deposited,
        COALESCE(SUM(CASE WHEN type = 'withdrawal' AND status = 'completed' THEN amount ELSE 0 END), 0) AS total_withdrawn,
        COALESCE(SUM(CASE WHEN type = 'withdrawal' AND status = 'pending'   THEN amount ELSE 0 END), 0) AS pending_withdrawals,
        COUNT(*) AS transaction_count
      FROM family_fund_transactions
    `);
    const r = rows[0];
    const balance = parseFloat(r.total_deposited) - parseFloat(r.total_withdrawn);
    res.json({
      balance,
      total_deposited: parseFloat(r.total_deposited),
      total_withdrawn: parseFloat(r.total_withdrawn),
      pending_withdrawals: parseFloat(r.pending_withdrawals),
      transaction_count: parseInt(r.transaction_count),
    });
  } catch (err: any) {
    console.error("[FamilyFund] balance error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /family-fund/transactions
router.get("/family-fund/transactions", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, type, amount::float, status, member_name, note, created_at, updated_at
       FROM family_fund_transactions ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err: any) {
    console.error("[FamilyFund] transactions error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post("/family-fund/deposit", (_req, res) => {
  res.status(503).json({ error: "Online deposits are temporarily unavailable. Payment provider is being reconfigured." });
});

// POST /family-fund/withdraw — queue a withdrawal request
router.post("/family-fund/withdraw", async (req, res) => {
  try {
    const { amount, member_name, note } = req.body as {
      amount: number;
      member_name: string;
      note?: string;
    };
    if (!amount || amount <= 0) return res.status(400).json({ error: "amount must be positive" });
    if (!member_name) return res.status(400).json({ error: "member_name is required" });

    const { rows } = await pool.query(
      `INSERT INTO family_fund_transactions (type, amount, status, member_name, note)
       VALUES ('withdrawal', $1, 'pending', $2, $3)
       RETURNING id, type, amount::float, status, member_name, note, created_at, updated_at`,
      [amount, member_name, note || null]
    );

    console.log(`[FamilyFund] Withdrawal requested — txn #${rows[0].id}, amount: $${amount}, member: ${member_name}`);
    res.json(rows[0]);
  } catch (err: any) {
    console.error("[FamilyFund] withdraw error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /family-fund/withdrawals/:id/approve
router.patch("/family-fund/withdrawals/:id/approve", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    const { rows } = await pool.query(
      `UPDATE family_fund_transactions
       SET status = 'completed', updated_at = NOW()
       WHERE id = $1 AND type = 'withdrawal' AND status = 'pending'
       RETURNING id, type, amount::float, status, member_name, note, created_at, updated_at`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pending withdrawal not found" });
    }

    console.log(`[FamilyFund] Withdrawal #${id} approved`);
    res.json(rows[0]);
  } catch (err: any) {
    console.error("[FamilyFund] approve error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /family-fund/withdrawals/:id/deny
router.patch("/family-fund/withdrawals/:id/deny", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    const { rows } = await pool.query(
      `UPDATE family_fund_transactions
       SET status = 'denied', updated_at = NOW()
       WHERE id = $1 AND type = 'withdrawal' AND status = 'pending'
       RETURNING id, type, amount::float, status, member_name, note, created_at, updated_at`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pending withdrawal not found" });
    }

    console.log(`[FamilyFund] Withdrawal #${id} denied`);
    res.json(rows[0]);
  } catch (err: any) {
    console.error("[FamilyFund] deny error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /family-fund/bank-account — upsert bank account for a member
router.post("/family-fund/bank-account", async (req, res) => {
  try {
    const { member_name, bank_name, account_holder, routing_number, account_number, account_type = "checking" } = req.body as {
      member_name: string;
      bank_name: string;
      account_holder: string;
      routing_number: string;
      account_number: string;
      account_type?: string;
    };
    if (!member_name) return res.status(400).json({ error: "member_name is required" });
    if (!bank_name) return res.status(400).json({ error: "bank_name is required" });
    if (!account_holder) return res.status(400).json({ error: "account_holder is required" });
    if (!routing_number || routing_number.length < 9) return res.status(400).json({ error: "Valid routing number is required (9 digits)" });
    if (!account_number) return res.status(400).json({ error: "account_number is required" });

    const { rows } = await pool.query(
      `INSERT INTO family_fund_bank_accounts (member_name, bank_name, account_holder, routing_number, account_number, account_type)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (member_name) DO UPDATE SET
         bank_name = EXCLUDED.bank_name,
         account_holder = EXCLUDED.account_holder,
         routing_number = EXCLUDED.routing_number,
         account_number = EXCLUDED.account_number,
         account_type = EXCLUDED.account_type,
         updated_at = NOW()
       RETURNING id, member_name, bank_name, account_holder,
         RIGHT(routing_number, 4) AS routing_last4,
         RIGHT(account_number, 4) AS account_last4,
         account_type, created_at, updated_at`,
      [member_name, bank_name, account_holder, routing_number, account_number, account_type]
    );
    console.log(`[FamilyFund] Bank account saved for member: ${member_name}`);
    res.json(rows[0]);
  } catch (err: any) {
    console.error("[FamilyFund] bank-account save error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /family-fund/bank-accounts — list all (admin)
router.get("/family-fund/bank-accounts", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, member_name, bank_name, account_holder,
         RIGHT(routing_number, 4) AS routing_last4,
         RIGHT(account_number, 4) AS account_last4,
         account_type, created_at, updated_at
       FROM family_fund_bank_accounts ORDER BY member_name ASC`
    );
    res.json(rows);
  } catch (err: any) {
    console.error("[FamilyFund] bank-accounts list error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /family-fund/bank-account/:memberName — get one member's account
router.get("/family-fund/bank-account/:memberName", async (req, res) => {
  try {
    const { memberName } = req.params;
    const { rows } = await pool.query(
      `SELECT id, member_name, bank_name, account_holder,
         RIGHT(routing_number, 4) AS routing_last4,
         RIGHT(account_number, 4) AS account_last4,
         account_type, created_at, updated_at
       FROM family_fund_bank_accounts WHERE member_name ILIKE $1`,
      [memberName]
    );
    if (rows.length === 0) return res.status(404).json({ error: "No bank account on file" });
    res.json(rows[0]);
  } catch (err: any) {
    console.error("[FamilyFund] bank-account fetch error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
