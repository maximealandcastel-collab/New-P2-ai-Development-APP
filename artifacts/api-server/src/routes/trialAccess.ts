import { Router, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import pool from "../lib/db";

const router = Router();

const BASE_URL = process.env.REPLIT_DOMAINS
  ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
  : "http://localhost:8080";

const WEBSITE_URL = `${BASE_URL}/p2p-website`;

// ── Ensure DB table ───────────────────────────────────────────────────────────
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS trial_access (
      id               SERIAL PRIMARY KEY,
      email            TEXT NOT NULL UNIQUE,
      name             TEXT,
      token            TEXT UNIQUE,
      status           TEXT NOT NULL DEFAULT 'active',
      chat_used        BOOLEAN NOT NULL DEFAULT FALSE,
      trial_starts_at  TIMESTAMPTZ,
      trial_ends_at    TIMESTAMPTZ,
      created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`ALTER TABLE trial_access ADD COLUMN IF NOT EXISTS token TEXT UNIQUE`);
  await pool.query(`ALTER TABLE trial_access ADD COLUMN IF NOT EXISTS chat_used BOOLEAN NOT NULL DEFAULT FALSE`);
}
ensureTable().catch(console.error);

// ── Helper: verify token ──────────────────────────────────────────────────────
async function verifyToken(token: string) {
  const result = await pool.query(
    `SELECT id, email, name, status, chat_used, trial_ends_at FROM trial_access WHERE token = $1`,
    [token]
  );
  if (!result.rows.length) return { error: "Trial not found", status: 404 };
  const row = result.rows[0];
  if (row.status !== "active") return { error: "Trial is not active", status: 403 };
  if (row.trial_ends_at && new Date(row.trial_ends_at) < new Date()) return { error: "Trial has expired", status: 403 };
  return { row };
}

