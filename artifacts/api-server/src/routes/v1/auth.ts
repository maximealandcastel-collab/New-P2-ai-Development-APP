import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../../lib/db.js";
import { generateToken, requireAuth, errorResponse, type AuthRequest } from "./middleware.js";
import { sendEmail } from "./notify.js";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "./middleware.js";

const router = Router();

// ─── POST /api/v1/auth/register ───────────────────────────────────────────────
router.post("/register", async (req, res) => {
  const { username, password, firstName, lastName, email, accessCode } = req.body;
  if (!username || !password || !email || !accessCode)
    return errorResponse(res, 400, "username, password, email, and accessCode are required", "VALIDATION_ERROR");
  if (password.length < 6)
    return errorResponse(res, 400, "Password must be at least 6 characters", "VALIDATION_ERROR");

  try {
    // Check access code against gyms
    const gymRow = await pool.query(
      `SELECT id, name, status FROM v1_gyms WHERE member_access_code = $1`,
      [accessCode.toUpperCase()]
    );
    // Check access code against groups
    const groupRow = await pool.query(
      `SELECT id, name, status FROM v1_groups WHERE access_code = $1`,
      [accessCode.toUpperCase()]
    );

    const gym = gymRow.rows[0] || null;
    const group = groupRow.rows[0] || null;

    if (!gym && !group)
      return errorResponse(res, 400, "Invalid access code — check with your gym or group", "INVALID_ACCESS_CODE");

    const entity = gym || group;
    if (entity.status !== "approved")
      return errorResponse(res, 403, "This gym or group is not yet approved", "UNAUTHORIZED");

    // Check for existing username/email
    const existing = await pool.query(
      `SELECT id FROM v1_users WHERE username = LOWER($1) OR email = LOWER($2)`,
      [username.trim(), email.trim()]
    );
    if (existing.rows.length > 0)
      return errorResponse(res, 409, "Username or email already exists", "ALREADY_EXISTS");

    const passwordHash = await bcrypt.hash(password, 12);
    const accountType = gym ? "gym_member" : "group_member";

    const result = await pool.query(
      `INSERT INTO v1_users (username, password_hash, first_name, last_name, email, account_type, gym_id, group_id)
       VALUES (LOWER($1), $2, $3, $4, LOWER($5), $6, $7, $8)
       RETURNING id, username, first_name, last_name, email, account_type, gym_id, group_id, current_streak, join_date`,
      [
        username.trim(), passwordHash,
        firstName?.trim() || null, lastName?.trim() || null,
        email.trim(), accountType,
        gym ? gym.id : null,
        group ? group.id : null,
      ]
    );

    const user = result.rows[0];
    const token = generateToken(user.id, accountType);

    // Seed default achievements
    await seedAchievements(user.id);

    res.status(201).json({ token, user, accountType });
  } catch (err: any) {
    console.error("[V1 Auth] register error:", err.message);
    errorResponse(res, 500, "Registration failed", "SERVER_ERROR");
  }
});

// ─── POST /api/v1/auth/login ──────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return errorResponse(res, 400, "username and password are required", "VALIDATION_ERROR");

  try {
    const result = await pool.query(
      `SELECT id, username, password_hash, first_name, last_name, email, account_type,
              gym_id, group_id, current_streak, join_date, last_active, device_token
       FROM v1_users WHERE username = LOWER($1)`,
      [username.trim()]
    );

    const user = result.rows[0];
    if (!user) return errorResponse(res, 401, "Invalid credentials", "UNAUTHORIZED");

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return errorResponse(res, 401, "Invalid credentials", "UNAUTHORIZED");

    // Update last_active
    await pool.query(`UPDATE v1_users SET last_active = NOW() WHERE id = $1`, [user.id]);

    const { password_hash: _, ...safeUser } = user;
    const token = generateToken(user.id, user.account_type);

    // Fetch gym or group context
    let gym = null;
    let group = null;
    if (user.gym_id) {
      const g = await pool.query(
        `SELECT id, name, status, brand_color, brand_color_light, logo_url, member_access_code, licensing_tier, approved_at FROM v1_gyms WHERE id = $1`,
        [user.gym_id]
      );
      gym = g.rows[0] || null;
    }
    if (user.group_id) {
      const g = await pool.query(
        `SELECT id, name, status, access_code, membership_price, member_cap FROM v1_groups WHERE id = $1`,
        [user.group_id]
      );
      group = g.rows[0] || null;
    }

    res.json({ token, user: safeUser, accountType: user.account_type, gym, group });
  } catch (err: any) {
    console.error("[V1 Auth] login error:", err.message);
    errorResponse(res, 500, "Login failed", "SERVER_ERROR");
  }
});

