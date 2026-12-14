import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../lib/db";
import { requireFounderAdmin } from "../lib/founderAuth";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET;

function requireJwtSecret(res: Response): string | null {
  if (!JWT_SECRET) {
    res.status(503).json({ error: "Authentication is not configured" });
    return null;
  }
  return JWT_SECRET;
}

// POST /api/pt/register — sign up a new personal trainer
router.post("/register", async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, phone, mobilePlatform, mobileAppInfo, bio, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
      res.status(400).json({ error: "First name, last name, email and password are required" });
      return;
    }

    // Check if email already exists
    const existing = await pool.query("SELECT id FROM pt_trainers WHERE email = $1", [email.toLowerCase().trim()]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    // Auto-generate username from name (e.g. "Maxime Castel" → "maxime.castel")
    let baseUsername = `${firstName.toLowerCase().trim()}.${lastName.toLowerCase().trim()}`.replace(/\s+/g, "");
    let username = baseUsername;
    let suffix = 1;
    while (true) {
      const taken = await pool.query("SELECT id FROM pt_trainers WHERE username = $1", [username]);
      if (taken.rows.length === 0) break;
      username = `${baseUsername}${suffix}`;
      suffix++;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO pt_trainers (first_name, last_name, email, phone, username, password_hash, mobile_platform, mobile_app_info, bio, active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW())
       RETURNING id, first_name, last_name, email, username, created_at`,
      [
        firstName.trim(), lastName.trim(), email.toLowerCase().trim(),
        phone || null, username,
        passwordHash,
        mobilePlatform || null, mobileAppInfo || null, bio || null,
      ]
    );

    const trainer = result.rows[0];
    const secret = requireJwtSecret(res);
    if (!secret) return;
    const token = jwt.sign({ id: trainer.id, username: trainer.username, role: "pt" }, secret, { expiresIn: "7d" });

    res.status(201).json({
      message: "Account created successfully",
      username: trainer.username,
      token,
      trainer: {
        id: trainer.id,
        firstName: trainer.first_name,
        lastName: trainer.last_name,
        email: trainer.email,
        username: trainer.username,
      },
    });
  } catch (err) {
    console.error("PT register error:", err);
    res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// POST /api/pt/login — authenticate a PT
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ error: "Username and password required" });
      return;
    }

    const result = await pool.query(
      `SELECT id, first_name, last_name, email, username, password_hash, active
       FROM pt_trainers WHERE username = $1 OR email = $1 LIMIT 1`,
      [username.trim()]
    );

    if (result.rows.length === 0) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const trainer = result.rows[0];
    if (!trainer.active) {
      res.status(403).json({ error: "Account is inactive. Contact support." });
      return;
    }

    const valid = await bcrypt.compare(password, trainer.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const secret = requireJwtSecret(res);
    if (!secret) return;
    const token = jwt.sign({ id: trainer.id, username: trainer.username, role: "pt" }, secret, { expiresIn: "7d" });

    res.json({
      token,
      trainer: {
        id: trainer.id,
        firstName: trainer.first_name,
        lastName: trainer.last_name,
        email: trainer.email,
        username: trainer.username,
      },
    });
  } catch (err) {
    console.error("PT login error:", err);
    res.status(500).json({ error: "Login failed. Please try again." });
  }
});

// GET /api/pt/list — admin: list all registered PTs
router.get("/list", requireFounderAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, first_name, last_name, email, phone, username, mobile_platform, mobile_app_info, active, created_at
       FROM pt_trainers ORDER BY created_at DESC`
    );
    res.json({ trainers: result.rows });
  } catch (err) {
    console.error("PT list error:", err);
    res.status(500).json({ error: "Failed to fetch trainers" });
  }
});

export default router;
