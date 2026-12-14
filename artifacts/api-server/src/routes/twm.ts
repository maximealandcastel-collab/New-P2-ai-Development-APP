import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../lib/db";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET;
const ADMIN_SECRET = process.env.TWM_ADMIN_SECRET;

function twmAuth(req: Request, res: Response, next: NextFunction) {
  if (!JWT_SECRET) return void res.status(503).json({ error: "Authentication is not configured" });
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return void res.status(401).json({ error: "Unauthorized" });
  try {
    const claims = jwt.verify(token, JWT_SECRET);
    if (typeof claims !== "object" || claims === null || !("clientId" in claims)) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }
    void pool.query(
      "SELECT id, username, full_name, email, plan_type, assigned_ebooks, status, role, created_at FROM twm_clients WHERE id=$1 AND status='active'",
      [(claims as { clientId: unknown }).clientId],
    ).then((result) => {
      const client = result.rows[0];
      if (!client) {
        res.status(403).json({ error: "Account is inactive" });
        return;
      }
      // Always use current database identity and authority, never token claims.
      // Preserve the existing clientId request contract used by protected handlers.
      (req as any).twmClient = { ...client, clientId: client.id };
      next();
    }).catch(() => {
      res.status(503).json({ error: "Authentication service unavailable" });
    });
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

function twmAdminAuth(req: Request, res: Response): boolean {
  if (!ADMIN_SECRET) {
    res.status(503).json({ error: "TWM admin authentication is not configured" });
    return false;
  }
  if (req.headers["x-admin-secret"] !== ADMIN_SECRET) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

// POST /api/twm/login
router.post("/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password)
    return void res.status(400).json({ error: "Username and password required" });
  if (!JWT_SECRET)
    return void res.status(503).json({ error: "Authentication is not configured" });
  try {
    const r = await pool.query(
      "SELECT * FROM twm_clients WHERE LOWER(username)=$1 AND status='active'",
      [username.toLowerCase()]
    );
    const client = r.rows[0];
    if (!client)
      return void res.status(401).json({ error: "Invalid username or password" });
    const ok = await bcrypt.compare(String(password), client.password_hash);
    if (!ok)
      return void res.status(401).json({ error: "Invalid username or password" });
    const token = jwt.sign(
      { clientId: client.id, username: client.username },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    await pool.query("UPDATE twm_clients SET last_login=NOW() WHERE id=$1", [client.id]).catch(() => {});
    res.json({
      token,
      client: {
        id: client.id,
        username: client.username,
        full_name: client.full_name,
        plan_type: client.plan_type,
      },
    });
  } catch (err) {
    console.error("[TWM] Login error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/twm/me
router.get("/me", twmAuth, async (req, res) => {
  const { clientId } = (req as any).twmClient;
  try {
    const c = await pool.query(
      "SELECT id, username, full_name, email, plan_type, assigned_ebooks, created_at FROM twm_clients WHERE id=$1",
      [clientId]
    );
    const p = await pool.query(
      "SELECT * FROM twm_client_profile WHERE client_id=$1",
      [clientId]
    );
    res.json({ client: c.rows[0] || null, profile: p.rows[0] || null });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/twm/progress
router.get("/progress", twmAuth, async (req, res) => {
  const { clientId } = (req as any).twmClient;
  try {
    const r = await pool.query(
      "SELECT * FROM twm_progress_logs WHERE client_id=$1 ORDER BY logged_at DESC LIMIT 90",
      [clientId]
    );
    res.json(r.rows);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/twm/progress
router.post("/progress", twmAuth, async (req, res) => {
  const { clientId } = (req as any).twmClient;
  const { weight_lbs, notes } = req.body || {};
  if (!weight_lbs)
    return void res.status(400).json({ error: "weight_lbs required" });
  try {
    const r = await pool.query(
      "INSERT INTO twm_progress_logs (client_id, weight_lbs, notes) VALUES ($1,$2,$3) RETURNING *",
      [clientId, Number(weight_lbs), notes || null]
    );
    res.json(r.rows[0]);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/twm/progress/:id
router.delete("/progress/:id", twmAuth, async (req, res) => {
  const { clientId } = (req as any).twmClient;
  try {
    await pool.query(
      "DELETE FROM twm_progress_logs WHERE id=$1 AND client_id=$2",
      [Number(req.params.id), clientId]
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /api/twm/profile
router.put("/profile", twmAuth, async (req, res) => {
  const { clientId } = (req as any).twmClient;
  const { start_weight, goal_weight, goal_description, meal_plan_key, workout_plan } =
    req.body || {};
  try {
    await pool.query(
      `INSERT INTO twm_client_profile
         (client_id, start_weight, goal_weight, goal_description, meal_plan_key, workout_plan)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (client_id) DO UPDATE SET
         start_weight       = EXCLUDED.start_weight,
         goal_weight        = EXCLUDED.goal_weight,
         goal_description   = EXCLUDED.goal_description,
         meal_plan_key      = EXCLUDED.meal_plan_key,
         workout_plan       = EXCLUDED.workout_plan,
         updated_at         = NOW()`,
      [clientId, start_weight || null, goal_weight || null, goal_description || null,
       meal_plan_key || null, workout_plan || null]
    );
    const r = await pool.query(
      "SELECT * FROM twm_client_profile WHERE client_id=$1",
      [clientId]
    );
    res.json(r.rows[0]);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/twm/admin/create-client
router.post("/admin/create-client", async (req, res) => {
  if (!twmAdminAuth(req, res)) return;
  const { username, password, full_name, email, plan_type, assigned_ebooks } = req.body || {};
  if (!username || !password || !full_name)
    return void res.status(400).json({ error: "username, password, full_name required" });
  try {
    const hash = await bcrypt.hash(String(password), 12);
    // 6-month gets all ebooks automatically; otherwise use what was passed
    const ebooks = plan_type === "twm_6month"
      ? "m2x,gp2,fatLoss,liquid2,metabolic"
      : (assigned_ebooks || null);
    const r = await pool.query(
      `INSERT INTO twm_clients (username, password_hash, full_name, email, plan_type, assigned_ebooks)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, username, full_name, plan_type, assigned_ebooks`,
      [username, hash, full_name, email || null, plan_type || null, ebooks]
    );
    res.json({ success: true, client: r.rows[0] });
  } catch (err: any) {
    if (err.code === "23505")
      return void res.status(409).json({ error: "Username already exists" });
    console.error("[TWM] Create client error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/twm/admin/clients (list all for admin panel)
router.get("/admin/clients", async (req, res) => {
  if (!twmAdminAuth(req, res)) return;
  try {
    const r = await pool.query(
      "SELECT id, username, full_name, email, plan_type, status, created_at FROM twm_clients ORDER BY created_at DESC"
    );
    res.json(r.rows);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/twm/coach/my-clients — coach-only view with latest weight per client
router.get("/coach/my-clients", twmAuth, async (req, res) => {
  const { role, status } = (req as any).twmClient;
  if (status !== "active" || role !== "coach")
    return void res.status(403).json({ error: "Forbidden" });
  try {
    const r = await pool.query(`
      SELECT
        c.id,
        c.full_name,
        c.username,
        c.plan_type,
        c.status,
        c.created_at,
        c.last_login,
        (
          SELECT weight_lbs
          FROM twm_progress_logs
          WHERE client_id = c.id
          ORDER BY logged_at DESC
          LIMIT 1
        ) AS latest_weight,
        (
          SELECT logged_at
          FROM twm_progress_logs
          WHERE client_id = c.id
          ORDER BY logged_at DESC
          LIMIT 1
        ) AS weight_logged_at,
        (
          SELECT COUNT(*)::int
          FROM twm_progress_logs
          WHERE client_id = c.id
        ) AS log_count
      FROM twm_clients c
      WHERE c.username NOT IN ('demo', 'demo6month', 'demo3month', 'coachmax')
      ORDER BY c.created_at DESC
    `);
    res.json(r.rows);
  } catch (err) {
    console.error("[TWM] Coach clients error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