// ─── POST /api/v1/auth/refresh ────────────────────────────────────────────────
router.post("/refresh", async (req, res) => {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer "))
    return errorResponse(res, 401, "Missing token", "UNAUTHORIZED");

  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET, { ignoreExpiration: true }) as any;
    const iat = payload.iat ?? 0;
    const now = Math.floor(Date.now() / 1000);
    // Allow refresh within 7 days of expiry
    if (now - iat > 60 * 60 * 24 * 37)
      return errorResponse(res, 401, "Refresh window expired — please log in again", "UNAUTHORIZED");

    const user = await pool.query(`SELECT id, account_type FROM v1_users WHERE id = $1`, [payload.userId]);
    if (!user.rows[0]) return errorResponse(res, 401, "User not found", "UNAUTHORIZED");

    const token = generateToken(payload.userId, user.rows[0].account_type);
    res.json({ token });
  } catch {
    errorResponse(res, 401, "Invalid token", "UNAUTHORIZED");
  }
});

// ─── POST /api/v1/auth/forgot-password ───────────────────────────────────────
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) return errorResponse(res, 400, "email is required", "VALIDATION_ERROR");

  try {
    const result = await pool.query(
      `SELECT id, first_name FROM v1_users WHERE email = LOWER($1)`,
      [email.trim()]
    );
    // Always return 200 to avoid email enumeration
    if (result.rows[0]) {
      const resetToken = generateToken(result.rows[0].id, "reset");
      const resetUrl = `${process.env["BASE_URL"] || "https://p2pfittech.com"}/reset-password?token=${resetToken}`;
      await sendEmail(
        email,
        "Reset Your P2P FitTech AI Password",
        `<p>Hi ${result.rows[0].first_name || "there"},</p>
         <p>Click the link below to reset your password. This link expires in 1 hour.</p>
         <p><a href="${resetUrl}" style="color:#FF6600;font-weight:bold">Reset Password</a></p>
         <p>If you didn't request this, ignore this email.</p>`
      );
    }
    res.json({ ok: true, message: "If that email is registered, a reset link has been sent." });
  } catch (err: any) {
    console.error("[V1 Auth] forgot-password error:", err.message);
    errorResponse(res, 500, "Request failed", "SERVER_ERROR");
  }
});

// ─── Helper: seed default achievements for new user ──────────────────────────
async function seedAchievements(userId: string) {
  const defaults = [
    { name: "First Workout", description: "Complete your first logged workout", icon_type: "dumbbell" },
    { name: "7-Day Streak", description: "Work out 7 days in a row", icon_type: "flame" },
    { name: "30-Day Streak", description: "Work out 30 days in a row", icon_type: "fire" },
    { name: "Goal Crusher", description: "Hit your first fitness goal", icon_type: "target" },
    { name: "Step King", description: "Hit 10,000 steps in a single day", icon_type: "shoe" },
    { name: "Early Bird", description: "Log a workout before 7 AM", icon_type: "sun" },
  ];
  for (const a of defaults) {
    await pool.query(
      `INSERT INTO v1_achievements (user_id, name, description, icon_type) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [userId, a.name, a.description, a.icon_type]
    );
  }
}

export default router;
