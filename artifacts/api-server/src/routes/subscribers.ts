import { Router, type Request, type Response } from "express";
import pool from "../lib/db";
import jwt from "jsonwebtoken";

const router = Router();
const JWT_SECRET = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];

function requireAdmin(req: Request, res: Response, next: Function) {
  if (!JWT_SECRET) {
    res.status(503).json({ error: "Founder authorization is not configured" });
    return;
  }
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const claims = jwt.verify(auth.slice(7), JWT_SECRET) as { admin?: boolean; role?: string };
    if (claims.admin !== true && claims.role !== "founder" && claims.role !== "admin") {
      res.status(403).json({ error: "Founder authorization required" });
      return;
    }
    next();
  } catch { res.status(401).json({ error: "Invalid token" }); }
}

// ── Ensure tables exist ───────────────────────────────────────────────────────
async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_subscribers (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT,
      source TEXT NOT NULL DEFAULT 'website_popup',
      is_new BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_blasts (
      id SERIAL PRIMARY KEY,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      blast_type TEXT NOT NULL DEFAULT 'announcement',
      recipient_count TEXT NOT NULL DEFAULT '0',
      status TEXT NOT NULL DEFAULT 'sent',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}
ensureTables().catch(console.error);

// ── PUBLIC: POST /api/subscribers ─────────────────────────────────────────────
router.post("/", async (req: Request, res: Response) => {
  const { email, name, source } = req.body;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Valid email required" });
    return;
  }
  try {
    await pool.query(
      `INSERT INTO email_subscribers (email, name, source)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      [email.toLowerCase().trim(), name?.trim() || null, source || "website_popup"]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("subscribe error:", err);
    res.status(500).json({ error: "Failed to subscribe" });
  }
});

// ── ADMIN: GET /api/admin/subscribers ────────────────────────────────────────
router.get("/admin", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [all, newCount, blasts] = await Promise.all([
      pool.query(`SELECT * FROM email_subscribers ORDER BY created_at DESC LIMIT 200`),
      pool.query(`SELECT COUNT(*) as count FROM email_subscribers WHERE is_new = true`),
      pool.query(`SELECT * FROM email_blasts ORDER BY created_at DESC LIMIT 20`),
    ]);
    res.json({
      subscribers: all.rows,
      total: all.rows.length,
      new_count: parseInt(newCount.rows[0].count) || 0,
      blasts: blasts.rows,
    });
  } catch (err) {
    console.error("subscribers admin error:", err);
    res.status(500).json({ error: "Failed to fetch subscribers" });
  }
});

// ── ADMIN: PATCH /api/admin/subscribers/seen ─────────────────────────────────
router.patch("/admin/seen", requireAdmin, async (_req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE email_subscribers SET is_new = false WHERE is_new = true`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to mark seen" });
  }
});

// ── ADMIN: POST /api/admin/subscribers/blast ─────────────────────────────────
router.post("/admin/blast", requireAdmin, async (req: Request, res: Response) => {
  const { subject, message, blastType } = req.body;
  if (!subject || !message) {
    res.status(400).json({ error: "Subject and message required" });
    return;
  }
  try {
    const countResult = await pool.query(`SELECT COUNT(*) as count FROM email_subscribers`);
    const count = parseInt(countResult.rows[0].count) || 0;

    await pool.query(
      `INSERT INTO email_blasts (subject, message, blast_type, recipient_count, status)
       VALUES ($1, $2, $3, $4, 'sent')`,
      [subject, message, blastType || "announcement", String(count)]
    );

    res.json({ success: true, recipient_count: count });
  } catch (err) {
    console.error("blast error:", err);
    res.status(500).json({ error: "Failed to send blast" });
  }
});

export default router;
