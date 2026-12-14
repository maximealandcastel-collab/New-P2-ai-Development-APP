import fs from "fs";
import path from "path";
import app from "./app";
import pool from "./lib/db.js";
import { initializeHistoricalRevenue } from "./routes/admin";
import OpenAI from "openai";

const _openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
});

const _STYLES     = ["Motivational","Aggressive","Founder Story","Luxury Fitness","Educational","Transformation","High Conversion","Affiliate Promotion","Clinical Wellness","Community Driven"];
const _CATEGORIES = ["Weight Loss","Transformation","Gym Motivation","Founder Journey","Entrepreneurship","Discipline","Fitness Lifestyle","Before & After","P2P Fit Tech AI Promotion","Client Success Stories"];
const _CTAS       = ["Download P2P Fit Tech AI","Start Today","Join The Movement","Transform Your Life","Your Trainer In Your Pocket","Click The Link","Become The Next Success Story"];
const _HASHTAGS   = "#P2PFitTechAI #WeightLossJourney #Transformation #FitnessMotivation #GymLife #FitnessApp #PersonalTrainer #FitTech #BodyTransformation #HealthJourney #Discipline #EntrepreneurLife #FounderJourney #FitnessLifestyle #WorkoutMotivation";

async function generateSchedulerCaption(videoTitle: string, niche: string, postIndex: number): Promise<string> {
  const style    = _STYLES[   postIndex % _STYLES.length];
  const category = _CATEGORIES[Math.floor(postIndex / 10) % _CATEGORIES.length];
  const cta      = _CTAS[Math.floor(postIndex / 7) % _CTAS.length];

  const completion = await _openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "You are an elite Instagram copywriter for P2P FitTech AI. Write scroll-stopping captions for fitness transformation content. Output ONLY valid JSON with keys: caption, hashtags." },
      { role: "user",   content: `Style: ${style}\nCategory: ${category}\nCTA: "${cta}"\nVideo: ${videoTitle}\nNiche: ${niche}\n\nReturn {"caption":"...","hashtags":"..."}` },
    ],
    response_format: { type: "json_object" },
    temperature: 0.9,
  });
  const parsed = JSON.parse(completion.choices[0]?.message?.content || "{}");
  const captionText = parsed.caption || videoTitle || "🔥";
  return `${captionText}\n\n${_HASHTAGS}`;
}

async function seedRailsAndTemplates() {
  try {
    // Seed sender rails if missing
    const railCount = await pool.query("SELECT COUNT(*) FROM sender_rails");
    if (parseInt(railCount.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO sender_rails (name, segment, domain, from_email, resend_key_masked, warmup_stage, daily_cap, sent_today, total_sent, bounce_rate, status, is_paused)
        VALUES
          ('Enterprise High Conversion', 'enterprise_high', 'p2pfitechai.com', 'redacted-b605d5d164d0@example.invalid', 're_***_primary', 7, 500, 0, 0, 0.00, 'healthy', false),
          ('Enterprise Low Conversion',  'enterprise_low',  'p2pfitechai.com', 'redacted-c73b87abb9d9@example.invalid',   're_***_secondary', 7, 500, 0, 0, 0.00, 'healthy', false),
          ('App Leads',                  'app',             'p2pfitechai.com', 'redacted-e6a0fe67af99@example.invalid',     're_***_app',       7, 500, 0, 0, 0.00, 'healthy', false)
        ON CONFLICT DO NOTHING
      `);
      console.log("[Seed] sender_rails seeded");
    }

    // Seed email templates if missing
    const tmplCount = await pool.query("SELECT COUNT(*) FROM email_templates");
    if (parseInt(tmplCount.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO email_templates (segment, name, subject, body, cta_link, is_active)
        VALUES
          ('enterprise_high', 'Enterprise High — Cold Touch',
           'Automate Your Gym With AI — P2P FitTech AI',
           E'Hi {{first_name}},\n\nMost gym owners are still managing operations manually. That ends with P2P FitTech AI.\n\nWe built an enterprise platform that automates your operations, trainer schedules, and member management.\n\nSee the platform in 60 seconds:\nhttps://fit-tech-ai.replit.app/p2p-portal/\n\n— The P2P FitTech AI Team\n\nUnsubscribe: https://p2pfitechai.com/unsubscribe',
           'https://fit-tech-ai.replit.app/p2p-portal/', true),
          ('enterprise_low', 'Enterprise Low — Direct Outreach',
           'AI-Powered Fitness Management — Starting at $77.77',
           E'Hi {{first_name}},\n\nP2P FitTech AI gives fitness facilities enterprise-grade AI tools.\n\nStart your full demo for \$77.77 — no long-term commitment.\n\nSee the platform:\nhttps://fit-tech-ai.replit.app/p2p-portal/\n\n— The P2P FitTech AI Team\n\nUnsubscribe: https://p2pfitechai.com/unsubscribe',
           'https://fit-tech-ai.replit.app/p2p-portal/', true),
          ('app', 'App Users — Transform Your Training',
           'P2P FitTech AI is Now on the App Store',
           E'Hi {{first_name}},\n\nP2P FitTech AI is now on the App Store.\n\nFull access for just \$6.99 for 2 months.\n\nDownload now:\nhttps://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524\n\n— The P2P FitTech AI Team\n\nUnsubscribe: https://p2pfitechai.com/unsubscribe',
           'https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524', true)
        ON CONFLICT DO NOTHING
      `);
      console.log("[Seed] email_templates seeded");
    }
  } catch (e: any) {
    console.error("[Seed] Rails/templates seed error (non-fatal):", e.message);
  }
}

