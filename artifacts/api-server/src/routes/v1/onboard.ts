import { Router } from "express";
import pool from "../../lib/db.js";
import { errorResponse } from "./middleware.js";
import { sendEmail, notifyAdmin } from "./notify.js";

const router = Router();

function generateAccessCode(prefix: string, name: string): string {
  const year = new Date().getFullYear();
  const slug = name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "X");
  return `${prefix}-${slug}-${year}`;
}

async function ensureUniqueCode(base: string, table: string, column: string): Promise<string> {
  let code = base;
  let attempts = 0;
  while (attempts < 10) {
    const suffix = attempts > 0 ? String(attempts) : "";
    code = base + suffix;
    const check = await pool.query(`SELECT id FROM ${table} WHERE ${column} = $1`, [code]);
    if (check.rows.length === 0) return code;
    attempts++;
  }
  return base + Date.now().toString().slice(-4);
}

// ─── POST /api/v1/onboard/gym ─────────────────────────────────────────────────
router.post("/gym", async (req, res) => {
  const { gymName, ownerName, ownerEmail, ownerPhone, licensingTier, brandColor, description } = req.body;
  if (!gymName || !ownerEmail)
    return errorResponse(res, 400, "gymName and ownerEmail are required", "VALIDATION_ERROR");

  try {
    // Check duplicate email
    const existing = await pool.query(`SELECT id FROM v1_gyms WHERE owner_email = LOWER($1)`, [ownerEmail.trim()]);
    if (existing.rows.length > 0)
      return errorResponse(res, 409, "A gym with that email already exists", "ALREADY_EXISTS");

    const baseCode = generateAccessCode("GYM", gymName);
    const memberAccessCode = await ensureUniqueCode(baseCode, "v1_gyms", "member_access_code");

    const result = await pool.query(
      `INSERT INTO v1_gyms (name, owner_name, owner_email, owner_phone, licensing_tier, brand_color, description, member_access_code)
       VALUES ($1, $2, LOWER($3), $4, $5, $6, $7, $8)
       RETURNING id, name, owner_email, status, member_access_code, created_at`,
      [
        gymName.trim(),
        ownerName?.trim() || null,
        ownerEmail.trim(),
        ownerPhone?.trim() || null,
        licensingTier || "boutique",
        brandColor || "#FF6600",
        description?.trim() || null,
        memberAccessCode,
      ]
    );

    const gym = result.rows[0];

    // Confirmation email to gym owner
    await sendEmail(
      ownerEmail,
      "Your Gym Application is Under Review — P2P FitTech AI",
      `<p>Hi ${ownerName || "there"},</p>
       <p>Thanks for applying to bring <strong>${gymName}</strong> onto P2P FitTech AI.</p>
       <p>Your application is currently under review. You'll receive another email the moment we approve your account — usually within 24 hours.</p>
       <p>Your future member access code will be: <strong>${memberAccessCode}</strong></p>
       <p>Questions? Reply to this email or reach us at redacted-8b7d8791d82d@example.invalid</p>`
    );

    // Push alert to admin (Maxime)
    await notifyAdmin(
      "New Gym Application",
      `${gymName} (${ownerEmail}) just applied — pending your approval.`,
      { type: "gym_application", gymId: gym.id }
    );

    res.status(201).json({
      gymId: gym.id,
      status: "pending",
      memberAccessCode,
      message: "Application received — you'll be notified once approved.",
    });
  } catch (err: any) {
    console.error("[V1 Onboard] gym error:", err.message);
    errorResponse(res, 500, "Onboarding failed", "SERVER_ERROR");
  }
});

// ─── POST /api/v1/onboard/group ───────────────────────────────────────────────
router.post("/group", async (req, res) => {
  const { groupName, founderName, founderEmail, founderPhone, membershipPrice, memberCap, description } = req.body;
  if (!groupName || !founderName || !founderEmail)
    return errorResponse(res, 400, "groupName, founderName, and founderEmail are required", "VALIDATION_ERROR");

  try {
    const existing = await pool.query(`SELECT id FROM v1_groups WHERE founder_email = LOWER($1)`, [founderEmail.trim()]);
    if (existing.rows.length > 0)
      return errorResponse(res, 409, "A group with that email already exists", "ALREADY_EXISTS");

    const baseCode = generateAccessCode("GRP", groupName);
    const accessCode = await ensureUniqueCode(baseCode, "v1_groups", "access_code");

    const result = await pool.query(
      `INSERT INTO v1_groups (name, founder_name, founder_email, founder_phone, membership_price, member_cap, description, access_code)
       VALUES ($1, $2, LOWER($3), $4, $5, $6, $7, $8)
       RETURNING id, name, founder_email, status, access_code, created_at`,
      [
        groupName.trim(),
        founderName.trim(),
        founderEmail.trim(),
        founderPhone?.trim() || null,
        membershipPrice || 0,
        memberCap || null,
        description?.trim() || null,
        accessCode,
      ]
    );

    const group = result.rows[0];

    await sendEmail(
      founderEmail,
      "Your Group Application is Under Review — P2P FitTech AI",
      `<p>Hi ${founderName},</p>
       <p>Thanks for applying to create <strong>${groupName}</strong> on P2P FitTech AI.</p>
       <p>Your application is under review. Once approved, your members can join using this code: <strong>${accessCode}</strong></p>
       <p>We'll notify you by email as soon as you're live.</p>`
    );

    await notifyAdmin(
      "New Group Application",
      `${groupName} by ${founderName} (${founderEmail}) is pending approval.`,
      { type: "group_application", groupId: group.id }
    );

    res.status(201).json({
      groupId: group.id,
      status: "pending",
      accessCode,
      message: "Application received — you'll be notified once approved.",
    });
  } catch (err: any) {
    console.error("[V1 Onboard] group error:", err.message);
    errorResponse(res, 500, "Onboarding failed", "SERVER_ERROR");
  }
});

export default router;
