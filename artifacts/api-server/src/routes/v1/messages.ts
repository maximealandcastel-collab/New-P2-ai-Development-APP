import { Router } from "express";
import pool from "../../lib/db.js";
import { requireAuth, errorResponse, type AuthRequest } from "./middleware.js";
import { sendPush } from "./notify.js";

const router = Router();

type ThreadScope =
  | { kind: "gym"; scopeId: string; memberId: string }
  | { kind: "group"; scopeId: string; memberId: string };

function parseThreadKey(threadKey: string): ThreadScope | null {
  let match = /^gym_([0-9a-f-]+)_member_([0-9a-f-]+)$/i.exec(threadKey);
  if (match) return { kind: "gym", scopeId: match[1], memberId: match[2] };
  match = /^group_([0-9a-f-]+)_member_([0-9a-f-]+)$/i.exec(threadKey);
  if (match) return { kind: "group", scopeId: match[1], memberId: match[2] };
  return null;
}

async function loadIdentity(userId: string) {
  const result = await pool.query(
    `SELECT id, account_type, gym_id, group_id
     FROM v1_users
     WHERE id = $1`,
    [userId],
  );
  return result.rows[0] as
    | {
        id: string;
        account_type: string;
        gym_id: string | null;
        group_id: string | null;
      }
    | undefined;
}

function isGlobalAdmin(identity: {
  account_type: string;
  gym_id: string | null;
  group_id: string | null;
}) {
  return (
    ["admin", "founder", "global_admin"].includes(identity.account_type) &&
    !identity.gym_id &&
    !identity.group_id
  );
}

function isScopedStaff(identity: {
  account_type: string;
  gym_id: string | null;
  group_id: string | null;
}, scope: ThreadScope) {
  const staffRole =
    /^(?:gym|group)_(?:staff|owner|admin|trainer)$/.test(identity.account_type) ||
    ["staff", "owner", "admin", "trainer"].includes(identity.account_type);
  if (!staffRole || isGlobalAdmin(identity)) return false;
  return scope.kind === "gym"
    ? identity.gym_id === scope.scopeId
    : identity.group_id === scope.scopeId;
}

/**
 * A thread is readable/writable only by its member or by staff who belongs to
 * the same gym/group. The member row is checked as well, so a forged thread
 * key cannot cross a tenant boundary even when the caller knows both IDs.
 */
async function canAccessThread(userId: string, threadKey: string) {
  const scope = parseThreadKey(threadKey);
  if (!scope) return { allowed: false as const, reason: "Invalid thread key" };

  const identity = await loadIdentity(userId);
  if (!identity) return { allowed: false as const, reason: "Authenticated user not found" };

  const member = await pool.query(
    scope.kind === "gym"
      ? `SELECT id, gym_id FROM v1_users WHERE id = $1 AND gym_id = $2`
      : `SELECT id, group_id FROM v1_users WHERE id = $1 AND group_id = $2`,
    [scope.memberId, scope.scopeId],
  );
  if (!member.rowCount) {
    return { allowed: false as const, reason: "Thread member is not in this scope" };
  }

  const isMember = identity.id === scope.memberId;

  if (!isMember && !isScopedStaff(identity, scope) && !isGlobalAdmin(identity)) {
    return { allowed: false as const, reason: "You are not a member of this thread" };
  }

  return { allowed: true as const, identity, scope };
}

function senderTypeFor(identity: { account_type: string }) {
  return ["gym_member", "group_member", "member"].includes(identity.account_type)
    ? "member"
    : identity.account_type;
}