async function seedEnterpriseLeads() {
  try {
    const { rows } = await pool.query("SELECT COUNT(*) as cnt FROM enterprise_leads");
    const count = parseInt(rows[0].cnt);
    if (count > 0) {
      console.log(`[Seed] enterprise_leads already has ${count} rows — skipping`);
      return;
    }
    const seedPaths = [
      path.resolve(process.cwd(), "artifacts/api-server/dist/seeds/enterprise_leads_seed.sql"),
      path.resolve(process.cwd(), "artifacts/api-server/src/seeds/enterprise_leads_seed.sql"),
    ];
    const seedFile = seedPaths.find(p => fs.existsSync(p));
    if (!seedFile) { console.warn("[Seed] No seed file found — skipping"); return; }
    console.log("[Seed] enterprise_leads is empty — running seed migration...");
    const sql = fs.readFileSync(seedFile, "utf8");
    const statements = sql.split(/;\s*\n/).filter(s => s.trim() && !s.trim().startsWith("--"));
    let inserted = 0;
    for (const stmt of statements) {
      if (!stmt.trim()) continue;
      try {
        const result = await pool.query(stmt.trim() + ";");
        inserted += result.rowCount || 0;
      } catch (e: any) {
        console.warn("[Seed] Batch error (non-fatal):", e.message?.slice(0, 100));
      }
    }
    console.log(`[Seed] Done — inserted ~${inserted} enterprise leads`);
  } catch (e: any) {
    console.error("[Seed] Failed (non-fatal):", e.message);
  }
}

const port = Number(process.env.PORT) || 8080;
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT: "${process.env.PORT}"`);

async function ensureAutomationTables() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_rotation_queue (
        slot       INTEGER PRIMARY KEY CHECK (slot BETWEEN 1 AND 25),
        video_id   TEXT,
        video_title TEXT,
        video_url  TEXT
      );
      CREATE TABLE IF NOT EXISTS cu_caption_library (
        id         TEXT        PRIMARY KEY,
        body       TEXT        NOT NULL,
        hashtags   TEXT        NOT NULL DEFAULT '',
        added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        used_count INTEGER     NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS cu_ig_accounts_sync (
        id           TEXT PRIMARY KEY,
        username     TEXT NOT NULL,
        page_id      TEXT NOT NULL DEFAULT '',
        access_token TEXT NOT NULL DEFAULT '',
        active       BOOLEAN NOT NULL DEFAULT true,
        synced_at    TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS cu_automation (
        id                   INTEGER PRIMARY KEY DEFAULT 1,
        active               BOOLEAN NOT NULL DEFAULT false,
        interval_minutes     INTEGER NOT NULL DEFAULT 30,
        current_video_slot   INTEGER NOT NULL DEFAULT 1,
        current_caption_index INTEGER NOT NULL DEFAULT 0,
        last_run_at          TIMESTAMPTZ,
        total_posts          INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO cu_automation (id) VALUES (1) ON CONFLICT DO NOTHING;
    `);
    // Add new columns for library-based sequential rotation (safe to run on existing table)
    await pool.query(`
      ALTER TABLE cu_automation ADD COLUMN IF NOT EXISTS library_position INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE cu_automation ADD COLUMN IF NOT EXISTS within_batch_index INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE cu_automation ADD COLUMN IF NOT EXISTS batch_started_at TIMESTAMPTZ DEFAULT NOW();
    `);
    console.log("[DB] automation tables ready");
  } catch (e: any) {
    console.error("[DB] automation table error (non-fatal):", e.message);
  }
}