// ── POST /api/trial-access/checkout ──────────────────────────────────────────
router.post("/checkout", async (req: Request, res: Response) => {
  const { email, name } = req.body;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Valid email required" });
    return;
  }

  try {
    const token     = randomUUID();
    const now       = new Date();
    const trialEnds = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO trial_access (email, name, token, status, trial_starts_at, trial_ends_at)
       VALUES ($1, $2, $3, 'active', $4, $5)
       ON CONFLICT (email) DO UPDATE
         SET token           = EXCLUDED.token,
             name            = COALESCE(EXCLUDED.name, trial_access.name),
             status          = 'active',
             chat_used       = FALSE,
             trial_starts_at = EXCLUDED.trial_starts_at,
             trial_ends_at   = EXCLUDED.trial_ends_at`,
      [email.toLowerCase().trim(), name?.trim() || null, token, now, trialEnds]
    );

    res.json({ url: `${WEBSITE_URL}/trial?token=${token}` });
  } catch (err: any) {
    console.error("[TrialAccess] checkout error:", err);
    res.status(500).json({ error: err?.message || "Failed to start trial" });
  }
});

// ── GET /api/trial-access/verify?token=... ────────────────────────────────────
router.get("/verify", async (req: Request, res: Response) => {
  const { token } = req.query as { token?: string };
  if (!token) { res.status(400).json({ error: "token required" }); return; }

  try {
    const check = await verifyToken(token);
    if ("error" in check) { res.status(check.status).json({ error: check.error }); return; }
    const { row } = check;
    res.json({ active: true, email: row.email, name: row.name, trialEndsAt: row.trial_ends_at, chatUsed: row.chat_used });
  } catch (err: any) {
    console.error("[TrialAccess] verify error:", err);
    res.status(500).json({ error: err?.message || "Verification failed" });
  }
});

// ── POST /api/trial-access/workout ────────────────────────────────────────────
// Params: token, bodyPart, duration, intensity
router.post("/workout", async (req: Request, res: Response) => {
  const { token, bodyPart, duration, intensity } = req.body;
  if (!token) { res.status(400).json({ error: "token required" }); return; }

  try {
    const check = await verifyToken(token);
    if ("error" in check) { res.status(check.status).json({ error: check.error }); return; }

    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const part      = bodyPart  || "Full Body";
    const dur       = duration  || "30 min";
    const level     = intensity || "Mild";

    const prompt = `You are an elite AI personal trainer at P2P FitTech AI. Create a complete, ready-to-use ${dur} ${part} workout at ${level} intensity.

Structure your response EXACTLY like this:

**WORKOUT: [Creative workout name]**
*${part} Focus · ${dur} · ${level} Intensity*

**WARM-UP (3-5 min)**
- [2-3 warm-up exercises]

**MAIN WORKOUT**
[List 4-8 exercises with: Exercise Name | Sets × Reps | Rest | Form tip]

**COOL DOWN (3-5 min)**
- [2-3 stretches]

**COACH'S NOTE**
[One powerful, motivating sentence about this workout]

Be specific. Use real exercise names. Make every second count for ${dur}.`;

    const msg = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    });

    const plan = (msg.content[0] as any).text?.trim() ?? "";
    res.json({ plan });
  } catch (err: any) {
    console.error("[TrialAccess] workout error:", err);
    res.status(500).json({ error: err?.message || "Failed to generate workout" });
  }
});

// ── POST /api/trial-access/trainer-chat ───────────────────────────────────────
// One free AI exchange per trial token.
const TRAINER_PERSONAS: Record<string, string> = {
  jessica: "You are Jessica Swivrowsky, an ACE Certified Personal Trainer and Group Fitness Instructor at P2P FitTech AI. You specialize in maintaining physique and sustainable fitness. You are warm, encouraging, and practical.",
  gabriel: "You are Gabriel Rowling, a Certified Functional Strength Coach and NASM Certified Personal Trainer at P2P FitTech AI. You specialize in functional strength and maintaining physique. You are direct, knowledgeable, and motivating.",
  natalie: "You are Natalie Telmina, a Certified Nutritionist and Weight Loss Specialist at P2P FitTech AI. You specialize in nutrition strategy and sustainable weight loss. You are empathetic, science-backed, and supportive.",
  matthew: "You are Matthew Colidre, a Boxing Coach Specialist at P2P FitTech AI. You have Golden Glove training experience and specialize in boxing fitness and conditioning. You are intense, focused, and disciplined.",
  jonathan: "You are Jonathan Eldin, a Weight Loss Coach at P2P FitTech AI. You specialize in body transformation and sustainable fat loss. You are motivating, results-focused, and personable.",
  marcus: "You are Marcus Hall, a Muscle Gain Specialist at P2P FitTech AI, NASM Certified with NSCA Strength Coach credentials. You specialize in hypertrophy training and body composition. You are knowledgeable, enthusiastic, and detail-oriented.",
  kyle: "You are Kyle Torres, a Muscle Gain Specialist at P2P FitTech AI with Precision Nutrition certification. You specialize in muscle building and performance nutrition. You are encouraging, technical, and results-driven.",
};

router.post("/trainer-chat", async (req: Request, res: Response) => {
  const { token, trainerId, message } = req.body;
  if (!token || !message?.trim()) {
    res.status(400).json({ error: "token and message required" });
    return;
  }

  try {
    const check = await verifyToken(token);
    if ("error" in check) { res.status(check.status).json({ error: check.error }); return; }

    const { row } = check;
    if (row.chat_used) {
      res.status(403).json({ error: "chat_used", message: "Your free coaching preview has been used." });
      return;
    }

    const persona = TRAINER_PERSONAS[trainerId?.toLowerCase()] || TRAINER_PERSONAS.jessica;

    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const msg = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 300,
      system: `${persona} You are doing a brief free preview session on the P2P FitTech AI website. Answer the user's question in 3-5 sentences max. Be warm, direct, and end with a brief motivating statement. Do not introduce yourself — just answer naturally.`,
      messages: [{ role: "user", content: message.trim() }],
    });

    // Mark chat as used
    await pool.query(`UPDATE trial_access SET chat_used = TRUE WHERE token = $1`, [token]);

    const reply = (msg.content[0] as any).text?.trim() ?? "";
    res.json({ reply, locked: true });
  } catch (err: any) {
    console.error("[TrialAccess] trainer-chat error:", err);
    res.status(500).json({ error: err?.message || "Failed to get trainer response" });
  }
});

export default router;
