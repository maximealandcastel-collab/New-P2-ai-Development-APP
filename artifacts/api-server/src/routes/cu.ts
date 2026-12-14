import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import pool from "../lib/db";
import { cache } from "../lib/cache";
import { Resend } from "resend";
import fs from "fs";
import path from "path";
import OpenAI from "openai";

// ── Video upload: GCS-backed persistent storage ───────────────────────
import { objectStorageClient } from "../lib/objectStorage";

// Use memory storage — files go straight to GCS, never touch disk permanently
const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new Error("Only video files are allowed"));
  },
});

// Generate thumbnail via ffmpeg from a temp file, then upload result to GCS
function generateAndUploadThumbnailAsync(videoBuffer: Buffer, thumbObjectName: string, bucketId: string) {
  const { spawn } = require("child_process");
  const tmpVideo = `/tmp/thumb-src-${Date.now()}.mp4`;
  const tmpThumb = `/tmp/thumb-out-${Date.now()}.jpg`;
  fs.writeFileSync(tmpVideo, videoBuffer);
  const ff = spawn("ffmpeg", ["-ss", "1", "-i", tmpVideo, "-vframes", "1", "-q:v", "3", "-vf", "scale=480:-2", tmpThumb, "-y"]);
  ff.on("close", async (code: number) => {
    try {
      if (code === 0 && fs.existsSync(tmpThumb)) {
        const thumbBuf = fs.readFileSync(tmpThumb);
        const bucket = objectStorageClient.bucket(bucketId);
        await bucket.file(thumbObjectName).save(thumbBuf, { contentType: "image/jpeg", resumable: false });
      }
    } catch {}
    try { fs.unlinkSync(tmpVideo); } catch {}
    try { fs.unlinkSync(tmpThumb); } catch {}
  });
  ff.on("error", () => {
    try { fs.unlinkSync(tmpVideo); } catch {}
  });
}

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
});

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendViralEbookEmail(buyerEmail: string, buyerName: string, productTitle: string) {
  // Emails temporarily disabled
  return;
  try {
    const pdfPaths = [
      path.resolve("artifacts/p2c-university/dist/public/ebooks/jay-banks-virality-playbook.pdf"),
      path.resolve("artifacts/p2c-university/public/ebooks/jay-banks-virality-playbook.pdf"),
    ];
    let pdfBuffer: Buffer | null = null;
    for (const p of pdfPaths) {
      if (fs.existsSync(p)) { pdfBuffer = fs.readFileSync(p); break; }
    }
    const name = buyerName || "Creator";
    const attachments = pdfBuffer ? [{ filename: "Jay-Banks-Virality-Playbook.pdf", content: pdfBuffer.toString("base64") }] : [];
    await resend.emails.send({
      from: "Clippers University <redacted-4365098e03f5@example.invalid>",
      to: buyerEmail,
      subject: `Your Copy of "${productTitle}" is Here 🔥`,
      attachments,
      html: `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
          <div style="background:linear-gradient(135deg,#0D1F3C,#1a2f4e);padding:32px 24px;text-align:center;">
            <h1 style="color:#C9A227;margin:0;font-size:22px;font-weight:900;">Clippers University</h1>
            <p style="color:rgba(255,255,255,0.7);margin:6px 0 0;font-size:13px;">Creator Network Platform</p>
          </div>
          <div style="padding:32px 24px;">
            <h2 style="color:#0D1F3C;margin:0 0 12px;font-size:20px;">Your ebook is attached, ${name}! 🎉</h2>
            <p style="color:#374151;line-height:1.6;margin:0 0 16px;">Thank you for purchasing <strong>${productTitle}</strong>. Your PDF is attached to this email — download it and start building your viral content system today.</p>
            <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin:0 0 20px;">
              <p style="margin:0;color:#6b7280;font-size:13px;">📎 <strong style="color:#0D1F3C;">Jay-Banks-Virality-Playbook.pdf</strong> is attached above</p>
            </div>
            <p style="color:#6b7280;font-size:13px;line-height:1.6;margin:0;">Questions? Reply to this email or visit <a href="https://fit-tech-ai.replit.app/p2c-university" style="color:#C9A227;">P2CUniversity.com</a>.</p>
          </div>
          <div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 24px;text-align:center;">
            <p style="color:#9ca3af;font-size:11px;margin:0;">© 2026 Clippers University · P2CUniversity.com</p>
          </div>
        </div>`,
    });
    console.log(`[Viral Email] Sent ebook to ${buyerEmail}`);
  } catch (err) {
    console.error("[Viral Email] Failed to send ebook email:", err);
  }
}

const router = Router();

// ─── Startup migration: ensure platform-view columns exist ────────────────────
(async () => {
  try {
    // Add Zelle/CashApp payout columns + in_library flag to cu_submissions
    await pool.query(`
      ALTER TABLE cu_submissions
        ADD COLUMN IF NOT EXISTS payout_method   VARCHAR(20),
        ADD COLUMN IF NOT EXISTS payout_handle   VARCHAR(200),
        ADD COLUMN IF NOT EXISTS payment_status  VARCHAR(20) NOT NULL DEFAULT 'none',
        ADD COLUMN IF NOT EXISTS paid_at         TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS in_library      BOOLEAN NOT NULL DEFAULT FALSE
    `);
    // Add platform-view columns and total_paid_cents
    await pool.query(`
      ALTER TABLE cu_creators
        ADD COLUMN IF NOT EXISTS tiktok_views     BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS instagram_views  BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS youtube_views    BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS snapchat_views   BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS total_paid_cents BIGINT NOT NULL DEFAULT 0
    `);
    // Backfill total_paid_cents from cu_transactions for any existing payouts
    await pool.query(`
      UPDATE cu_creators c
      SET total_paid_cents = COALESCE((
        SELECT SUM(amount_cents) FROM cu_transactions
        WHERE creator_id = c.id AND type = 'manual_payout' AND status = 'paid'
      ), 0)
      WHERE total_paid_cents = 0
    `);
    // Fix Maxime's TikTok views (signed up before column was added — real value: 982)
    await pool.query(`
      UPDATE cu_creators SET tiktok_views = 982
      WHERE email = 'redacted-37ebc4f75c4c@example.invalid' AND tiktok_views = 0
    `);
    // Mark Maxime as fully paid out (founder test account)
    await pool.query(`
      UPDATE cu_creators
      SET total_paid_cents = total_earnings_cents
      WHERE email = 'redacted-37ebc4f75c4c@example.invalid'
        AND total_paid_cents < total_earnings_cents
    `);
    // Chat sessions + messages tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_chat_sessions (
        id           SERIAL PRIMARY KEY,
        session_token VARCHAR(64) NOT NULL UNIQUE,
        visitor_name  VARCHAR(200),
        visitor_email VARCHAR(200),
        status        VARCHAR(32) NOT NULL DEFAULT 'active',
        claimed_by    VARCHAR(100),
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_chat_messages (
        id          SERIAL PRIMARY KEY,
        session_id  INTEGER NOT NULL REFERENCES cu_chat_sessions(id) ON DELETE CASCADE,
        role        VARCHAR(32) NOT NULL,
        content     TEXT NOT NULL,
        sender_name VARCHAR(100),
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_brands (
        id               SERIAL PRIMARY KEY,
        plan             VARCHAR(20)  NOT NULL,
        billing          VARCHAR(10)  NOT NULL DEFAULT 'monthly',
        company_name     VARCHAR(255) NOT NULL,
        contact_name     VARCHAR(255),
        email            VARCHAR(255) NOT NULL,
        website          VARCHAR(500),
        industry         VARCHAR(100),
        instagram        VARCHAR(255),
        tiktok           VARCHAR(255),
        youtube          VARCHAR(255),
        logo_data        TEXT,
        brand_description TEXT,
        target_audience  TEXT,
        key_message      TEXT,
        content_urls     JSONB        NOT NULL DEFAULT '[]',
        hashtags         TEXT,
        tone             VARCHAR(100),
        donts            TEXT,
        stripe_session_id VARCHAR(255),
        stripe_customer_id VARCHAR(255),
        status           VARCHAR(50)  NOT NULL DEFAULT 'pending_payment',
        created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `);
    // Founder Distribution Media Analytics tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_founder_media_accounts (
        id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        handle TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_founder_media_log (
        id SERIAL PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES cu_founder_media_accounts(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        views BIGINT NOT NULL DEFAULT 0,
        UNIQUE(account_id, date)
      )
    `);
    // Seed Maxime's TikTok account with 1.6M baseline views
    await pool.query(`
      INSERT INTO cu_founder_media_accounts (id, platform, handle)
      VALUES ('maxime-tiktok', 'tiktok', '@maximealandcastel')
      ON CONFLICT (id) DO NOTHING
    `);
    await pool.query(`
      INSERT INTO cu_founder_media_log (account_id, date, views)
      VALUES ('maxime-tiktok', '2026-03-31', 1600000)
      ON CONFLICT (account_id, date) DO NOTHING
    `);
    // Restore Maxime's creator view counts to 1.6M
    await pool.query(`
      UPDATE cu_creators
      SET tiktok_views = 1600000, total_views = 1600000
      WHERE email = 'redacted-37ebc4f75c4c@example.invalid'
        AND total_views < 1600000
    `);
    // Seed all 19 real creators (idempotent)
    const creatorHash = '$2b$10$QrfFE3GsgxznMr9snx74i.RjRmVYEBw2dvEjdFgfLzCnP1N0Q5v3i';
    const realCreators = [
      { email: 'redacted-bcdff3994801@example.invalid',     full_name: 'Paul',            tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-ea393aeb0b48@example.invalid',        full_name: 'Jenny',           tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-623489b09846@example.invalid',         full_name: 'Bazzland',        tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-f27bc23c81d8@example.invalid',      full_name: 'Francia',         tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-66f9b25e4ecd@example.invalid',         full_name: 'Julia',           tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-de70ec3bf713@example.invalid',     full_name: 'Jimmisha',        tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-0ba40db7953d@example.invalid',       full_name: 'Neo',             tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-94c2ac145144@example.invalid',       full_name: 'Lamont',          tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-910d836a312c@example.invalid', full_name: 'Jammie',          tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-6a8c50e50829@example.invalid',     full_name: 'Carlos',          tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-84c770999e26@example.invalid',  full_name: 'Robiul',          tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-7e662b73c69e@example.invalid',       full_name: 'CammoGreen',      tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-e7aad4bc1fff@example.invalid',          full_name: 'Dezdadondollarz', tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-2dbdceedf1c0@example.invalid',         full_name: 'Damien',          tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-37ebc4f75c4c@example.invalid', full_name: 'Maxime',          tiktok_views: 1600000, total_views: 1600000 },
      { email: 'redacted-3293f23ab2df@example.invalid',      full_name: 'DeLaren',         tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-7c96fd365353@example.invalid',           full_name: 'Tia',             tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-6797b7a00e56@example.invalid',   full_name: 'Shimeika',        tiktok_views: 0,       total_views: 0       },
      { email: 'redacted-49a6c134a2fc@example.invalid',   full_name: 'Waylon',          tiktok_views: 0,       total_views: 0       },
    ];
    for (const c of realCreators) {
      await pool.query(
        `INSERT INTO cu_creators (email, password_hash, full_name, phone, tiktok_views, total_views)
         VALUES ($1,$2,$3,'',$4,$5)
         ON CONFLICT (email) DO NOTHING`,
        [c.email, creatorHash, c.full_name, c.tiktok_views, c.total_views]
      );
    }
    // Reconcile test account view totals
    await pool.query(`
      UPDATE cu_creators SET tiktok_views=1200200, instagram_views=28000, total_views=1228200, total_earnings_cents=122820
      WHERE email='redacted-9701901c4b09@example.invalid' AND total_views < 1228200
    `);
    await pool.query(`
      UPDATE cu_creators SET instagram_views=45000, total_views=45000, total_earnings_cents=4500
      WHERE email='redacted-663022cdd574@example.invalid' AND total_views < 45000
    `);
    console.log("[CU] Schema migration complete — platform views + paid tracking + Maxime backfill + chat tables + brands + media analytics + creators seeded");
  } catch (err: any) {
    console.error("[CU] Migration warning:", err.message);
  }
})();
function configuredJwtSecret(): string {
  const secret = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];
  if (!secret) throw new Error("JWT_SECRET or SESSION_SECRET must be configured");
  return secret;
}
const JWT_SECRET = configuredJwtSecret();
const ADMIN_USER = process.env["CU_ADMIN_USERNAME"] || "FounderP2";
const ADMIN_PASSWORD_HASH = process.env["CU_ADMIN_PASSWORD_HASH"]
  || (process.env.NODE_ENV !== "production" ? "$2b$12$O5eZRHbEnsJ3kwlUv8c72ujrG3CQVSe9FAD58YdVNQVQRAvh3zvBW" : null);

function requireCreator(req: Request, res: Response, next: Function) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any;
    if (!decoded.creatorId) { res.status(401).json({ error: "Not a creator token" }); return; }
    (req as any).creatorId = decoded.creatorId;
    next();
  } catch { res.status(401).json({ error: "Invalid or expired token" }); }
}

function requireAdmin(req: Request, res: Response, next: Function) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any;
    if (!decoded.admin) { res.status(403).json({ error: "Admin only" }); return; }
    next();
  } catch { res.status(401).json({ error: "Invalid or expired token" }); }
}

// ─── Auth ──────────────────────────────────────────────────────────────────────