async function runScheduledPosts() {
  try {
    const port = Number(process.env.PORT) || 8080;
    const autoR = await pool.query("SELECT * FROM cu_automation WHERE id=1");
    const auto = autoR.rows[0];
    if (!auto?.active) return;

    // ── Daily batch rotation: every 24h advance library position by 25 ──────
    const batchAge = auto.batch_started_at
      ? Date.now() - new Date(auto.batch_started_at).getTime()
      : Infinity;
    let libPos: number = auto.library_position ?? 0;
    let batchIdx: number = auto.within_batch_index ?? 0;

    if (batchAge >= 24 * 60 * 60 * 1000) {
      const totalR = await pool.query("SELECT COUNT(*) FROM cu_video_library");
      const total = parseInt(totalR.rows[0].count);
      if (total > 0) {
        libPos = (libPos + 25) % total;
        batchIdx = 0;
        await pool.query(
          "UPDATE cu_automation SET library_position=$1, within_batch_index=0, batch_started_at=NOW() WHERE id=1",
          [libPos]
        );
      }
    }

    // ── Pick the video at position (libPos + batchIdx) from library ──────────
    const vidR = await pool.query(
      "SELECT * FROM cu_video_library ORDER BY added_at LIMIT 25 OFFSET $1",
      [libPos]
    );
    let batchVideos = vidR.rows;
    if (batchVideos.length === 0) {
      const wrapR = await pool.query("SELECT * FROM cu_video_library ORDER BY added_at LIMIT 25");
      batchVideos = wrapR.rows;
    }
    if (batchVideos.length === 0) { console.log("[Scheduler] No videos in library — skipping"); return; }

    const video = batchVideos[batchIdx % batchVideos.length];

    // ── Caption — AI-generated per video, falls back to library ─────────────
    let caption = "";
    const postIndex = auto.total_posts ?? 0;
    try {
      caption = await generateSchedulerCaption(video.title || "fitness reel", video.niche || "Fitness", postIndex);
      console.log(`[Scheduler] AI caption generated (style ${_STYLES[postIndex % _STYLES.length]})`);
    } catch (aiErr: any) {
      console.warn("[Scheduler] AI caption failed, falling back to library:", aiErr.message);
      const capCountR = await pool.query("SELECT COUNT(*) FROM cu_caption_library");
      const capCount = parseInt(capCountR.rows[0].count);
      if (capCount > 0) {
        const capIdx = (auto.current_caption_index ?? 0) % capCount;
        const capR = await pool.query("SELECT * FROM cu_caption_library ORDER BY added_at LIMIT 1 OFFSET $1", [capIdx]);
        if (capR.rows[0]) {
          const row = capR.rows[0];
          caption = row.hashtags ? `${row.body}\n\n${row.hashtags}` : row.body;
        }
      }
    }

    // ── Post to all synced accounts in parallel ───────────────────────────────
    const accsR = await pool.query("SELECT * FROM cu_ig_accounts_sync WHERE active=true AND page_id!='' AND access_token!=''");
    if (accsR.rows.length === 0) { console.log("[Scheduler] No synced accounts — skipping"); return; }

    console.log(`[Scheduler] Batch day — lib offset ${libPos}, slot ${batchIdx + 1}/25, posting to ${accsR.rows.length} accounts`);
    const results = await Promise.allSettled(
      accsR.rows.map((acc: any) =>
        fetch(`http://localhost:${port}/api/cu/instagram/post`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ igAccountId: acc.page_id, accessToken: acc.access_token, videoUrl: video.url, caption: caption || video.title || "🔥" }),
        }).catch(() => null)
      )
    );
    const succeeded = results.filter(r => r.status === "fulfilled").length;
    console.log(`[Scheduler] Done — ${succeeded}/${accsR.rows.length} posted`);

    // ── Advance within-batch index (wraps every 25, then daily logic kicks in)
    const nextBatchIdx = (batchIdx + 1) % 25;
    const nextCapIdx = capCount > 0 ? ((auto.current_caption_index ?? 0) + 1) % capCount : 0;
    await pool.query(
      "UPDATE cu_automation SET within_batch_index=$1, current_caption_index=$2, last_run_at=NOW(), total_posts=total_posts+$3 WHERE id=1",
      [nextBatchIdx, nextCapIdx, succeeded]
    );
  } catch (e: any) { console.error("[Scheduler] Error:", e.message); }
}