// ─── GET /api/v1/messages/:threadKey ─────────────────────────────────────────
router.get("/:threadKey", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) return errorResponse(res, 401, "Unauthorized", "UNAUTHORIZED");
    const threadKey = String(req.params.threadKey);
    const access = await canAccessThread(req.userId, threadKey);
    if (!access.allowed) return errorResponse(res, 403, access.reason, "FORBIDDEN");

    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const offset = Math.max(0, parseInt(String(req.query.offset || "0"), 10) || 0);
    const result = await pool.query(
      `SELECT m.id, m.thread_key, m.sender_id, m.sender_type, m.content, m.sent_at,
              u.username, u.first_name, u.last_name
       FROM v1_messages m
       LEFT JOIN v1_users u ON u.id = m.sender_id
       WHERE m.thread_key = $1
       ORDER BY m.sent_at DESC
       LIMIT $2 OFFSET $3`,
      [threadKey, limit, offset],
    );

    return res.json({ messages: result.rows.reverse(), total: result.rowCount });
  } catch (err: any) {
    return errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── POST /api/v1/messages/:threadKey ────────────────────────────────────────
router.post("/:threadKey", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) return errorResponse(res, 401, "Unauthorized", "UNAUTHORIZED");
    const threadKey = String(req.params.threadKey);
    const { content } = req.body;
    if (!content?.trim()) {
      return errorResponse(res, 400, "content is required", "VALIDATION_ERROR");
    }

    const access = await canAccessThread(req.userId, threadKey);
    if (!access.allowed) return errorResponse(res, 403, access.reason, "FORBIDDEN");
    const senderId = access.identity.id;
    const senderType = senderTypeFor(access.identity);

    const result = await pool.query(
      `INSERT INTO v1_messages (thread_key, sender_id, sender_type, content)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [threadKey, senderId, senderType, content.trim()],
    );

    const message = result.rows[0];

    // Determine recipient and push. Identity and sender type above are always
    // derived from the authenticated session, never from request body fields.
    try {
      const parts = threadKey.split("_");
      let recipientQuery = null;
      if (senderType === "member" && parts[0] === "gym") {
        recipientQuery = await pool.query(
          `SELECT d.device_token FROM v1_devices d
           JOIN v1_users u ON u.id = d.user_id
           WHERE u.gym_id = $1 AND u.id != $2 LIMIT 1`,
          [parts[1], senderId],
        );
      } else if (senderType !== "member") {
        recipientQuery = await pool.query(
          `SELECT device_token FROM v1_devices WHERE user_id = $1 LIMIT 1`,
          [parts[parts.length - 1]],
        );
      }

      if (recipientQuery?.rows[0]?.device_token) {
        const sender = await pool.query(
          `SELECT first_name, last_name, username FROM v1_users WHERE id = $1`,
          [senderId],
        );
        const senderName = sender.rows[0]
          ? `${sender.rows[0].first_name || ""} ${sender.rows[0].last_name || ""}`.trim() ||
            sender.rows[0].username
          : "Someone";
        await sendPush(
          recipientQuery.rows[0].device_token,
          `New message from ${senderName}`,
          content.trim().slice(0, 100),
          { type: "message", threadKey, messageId: message.id },
        );
      }
    } catch {
      // Notification failure must not turn a successfully persisted message
      // into a client retry that could duplicate it.
    }

    return res.status(201).json(message);
  } catch (err: any) {
    return errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

// ─── GET /api/v1/messages/threads/:userId ────────────────────────────────────
router.get("/threads/:userId", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) return errorResponse(res, 401, "Unauthorized", "UNAUTHORIZED");
    const identity = await loadIdentity(req.userId);
    if (!identity) return errorResponse(res, 403, "Authenticated user not found", "FORBIDDEN");
    const userId = String(req.params.userId);

    // A user may list only their own threads. The only exception is a
    // database-backed, unscoped founder/global-admin identity.
    if (userId !== identity.id && !isGlobalAdmin(identity)) {
      return errorResponse(res, 403, "You may only list your own threads", "FORBIDDEN");
    }

    const result = await pool.query(
      `SELECT thread_key, MAX(sent_at) as last_message_at, COUNT(*) as message_count
       FROM v1_messages
       WHERE sender_id = $1 OR thread_key LIKE '%' || $1 || '%'
       GROUP BY thread_key
       ORDER BY last_message_at DESC`,
      [userId],
    );
    return res.json({ threads: result.rows });
  } catch (err: any) {
    return errorResponse(res, 500, err.message, "SERVER_ERROR");
  }
});

export default router;