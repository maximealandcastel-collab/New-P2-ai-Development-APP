import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import OpenAI from "openai";
import pool from "../lib/db";

const router = Router();
function configuredJwtSecret(): string {
  const secret = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];
  if (!secret) throw new Error("JWT_SECRET or SESSION_SECRET must be configured");
  return secret;
}
const JWT_SECRET = configuredJwtSecret();
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
});

function requireAdmin(req: Request, res: Response, next: Function) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    if (!(jwt.verify(auth.slice(7), JWT_SECRET) as any).admin) {
      res.status(403).json({ error: "Admin only" }); return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

const text = (value: unknown, max = 4000) => typeof value === "string" ? value.trim().slice(0, max) : "";
const dateFor = (offset: number) => {
  const value = new Date();
  value.setDate(value.getDate() + offset);
  return value.toISOString().slice(0, 10);
};
const asStrings = (value: unknown) => Array.isArray(value) ? value.filter(item => typeof item === "string").slice(0, 20) : [];

const tablesReady = (async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cu_repbots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      specialty TEXT NOT NULL,
      positioning TEXT NOT NULL DEFAULT '',
      audience TEXT NOT NULL DEFAULT '',
      voice TEXT NOT NULL DEFAULT '',
      objective TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#2563eb',
      initials TEXT NOT NULL DEFAULT 'RB',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS cu_repbot_references (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL REFERENCES cu_repbots(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
      source_url TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      usage_rights BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS cu_repbot_strategies (
      bot_id TEXT PRIMARY KEY REFERENCES cu_repbots(id) ON DELETE CASCADE,
      summary TEXT NOT NULL DEFAULT '',
      audience TEXT NOT NULL DEFAULT '',
      offer TEXT NOT NULL DEFAULT '',
      positioning TEXT NOT NULL DEFAULT '',
      content_pillars JSONB NOT NULL DEFAULT '[]',
      hook_bank JSONB NOT NULL DEFAULT '[]',
      cta_bank JSONB NOT NULL DEFAULT '[]',
      cadence TEXT NOT NULL DEFAULT '',
      measurement_goals JSONB NOT NULL DEFAULT '[]',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS cu_repbot_content (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL REFERENCES cu_repbots(id) ON DELETE CASCADE,
      content_type TEXT NOT NULL CHECK (content_type IN ('post', 'carousel', 'reel')),
      headline TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      creative_direction TEXT NOT NULL DEFAULT '',
      cta TEXT NOT NULL DEFAULT '',
      planned_for DATE,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'needs_revision', 'approved', 'scheduled', 'published', 'rejected')),
      review_note TEXT NOT NULL DEFAULT '',
      scheduled_for TIMESTAMPTZ,
      instagram_media_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const botRows = [
    ["atlas", "Atlas", "GTM Strategy Lead", "Offer architecture and go-to-market strategy", "Turns a strong offer into a focused growth narrative.", "Founders with a product that needs sharper market traction.", "Clear, decisive, commercially minded", "Clarify the offer and create demand that converts.", "#2563eb", "AT"],
    ["mara", "Mara", "Hook & Copy Specialist", "Scroll-stopping hooks and conversion copy", "Finds the sharpest first sentence and carries it through to action.", "People who need attention, trust, and a reason to click.", "Direct, vivid, confident", "Turn attention into qualified interest.", "#db2777", "MA"],
    ["reese", "Reese", "Reel Creative Director", "Short-form video concepts, pacing, and motion", "Designs repeatable Reel formats from the first frame to the final beat.", "Brands growing through video and creator-led storytelling.", "Energetic, visual, precise", "Build a recognizable video engine that earns replays.", "#7c3aed", "RE"],
    ["sol", "Sol", "Brand Voice Freelancer", "Positioning, narrative, and brand voice", "Makes every piece sound like the same memorable person.", "Brands that need a human voice without losing authority.", "Warm, distinctive, editorial", "Build recall and trust through consistent storytelling.", "#059669", "SO"],
    ["kai", "Kai", "Growth Operator", "Content systems, testing, and distribution", "Connects content decisions to measurable growth loops.", "Teams that want a sustainable publishing rhythm and learning cycle.", "Analytical, practical, optimistic", "Turn content into a system that compounds.", "#d97706", "KA"],
  ];
  for (const bot of botRows) {
    await pool.query(
      `INSERT INTO cu_repbots (id,name,title,specialty,positioning,audience,voice,objective,color,initials)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
      bot,
    );
  }
})().catch((error) => {
  console.error("[RepBots] database setup failed", error);
  throw error;
});

router.use(requireAdmin);

router.get("/", async (_req, res) => {
  try {
    await tablesReady;
    const { rows } = await pool.query(`
      SELECT b.*,
        (SELECT COUNT(*)::int FROM cu_repbot_references r WHERE r.bot_id=b.id) AS reference_count,
        CASE WHEN EXISTS (SELECT 1 FROM cu_repbot_strategies s WHERE s.bot_id=b.id) THEN 'ready' ELSE 'not_started' END AS strategy_status,
        (SELECT COUNT(*)::int FROM cu_repbot_content c WHERE c.bot_id=b.id) AS content_count,
        (SELECT COUNT(*)::int FROM cu_repbot_content c WHERE c.bot_id=b.id AND c.status='approved') AS approved_count,
        (SELECT COUNT(*)::int FROM cu_repbot_content c WHERE c.bot_id=b.id AND c.status='scheduled') AS scheduled_count
      FROM cu_repbots b ORDER BY b.created_at ASC
    `);
    res.json({ bots: rows });
  } catch (error) {
    console.error("[RepBots] list failed", error);
    res.status(500).json({ error: "Unable to load RepBots" });
  }
});

router.get("/instagram-status", async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM cu_ig_accounts_sync WHERE active=true");
    const count = Number(rows[0]?.count || 0);
    res.json({
      connected: count > 0,
      account_count: count,
      message: count > 0
        ? `${count} Instagram account${count === 1 ? "" : "s"} ready through Instagram Hub.`
        : "Connect an Instagram Business account in Instagram Hub before publishing.",
    });
  } catch {
    res.json({ connected: false, account_count: 0, message: "Instagram Hub connection status is unavailable." });
  }
});

router.get("/:id/workspace", async (req, res) => {
  try {
    await tablesReady;
    const bot = await pool.query("SELECT * FROM cu_repbots WHERE id=$1", [req.params.id]);
    if (!bot.rows[0]) { res.status(404).json({ error: "RepBot not found" }); return; }
    const [references, strategy, content] = await Promise.all([
      pool.query("SELECT * FROM cu_repbot_references WHERE bot_id=$1 ORDER BY created_at DESC", [req.params.id]),
      pool.query("SELECT * FROM cu_repbot_strategies WHERE bot_id=$1", [req.params.id]),
      pool.query("SELECT * FROM cu_repbot_content WHERE bot_id=$1 ORDER BY planned_for ASC NULLS LAST, created_at ASC", [req.params.id]),
    ]);
    res.json({ bot: bot.rows[0], references: references.rows, strategy: strategy.rows[0] || null, content: content.rows });
  } catch (error) {
    console.error("[RepBots] workspace failed", error);
    res.status(500).json({ error: "Unable to load RepBot workspace" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    await tablesReady;
    const profile = {
      title: text(req.body?.title, 200),
      specialty: text(req.body?.specialty, 500),
      positioning: text(req.body?.positioning, 2000),
      audience: text(req.body?.audience, 2000),
      voice: text(req.body?.voice, 1000),
      objective: text(req.body?.objective, 1000),
    };
    if (!profile.title || !profile.specialty) { res.status(400).json({ error: "Title and specialty are required" }); return; }
    const { rows } = await pool.query(
      `UPDATE cu_repbots SET title=$1,specialty=$2,positioning=$3,audience=$4,voice=$5,objective=$6,updated_at=NOW()
       WHERE id=$7 RETURNING *`,
      [profile.title, profile.specialty, profile.positioning, profile.audience, profile.voice, profile.objective, req.params.id],
    );
    if (!rows[0]) { res.status(404).json({ error: "RepBot not found" }); return; }
    res.json({ bot: rows[0] });
  } catch (error) {
    console.error("[RepBots] profile save failed", error);
    res.status(500).json({ error: "Unable to save RepBot profile" });
  }
});

router.post("/:id/references", async (req, res) => {
  try {
    await tablesReady;
    const title = text(req.body?.title, 200);
    const mediaType = req.body?.media_type === "video" ? "video" : req.body?.media_type === "image" ? "image" : "";
    const sourceUrl = text(req.body?.source_url, 2000);
    const notes = text(req.body?.notes, 2000);
    if (!title || !mediaType || !sourceUrl || req.body?.usage_rights !== true) {
      res.status(400).json({ error: "Title, media type, source URL, and usage-rights acknowledgement are required" }); return;
    }
    try {
      const parsed = new URL(sourceUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Unsupported protocol");
    } catch {
      res.status(400).json({ error: "Reference URL must start with http:// or https://" }); return;
    }
    const { rows } = await pool.query(
      `INSERT INTO cu_repbot_references (id,bot_id,title,media_type,source_url,notes,usage_rights)
       VALUES ($1,$2,$3,$4,$5,$6,true) RETURNING *`,
      [randomUUID(), req.params.id, title, mediaType, sourceUrl, notes],
    );
    res.status(201).json({ reference: rows[0] });
  } catch (error) {
    console.error("[RepBots] reference save failed", error);
    res.status(500).json({ error: "Unable to save reference" });
  }
});

router.delete("/:id/references/:referenceId", async (req, res) => {
  try {
    await tablesReady;
    await pool.query("DELETE FROM cu_repbot_references WHERE id=$1 AND bot_id=$2", [req.params.referenceId, req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error("[RepBots] reference delete failed", error);
    res.status(500).json({ error: "Unable to delete reference" });
  }
});

router.post("/:id/analyze", async (req, res) => {
  try {
    await tablesReady;
    const botResult = await pool.query("SELECT * FROM cu_repbots WHERE id=$1", [req.params.id]);
    if (!botResult.rows[0]) { res.status(404).json({ error: "RepBot not found" }); return; }
    const references = await pool.query("SELECT title,media_type,notes FROM cu_repbot_references WHERE bot_id=$1 ORDER BY created_at DESC", [req.params.id]);
    const bot = botResult.rows[0];
    const referenceNotes = references.rows.length
      ? references.rows.map((reference: any) => `${reference.title} (${reference.media_type}): ${reference.notes || "No notes"}`).join("\n")
      : "No references supplied yet. Use the bot profile as the initial brief.";
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.65,
      messages: [
        { role: "system", content: "You are a senior go-to-market strategist. Return valid JSON with exactly these keys: summary, audience, offer, positioning, content_pillars (array of 4 strings), hook_bank (array of 8 strings), cta_bank (array of 6 strings), cadence, measurement_goals (array of 5 strings). Extract principles, never copy reference content." },
        { role: "user", content: `Create an original Instagram strategy for this freelancer-style marketing bot.\nName: ${bot.name}\nRole: ${bot.title}\nSpecialty: ${bot.specialty}\nPositioning: ${bot.positioning}\nAudience: ${bot.audience}\nVoice: ${bot.voice}\nObjective: ${bot.objective}\n\nReference notes:\n${referenceNotes}` },
      ],
    });
    const result = JSON.parse(completion.choices[0]?.message?.content || "{}");
    const strategy = {
      summary: text(result.summary, 5000),
      audience: text(result.audience, 2000),
      offer: text(result.offer, 2000),
      positioning: text(result.positioning, 2000),
      content_pillars: asStrings(result.content_pillars),
      hook_bank: asStrings(result.hook_bank),
      cta_bank: asStrings(result.cta_bank),
      cadence: text(result.cadence, 1000),
      measurement_goals: asStrings(result.measurement_goals),
    };
    if (!strategy.summary) { res.status(502).json({ error: "Strategy analysis returned no usable strategy" }); return; }
    const { rows } = await pool.query(
      `INSERT INTO cu_repbot_strategies (bot_id,summary,audience,offer,positioning,content_pillars,hook_bank,cta_bank,cadence,measurement_goals,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())
       ON CONFLICT (bot_id) DO UPDATE SET summary=$2,audience=$3,offer=$4,positioning=$5,content_pillars=$6,hook_bank=$7,cta_bank=$8,cadence=$9,measurement_goals=$10,updated_at=NOW()
       RETURNING *`,
      [req.params.id, strategy.summary, strategy.audience, strategy.offer, strategy.positioning, JSON.stringify(strategy.content_pillars), JSON.stringify(strategy.hook_bank), JSON.stringify(strategy.cta_bank), strategy.cadence, JSON.stringify(strategy.measurement_goals)],
    );
    res.json({ strategy: rows[0] });
  } catch (error) {
    console.error("[RepBots] strategy analysis failed", error);
    res.status(502).json({ error: "Strategy analysis is unavailable right now. Please try again." });
  }
});

router.post("/:id/generate", async (req, res) => {
  try {
    await tablesReady;
    const [botResult, strategyResult] = await Promise.all([
      pool.query("SELECT * FROM cu_repbots WHERE id=$1", [req.params.id]),
      pool.query("SELECT * FROM cu_repbot_strategies WHERE bot_id=$1", [req.params.id]),
    ]);
    const bot = botResult.rows[0];
    const strategy = strategyResult.rows[0];
    if (!bot) { res.status(404).json({ error: "RepBot not found" }); return; }
    if (!strategy) { res.status(409).json({ error: "Run strategy analysis before generating a campaign" }); return; }
    const content = Array.from({ length: 30 }, (_, index) => {
      const contentType = index % 3 === 0 ? "reel" : index % 3 === 1 ? "carousel" : "post";
      const pillar = strategy.content_pillars?.[index % Math.max(strategy.content_pillars?.length || 0, 1)] || bot.specialty;
      const hook = strategy.hook_bank?.[index % Math.max(strategy.hook_bank?.length || 0, 1)] || `The ${String(pillar).toLowerCase()} mistake costing you momentum`;
      const cta = strategy.cta_bank?.[index % Math.max(strategy.cta_bank?.length || 0, 1)] || "Save this and take the next step";
      return {
        id: randomUUID(),
        content_type: contentType,
        headline: `${contentType === "reel" ? "Reel" : contentType === "carousel" ? "Carousel" : "Post"}: ${hook}`,
        caption: `${hook}\n\n${strategy.summary || bot.positioning}\n\n${cta}.`,
        creative_direction: contentType === "reel"
          ? "Open with the hook in the first second. Use a visual change every two to three beats. Close on the CTA."
          : contentType === "carousel"
            ? "Build a five-slide progression: tension, insight, example, takeaway, then CTA. Keep one idea per slide."
            : "Use one clear visual anchored by the hook. Let the caption carry the context and end with the CTA.",
        cta,
        planned_for: dateFor(index + 1),
      };
    });
    for (const item of content) {
      await pool.query(
        `INSERT INTO cu_repbot_content (id,bot_id,content_type,headline,caption,creative_direction,cta,planned_for)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [item.id, req.params.id, item.content_type, item.headline, item.caption, item.creative_direction, item.cta, item.planned_for],
      );
    }
    res.status(201).json({ created: content.length, content });
  } catch (error) {
    console.error("[RepBots] campaign generation failed", error);
    res.status(500).json({ error: "Unable to generate campaign" });
  }
});

router.patch("/content/:id", async (req, res) => {
  try {
    await tablesReady;
    const content = {
      headline: text(req.body?.headline, 500),
      caption: text(req.body?.caption, 5000),
      creative_direction: text(req.body?.creative_direction, 3000),
      cta: text(req.body?.cta, 500),
      planned_for: text(req.body?.planned_for, 20) || null,
    };
    if (!content.headline || !content.caption) { res.status(400).json({ error: "Headline and caption are required" }); return; }
    const { rows } = await pool.query(
      `UPDATE cu_repbot_content SET headline=$1,caption=$2,creative_direction=$3,cta=$4,planned_for=$5,updated_at=NOW()
       WHERE id=$6 AND status IN ('draft','needs_revision') RETURNING *`,
      [content.headline, content.caption, content.creative_direction, content.cta, content.planned_for, req.params.id],
    );
    if (!rows[0]) { res.status(404).json({ error: "Editable draft not found" }); return; }
    res.json({ content: rows[0] });
  } catch (error) {
    console.error("[RepBots] content save failed", error);
    res.status(500).json({ error: "Unable to save content draft" });
  }
});

router.post("/content/:id/review", async (req, res) => {
  try {
    await tablesReady;
    const status = req.body?.action === "approve" ? "approved" : req.body?.action === "reject" ? "rejected" : req.body?.action === "revision" ? "needs_revision" : "";
    if (!status) { res.status(400).json({ error: "Review action must be approve, reject, or revision" }); return; }
    const { rows } = await pool.query(
      `UPDATE cu_repbot_content SET status=$1,review_note=$2,updated_at=NOW()
       WHERE id=$3 AND status NOT IN ('scheduled','published') RETURNING *`,
      [status, text(req.body?.note, 2000), req.params.id],
    );
    if (!rows[0]) { res.status(404).json({ error: "Content is not available for review" }); return; }
    res.json({ content: rows[0] });
  } catch (error) {
    console.error("[RepBots] review failed", error);
    res.status(500).json({ error: "Unable to update review status" });
  }
});

router.post("/content/:id/schedule", async (req, res) => {
  try {
    await tablesReady;
    const scheduledFor = text(req.body?.scheduled_for, 40);
    if (!scheduledFor || Number.isNaN(new Date(scheduledFor).getTime())) { res.status(400).json({ error: "A valid schedule date is required" }); return; }
    const { rows } = await pool.query(
      `UPDATE cu_repbot_content SET status='scheduled',scheduled_for=$1,updated_at=NOW()
       WHERE id=$2 AND status='approved' RETURNING *`,
      [scheduledFor, req.params.id],
    );
    if (!rows[0]) { res.status(409).json({ error: "Only approved content can be scheduled" }); return; }
    res.json({ content: rows[0] });
  } catch (error) {
    console.error("[RepBots] schedule failed", error);
    res.status(500).json({ error: "Unable to schedule content" });
  }
});

export default router;