let _schedulerInterval: ReturnType<typeof setInterval> | null = null;
async function ensureVideoLibraryTable() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cu_video_library (
        id           TEXT        PRIMARY KEY,
        title        TEXT        NOT NULL,
        url          TEXT        NOT NULL DEFAULT '',
        thumbnail_url TEXT       NOT NULL DEFAULT '',
        niche        TEXT        NOT NULL DEFAULT 'Fitness',
        tags         TEXT[]      NOT NULL DEFAULT '{}',
        duration     TEXT        NOT NULL DEFAULT '',
        added_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        used_count   INTEGER     NOT NULL DEFAULT 0,
        last_used    TIMESTAMPTZ
      )
    `);
    console.log("[DB] cu_video_library table ready");
    // Clean up videos with old broken URLs (ephemeral disk — files no longer exist)
    const cleaned = await pool.query(
      `DELETE FROM cu_video_library WHERE url LIKE '%/uploads/videos/%' OR url LIKE '%fit-tech-ai.replit.app%'`
    );
    if ((cleaned.rowCount ?? 0) > 0) console.log(`[DB] Removed ${cleaned.rowCount} stale video entries with broken URLs`);
  } catch (e: any) {
    console.error("[DB] cu_video_library table error (non-fatal):", e.message);
  }
}

async function ensureTwmAuthorizationColumns() {
  try {
    await pool.query(`
      ALTER TABLE twm_clients
        ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'client'
    `);
    // Preserve the existing coach account while moving authorization into a
    // persisted role. Runtime checks never trust this username.
    await pool.query(`
      UPDATE twm_clients
      SET role = 'coach'
      WHERE username = 'coachmax' AND role = 'client'
    `);
    console.log("[DB] TWM authorization columns ready");
  } catch (e: any) {
    console.error("[DB] TWM authorization migration error:", e.message);
  }
}

// Listen immediately — port must open before any background work runs
// so Replit's health checks pass within the startup window.
app.listen(port, "0.0.0.0", () => {
  console.log(`Server ${process.pid} listening on port ${port}`);
  void initializeHistoricalRevenue()
    .then(() => console.log("[Revenue] Historical adjustment verified in database"))
    .catch((error) => console.error("[Revenue] Historical adjustment setup failed; dashboard reads will retry:", error));
});

// Background: seed DB tables and start scheduler — never block the port open.
(async () => {
  await seedRailsAndTemplates();
  await seedEnterpriseLeads();
  await ensureVideoLibraryTable();
  await ensureTwmAuthorizationColumns();
  await ensureAutomationTables();

  setTimeout(() => {
    _schedulerInterval = setInterval(runScheduledPosts, 30 * 60 * 1000);
    console.log("[Scheduler] Running — posts every 30 minutes when automation is active");
  }, 8000);
})().catch(e => console.error("[Server] Background seed error (non-fatal):", e.message));