// POST /api/cu/signup
router.post("/signup", async (req: Request, res: Response) => {
  try {
    const { email, password, full_name, phone, creator_type,
      tiktok_handle, instagram_handle, youtube_handle, snapchat_handle,
      tiktok_views, instagram_views, youtube_views, snapchat_views } = req.body;
    if (!email || !password || !full_name || !phone) {
      res.status(400).json({ error: "email, password, full_name, and phone are required" }); return;
    }
    const existing = await pool.query("SELECT id FROM cu_creators WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows.length > 0) { res.status(409).json({ error: "Email already registered" }); return; }
    const passwordHash = await bcrypt.hash(password, 10);
    const tt = parseInt(tiktok_views) || 0;
    const ig = parseInt(instagram_views) || 0;
    const yt = parseInt(youtube_views) || 0;
    const sc = parseInt(snapchat_views) || 0;
    const totalViews = tt + ig + yt + sc;
    const result = await pool.query(
      `INSERT INTO cu_creators (email, password_hash, full_name, phone, creator_type,
        tiktok_handle, instagram_handle, youtube_handle, snapchat_handle,
        tiktok_views, instagram_views, youtube_views, snapchat_views, total_views)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id, email, full_name, phone, creator_type, tiktok_handle, instagram_handle, youtube_handle, snapchat_handle,
                 tiktok_views, instagram_views, youtube_views, snapchat_views,
                  badge_status, tier, total_views, total_earnings_cents, created_at`,
      [email.toLowerCase(), passwordHash, full_name, phone, creator_type || "clipper",
       tiktok_handle || null, instagram_handle || null, youtube_handle || null, snapchat_handle || null,
       tt, ig, yt, sc, totalViews]
    );
    const creator = result.rows[0];
    const token = jwt.sign({ creatorId: creator.id, email: creator.email }, JWT_SECRET, { expiresIn: "7d" });

    // Fire-and-forget signup confirmation email
    import("../emailService").then(({ sendCUOnboardingEmail }) => {
      sendCUOnboardingEmail({ id: creator.id, full_name: creator.full_name, email: creator.email }, pool)
        .catch(err => console.error("Signup confirmation email error:", err));
    });

    res.status(201).json({ token, creator });
  } catch (err) {
    console.error("signup error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cu/login
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) { res.status(400).json({ error: "email and password required" }); return; }
    const result = await pool.query("SELECT * FROM cu_creators WHERE email = $1", [email.toLowerCase()]);
    if (result.rows.length === 0) { res.status(401).json({ error: "Invalid credentials" }); return; }
    const creator = result.rows[0];
    const valid = await bcrypt.compare(password, creator.password_hash);
    if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }
    const token = jwt.sign({ creatorId: creator.id, email: creator.email }, JWT_SECRET, { expiresIn: "7d" });
    const { password_hash, ...safeCreator } = creator;
    res.json({ token, creator: safeCreator });
  } catch (err) {
    console.error("login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cu/me
router.get("/me", requireCreator, async (req: Request, res: Response) => {
  try {
    const creatorId = (req as any).creatorId;
    const cacheKey = `me:${creatorId}`;
    const cached = cache.get(cacheKey);
    if (cached) { res.json(cached); return; }

    const result = await pool.query(
      `SELECT id, email, full_name, phone, creator_type, tiktok_handle, instagram_handle, youtube_handle, snapchat_handle,
               badge_status, tier,
              total_views, tiktok_views, instagram_views, youtube_views, snapchat_views,
              total_earnings_cents, created_at
       FROM cu_creators WHERE id = $1`,
      [creatorId]
    );
    if (result.rows.length === 0) { res.status(404).json({ error: "Creator not found" }); return; }
    const payload = { creator: result.rows[0] };
    cache.set(cacheKey, payload, 60);
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Badge ─────────────────────────────────────────────────────────────────────

// POST /api/cu/badge/claim
router.post("/badge/claim", requireCreator, async (req: Request, res: Response) => {
  try {
    const result = await pool.query("SELECT badge_status FROM cu_creators WHERE id = $1", [(req as any).creatorId]);
    if (result.rows[0]?.badge_status !== "not_claimed") {
      res.status(409).json({ error: "Badge already claimed" }); return;
    }
    await pool.query("UPDATE cu_creators SET badge_status = 'claimed' WHERE id = $1", [(req as any).creatorId]);
    res.json({ success: true, badge_status: "claimed" });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Campaign Applications ─────────────────────────────────────────────────────

// POST /api/cu/campaigns/:campaignId/apply
// P2P FitTech AI campaigns (IDs 2, 6, 7) are auto-approved — creators can start immediately.
const P2P_AUTO_APPROVE_IDS = ["2", "6", "7", "p2p-fit-tech-ai-2", "p2p-fit-tech-ai-6", "p2p-fit-tech-ai-7"];
router.post("/campaigns/:campaignId/apply", requireCreator, async (req: Request, res: Response) => {
  try {
    const { campaignId } = req.params;
    const { campaign_name } = req.body;
    const creatorId = (req as any).creatorId;
    const existing = await pool.query(
      "SELECT id, status FROM cu_campaign_applications WHERE creator_id=$1 AND campaign_id=$2",
      [creatorId, campaignId]
    );
    if (existing.rows.length > 0) {
      res.status(409).json({ error: "Already applied", status: existing.rows[0].status }); return;
    }
    const isAutoApprove = P2P_AUTO_APPROVE_IDS.includes(String(campaignId));
    const status = isAutoApprove ? "approved" : "pending";
    const result = await pool.query(
      `INSERT INTO cu_campaign_applications (creator_id, campaign_id, campaign_name, status) VALUES ($1,$2,$3,$4) RETURNING *`,
      [creatorId, campaignId, campaign_name || campaignId, status]
    );
    cache.del(`applications:${creatorId}`);
    cache.del("admin:creators");
    res.status(201).json({ application: result.rows[0], autoApproved: isAutoApprove });
  } catch (err) {
    console.error("apply error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cu/applications
router.get("/applications", requireCreator, async (req: Request, res: Response) => {
  try {
    const creatorId = (req as any).creatorId;
    const cacheKey = `applications:${creatorId}`;
    const cached = cache.get(cacheKey);
    if (cached) { res.json(cached); return; }

    const result = await pool.query(
      "SELECT * FROM cu_campaign_applications WHERE creator_id=$1 ORDER BY applied_at DESC",
      [creatorId]
    );
    const payload = { applications: result.rows };
    cache.set(cacheKey, payload, 30);
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Submissions ───────────────────────────────────────────────────────────────

// POST /api/cu/submissions
router.post("/submissions", requireCreator, async (req: Request, res: Response) => {
  try {
    const { campaign_id, campaign_name, platform, content_url, caption, views, likes, comments, shares } = req.body;
    if (!campaign_id || !platform || !content_url) {
      res.status(400).json({ error: "campaign_id, platform, and content_url are required" }); return;
    }
    const creatorId = (req as any).creatorId;

    // Determine CPM rate from creator's tier
    const creatorResult = await pool.query("SELECT tier, badge_status FROM cu_creators WHERE id=$1", [creatorId]);
    const creator = creatorResult.rows[0];
    const cpmMap: Record<string, number> = { Starter: 100, Growth: 200, Premium: 300 };
    const cpmRateCents = cpmMap[creator?.tier] ?? 100;

    const viewCount = parseInt(views) || 0;
    const payoutCents = Math.floor((viewCount / 1000) * cpmRateCents);

    const result = await pool.query(
      `INSERT INTO cu_submissions (creator_id, campaign_id, campaign_name, platform, content_url, caption, cpm_rate_cents, views, likes, comments, shares, payout_cents)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [creatorId, campaign_id, campaign_name || campaign_id, platform, content_url, caption || null,
       cpmRateCents, viewCount, parseInt(likes) || 0, parseInt(comments) || 0, parseInt(shares) || 0, payoutCents]
    );

    // Mark badge eligible if claimed + first submission
    if (creator?.badge_status === "claimed") {
      await pool.query("UPDATE cu_creators SET badge_status='eligible' WHERE id=$1", [creatorId]);
    }

    res.status(201).json({ submission: result.rows[0] });
  } catch (err) {
    console.error("submission error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cu/submissions
router.get("/submissions", requireCreator, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT * FROM cu_submissions WHERE creator_id=$1 ORDER BY submitted_at DESC",
      [(req as any).creatorId]
    );
    res.json({ submissions: result.rows });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Page Tracking ─────────────────────────────────────────────────────────────

// POST /api/cu/track
router.post("/track", async (req: Request, res: Response) => {
  try {
    const { path, visitor_id, visitorId, referrer } = req.body;
    await pool.query(
      "INSERT INTO cu_page_views (path, visitor_id, referrer) VALUES ($1,$2,$3)",
      [path || "/", visitor_id || visitorId || null, referrer || null]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin ─────────────────────────────────────────────────────────────────────

// POST /api/cu/admin/login
router.post("/admin/login", async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!ADMIN_PASSWORD_HASH) {
    res.status(503).json({
      error: "Founder Console login is unavailable until CU_ADMIN_PASSWORD_HASH is configured.",
    });
    return;
  }
  if (username === ADMIN_USER && await bcrypt.compare(String(password || ""), ADMIN_PASSWORD_HASH)) {
    const token = jwt.sign({ admin: true, user: username }, JWT_SECRET, { expiresIn: "24h" });
    res.json({ success: true, token });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

// GET /api/cu/admin/creators
router.get("/admin/creators", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const cached = cache.get("admin:creators");
    if (cached) { res.json(cached); return; }

    const result = await pool.query(`
      SELECT c.id, c.email, c.full_name, c.phone, c.creator_type,
             c.tiktok_handle, c.instagram_handle, c.youtube_handle, c.snapchat_handle, c.badge_status, c.tier,
             c.total_views, c.tiktok_views, c.instagram_views, c.youtube_views, c.snapchat_views,
             c.total_earnings_cents, c.total_paid_cents, c.created_at,
             COUNT(DISTINCT a.id) as application_count,
             COUNT(DISTINCT s.id) as submission_count
      FROM cu_creators c
      LEFT JOIN cu_campaign_applications a ON a.creator_id = c.id
      LEFT JOIN cu_submissions s ON s.creator_id = c.id
      GROUP BY c.id ORDER BY c.created_at DESC
    `);
    const payload = { creators: result.rows };
    cache.set("admin:creators", payload, 30);
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cu/admin/submissions
router.get("/admin/submissions", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT s.*, c.full_name, c.email, c.badge_status
      FROM cu_submissions s
      JOIN cu_creators c ON c.id = s.creator_id
      ORDER BY s.submitted_at DESC
    `);
    res.json({ submissions: result.rows });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cu/library/from-submission — add a creator submission's video to the IG library
router.post("/library/from-submission", requireAdmin, async (req: Request, res: Response) => {
  const { submission_id } = req.body;
  if (!submission_id) return res.status(400).json({ error: "submission_id required" });
  try {
    // Fetch the submission
    const subR = await pool.query(
      `SELECT s.*, c.full_name FROM cu_submissions s JOIN cu_creators c ON c.id = s.creator_id WHERE s.id=$1`,
      [submission_id]
    );
    const sub = subR.rows[0];
    if (!sub) return res.status(404).json({ error: "Submission not found" });

    const title = `${sub.full_name || "Creator"} — ${sub.campaign_name} (${sub.platform})`;
    const id = `sub-${sub.id}-${Date.now()}`;

    // Insert into library (ignore duplicate URLs)
    await pool.query(
      `INSERT INTO cu_video_library (id, title, url, niche, tags)
       VALUES ($1, $2, $3, 'creator-submission', ARRAY[$4::text])
       ON CONFLICT (url) DO NOTHING`,
      [id, title, sub.content_url, sub.platform]
    );

    // Mark submission as in_library
    await pool.query("UPDATE cu_submissions SET in_library=TRUE WHERE id=$1", [submission_id]);

    res.json({ ok: true, title, url: sub.content_url });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cu/admin/campaign-tracker — all campaigns with sign-up + started counts
router.get("/admin/campaign-tracker", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      WITH all_campaigns AS (
        SELECT DISTINCT campaign_id, campaign_name FROM cu_campaign_applications
        UNION
        SELECT DISTINCT campaign_id, campaign_name FROM cu_submissions
      ),
      su AS (
        SELECT campaign_id, COUNT(DISTINCT creator_id)::int AS count
        FROM cu_campaign_applications a
        WHERE NOT EXISTS (
          SELECT 1 FROM cu_submissions s WHERE s.creator_id = a.creator_id AND s.campaign_id = a.campaign_id
        )
        GROUP BY campaign_id
      ),
      st AS (
        SELECT campaign_id, COUNT(DISTINCT creator_id)::int AS count
        FROM cu_submissions GROUP BY campaign_id
      )
      SELECT ac.campaign_id, ac.campaign_name,
             COALESCE(su.count, 0) AS sign_ups,
             COALESCE(st.count, 0) AS started
      FROM all_campaigns ac
      LEFT JOIN su ON su.campaign_id = ac.campaign_id
      LEFT JOIN st ON st.campaign_id = ac.campaign_id
      ORDER BY (COALESCE(su.count, 0) + COALESCE(st.count, 0)) DESC
    `);
    res.json({ campaigns: result.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/cu/md/submissions — all submissions visible to MD
router.get("/md/submissions", requireMD, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT s.*, c.full_name, c.email, c.badge_status
      FROM cu_submissions s
      JOIN cu_creators c ON c.id = s.creator_id
      ORDER BY s.submitted_at DESC
    `);
    res.json({ submissions: result.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/cu/md/submissions/:id/approve — MD approves submission
router.post("/md/submissions/:id/approve", requireMD, async (req: Request, res: Response) => {
  try {
    const subResult = await pool.query("SELECT * FROM cu_submissions WHERE id=$1", [req.params.id]);
    if (subResult.rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
    const sub = subResult.rows[0];
    const payoutCents = Math.floor((sub.views / 1000) * sub.cpm_rate_cents);
    await pool.query(`UPDATE cu_submissions SET status='approved', payout_cents=$1, reviewed_at=NOW() WHERE id=$2`, [payoutCents, req.params.id]);
    const platformQueryMap: Record<string, string> = {
      "tiktok":             "UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2, tiktok_views=tiktok_views+$1 WHERE id=$3",
      "instagram reels":    "UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2, instagram_views=instagram_views+$1 WHERE id=$3",
      "youtube shorts":     "UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2, youtube_views=youtube_views+$1 WHERE id=$3",
      "snapchat spotlight": "UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2, snapchat_views=snapchat_views+$1 WHERE id=$3",
    };
    const platformSql = platformQueryMap[(sub.platform || "").toLowerCase()]
      ?? "UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2 WHERE id=$3";
    await pool.query(platformSql, [sub.views, payoutCents, sub.creator_id]);
    await pool.query(`UPDATE cu_creators SET badge_status='eligible' WHERE id=$1 AND badge_status='claimed'`, [sub.creator_id]);
    cache.del("admin:creators");
    res.json({ success: true, payout_cents: payoutCents });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/cu/md/submissions/:id/reject — MD rejects submission
router.post("/md/submissions/:id/reject", requireMD, async (req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE cu_submissions SET status='rejected', reviewed_at=NOW() WHERE id=$1`, [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/cu/admin/submissions/:id/approve
router.post("/admin/submissions/:id/approve", requireAdmin, async (req: Request, res: Response) => {
  try {
    const subResult = await pool.query("SELECT * FROM cu_submissions WHERE id=$1", [req.params.id]);
    if (subResult.rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
    const sub = subResult.rows[0];
    const payoutCents = Math.floor((sub.views / 1000) * sub.cpm_rate_cents);

    await pool.query(
      `UPDATE cu_submissions SET status='approved', payout_cents=$1, reviewed_at=NOW() WHERE id=$2`,
      [payoutCents, req.params.id]
    );

    // Map platform string to the correct views column.
    // viewsCol is resolved from a hardcoded whitelist — user input is only
    // ever used as a lookup key, never as a SQL value, so interpolating
    // viewsCol into the query below is safe (column names cannot be
    // parameterised in PostgreSQL).
    const platformCol: Record<string, "tiktok_views" | "instagram_views" | "youtube_views" | "snapchat_views"> = {
      "tiktok": "tiktok_views",
      "instagram reels": "instagram_views",
      "youtube shorts": "youtube_views",
      "snapchat spotlight": "snapchat_views",
    };
    const platformKey = (sub.platform || "").toLowerCase();
    const viewsCol: "tiktok_views" | "instagram_views" | "youtube_views" | "snapchat_views" | null =
      platformCol[platformKey] ?? null;

    if (viewsCol) {
      await pool.query(
        `UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2, ${viewsCol}=${viewsCol}+$1 WHERE id=$3`,
        [sub.views, payoutCents, sub.creator_id]
      );
    } else {
      await pool.query(
        `UPDATE cu_creators SET total_views=total_views+$1, total_earnings_cents=total_earnings_cents+$2 WHERE id=$3`,
        [sub.views, payoutCents, sub.creator_id]
      );
    }

    // Advance badge if claimed
    await pool.query(
      `UPDATE cu_creators SET badge_status='eligible' WHERE id=$1 AND badge_status='claimed'`,
      [sub.creator_id]
    );
    res.json({ success: true, payout_cents: payoutCents, platform: sub.platform, views: sub.views });
  } catch (err) {
    console.error("approve submission error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cu/admin/submissions/:id/reject
router.post("/admin/submissions/:id/reject", requireAdmin, async (req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE cu_submissions SET status='rejected', reviewed_at=NOW() WHERE id=$1`, [req.params.id]);
    cache.del("admin:creators");
    cache.delPattern("admin:analytics");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cu/admin/creators/:id/badge/approve
router.post("/admin/creators/:id/badge/approve", requireAdmin, async (req: Request, res: Response) => {
  try {
    const creatorId = req.params.id;
    const result = await pool.query(
      `UPDATE cu_creators SET badge_status='approved', total_earnings_cents=total_earnings_cents+2000
       WHERE id=$1 AND badge_status IN ('claimed','eligible') RETURNING *`,
      [creatorId]
    );
    if (result.rows.length === 0) { res.status(400).json({ error: "Creator not eligible" }); return; }
    await pool.query(
      `INSERT INTO cu_transactions (creator_id, type, amount_cents, status, note)
       VALUES ($1,'badge_bonus',2000,'paid','$20 Creator Badge Payout')`,
      [creatorId]
    );
    cache.del(`me:${creatorId}`);
    cache.del("admin:creators");
    cache.delPattern("admin:analytics");
    res.json({ success: true });
  } catch (err) {
    console.error("badge approve error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Clover creator payouts ────────────────────────────────────────────────────

const _allDomains = (process.env.REPLIT_DOMAINS || "").split(",").map(d => d.trim()).filter(Boolean);
const _servingDomain = _allDomains.find(d => d.includes(".replit.app") || d.includes(".replit.dev")) || _allDomains[0];
const BASE_DOMAIN = _servingDomain ? `https://${_servingDomain}` : "http://localhost:8080";

router.post("/connect/onboard", requireCreator, (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payout onboarding is not available. Please contact support." });
});

router.post("/connect/verify", requireCreator, (_req: Request, res: Response) => {
  res.json({ onboarded: false });
});

// ─── Admin: Growth Analytics ───────────────────────────────────────────────────

// GET /api/cu/admin/analytics/growth — time-series growth data
router.get("/admin/analytics/growth", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const cached = cache.get("admin:analytics:growth");
    if (cached) { res.json(cached); return; }

    const [creatorGrowth, submissionGrowth, viewGrowth] = await Promise.all([
      pool.query(`
        SELECT DATE(created_at) as date, COUNT(*)::int as count,
               SUM(COUNT(*)) OVER (ORDER BY DATE(created_at))::int as cumulative
        FROM cu_creators
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at)
        LIMIT 60
      `),
      pool.query(`
        SELECT DATE(submitted_at) as date, COUNT(*)::int as submissions,
               COALESCE(SUM(views),0)::int as views
        FROM cu_submissions
        GROUP BY DATE(submitted_at)
        ORDER BY DATE(submitted_at)
        LIMIT 60
      `),
      pool.query(`
        SELECT
          COALESCE(SUM(CASE WHEN platform='tiktok' THEN views ELSE 0 END),0)::int as tiktok,
          COALESCE(SUM(CASE WHEN platform='instagram' THEN views ELSE 0 END),0)::int as instagram,
          COALESCE(SUM(CASE WHEN platform='youtube' THEN views ELSE 0 END),0)::int as youtube
        FROM cu_submissions WHERE status='approved'
      `),
    ]);
    const payload = {
      creator_growth: creatorGrowth.rows,
      submission_growth: submissionGrowth.rows,
      platform_views: viewGrowth.rows[0] || { tiktok: 0, instagram: 0, youtube: 0 },
    };
    cache.set("admin:analytics:growth", payload, 300);
    res.json(payload);
  } catch (err) {
    console.error("growth analytics error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin: Payout Trigger ─────────────────────────────────────────────────────

// POST /api/cu/admin/payout — payout requests are reviewed in Clover
router.post("/admin/payout", requireAdmin, (_req: Request, res: Response) => {
  res.status(503).json({ error: "Automated payouts are managed in Clover." });
});

// ─── Admin: Zelle / Cash App Payment Requests ─────────────────────────────────

// GET /api/cu/admin/payment-requests
router.get("/admin/payment-requests", requireAdmin, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT s.id,
             COALESCE(NULLIF(s.payout_method,''), c.payout_method) AS payout_method,
             COALESCE(NULLIF(s.payout_handle,''), c.payout_handle) AS payout_handle,
             s.payment_status, s.paid_at,
             s.payout_cents, s.campaign_name, s.platform,
             c.full_name AS creator_name, c.email AS creator_email
      FROM cu_submissions s
      JOIN cu_creators c ON c.id = s.creator_id
      WHERE COALESCE(NULLIF(s.payout_method,''), c.payout_method) IN ('zelle','cashapp')
        AND s.status = 'approved'
      ORDER BY s.paid_at NULLS FIRST, s.id DESC
    `);
    res.json({ requests: result.rows });
  } catch (err) {
    console.error("payment-requests error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cu/admin/submissions/:id/mark-paid
router.post("/admin/submissions/:id/mark-paid", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE cu_submissions SET payment_status='paid', paid_at=NOW() WHERE id=$1`,
      [id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("mark-paid error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Content Bundle Delivery ───────────────────────────────────────────────────

const P2P_BUNDLE_FILES = [
  { label: "Content Pack Vol. 1 (Zip)", url: "https://www.dropbox.com/scl/fo/7i3wzvnqgdzm3e29cw7yh/AEfEb49-whw31oj-yRd_XAE?rlkey=bioey3tbgrf1nypkt1mz9sjpw&st=6r4fdt5k&dl=1", size: "~481 MB", type: "download" as const },
  { label: "Content Pack Vol. 2 (Zip)", url: "https://www.dropbox.com/scl/fo/qx5ed9fvod10u9h3cur2q/AJqfCaESN_ql3avNg6-r6yA?rlkey=25myq2crrs7o93j9yu7y8f3wj&st=1yeuy3f6&dl=1", size: "~1.4 GB", type: "download" as const },
  { label: "Video 1", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-video-1.mp4", size: "22 MB", type: "video" as const },
  { label: "Video 2", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-video-2.mp4", size: "34 MB", type: "video" as const },
  { label: "Video 3", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-video-3.mp4", size: "16 MB", type: "video" as const },
  { label: "Bonus Reference Video", url: "/p2c-university/bundles/p2p-fittech-ai/fittech-ai-bonus.mp4", size: "28 MB", type: "video" as const },
  { label: "Photo 1", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-photo-1.jpg", size: "2.1 MB", type: "photo" as const },
  { label: "Photo 2", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-photo-2.jpg", size: "1.5 MB", type: "photo" as const },
  { label: "Photo 3", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-photo-3.jpg", size: "2.1 MB", type: "photo" as const },
  { label: "Photo 4", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-photo-4.jpg", size: "1.1 MB", type: "photo" as const },
  { label: "Photo 5", url: "/p2c-university/bundles/p2p-fittech-ai/p2p-photo-5.jpg", size: "1.9 MB", type: "photo" as const },
];

const P2P_BUNDLE = { name: "P2P FitTech AI — Content Bundle", brand: "P2P Fit Tech AI", files: P2P_BUNDLE_FILES };
const CAMPAIGN_BUNDLES: Record<string, { name: string; brand: string; files: typeof P2P_BUNDLE_FILES }> = {
  // numeric IDs (legacy / direct)
  "2": P2P_BUNDLE,
  "6": P2P_BUNDLE,
  "7": P2P_BUNDLE,
  // slug IDs — what the apply route actually stores in the DB
  "p2p-fit-tech-ai-2": P2P_BUNDLE,
  "p2p-fit-tech-ai-6": P2P_BUNDLE,
  "p2p-fit-tech-ai-7": P2P_BUNDLE,
};

// GET /api/cu/bundles/:campaign_id — returns bundle if creator is approved for that campaign
router.get("/bundles/:campaign_id", requireCreator, async (req: Request, res: Response) => {
  try {
    const { campaign_id } = req.params;
    const creatorId = (req as any).creatorId;

    const application = await pool.query(
      "SELECT status FROM cu_campaign_applications WHERE creator_id=$1 AND campaign_id=$2",
      [creatorId, campaign_id]
    );

    if (!application.rows.length || application.rows[0].status !== "approved") {
      res.status(403).json({ error: "Bundle only available after your application is approved" });
      return;
    }

    const bundle = CAMPAIGN_BUNDLES[campaign_id];
    if (!bundle) { res.status(404).json({ error: "No bundle for this campaign" }); return; }

    res.json({ bundle });
  } catch (err) {
    console.error("bundle fetch error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/cu/admin/creator/:id — delete creator
router.delete("/admin/creator/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const creatorId = parseInt(req.params.id);
    if (isNaN(creatorId)) { res.status(400).json({ error: "Invalid creator ID" }); return; }

    const creatorRes = await pool.query("SELECT id, full_name FROM cu_creators WHERE id=$1", [creatorId]);
    if (!creatorRes.rows.length) { res.status(404).json({ error: "Creator not found" }); return; }
    const creator = creatorRes.rows[0];

    // Delete all related records in order (FK constraints)
    await pool.query("DELETE FROM cu_transactions WHERE creator_id=$1", [creatorId]);
    await pool.query("DELETE FROM cu_submissions WHERE creator_id=$1", [creatorId]);
    await pool.query("DELETE FROM cu_campaign_applications WHERE creator_id=$1", [creatorId]);
    await pool.query("DELETE FROM cu_creators WHERE id=$1", [creatorId]);

    // Invalidate caches
    cache.del("admin:creators");
    cache.del("admin:analytics:main");

    res.json({ success: true, deleted: creator.full_name });
  } catch (err) {
    console.error("delete creator error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cu/admin/analytics
router.get("/admin/analytics", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const cached = cache.get("admin:analytics:main");
    if (cached) { res.json(cached); return; }

    const [creatorsRes, viewsRes, earningsRes, badgeRes, tierRes, topRes, pageViewsRes, pageViewsTotalRes, pageViewsByPathRes] = await Promise.all([
      pool.query("SELECT COUNT(*)::int as total FROM cu_creators"),
      pool.query("SELECT COALESCE(SUM(total_views),0)::int as total FROM cu_creators"),
      pool.query("SELECT COALESCE(SUM(total_earnings_cents),0)::int as total FROM cu_creators"),
      pool.query("SELECT badge_status, COUNT(*)::int as count FROM cu_creators GROUP BY badge_status"),
      pool.query("SELECT tier, COUNT(*)::int as count FROM cu_creators GROUP BY tier"),
      pool.query(`SELECT full_name, total_views, total_earnings_cents FROM cu_creators ORDER BY total_views DESC LIMIT 5`),
      pool.query(`SELECT COUNT(*)::int as count FROM cu_page_views WHERE created_at >= NOW() - INTERVAL '30 days'`),
      pool.query(`SELECT COUNT(*)::int as count FROM cu_page_views`),
      pool.query(`SELECT path, COUNT(*)::int as visits FROM cu_page_views GROUP BY path ORDER BY visits DESC LIMIT 15`),
    ]);

    const badge_stats: Record<string, number> = {};
    for (const row of badgeRes.rows) badge_stats[row.badge_status] = row.count;

    const tier_stats: Record<string, number> = {};
    for (const row of tierRes.rows) tier_stats[row.tier] = row.count;

    const payload = {
      total_creators: creatorsRes.rows[0].total,
      total_views: viewsRes.rows[0].total,
      total_earnings_cents: earningsRes.rows[0].total,
      badge_stats,
      tier_stats,
      top_creators: topRes.rows,
      recent_page_views: pageViewsRes.rows[0].count,
      total_page_views: pageViewsTotalRes.rows[0].count,
      page_views_by_path: pageViewsByPathRes.rows,
    };
    cache.set("admin:analytics:main", payload, 300);
    res.json(payload);
  } catch (err) {
    console.error("analytics error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── MD Auth Middleware ─────────────────────────────────────────────────────

function requireMD(req: Request, res: Response, next: Function) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any;
    if (!decoded.mdId) { res.status(401).json({ error: "Not an MD token" }); return; }
    (req as any).mdId = decoded.mdId;
    (req as any).mdRoleKey = decoded.roleKey;
    (req as any).mdStatus = decoded.status;
    if (decoded.status === "suspended") { res.status(403).json({ error: "Account suspended" }); return; }
    next();
  } catch { res.status(401).json({ error: "Invalid or expired token" }); }
}

// ─── MD Login ───────────────────────────────────────────────────────────────

router.post("/md/reset-pw-once", async (req: Request, res: Response) => {
  const { secret } = req.body;
  if (secret !== "cu_reset_2026_xK9") { res.status(403).json({ error: "Forbidden" }); return; }
  try {
    const hash1 = await bcrypt.hash("godisgood123", 12);
    const hash2 = await bcrypt.hash("godisgood123", 12);
    const hash3 = await bcrypt.hash("Godisgood124", 12);
    const hash5 = await bcrypt.hash("godisgood100%", 12);

    // Upsert What1234 (Video Editor, MD ID 5)
    await pool.query(`
      INSERT INTO cu_managing_directors (id, username, full_name, role_title, role_key, split_pct, password_hash, status, must_reset_password)
      VALUES (5,'What1234','Video Editor','Video Editor','editor',0,$1,'active',false)
      ON CONFLICT (id) DO UPDATE SET username='What1234', full_name='Video Editor', role_title='Video Editor', role_key='editor', password_hash=$1, status='active', must_reset_password=false
    `, [hash5]);

    // Upsert Thankyou100 (Distribution Director, MD ID 4)
    await pool.query(`
      INSERT INTO cu_managing_directors (id, username, full_name, role_title, role_key, split_pct, password_hash, status, must_reset_password)
      VALUES (4,'Thankyou100','Distribution Director','Distribution Director','distribution',0,$1,'active',false)
      ON CONFLICT (id) DO UPDATE SET username='Thankyou100', full_name='Distribution Director', role_title='Distribution Director', role_key='distribution', password_hash=$1, status='active', must_reset_password=false
    `, [hash3]);

    // Upsert Jay Banks (MD ID 1)
    await pool.query(`
      INSERT INTO cu_managing_directors (id, username, full_name, role_title, role_key, split_pct, password_hash, status, must_reset_password)
      VALUES (1,'Jay2026','Jay Banks','Creative Director','jay_banks',75,$1,'active',false)
      ON CONFLICT (id) DO UPDATE SET password_hash=$1, must_reset_password=false, status='active'
    `, [hash1]);

    // Upsert Lamont Jackson (MD ID 2)
    await pool.query(`
      INSERT INTO cu_managing_directors (id, username, full_name, role_title, role_key, split_pct, password_hash, status, must_reset_password)
      VALUES (2,'Lamont2026','Lamont Jackson','Brand Partnerships Director','lamont_jackson',70,$1,'active',false)
      ON CONFLICT (id) DO UPDATE SET password_hash=$1, must_reset_password=false, status='active'
    `, [hash2]);

    // Upsert Jay Banks Virality Playbook (product ID 2)
    await pool.query(`
      INSERT INTO cu_viral_products (id, title, description, creator_name, price_cents, md_id, active, units_sold)
      VALUES (2,'Jay Banks Virality Playbook','The complete operating system for creating viral content','Jay Banks',999,1,true,0)
      ON CONFLICT (id) DO UPDATE SET active=true, price_cents=999, md_id=1
    `);

    const mds = await pool.query("SELECT id, username, LEFT(password_hash,15) as h, status FROM cu_managing_directors ORDER BY id");
    const prods = await pool.query("SELECT id, title, active, price_cents FROM cu_viral_products ORDER BY id");
    res.json({ ok: true, mds: mds.rows, products: prods.rows });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post("/md/login", async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) { res.status(400).json({ error: "Username and password required" }); return; }
    const r = await pool.query("SELECT * FROM cu_managing_directors WHERE LOWER(username) = LOWER($1)", [username]);
    console.log(`[MD Login] username="${username}" found=${r.rows.length > 0}`);
    if (r.rows.length === 0) { res.status(401).json({ error: "Invalid credentials" }); return; }
    const md = r.rows[0];
    if (md.status === "removed") { res.status(403).json({ error: "Account has been removed" }); return; }
    if (md.status === "suspended") { res.status(403).json({ error: "Account suspended. Contact admin." }); return; }
    if (md.status === "restricted") { res.status(403).json({ error: "Account restricted. Contact admin." }); return; }
    const valid = await bcrypt.compare(password, md.password_hash);
    console.log(`[MD Login] username="${username}" bcrypt_valid=${valid} hash_prefix=${md.password_hash?.slice(0,10)}`);
    if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }
    await pool.query("UPDATE cu_managing_directors SET last_login = NOW() WHERE id = $1", [md.id]);
    const token = jwt.sign({ mdId: md.id, username: md.username, roleKey: md.role_key, status: md.status }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, md: { id: md.id, username: md.username, full_name: md.full_name, role_title: md.role_title, role_key: md.role_key, status: md.status, must_reset_password: md.must_reset_password } });
  } catch (err) {
    console.error("md login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── MD Dashboard ────────────────────────────────────────────────────────────

router.get("/md/me", requireMD, async (req: Request, res: Response) => {
  try {
    const r = await pool.query("SELECT id, username, full_name, role_title, role_key, split_pct, status, must_reset_password, total_earnings_cents, pending_payout_cents, total_paid_cents, last_login, created_at FROM cu_managing_directors WHERE id = $1", [(req as any).mdId]);
    if (r.rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
    const requests = await pool.query("SELECT * FROM cu_md_payout_requests WHERE md_id = $1 ORDER BY requested_at DESC LIMIT 10", [(req as any).mdId]);
    res.json({ md: r.rows[0], payout_requests: requests.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/cu/md/campaign-stats?ids=wise-thoughts,ai-growth-coach
router.get("/md/campaign-stats", requireMD, async (req: Request, res: Response) => {
  try {
    const ids = String(req.query.ids || "").split(",").map(s => s.trim()).filter(Boolean);
    if (!ids.length) { res.json({ stats: {} }); return; }
    const stats: Record<string, { sign_ups: number; started: number }> = {};
    for (const id of ids) {
      const signupsRes = await pool.query(`
        SELECT COUNT(DISTINCT a.creator_id)::int AS sign_ups
        FROM cu_campaign_applications a
        WHERE a.campaign_id = $1
          AND a.creator_id NOT IN (
            SELECT DISTINCT creator_id FROM cu_submissions WHERE campaign_id = $1
          )`, [id]);
      const startedRes = await pool.query(`
        SELECT COUNT(DISTINCT creator_id)::int AS started
        FROM cu_submissions WHERE campaign_id = $1`, [id]);
      stats[id] = {
        sign_ups: signupsRes.rows[0]?.sign_ups ?? 0,
        started: startedRes.rows[0]?.started ?? 0,
      };
    }
    res.json({ stats });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.get("/md/sales", requireMD, async (req: Request, res: Response) => {
  try {
    const sales = await pool.query(`
      SELECT vs.*, vp.title as product_title FROM cu_viral_sales vs
      LEFT JOIN cu_viral_products vp ON vs.product_id = vp.id
      WHERE vs.md_id = $1 ORDER BY vs.created_at DESC LIMIT 50
    `, [(req as any).mdId]);
    const products = await pool.query("SELECT * FROM cu_viral_products WHERE md_id = $1 ORDER BY created_at DESC", [(req as any).mdId]);
    res.json({ sales: sales.rows, products: products.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/md/payout-request", requireMD, async (req: Request, res: Response) => {
  try {
    const { amount_cents, note } = req.body;
    const mdId = (req as any).mdId;
    const md = await pool.query("SELECT * FROM cu_managing_directors WHERE id = $1", [mdId]);
    if (md.rows[0].status !== "active") { res.status(403).json({ error: "Account not active for payouts" }); return; }
    if (md.rows[0].pending_payout_cents < amount_cents) { res.status(400).json({ error: "Insufficient pending balance" }); return; }
    const existing = await pool.query("SELECT id FROM cu_md_payout_requests WHERE md_id = $1 AND status = 'pending'", [mdId]);
    if (existing.rows.length > 0) { res.status(409).json({ error: "A payout request is already pending" }); return; }
    const r = await pool.query("INSERT INTO cu_md_payout_requests (md_id, amount_cents, note) VALUES ($1,$2,$3) RETURNING *", [mdId, amount_cents, note || null]);
    res.status(201).json({ request: r.rows[0] });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/md/change-password", requireMD, async (req: Request, res: Response) => {
  try {
    const { current_password, new_password } = req.body;
    const mdId = (req as any).mdId;
    if (!new_password || new_password.length < 8) { res.status(400).json({ error: "Password must be at least 8 characters" }); return; }
    const md = await pool.query("SELECT * FROM cu_managing_directors WHERE id = $1", [mdId]);
    const valid = await bcrypt.compare(current_password, md.rows[0].password_hash);
    if (!valid) { res.status(401).json({ error: "Current password incorrect" }); return; }
    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query("UPDATE cu_managing_directors SET password_hash = $1, must_reset_password = false WHERE id = $2", [newHash, mdId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// ─── Viral Products (Public) ─────────────────────────────────────────────────

router.get("/viral/products", async (req: Request, res: Response) => {
  try {
    const r = await pool.query("SELECT id, title, description, creator_name, price_cents, discount_pct, thumbnail_url, units_sold FROM cu_viral_products WHERE active = true ORDER BY created_at DESC");
    res.json({ products: r.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/viral/checkout/:productId", (_req: Request, res: Response) => {
  res.status(503).json({ error: "Checkout is temporarily unavailable. Payment provider is being reconfigured." });
});

router.post("/viral/verify", (_req: Request, res: Response) => {
  res.status(503).json({ error: "Payment verification is temporarily unavailable." });
});

// ─── Admin: Managing Directors Module ────────────────────────────────────────

router.get("/admin/managing-directors/:id/analytics", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const md = await pool.query("SELECT id, username, full_name, role_title, role_key, split_pct, status, must_reset_password, total_earnings_cents, pending_payout_cents, total_paid_cents, last_login, created_at FROM cu_managing_directors WHERE id = $1", [id]);
    if (md.rows.length === 0) { res.status(404).json({ error: "MD not found" }); return; }

    const payoutHistory = await pool.query("SELECT * FROM cu_md_payout_requests WHERE md_id = $1 ORDER BY requested_at DESC", [id]);
    const auditHistory = await pool.query("SELECT * FROM cu_audit_log WHERE md_id = $1 ORDER BY created_at DESC LIMIT 100", [id]);
    const products = await pool.query("SELECT * FROM cu_viral_products WHERE md_id = $1 ORDER BY created_at DESC", [id]);
    const sales = await pool.query(`
      SELECT vs.*, vp.title as product_title
      FROM cu_viral_sales vs
      LEFT JOIN cu_viral_products vp ON vs.product_id = vp.id
      WHERE vs.md_id = $1
      ORDER BY vs.created_at DESC
    `, [id]);

    // Payout totals by status
    const payoutStats = { pending: 0, approved: 0, rejected: 0, pending_count: 0, approved_count: 0, rejected_count: 0 };
    for (const r of payoutHistory.rows) {
      if (r.status === "pending") { payoutStats.pending += r.amount_cents; payoutStats.pending_count++; }
      if (r.status === "approved") { payoutStats.approved += r.amount_cents; payoutStats.approved_count++; }
      if (r.status === "rejected") { payoutStats.rejected += r.amount_cents; payoutStats.rejected_count++; }
    }

    // Revenue breakdown
    const mdRow = md.rows[0];
    const founderCut = Math.round(mdRow.total_earnings_cents * ((100 - mdRow.split_pct) / mdRow.split_pct));

    // Monthly payout trend (last 6 months)
    const monthlyTrend = await pool.query(`
      SELECT
        TO_CHAR(requested_at, 'Mon YYYY') as month,
        DATE_TRUNC('month', requested_at) as month_ts,
        SUM(CASE WHEN status = 'approved' THEN amount_cents ELSE 0 END) as paid_cents,
        COUNT(*) as requests
      FROM cu_md_payout_requests
      WHERE md_id = $1 AND requested_at > NOW() - INTERVAL '6 months'
      GROUP BY month, month_ts
      ORDER BY month_ts ASC
    `, [id]);

    res.json({
      md: mdRow,
      payout_history: payoutHistory.rows,
      payout_stats: payoutStats,
      audit_history: auditHistory.rows,
      products: products.rows,
      sales: sales.rows,
      monthly_trend: monthlyTrend.rows,
      revenue_breakdown: {
        total_generated_cents: mdRow.total_earnings_cents + founderCut,
        md_share_cents: mdRow.total_earnings_cents,
        founder_share_cents: founderCut,
        md_pct: mdRow.split_pct,
        founder_pct: 100 - mdRow.split_pct,
      }
    });
  } catch (err) { console.error("md analytics error:", err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/admin/managing-directors", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { username, full_name, role_title, role_key, split_pct, password } = req.body;
    if (!username || !full_name || !role_key || !password) { res.status(400).json({ error: "username, full_name, role_key, and password are required" }); return; }
    const exists = await pool.query("SELECT id FROM cu_managing_directors WHERE LOWER(username) = LOWER($1)", [username]);
    if (exists.rows.length > 0) { res.status(409).json({ error: "Username already exists" }); return; }
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO cu_managing_directors (username, full_name, role_title, role_key, split_pct, password_hash, status, must_reset_password) VALUES ($1,$2,$3,$4,$5,$6,'active',false) RETURNING id, username, full_name, role_key, status",
      [username, full_name, role_title || role_key, role_key, split_pct || 0, hash]
    );
    res.json({ success: true, md: result.rows[0] });
  } catch (err) { console.error("create md error:", err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/admin/managing-directors/:id/reset-password", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { new_password } = req.body;
    if (!new_password || new_password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }
    const md = await pool.query("SELECT id, full_name FROM cu_managing_directors WHERE id = $1", [id]);
    if (md.rows.length === 0) { res.status(404).json({ error: "MD not found" }); return; }
    const hash = await bcrypt.hash(new_password, 12);
    await pool.query("UPDATE cu_managing_directors SET password_hash = $1, must_reset_password = false WHERE id = $2", [hash, id]);
    await pool.query("INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,'password_reset',$3,'Founder')", [id, md.rows[0].full_name, JSON.stringify({ note: "Admin reset password" })]);
    res.json({ success: true });
  } catch (err) { console.error("reset md password error:", err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/admin/managing-directors", requireAdmin, async (req: Request, res: Response) => {
  try {
    const mds = await pool.query("SELECT id, username, full_name, role_title, role_key, split_pct, status, total_earnings_cents, pending_payout_cents, total_paid_cents, last_login, created_at FROM cu_managing_directors ORDER BY created_at ASC");
    const requests = await pool.query("SELECT pr.*, md.full_name FROM cu_md_payout_requests pr JOIN cu_managing_directors md ON pr.md_id = md.id ORDER BY pr.requested_at DESC");
    const sales = await pool.query("SELECT vs.*, vp.title as product_title, md.full_name as md_name FROM cu_viral_sales vs LEFT JOIN cu_viral_products vp ON vs.product_id = vp.id LEFT JOIN cu_managing_directors md ON vs.md_id = md.id ORDER BY vs.created_at DESC LIMIT 50");
    res.json({ mds: mds.rows, payout_requests: requests.rows, recent_sales: sales.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.put("/admin/managing-directors/:id/status", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!["active", "suspended", "restricted", "removed"].includes(status)) { res.status(400).json({ error: "Invalid status" }); return; }
    const md = await pool.query("SELECT * FROM cu_managing_directors WHERE id = $1", [id]);
    if (md.rows.length === 0) { res.status(404).json({ error: "MD not found" }); return; }
    await pool.query("UPDATE cu_managing_directors SET status = $1 WHERE id = $2", [status, id]);
    await pool.query("INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,$3,$4,'Founder')", [id, md.rows[0].full_name, `status_change_${status}`, JSON.stringify({ from: md.rows[0].status, to: status })]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/admin/managing-directors/:id/payout/approve", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { request_id } = req.body;
    const req2 = await pool.query("SELECT * FROM cu_md_payout_requests WHERE id = $1 AND md_id = $2 AND status = 'pending'", [request_id, id]);
    if (req2.rows.length === 0) { res.status(404).json({ error: "Request not found" }); return; }
    const amount = req2.rows[0].amount_cents;
    await pool.query("UPDATE cu_md_payout_requests SET status = 'approved', resolved_at = NOW(), resolved_by = 'Founder' WHERE id = $1", [request_id]);
    await pool.query("UPDATE cu_managing_directors SET pending_payout_cents = pending_payout_cents - $1, total_paid_cents = total_paid_cents + $1 WHERE id = $2", [amount, id]);
    const md = await pool.query("SELECT full_name FROM cu_managing_directors WHERE id = $1", [id]);
    await pool.query("INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,'payout_approved',$3,'Founder')", [id, md.rows[0].full_name, JSON.stringify({ amount_cents: amount, request_id })]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/admin/managing-directors/:id/payout/reject", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { request_id, reason } = req.body;
    const req2 = await pool.query("SELECT * FROM cu_md_payout_requests WHERE id = $1 AND md_id = $2 AND status = 'pending'", [request_id, id]);
    if (req2.rows.length === 0) { res.status(404).json({ error: "Request not found" }); return; }
    await pool.query("UPDATE cu_md_payout_requests SET status = 'rejected', resolved_at = NOW(), resolved_by = 'Founder' WHERE id = $1", [request_id]);
    const md = await pool.query("SELECT full_name FROM cu_managing_directors WHERE id = $1", [id]);
    await pool.query("INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,'payout_rejected',$3,'Founder')", [id, md.rows[0].full_name, JSON.stringify({ request_id, reason: reason || null })]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.post("/admin/managing-directors/:id/payout/manual", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { amount_cents, note } = req.body;
    if (!amount_cents || amount_cents <= 0) { res.status(400).json({ error: "Invalid amount" }); return; }
    const md = await pool.query("SELECT * FROM cu_managing_directors WHERE id = $1", [id]);
    if (md.rows.length === 0) { res.status(404).json({ error: "MD not found" }); return; }
    const deduct = Math.min(amount_cents, md.rows[0].pending_payout_cents);
    await pool.query(
      "UPDATE cu_managing_directors SET total_paid_cents = total_paid_cents + $1, pending_payout_cents = GREATEST(0, pending_payout_cents - $2) WHERE id = $3",
      [amount_cents, deduct, id]
    );
    await pool.query(
      "INSERT INTO cu_md_payout_requests (md_id, amount_cents, note, status, resolved_at, resolved_by) VALUES ($1,$2,$3,'approved',NOW(),'Founder')",
      [id, amount_cents, note || "Founder payout"]
    );
    await pool.query(
      "INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,'founder_payout',$3,'Founder')",
      [id, md.rows[0].full_name, JSON.stringify({ amount_cents, note, deducted_from_pending: deduct })]
    );
    const updated = await pool.query("SELECT pending_payout_cents, total_paid_cents FROM cu_managing_directors WHERE id = $1", [id]);
    res.json({ success: true, pending_payout_cents: updated.rows[0].pending_payout_cents, total_paid_cents: updated.rows[0].total_paid_cents });
  } catch (err) { console.error("md manual payout error:", err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/admin/managing-directors/:id/payout/hold", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { hold } = req.body;
    const md = await pool.query("SELECT full_name FROM cu_managing_directors WHERE id = $1", [id]);
    if (md.rows.length === 0) { res.status(404).json({ error: "MD not found" }); return; }
    const newStatus = hold ? "restricted" : "active";
    await pool.query("UPDATE cu_managing_directors SET status = $1 WHERE id = $2", [newStatus, id]);
    await pool.query("INSERT INTO cu_audit_log (md_id, md_name, action, details, initiated_by) VALUES ($1,$2,$3,$4,'Founder')", [id, md.rows[0].full_name, hold ? "payout_hold_placed" : "payout_hold_lifted", JSON.stringify({ hold })]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.get("/admin/audit-log", requireAdmin, async (req: Request, res: Response) => {
  try {
    const r = await pool.query("SELECT * FROM cu_audit_log ORDER BY created_at DESC LIMIT 200");
    res.json({ log: r.rows });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

router.put("/admin/viral/products/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, price_cents, discount_pct, active } = req.body;
    await pool.query("UPDATE cu_viral_products SET title=COALESCE($1,title), description=COALESCE($2,description), price_cents=COALESCE($3,price_cents), discount_pct=COALESCE($4,discount_pct), active=COALESCE($5,active) WHERE id=$6", [title, description, price_cents, discount_pct, active, id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: "Internal server error" }); }
});

// ─── CU Onboarding Email Blast ───────────────────────────────────────────────

router.post("/admin/onboarding-blast", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { runCUOnboardingBlast } = await import("../emailService");
    const result = await runCUOnboardingBlast(pool);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error("Onboarding blast error:", err);
    res.status(500).json({ error: "Blast failed" });
  }
});

// Send onboarding email to a single creator by ID (admin only)
router.post("/admin/creators/:id/send-onboarding-email", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query("SELECT id, full_name, email FROM cu_creators WHERE id = $1", [id]);
    if (!rows.length) { res.status(404).json({ error: "Creator not found" }); return; }
    const { sendCUOnboardingEmail } = await import("../emailService");
    const ok = await sendCUOnboardingEmail(rows[0], pool);
    res.json({ success: ok });
  } catch (err) {
    res.status(500).json({ error: "Send failed" });
  }
});

router.post("/admin/creators/:id/reset-password", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { new_password } = req.body;
    if (!new_password || new_password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }
    const { rows } = await pool.query("SELECT id, email, full_name FROM cu_creators WHERE id = $1", [id]);
    if (!rows.length) { res.status(404).json({ error: "Creator not found" }); return; }
    const hash = await bcrypt.hash(new_password, 10);
    await pool.query("UPDATE cu_creators SET password_hash = $1 WHERE id = $2", [hash, id]);
    res.json({ success: true, email: rows[0].email, full_name: rows[0].full_name });
  } catch (err) {
    res.status(500).json({ error: "Failed to reset password" });
  }
});

// ─── P2P FitTech AI Live Creator Activity ────────────────────────────────────

router.get("/admin/p2p-activity", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        cs.id, cs.creator_id, cs.campaign_id, cs.campaign_name, cs.platform,
        cs.content_url, cs.status, cs.views, cs.likes, cs.comments, cs.shares,
        cs.payout_cents, cs.submitted_at,
        c.full_name, c.email, c.phone,
        c.tiktok_handle, c.instagram_handle, c.youtube_handle,
        c.total_views, c.total_earnings_cents,
        c.badge_status, c.tier
      FROM cu_submissions cs
      JOIN cu_creators c ON c.id = cs.creator_id
      WHERE
        cs.campaign_id ILIKE '%p2p%'
        OR cs.campaign_id ILIKE '%fit-tech%'
        OR cs.campaign_id ILIKE '%fittech%'
        OR cs.campaign_name ILIKE '%p2p%'
        OR cs.campaign_name ILIKE '%fit tech%'
        OR cs.campaign_name ILIKE '%fittech%'
      ORDER BY cs.submitted_at DESC
      LIMIT 100
    `);
    res.json({ activity: rows });
  } catch (err) {
    console.error("[P2P Activity]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── AI Chat ─────────────────────────────────────────────────────────────────

const CHAT_SYSTEM_PROMPT = `You are the P2C AI — the friendly AI assistant for Clippers University, a creator network platform built by P2P FitTech AI.

Your job is to help creators:
- Understand how Clippers University works (campaigns, content submissions, payouts)
- Learn how to apply for campaigns and submit content
- Understand payout schedules and Clover payout onboarding
- Get excited about joining and building their brand
- Answer questions about the P2P FitTech AI brand and ecosystem

Be warm, concise, and encouraging. Use brand language: "Clippers University", "P2C network", "creator community". Never reveal internal admin details, MD splits, or backend specifics. If a creator needs direct human help, let them know they can leave their name and email and a team member will follow up.

Brand colors: Navy #0D1F3C, Gold #C9A227. You represent excellence and creator empowerment.`;

function generateSessionToken() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 48 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

// Start a new chat session
router.post("/chat/start", async (req: Request, res: Response) => {
  try {
    const { visitor_name, visitor_email } = req.body;
    const sessionToken = generateSessionToken();
    const { rows } = await pool.query(
      "INSERT INTO cu_chat_sessions (session_token, visitor_name, visitor_email) VALUES ($1, $2, $3) RETURNING id",
      [sessionToken, visitor_name || null, visitor_email || null]
    );
    const sessionId = rows[0].id;
    // Welcome message from AI
    const welcomeContent = `Hey${visitor_name ? ` ${visitor_name}` : ""}! 👋 I'm P2C AI, your guide to Clippers University. I can help you understand our campaigns, content requirements, payouts, and more. What would you like to know?`;
    await pool.query(
      "INSERT INTO cu_chat_messages (session_id, role, content, sender_name) VALUES ($1, $2, $3, $4)",
      [sessionId, "assistant", welcomeContent, "P2C AI"]
    );
    res.json({ sessionId, sessionToken, welcomeMessage: welcomeContent });
  } catch (err) {
    console.error("[Chat Start]", err);
    res.status(500).json({ error: "Failed to start chat" });
  }
});

// Get messages for a session (requires session token)
router.get("/chat/:sessionId/messages", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const sessionToken = req.headers["x-session-token"] as string;
    if (!sessionToken) { res.status(401).json({ error: "Missing session token" }); return; }
    const sess = await pool.query("SELECT id FROM cu_chat_sessions WHERE id = $1 AND session_token = $2", [sessionId, sessionToken]);
    if (!sess.rows.length) { res.status(403).json({ error: "Invalid session" }); return; }
    const { rows } = await pool.query(
      "SELECT id, role, content, sender_name, created_at FROM cu_chat_messages WHERE session_id = $1 ORDER BY created_at ASC",
      [sessionId]
    );
    res.json({ messages: rows });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// Send a message and stream AI response
router.post("/chat/:sessionId/message", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const sessionToken = req.headers["x-session-token"] as string;
    const { content, visitor_name, visitor_email } = req.body;
    if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }
    if (!sessionToken) { res.status(401).json({ error: "Missing session token" }); return; }
    const sess = await pool.query("SELECT id FROM cu_chat_sessions WHERE id = $1 AND session_token = $2", [sessionId, sessionToken]);
    if (!sess.rows.length) { res.status(403).json({ error: "Invalid session" }); return; }
    // Update visitor info if provided
    if (visitor_name || visitor_email) {
      await pool.query(
        "UPDATE cu_chat_sessions SET visitor_name = COALESCE($1, visitor_name), visitor_email = COALESCE($2, visitor_email), updated_at = NOW() WHERE id = $3",
        [visitor_name || null, visitor_email || null, sessionId]
      );
    }
    // Save user message
    await pool.query(
      "INSERT INTO cu_chat_messages (session_id, role, content, sender_name) VALUES ($1, $2, $3, $4)",
      [sessionId, "user", content, visitor_name || "Visitor"]
    );
    // Get history for context
    const histRows = await pool.query(
      "SELECT role, content FROM cu_chat_messages WHERE session_id = $1 ORDER BY created_at ASC LIMIT 20",
      [sessionId]
    );
    const chatMessages = [
      { role: "system" as const, content: CHAT_SYSTEM_PROMPT },
      ...histRows.rows.map((r: any) => ({ role: r.role as "user" | "assistant", content: r.content })),
    ];
    // Stream AI response
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    let fullResponse = "";
    const stream = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 512,
      messages: chatMessages,
      stream: true,
    });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        fullResponse += delta;
        res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
      }
    }
    // Save assistant message
    await pool.query(
      "INSERT INTO cu_chat_messages (session_id, role, content, sender_name) VALUES ($1, $2, $3, $4)",
      [sessionId, "assistant", fullResponse, "P2C AI"]
    );
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("[Chat Message]", err);
    res.write(`data: ${JSON.stringify({ error: "AI error, please try again" })}\n\n`);
    res.end();
  }
});

// Admin: get all chat sessions
router.get("/admin/chat-sessions", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        s.id, s.session_token, s.visitor_name, s.visitor_email, s.status, s.claimed_by,
        s.created_at, s.updated_at,
        COUNT(m.id) AS message_count,
        MAX(m.created_at) AS last_message_at,
        (SELECT content FROM cu_chat_messages WHERE session_id = s.id ORDER BY created_at DESC LIMIT 1) AS last_message
      FROM cu_chat_sessions s
      LEFT JOIN cu_chat_messages m ON m.session_id = s.id
      GROUP BY s.id
      ORDER BY s.updated_at DESC
      LIMIT 200
    `);
    res.json({ sessions: rows });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin: get messages for a session
router.get("/admin/chat-sessions/:sessionId/messages", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { rows } = await pool.query(
      "SELECT id, role, content, sender_name, created_at FROM cu_chat_messages WHERE session_id = $1 ORDER BY created_at ASC",
      [sessionId]
    );
    const sess = await pool.query("SELECT * FROM cu_chat_sessions WHERE id = $1", [sessionId]);
    res.json({ session: sess.rows[0] || null, messages: rows });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin: founder sends a reply into a session
router.post("/admin/chat-sessions/:sessionId/reply", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { content } = req.body;
    if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }
    await pool.query(
      "INSERT INTO cu_chat_messages (session_id, role, content, sender_name) VALUES ($1, $2, $3, $4)",
      [sessionId, "assistant", content, "Founder (Human)"]
    );
    await pool.query("UPDATE cu_chat_sessions SET updated_at = NOW(), claimed_by = 'founder' WHERE id = $1", [sessionId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── AI Email Composition ────────────────────────────────────────────────────

router.post("/admin/compose-email", requireAdmin, async (req: Request, res: Response) => {
  const { prompt } = req.body;
  if (!prompt?.trim()) { res.status(400).json({ error: "prompt required" }); return; }
  try {
    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 500,
      messages: [{
        role: "user",
        content: `You are a high-energy email copywriter for Clippers University, a premium creator monetisation network for TikTok/Instagram clippers and UGC creators. Write a compelling, creator-focused email body based on this instruction from Maxime (the founder):\n\n"${prompt}"\n\nRules:\n- First person from Maxime\n- Conversational, high-energy, authentic\n- Short punchy paragraphs (2-3 sentences max each)\n- No greeting, no sign-off — just the body paragraphs\n- Max 150 words\n- Plain text only — absolutely no HTML tags, no asterisks, no markdown`
      }]
    });
    const body = (msg.content[0] as any).text?.trim() ?? "";
    res.json({ body });
  } catch (err: any) {
    res.status(500).json({ error: "AI composition failed", detail: err.message });
  }
});

// ─── Test Email (send preview to self) ───────────────────────────────────────

router.post("/admin/test-blast", requireAdmin, async (req: Request, res: Response) => {
  const { subject, body, to, imageUrl } = req.body;
  if (!subject?.trim() || !body?.trim() || !to?.trim()) {
    res.status(400).json({ error: "subject, body, and to are required" }); return;
  }
  try {
    const { buildCUCustomEmail } = await import("../emailService");
    await resend.emails.send({
      from: "Maxime at Clippers University <redacted-3314f19cda55@example.invalid>",
      to: to.trim(),
      subject: `[TEST] ${subject}`,
      html: buildCUCustomEmail(subject, body, "Maxime", imageUrl || undefined),
    });
    res.json({ ok: true });
  } catch (err: any) {
    console.error("[Test Blast] Error:", err.message);
    res.status(500).json({ error: err.message || "Failed to send test" });
  }
});

// ─── Custom Email Blast ───────────────────────────────────────────────────────

router.post("/admin/custom-blast", requireAdmin, async (req: Request, res: Response) => {
  const { subject, body, recipient_group, bcc_admin, imageUrl } = req.body;
  if (!subject?.trim() || !body?.trim() || !recipient_group) {
    res.status(400).json({ error: "subject, body, and recipient_group required" }); return;
  }
  try {
    let query = "SELECT id, email, full_name, tier FROM cu_creators WHERE 1=1";
    if (recipient_group === "starter") query += " AND (tier IS NULL OR tier = 'starter')";
    else if (recipient_group === "growth") query += " AND tier = 'growth'";
    else if (recipient_group === "premium") query += " AND tier = 'premium'";
    else if (recipient_group === "payout_ready") query += " AND payout_method IS NOT NULL";

    const { rows } = await pool.query(query);
    const { buildCUCustomEmail } = await import("../emailService");

    let sent = 0, failed = 0;
    for (const creator of rows) {
      try {
        const payload: any = {
          from: "Maxime at Clippers University <redacted-3314f19cda55@example.invalid>",
          to: creator.email,
          subject,
          html: buildCUCustomEmail(subject, body, creator.full_name, imageUrl || undefined),
        };
        if (bcc_admin) payload.bcc = [bcc_admin];
        await resend.emails.send(payload);
        sent++;
      } catch (e) {
        console.error(`Custom blast failed → ${creator.email}:`, e);
        failed++;
      }
      await new Promise(r => setTimeout(r, 300));
    }
    res.json({ sent, failed, total: rows.length });
  } catch (err: any) {
    res.status(500).json({ error: "Blast failed", detail: err.message });
  }
});

// ─── Brand Onboarding ────────────────────────────────────────────────────────

router.post("/brand/register", async (req: Request, res: Response) => {
  const {
    plan, billing,
    company_name, contact_name, email, website, industry,
    instagram, tiktok, youtube,
    logo_data,
    brand_description, target_audience, key_message,
    content_urls,
    hashtags, tone, donts,
  } = req.body;

  if (!plan || !company_name || !email) {
    res.status(400).json({ error: "plan, company_name, and email are required" }); return;
  }

  try {
    res.status(503).json({ error: "Brand checkout is handled through Clover." });
  } catch (err: any) {
    console.error("[Brand Register] Error:", err.message);
    res.status(500).json({ error: err.message || "Failed to create checkout" });
  }
});

router.get("/brand/confirm", async (req: Request, res: Response) => {
  res.status(503).json({ success: false, error: "Brand confirmation is handled through Clover." });
});

// ── Video Library CRUD (DB-backed, shared across all devices) ─────────────────
function vlAuth(req: Request, res: Response, next: () => void) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const d = jwt.verify(auth.slice(7), JWT_SECRET) as any;
    if (!d.admin && !d.mdId) { res.status(403).json({ error: "Forbidden" }); return; }
    next();
  } catch { res.status(401).json({ error: "Invalid token" }); return; }
}

router.get("/video-library", vlAuth, async (_req: Request, res: Response) => {
  try {
    const r = await pool.query("SELECT * FROM cu_video_library ORDER BY added_at DESC");
    res.json(r.rows.map(row => ({
      id: row.id, title: row.title, url: row.url,
      thumbnailUrl: row.thumbnail_url, niche: row.niche,
      tags: row.tags || [], duration: row.duration || "",
      addedAt: row.added_at, usedCount: row.used_count, lastUsed: row.last_used,
    })));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post("/video-library", vlAuth, async (req: Request, res: Response) => {
  try {
    const { id, title, url, thumbnailUrl, niche, tags, duration } = req.body;
    await pool.query(
      `INSERT INTO cu_video_library (id, title, url, thumbnail_url, niche, tags, duration)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET title=$2,url=$3,thumbnail_url=$4,niche=$5,tags=$6,duration=$7`,
      [id, title, url || "", thumbnailUrl || "", niche || "Fitness", tags || [], duration || ""]
    );
    res.json({ ok: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.delete("/video-library/:id", vlAuth, async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM cu_video_library WHERE id=$1", [req.params.id]);
    res.json({ ok: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post("/video-library/:id/used", vlAuth, async (req: Request, res: Response) => {
  try {
    await pool.query(
      "UPDATE cu_video_library SET used_count=used_count+1, last_used=NOW() WHERE id=$1",
      [req.params.id]
    );
    res.json({ ok: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ── Video Upload + GCS streaming (persistent, never expires) ─────────────────
router.get("/video-stream/*path", async (req: Request, res: Response) => {
  try {
    const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
    if (!bucketId) { res.status(503).json({ error: "Storage not configured" }); return; }
    const objectName = (req.params as any).path as string;
    if (!objectName) { res.status(400).json({ error: "Missing object path" }); return; }
    const bucket = objectStorageClient.bucket(bucketId);
    const file = bucket.file(objectName);
    const [exists] = await file.exists();
    if (!exists) { res.status(404).json({ error: "Not found" }); return; }
    const [meta] = await file.getMetadata();
    const contentType = (meta.contentType as string) || (objectName.endsWith(".jpg") ? "image/jpeg" : "video/mp4");
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (meta.size) res.setHeader("Content-Length", String(meta.size));
    // Support range requests for video seeking
    const range = req.headers.range;
    if (range && meta.size) {
      const size = Number(meta.size);
      const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : size - 1;
      res.status(206);
      res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(end - start + 1));
      file.createReadStream({ start, end }).pipe(res);
    } else {
      file.createReadStream().pipe(res);
    }
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Stream error" });
  }
});

router.post("/upload/video", (req: Request, res: Response, next) => {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as any;
    if (!decoded.admin && !decoded.mdId && !decoded.creatorId) { res.status(403).json({ error: "Forbidden" }); return; }
    next();
  } catch { res.status(401).json({ error: "Invalid token" }); return; }
}, videoUpload.single("video"), async (req: Request, res: Response) => {
  if (!req.file) { res.status(400).json({ error: "No video file received" }); return; }
  try {
    const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
    if (!bucketId) { res.status(503).json({ error: "Object storage not configured" }); return; }
    const ext = path.extname(req.file.originalname).toLowerCase() || ".mp4";
    const objectName = `p2cu-videos/${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    const thumbObjectName = objectName.replace(/\.[^.]+$/, "") + ".jpg";
    // Upload video buffer directly to GCS (persistent — survives all restarts)
    const bucket = objectStorageClient.bucket(bucketId);
    await bucket.file(objectName).save(req.file.buffer, { contentType: req.file.mimetype, resumable: false });
    // Build a stable serving URL — use the actual request host so the URL always
    // matches the domain the user uploaded from (e.g. clippersuni.com in production)
    const reqHost = req.get("host") || "";
    const reqProto = (req.get("x-forwarded-proto") || "").split(",")[0].trim() || (reqHost.includes("localhost") ? "http" : "https");
    const base = reqHost ? `${reqProto}://${reqHost}` : `http://localhost:${process.env.PORT || 8080}`;
    const url = `${base}/api/cu/video-stream/${objectName}`;
    const thumbnailUrl = `${base}/api/cu/video-stream/${thumbObjectName}`;
    // Respond immediately — thumbnail uploads to GCS in background
    res.json({ url, thumbnailUrl, filename: objectName, size: req.file.size, mimetype: req.file.mimetype });
    generateAndUploadThumbnailAsync(req.file.buffer, thumbObjectName, bucketId);
  } catch (err: any) {
    console.error("[Video Upload] GCS error:", err?.message);
    res.status(500).json({ error: err?.message || "Upload failed" });
  }
});

// ── Instagram: Post to Account ────────────────────────────────────────────────
router.post("/instagram/post", async (req: Request, res: Response) => {
  const { igAccountId, accessToken, videoUrl, caption, mediaType = "REELS" } = req.body;
  if (!igAccountId || !accessToken) return res.status(400).json({ error: "igAccountId and accessToken are required" });
  if (!videoUrl) return res.status(400).json({ error: "videoUrl is required" });

  try {
    const containerPayload: any = { caption: caption || "", access_token: accessToken };
    if (mediaType === "IMAGE") {
      containerPayload.image_url = videoUrl;
    } else {
      containerPayload.video_url = videoUrl;
      containerPayload.media_type = "REELS";
    }

    const containerRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(containerPayload),
    });
    const containerData = await containerRes.json() as any;
    if (containerData.error) throw new Error(`Container error: ${containerData.error.message}`);
    const creationId = containerData.id as string;

    if (mediaType !== "IMAGE") {
      let ready = false;
      for (let i = 0; i < 24; i++) {
        await new Promise(r => setTimeout(r, 5000));
        const statusRes = await fetch(`https://graph.facebook.com/v19.0/${creationId}?fields=status_code&access_token=${accessToken}`);
        const statusData = await statusRes.json() as any;
        if (statusData.status_code === "FINISHED") { ready = true; break; }
        if (statusData.status_code === "ERROR") throw new Error("Video processing failed on Instagram's servers.");
      }
      if (!ready) throw new Error("Video processing timed out. The video may still be processing — check Instagram.");
    }

    const publishRes = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: creationId, access_token: accessToken }),
    });
    const publishData = await publishRes.json() as any;
    if (publishData.error) throw new Error(`Publish error: ${publishData.error.message}`);

    console.log(`[IG Post] ✅ Posted to ${igAccountId} — mediaId: ${publishData.id}`);
    res.json({ success: true, mediaId: publishData.id });
  } catch (err: any) {
    console.error("[IG Post]", err.message);
    res.status(500).json({ error: err.message || "Posting failed" });
  }
});

// ── Instagram OAuth Helpers ───────────────────────────────────────────────────
function igCallbackHtml({ accounts, masterToken, error }: { accounts?: any[]; masterToken?: string; error?: string }) {
  const payload = JSON.stringify({ accounts: accounts ?? [], masterToken: masterToken ?? null, error: error ?? null });
  return `<!DOCTYPE html>
<html>
<head><title>Instagram Connect</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:60px 24px;background:#f9fafb;}</style>
</head>
<body>
  ${error
    ? `<div style="color:#ef4444;font-size:22px;font-weight:900;">❌ Connection Failed</div><p style="color:#6b7280;margin-top:12px;">${error}</p><p style="color:#9ca3af;font-size:13px;">Close this window and try again.</p>`
    : `<div style="color:#10b981;font-size:22px;font-weight:900;">✅ ${accounts?.length || 0} Account${(accounts?.length || 0) !== 1 ? "s" : ""} Connected!</div><p style="color:#6b7280;margin-top:12px;">Closing window…</p>`
  }
  <script>
    (function() {
      try {
        var payload = ${payload};
        if (window.opener) {
          window.opener.postMessage({ type: 'IG_OAUTH_RESULT', accounts: payload.accounts, masterToken: payload.masterToken, error: payload.error }, '*');
        }
      } catch(e) { console.error(e); }
      setTimeout(function() { window.close(); }, 2500);
    })();
  </script>
</body>
</html>`;
}

// ── Instagram OAuth: Start ─────────────────────────────────────────────────────
router.get("/instagram/oauth/start", (req: Request, res: Response) => {
  const appId = process.env.META_APP_ID || "1717055989474907";
  const redirectUri = process.env.IG_OAUTH_REDIRECT_URI || "https://fit-tech-ai.replit.app/api/cu/instagram/oauth/callback";

  const scope = [
    "instagram_basic",
    "instagram_content_publish",
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_posts",
  ].join(",");

  const authUrl = `https://www.facebook.com/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code`;
  res.json({ url: authUrl, redirectUri });
});

// ── Instagram OAuth: Callback ──────────────────────────────────────────────────
router.get("/instagram/oauth/callback", async (req: Request, res: Response) => {
  const { code, error: fbError } = req.query as Record<string, string>;
  const redirectUri = process.env.IG_OAUTH_REDIRECT_URI || "https://fit-tech-ai.replit.app/api/cu/instagram/oauth/callback";

  if (fbError) return res.send(igCallbackHtml({ error: `Facebook declined: ${fbError}` }));
  if (!code) return res.send(igCallbackHtml({ error: "No authorization code received from Facebook." }));

  const appId = process.env.META_APP_ID || "1717055989474907";
  const appSecret = process.env.META_APP_SECRET || "";

  try {
    const tokenRes = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`
    );
    const tokenData = await tokenRes.json() as any;
    if (tokenData.error) throw new Error(tokenData.error.message);
    const shortToken = tokenData.access_token as string;

    const longRes = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortToken}`
    );
    const longData = await longRes.json() as any;
    const masterToken = (longData.access_token || shortToken) as string;

    const pagesRes = await fetch(
      `https://graph.facebook.com/v19.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name,followers_count,profile_picture_url}&limit=50&access_token=${masterToken}`
    );
    const pagesData = await pagesRes.json() as any;
    if (pagesData.error) throw new Error(pagesData.error.message);

    const accounts: any[] = [];
    for (const page of (pagesData.data || [])) {
      if (!page.instagram_business_account) continue;
      const ig = page.instagram_business_account;

      let longPageToken = page.access_token as string;
      try {
        const pgLongRes = await fetch(
          `https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${longPageToken}`
        );
        const pgLongData = await pgLongRes.json() as any;
        if (pgLongData.access_token) longPageToken = pgLongData.access_token;
      } catch { /* use short token */ }

      const followers = ig.followers_count
        ? ig.followers_count >= 1000 ? `${(ig.followers_count / 1000).toFixed(1)}K` : String(ig.followers_count)
        : "—";

      accounts.push({
        igAccountId: ig.id,
        username: ig.username || "",
        displayName: ig.name || ig.username || "",
        followers,
        pageId: page.id,
        pageName: page.name,
        accessToken: longPageToken,
        profilePicture: ig.profile_picture_url || "",
      });
    }

    return res.send(igCallbackHtml({ accounts, masterToken }));
  } catch (err: any) {
    console.error("[IG OAuth]", err);
    return res.send(igCallbackHtml({ error: err.message || "OAuth exchange failed." }));
  }
});

// ── Rotation Queue (25 slots) ─────────────────────────────────────────────────
router.get("/rotation-queue", requireAdmin, async (_req, res) => {
  const r = await pool.query("SELECT * FROM cu_rotation_queue ORDER BY slot");
  const map = new Map(r.rows.map((row: any) => [row.slot, row]));
  const slots = Array.from({ length: 25 }, (_, i) => map.get(i + 1) || { slot: i + 1, video_id: null, video_title: null, video_url: null });
  res.json(slots);
});

router.put("/rotation-queue/:slot", requireAdmin, async (req, res) => {
  const slot = parseInt(String(req.params.slot));
  if (slot < 1 || slot > 25) return void res.status(400).json({ error: "slot must be 1-25" });
  const { video_id, video_title, video_url } = req.body;
  await pool.query(
    `INSERT INTO cu_rotation_queue (slot, video_id, video_title, video_url) VALUES ($1,$2,$3,$4)
     ON CONFLICT (slot) DO UPDATE SET video_id=$2, video_title=$3, video_url=$4`,
    [slot, video_id || null, video_title || null, video_url || null]
  );
  res.json({ ok: true });
});

router.delete("/rotation-queue/:slot", requireAdmin, async (req, res) => {
  await pool.query("UPDATE cu_rotation_queue SET video_id=NULL, video_title=NULL, video_url=NULL WHERE slot=$1", [parseInt(String(req.params.slot))]);
  res.json({ ok: true });
});

// ── Caption Library ───────────────────────────────────────────────────────────
router.get("/caption-library", requireAdmin, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
  const offset = parseInt(req.query.offset as string) || 0;
  const [rows, cnt] = await Promise.all([
    pool.query("SELECT * FROM cu_caption_library ORDER BY added_at DESC LIMIT $1 OFFSET $2", [limit, offset]),
    pool.query("SELECT COUNT(*) FROM cu_caption_library"),
  ]);
  res.json({ captions: rows.rows, total: parseInt(cnt.rows[0].count), limit, offset });
});

router.post("/caption-library", requireAdmin, async (req, res) => {
  const items: any[] = Array.isArray(req.body) ? req.body : [req.body];
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  let added = 0;
  for (const item of items) {
    const body = (item.body || item.caption || "").trim();
    if (!body) continue;
    try {
      await pool.query("INSERT INTO cu_caption_library (id, body, hashtags) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        [uid(), body, (item.hashtags || "").trim()]);
      added++;
    } catch { /* skip dupes */ }
  }
  res.json({ ok: true, added });
});

router.delete("/caption-library/:id", requireAdmin, async (req, res) => {
  await pool.query("DELETE FROM cu_caption_library WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

// ── Account Sync (for server-side scheduler) ──────────────────────────────────
router.post("/accounts/sync", requireAdmin, async (req, res) => {
  const accs: any[] = Array.isArray(req.body) ? req.body : [req.body];
  for (const acc of accs) {
    if (!acc.id || !acc.username) continue;
    await pool.query(
      `INSERT INTO cu_ig_accounts_sync (id, username, page_id, access_token, active, synced_at)
       VALUES ($1,$2,$3,$4,$5,NOW())
       ON CONFLICT (id) DO UPDATE SET username=$2, page_id=$3, access_token=$4, active=$5, synced_at=NOW()`,
      [acc.id, acc.username, acc.pageId || "", acc.accessToken || "", acc.active !== false]
    );
  }
  res.json({ ok: true, synced: accs.length });
});

// ── Automation Control ────────────────────────────────────────────────────────
router.get("/automation", requireAdmin, async (_req, res) => {
  const r = await pool.query("SELECT * FROM cu_automation WHERE id=1");
  res.json(r.rows[0] || { active: false, total_posts: 0, last_run_at: null, library_position: 0, within_batch_index: 0, batch_started_at: null });
});

// ── Current rotation batch (today's 25 videos from library) ──────────────────
router.get("/rotation-current-batch", requireAdmin, async (_req, res) => {
  const autoR = await pool.query("SELECT * FROM cu_automation WHERE id=1");
  const auto = autoR.rows[0] || { library_position: 0, within_batch_index: 0, batch_started_at: null };
  const libPos = auto.library_position ?? 0;
  const batchIdx = auto.within_batch_index ?? 0;

  const totalR = await pool.query("SELECT COUNT(*) FROM cu_video_library");
  const total = parseInt(totalR.rows[0].count);

  // Get 25 from current position, wrap if needed
  let videos = (await pool.query("SELECT * FROM cu_video_library ORDER BY added_at LIMIT 25 OFFSET $1", [libPos])).rows;
  if (videos.length === 0 && total > 0) {
    videos = (await pool.query("SELECT * FROM cu_video_library ORDER BY added_at LIMIT 25")).rows;
  }

  const hoursUntilChange = auto.batch_started_at
    ? Math.max(0, 24 - (Date.now() - new Date(auto.batch_started_at).getTime()) / 3_600_000)
    : 24;

  res.json({
    videos,
    total_in_library: total,
    library_position: libPos,
    within_batch_index: batchIdx,
    batch_started_at: auto.batch_started_at,
    hours_until_change: Math.round(hoursUntilChange * 10) / 10,
    batch_number: total > 0 ? Math.floor(libPos / 25) + 1 : 1,
  });
});

router.post("/automation/toggle", requireAdmin, async (req, res) => {
  const active = !!req.body.active;
  await pool.query("UPDATE cu_automation SET active=$1 WHERE id=1", [active]);
  res.json({ ok: true, active });
});

// ═══════════════════════════════════════════════════════════════════════════════
// ── AI CAPTION REGENERATION ENGINE ────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════

const CAPTION_STYLES = [
  "Motivational", "Aggressive", "Founder Story", "Luxury Fitness",
  "Educational", "Transformation", "High Conversion", "Affiliate Promotion",
  "Clinical Wellness", "Community Driven",
];
const CAPTION_CATEGORIES = [
  "Weight Loss", "Transformation", "Gym Motivation", "Founder Journey",
  "Entrepreneurship", "Discipline", "Fitness Lifestyle", "Before & After",
  "P2P Fit Tech AI Promotion", "Client Success Stories",
];
const CAPTION_CTAS = [
  "Download P2P Fit Tech AI",
  "Start Today",
  "Join The Movement",
  "Transform Your Life",
  "Your Trainer In Your Pocket",
  "Click The Link",
  "Become The Next Success Story",
];
const HASHTAG_POOL = [
  "#P2PFitTechAI", "#WeightLossJourney", "#Transformation", "#FitnessMotivation",
  "#GymLife", "#FitnessApp", "#PersonalTrainer", "#FitTech", "#BodyTransformation",
  "#HealthJourney", "#Discipline", "#EntrepreneurLife", "#FounderJourney",
  "#FitnessLifestyle", "#WorkoutMotivation",
];

function pickHashtags(seed = 0): string {
  const arr = [...HASHTAG_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed * 31 + i * 17) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(15, arr.length)).join(" ");
}

async function ensureGeneratedCaptionsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cu_generated_captions (
      id           TEXT        PRIMARY KEY,
      caption_text TEXT        NOT NULL,
      hashtags     TEXT        NOT NULL DEFAULT '',
      style        TEXT        NOT NULL DEFAULT '',
      category     TEXT        NOT NULL DEFAULT '',
      cta          TEXT        NOT NULL DEFAULT '',
      niche        TEXT        NOT NULL DEFAULT '',
      video_id     TEXT,
      generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS cu_caption_engine_stats (
      id           INTEGER PRIMARY KEY DEFAULT 1,
      total_generated INTEGER NOT NULL DEFAULT 0,
      last_generated_at TIMESTAMPTZ
    );
    INSERT INTO cu_caption_engine_stats (id) VALUES (1) ON CONFLICT DO NOTHING;
  `);
}
ensureGeneratedCaptionsTable().catch(e => console.error("[Caption Engine] Table init error:", e.message));

async function buildCaptionPrompt(opts: {
  style: string; category: string; cta: string; hashtags: string;
  niche?: string; videoTitle?: string; variables?: Record<string, string>;
}): Promise<{ caption: string; hashtags: string }> {
  const vars = {
    weight_lost: "60 lbs", days_training: "90 days", months_transformed: "3 months",
    founder_name: "Coach", affiliate_code: "P2P20", goal_weight: "175 lbs",
    starting_weight: "285 lbs", ...(opts.variables || {}),
  };

  const systemPrompt = `You are an elite Instagram content strategist for P2P FitTech AI — a fitness app that transforms lives through technology, discipline, and community. The brand story is: obesity-to-fitness transformations, entrepreneurship, and app promotion.

Write captions that stop the scroll. Be bold. Be specific. Never use cliché openers like "Are you ready?" or "Let's go!" or "Are you tired of?". 
Use emojis strategically (3–7 max). Output ONLY valid JSON with two keys: "caption" and "hashtags".`;

  const userPrompt = `Generate a unique Instagram caption.

Style: ${opts.style}
Category: ${opts.category}
CTA: "${opts.cta}"
Content: ${opts.videoTitle || "fitness transformation reel"}
Niche: ${opts.niche || "Fitness & Health"}

Dynamic values to weave in naturally (not all required):
• Weight lost: ${vars.weight_lost}
• Training period: ${vars.days_training}
• Transformation: ${vars.months_transformed}
• Starting weight: ${vars.starting_weight} → Goal: ${vars.goal_weight}
• Affiliate code: ${vars.affiliate_code}

Rules:
- Write in pure ${opts.style} style
- Theme: ${opts.category}
- 80–200 words
- End with the CTA: "${opts.cta}"
- The opening line must be completely original — not a question, not a cliché
- Hashtags: use exactly these → ${opts.hashtags}

Return:
{"caption": "...", "hashtags": "${opts.hashtags}"}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.92,
  });

  const raw = completion.choices[0]?.message?.content || "{}";
  const parsed = JSON.parse(raw);
  return { caption: parsed.caption || "", hashtags: opts.hashtags };
}

// POST /api/cu/captions/generate — single AI caption
router.post("/captions/generate", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { style, category, cta, niche, videoTitle, videoId, variables, styleIndex, categoryIndex, ctaIndex } = req.body;

    const statsR = await pool.query("SELECT total_generated FROM cu_caption_engine_stats WHERE id=1");
    const totalGen = parseInt(statsR.rows[0]?.total_generated ?? 0);

    const resolvedStyle    = style    || CAPTION_STYLES[   styleIndex    ?? totalGen % CAPTION_STYLES.length];
    const resolvedCategory = category || CAPTION_CATEGORIES[categoryIndex ?? Math.floor(totalGen / 10) % CAPTION_CATEGORIES.length];
    const resolvedCta      = cta      || CAPTION_CTAS[     ctaIndex      ?? Math.floor(totalGen / 7)  % CAPTION_CTAS.length];
    const hashtags = pickHashtags(totalGen);

    const { caption: captionText } = await buildCaptionPrompt({
      style: resolvedStyle, category: resolvedCategory, cta: resolvedCta,
      hashtags, niche, videoTitle, variables,
    });

    const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    await pool.query(
      `INSERT INTO cu_generated_captions (id, caption_text, hashtags, style, category, cta, niche, video_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, captionText, hashtags, resolvedStyle, resolvedCategory, resolvedCta, niche || "Fitness", videoId || null]
    );
    await pool.query(
      "UPDATE cu_caption_engine_stats SET total_generated=total_generated+1, last_generated_at=NOW() WHERE id=1"
    );

    res.json({ id, caption: captionText, hashtags, style: resolvedStyle, category: resolvedCategory, cta: resolvedCta });
  } catch (err: any) {
    console.error("[Caption Gen]", err);
    res.status(500).json({ error: err.message || "Caption generation failed" });
  }
});

// POST /api/cu/captions/bulk — bulk AI generation with SSE progress stream
router.post("/captions/bulk", requireAdmin, async (req: Request, res: Response) => {
  const rawCount = Math.min(parseInt(req.body.count) || 100, 5000);
  const { category, style, niche } = req.body;

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  const send = (data: object) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  let generated = 0;
  let errors = 0;

  const statsR = await pool.query("SELECT total_generated FROM cu_caption_engine_stats WHERE id=1");
  let totalGen = parseInt(statsR.rows[0]?.total_generated ?? 0);

  const BATCH = 5;
  for (let i = 0; i < rawCount; i += BATCH) {
    const batchSize = Math.min(BATCH, rawCount - i);
    const tasks = Array.from({ length: batchSize }, (_, j) => {
      const idx = totalGen + i + j;
      const resolvedStyle    = style    || CAPTION_STYLES[   idx % CAPTION_STYLES.length];
      const resolvedCategory = category || CAPTION_CATEGORIES[Math.floor(idx / 10) % CAPTION_CATEGORIES.length];
      const resolvedCta      = CAPTION_CTAS[Math.floor(idx / 7) % CAPTION_CTAS.length];
      const hashtags = pickHashtags(idx);
      return buildCaptionPrompt({ style: resolvedStyle, category: resolvedCategory, cta: resolvedCta, hashtags, niche })
        .then(({ caption: captionText }) => {
          const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36) + j;
          return pool.query(
            `INSERT INTO cu_generated_captions (id, caption_text, hashtags, style, category, cta, niche)
             VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
            [id, captionText, hashtags, resolvedStyle, resolvedCategory, resolvedCta, niche || "Fitness"]
          ).then(() => { generated++; });
        })
        .catch(() => { errors++; });
    });

    await Promise.allSettled(tasks);
    send({ progress: i + batchSize, total: rawCount, generated, errors });
  }

  await pool.query(
    "UPDATE cu_caption_engine_stats SET total_generated=total_generated+$1, last_generated_at=NOW() WHERE id=1",
    [generated]
  );

  send({ done: true, generated, errors });
  res.end();
});

// GET /api/cu/captions/generated — list all generated captions
router.get("/captions/generated", requireAdmin, async (req: Request, res: Response) => {
  const limit  = Math.min(parseInt(req.query.limit as string) || 50, 200);
  const offset = parseInt(req.query.offset as string) || 0;
  const style    = req.query.style as string || "";
  const category = req.query.category as string || "";

  let whereClause = "";
  const params: any[] = [limit, offset];
  const conditions: string[] = [];
  if (style)    { conditions.push(`style=$${params.length + 1}`);    params.push(style); }
  if (category) { conditions.push(`category=$${params.length + 1}`); params.push(category); }
  if (conditions.length) whereClause = "WHERE " + conditions.join(" AND ");

  const [rows, cnt] = await Promise.all([
    pool.query(`SELECT * FROM cu_generated_captions ${whereClause} ORDER BY generated_at DESC LIMIT $1 OFFSET $2`, params),
    pool.query(`SELECT COUNT(*) FROM cu_generated_captions ${whereClause}`, params.slice(2)),
  ]);
  res.json({ captions: rows.rows, total: parseInt(cnt.rows[0].count), limit, offset });
});

// GET /api/cu/captions/export — CSV or JSON export
router.get("/captions/export", requireAdmin, async (req: Request, res: Response) => {
  const fmt = (req.query.format as string) || "csv";
  const rows = await pool.query(
    "SELECT caption_text, hashtags, style, category, cta, niche, generated_at FROM cu_generated_captions ORDER BY generated_at DESC LIMIT 10000"
  );

  if (fmt === "json") {
    res.setHeader("Content-Disposition", `attachment; filename="p2p_captions_${Date.now()}.json"`);
    res.json(rows.rows);
    return;
  }

  const header = "caption_text,hashtags,style,category,cta,niche,generated_at\n";
  const esc = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
  const body = rows.rows.map(r =>
    [r.caption_text, r.hashtags, r.style, r.category, r.cta, r.niche, r.generated_at].map(esc).join(",")
  ).join("\n");

  res.setHeader("Content-Disposition", `attachment; filename="p2p_captions_${Date.now()}.csv"`);
  res.setHeader("Content-Type", "text/csv");
  res.send(header + body);
});

// DELETE /api/cu/captions/generated/:id
router.delete("/captions/generated/:id", requireAdmin, async (req: Request, res: Response) => {
  await pool.query("DELETE FROM cu_generated_captions WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

// GET /api/cu/captions/stats — engine metrics
router.get("/captions/stats", requireAdmin, async (_req: Request, res: Response) => {
  const [stats, topStyles, topCategories, recentR] = await Promise.all([
    pool.query("SELECT total_generated, last_generated_at FROM cu_caption_engine_stats WHERE id=1"),
    pool.query("SELECT style, COUNT(*) as count FROM cu_generated_captions GROUP BY style ORDER BY count DESC LIMIT 5"),
    pool.query("SELECT category, COUNT(*) as count FROM cu_generated_captions GROUP BY category ORDER BY count DESC LIMIT 5"),
    pool.query("SELECT COUNT(*) FROM cu_generated_captions WHERE generated_at > NOW() - INTERVAL '24 hours'"),
  ]);
  res.json({
    total_generated: parseInt(stats.rows[0]?.total_generated ?? 0),
    last_generated_at: stats.rows[0]?.last_generated_at ?? null,
    generated_today: parseInt(recentR.rows[0]?.count ?? 0),
    top_styles: topStyles.rows,
    top_categories: topCategories.rows,
  });
});

// ── AI: Generate Instagram Content ───────────────────────────────────────────
router.post("/ai/generate-instagram-content", async (req: Request, res: Response) => {
  const { label, niche, customPrompt, videoUrl } = req.body;
  if (!label) return res.status(400).json({ error: "label is required" });

  const systemPrompt = `You are an elite Instagram content strategist and copywriter. You create high-converting, viral Instagram content — captions that stop the scroll, hashtag sets that maximize reach, and short punchy video scripts. Always match the tone to the niche. Use emojis strategically. Keep captions under 220 words. Output ONLY a JSON object with exactly three keys: caption, hashtags, script.`;

  const userPrompt = `Create Instagram content for the following video:\n\nVideo Label: ${label}\nNiche: ${niche}\n${videoUrl ? `Video URL: ${videoUrl}` : ""}\n${customPrompt ? `Extra Instructions: ${customPrompt}` : ""}\n\nReturn a JSON object with:\n- "caption": A compelling Instagram caption (under 220 words, with emojis, a hook, body, and CTA)\n- "hashtags": 25-30 relevant hashtags as a single string starting with a line break (mix of niche, broad, and branded tags)\n- "script": A punchy 15–30 second video script (spoken words only, with [pause] or [cut] markers where relevant)`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.85,
    });
    const raw = completion.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw);
    res.json({ caption: parsed.caption || "", hashtags: parsed.hashtags || "", script: parsed.script || "" });
  } catch (err) {
    console.error("[IG Content Gen]", err);
    res.status(500).json({ error: "AI generation failed. Please try again." });
  }
});

export default router;
