import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAuth, errorResponse, type AuthRequest } from "./middleware.js";

const router = Router();

// ─── GET /api/v1/group/:id ────────────────────────────────────────────────────
router.get("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const [group, memberCount] = await Promise.all([
      pool.query(
        `SELECT id, name, founder_name, founder_email, founder_phone, description,
                membership_price, member_cap, access_code, status, created_at, approved_at
         FROM v1_groups WHERE id = $1`,
        [id]
      ),
      pool.query(`SELECT COUNT(*) as count FROM v1_users WHERE group_id = $1`, [id]),
    ]);
    if (!group.rows[0]) return errorResponse(res, 404, "Group not found", "NOT_FOUND");
    res.json({ ...group.rows[0], memberCount: parseInt(memberCount.rows[0]?.count ?? "0") });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/group/:id/dashboard ─────────────────────────────────────────
router.get("/:id/dashboard", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const [group, members, merch, content] = await Promise.all([
      pool.query(`SELECT id, name, status, membership_price FROM v1_groups WHERE id = $1`, [id]),
      pool.query(`SELECT COUNT(*) as total FROM v1_users WHERE group_id = $1`, [id]),
      pool.query(`SELECT COALESCE(SUM(revenue),0) as total_merch_revenue FROM v1_merch WHERE group_id = $1`, [id]),
      pool.query(`SELECT COALESCE(SUM(views),0) as total_views, COUNT(*) as total_items FROM v1_content WHERE group_id = $1`, [id]),
    ]);
    if (!group.rows[0]) return errorResponse(res, 404, "Group not found", "NOT_FOUND");

    const memberTotal = parseInt(members.rows[0]?.total ?? "0");
    const price = parseFloat(group.rows[0].membership_price ?? "0");
    const collectedBalance = (memberTotal * price).toFixed(2);

    res.json({
      group: group.rows[0],
      kpis: {
        memberCount: memberTotal,
        collectedBalance: `$${collectedBalance}`,
        pendingBalance: "$0.00",
        merchRevenue: `$${parseFloat(merch.rows[0]?.total_merch_revenue ?? "0").toFixed(2)}`,
        totalContentViews: parseInt(content.rows[0]?.total_views ?? "0"),
        totalContentItems: parseInt(content.rows[0]?.total_items ?? "0"),
      },
    });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/group/:id/members ───────────────────────────────────────────
router.get("/:id/members", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, username, first_name, last_name, email, join_date, current_streak
       FROM v1_users WHERE group_id = $1 ORDER BY join_date DESC`,
      [id]
    );
    res.json({ members: result.rows, total: result.rowCount });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/group/:id/content ───────────────────────────────────────────
router.get("/:id/content", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, title, thumbnail_url, content_url, views, published_at
       FROM v1_content WHERE group_id = $1 ORDER BY published_at DESC`,
      [id]
    );
    res.json({ content: result.rows, total: result.rowCount });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/group/:id/content ──────────────────────────────────────────
router.post("/:id/content", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { title, thumbnailUrl, contentUrl } = req.body;
    if (!title) return errorResponse(res, 400, "title is required", "VALIDATION_ERROR");

    const result = await pool.query(
      `INSERT INTO v1_content (group_id, title, thumbnail_url, content_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, title, thumbnailUrl || null, contentUrl || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/group/:id/merch ─────────────────────────────────────────────
router.get("/:id/merch", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT id, name, price, units_sold, revenue, image_url, created_at
       FROM v1_merch WHERE group_id = $1 ORDER BY revenue DESC`,
      [id]
    );
    res.json({ merch: result.rows, total: result.rowCount });
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/group/:id/merch ────────────────────────────────────────────
router.post("/:id/merch", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { name, price, imageUrl } = req.body;
    if (!name || price === undefined) return errorResponse(res, 400, "name and price are required", "VALIDATION_ERROR");

    const result = await pool.query(
      `INSERT INTO v1_merch (group_id, name, price, image_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, name, parseFloat(price), imageUrl || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── PATCH /api/v1/group/:id/settings ────────────────────────────────────────
router.patch("/:id/settings", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { name, description, membershipPrice, memberCap } = req.body;

    const result = await pool.query(
      `UPDATE v1_groups SET
         name = COALESCE($1, name),
         description = COALESCE($2, description),
         membership_price = COALESCE($3, membership_price),
         member_cap = COALESCE($4, member_cap)
       WHERE id = $5
       RETURNING id, name, description, membership_price, member_cap`,
      [name || null, description || null, membershipPrice ?? null, memberCap ?? null, id]
    );
    if (!result.rows[0]) return errorResponse(res, 404, "Group not found", "NOT_FOUND");
    res.json(result.rows[0]);
  } catch (err: any) {
    errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;
