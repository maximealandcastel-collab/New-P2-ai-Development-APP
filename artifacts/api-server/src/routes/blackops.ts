import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import pool from "../lib/db.js";

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ── Sub-Agent Registry (BlackOps-1 through 10) ────────────────────────────────
const SUBAGENT_REGISTRY = [
  { id: "bo-1",  name: "BlackOps-1",  specialty: "Outreach Optimization",       description: "Analyzes and improves cold outreach messages, email sequences, and follow-up timing",   icon: "📨", stage: "active" },
  { id: "bo-2",  name: "BlackOps-2",  specialty: "DM Conversation Agent",        description: "Monitors DM threads, suggests responses, tracks tone and conversion signals",             icon: "💬", stage: "active" },
  { id: "bo-3",  name: "BlackOps-3",  specialty: "Lead Pipeline Intelligence",   description: "Tracks pipeline movement velocity, flags stalled leads, suggests optimal push timing",   icon: "🎯", stage: "active" },
  { id: "bo-4",  name: "BlackOps-4",  specialty: "Content & Caption Agent",      description: "Optimizes hooks, captions, CTAs, and content structure per platform",                    icon: "✍️", stage: "active" },
  { id: "bo-5",  name: "BlackOps-5",  specialty: "Campaign Blast Agent",         description: "Improves email/SMS blast timing, segmentation, and subject line performance",            icon: "⚡", stage: "active" },
  { id: "bo-6",  name: "BlackOps-6",  specialty: "Creator/UGC Review Agent",     description: "Reviews creator submissions, scores quality, flags high performers",                    icon: "🎬", stage: "active" },
  { id: "bo-7",  name: "BlackOps-7",  specialty: "Training & Onboarding Agent",  description: "Builds onboarding flows, tracks new hire ramp speed, identifies training gaps",         icon: "🎓", stage: "active" },
  { id: "bo-8",  name: "BlackOps-8",  specialty: "Replay / Mimic Agent",         description: "Clones top performer behavior patterns for automation or training injection",            icon: "🔁", stage: "pending" },
  { id: "bo-9",  name: "BlackOps-9",  specialty: "Analytics & Performance",      description: "Computes performance scores, improvement delta, automation readiness",                   icon: "📊", stage: "active" },
  { id: "bo-10", name: "BlackOps-10", specialty: "Compliance & Risk",            description: "Flags anomalous behavior, rate-limit violations, brand risk signals",                   icon: "🛡️", stage: "active" },
];

// ── Schema ────────────────────────────────────────────────────────────────────
async function initBlackOps() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS blackops_activity_log (
      id            SERIAL PRIMARY KEY,
      platform      TEXT NOT NULL,
      employee_id   TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      action_type   TEXT NOT NULL,
      action_label  TEXT NOT NULL,
      payload       JSONB DEFAULT '{}',
      context       TEXT,
      created_at    TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_blackops_employee ON blackops_activity_log (platform, employee_id);
    CREATE INDEX IF NOT EXISTS idx_blackops_created  ON blackops_activity_log (created_at DESC);

    CREATE TABLE IF NOT EXISTS blackops_memory (
      id            SERIAL PRIMARY KEY,
      platform      TEXT NOT NULL,
      employee_id   TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      memory_key    TEXT NOT NULL,
      memory_value  TEXT NOT NULL,
      confidence    FLOAT DEFAULT 1.0,
      updated_at    TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id, memory_key)
    );

    CREATE TABLE IF NOT EXISTS blackops_deployments (
      id            SERIAL PRIMARY KEY,
      platform      TEXT NOT NULL,
      employee_id   TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      role          TEXT,
      deployed_at   TIMESTAMPTZ DEFAULT NOW(),
      is_active     BOOLEAN DEFAULT TRUE,
      UNIQUE (platform, employee_id)
    );

    CREATE TABLE IF NOT EXISTS blackops_fingerprints (
      id             SERIAL PRIMARY KEY,
      platform       TEXT NOT NULL,
      employee_id    TEXT NOT NULL,
      employee_name  TEXT NOT NULL,
      tone_profile   TEXT,
      work_style     TEXT,
      top_strengths  TEXT,
      risk_flags     TEXT,
      automation_stage TEXT DEFAULT 'observation',
      raw_analysis   TEXT,
      updated_at     TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id)
    );

    CREATE TABLE IF NOT EXISTS blackops_suggestions (
      id             SERIAL PRIMARY KEY,
      platform       TEXT NOT NULL,
      employee_id    TEXT NOT NULL,
      employee_name  TEXT NOT NULL,
      action_log_id  INTEGER REFERENCES blackops_activity_log(id) ON DELETE CASCADE,
      action_label   TEXT,
      action_type    TEXT,
      better_version TEXT,
      high_conv_version TEXT,
      missed_opp     TEXT,
      impact_score   INTEGER DEFAULT 5,
      reviewed       BOOLEAN DEFAULT FALSE,
      approved       BOOLEAN DEFAULT FALSE,
      created_at     TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_bops_suggestions_emp ON blackops_suggestions (platform, employee_id);

    CREATE TABLE IF NOT EXISTS blackops_assignments (
      id            SERIAL PRIMARY KEY,
      subagent_id   TEXT NOT NULL,
      platform      TEXT NOT NULL,
      employee_id   TEXT,
      campaign_id   TEXT,
      assigned_by   TEXT DEFAULT 'founder',
      is_active     BOOLEAN DEFAULT TRUE,
      assigned_at   TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (subagent_id, platform, employee_id)
    );

    CREATE TABLE IF NOT EXISTS blackops_scores (
      id                    SERIAL PRIMARY KEY,
      platform              TEXT NOT NULL,
      employee_id           TEXT NOT NULL,
      employee_name         TEXT NOT NULL,
      performance_score     INTEGER DEFAULT 0,
      improvement_score     INTEGER DEFAULT 0,
      automation_readiness  INTEGER DEFAULT 0,
      ai_delta              INTEGER DEFAULT 0,
      stage                 TEXT DEFAULT 'observation',
      last_computed         TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id)
    );

    CREATE TABLE IF NOT EXISTS blackops_contractors (
      id            SERIAL PRIMARY KEY,
      platform      TEXT NOT NULL,
      employee_id   TEXT NOT NULL,
      full_name     TEXT NOT NULL,
      role_lane     TEXT NOT NULL,
      status        TEXT DEFAULT 'onboarding',
      micro_test_passed BOOLEAN DEFAULT FALSE,
      onboarded_at  TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id)
    );
  `);
  console.log("[BlackOps] Phase 2 Schema ready");
}

initBlackOps().catch(e => console.error("[BlackOps] Schema error:", e.message));

// ── POST /api/blackops/log ─────────────────────────────────────────────────────
router.post("/log", async (req, res) => {
  try {
    const { platform, employee_id, employee_name, action_type, action_label, payload, context } = req.body;
    if (!platform || !employee_id || !action_type) return res.status(400).json({ error: "Missing required fields" });

    const { rows } = await pool.query(
      `INSERT INTO blackops_activity_log (platform, employee_id, employee_name, action_type, action_label, payload, context)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [platform, employee_id, employee_name || "Unknown", action_type, action_label || action_type, payload || {}, context || null]
    );

    await updateMemory(platform, employee_id, employee_name || "Unknown", action_type, action_label, payload);
    // Async: generate 10X suggestion (non-blocking)
    generateSuggestion(rows[0]).catch(() => {});

    res.json({ ok: true, log: rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/blackops/logs ─────────────────────────────────────────────────────
router.get("/logs", async (req, res) => {
  try {
    const { platform, employee_id, limit = "100" } = req.query as any;
    let q = `SELECT * FROM blackops_activity_log WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY created_at DESC LIMIT ${Math.min(parseInt(limit), 500)}`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/blackops/memory ───────────────────────────────────────────────────
router.get("/memory", async (req, res) => {
  try {
    const { platform, employee_id } = req.query as any;
    let q = `SELECT * FROM blackops_memory WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY confidence DESC, updated_at DESC`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/blackops/deployments ─────────────────────────────────────────────
router.get("/deployments", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT d.*,
        (SELECT COUNT(*) FROM blackops_activity_log WHERE platform=d.platform AND employee_id=d.employee_id) as action_count,
        (SELECT MAX(created_at) FROM blackops_activity_log WHERE platform=d.platform AND employee_id=d.employee_id) as last_seen
       FROM blackops_deployments d ORDER BY deployed_at DESC`
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── POST /api/blackops/deploy ──────────────────────────────────────────────────
router.post("/deploy", async (req, res) => {
  try {
    const { platform, employee_id, employee_name, role } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO blackops_deployments (platform, employee_id, employee_name, role, is_active)
       VALUES ($1,$2,$3,$4,TRUE)
       ON CONFLICT (platform, employee_id) DO UPDATE SET is_active=TRUE, employee_name=$3, role=$4
       RETURNING *`,
      [platform, employee_id, employee_name, role || null]
    );
    await pool.query(
      `INSERT INTO blackops_memory (platform, employee_id, employee_name, memory_key, memory_value, confidence)
       VALUES ($1,$2,$3,'deployment_note','Agent BlackOps deployed and observing',1.0)
       ON CONFLICT (platform, employee_id, memory_key) DO NOTHING`,
      [platform, employee_id, employee_name]
    );
    await pool.query(
      `INSERT INTO blackops_activity_log (platform, employee_id, employee_name, action_type, action_label, payload)
       VALUES ($1,$2,$3,'system','Agent BlackOps Deployed','{"event":"deployment"}')`,
      [platform, employee_id, employee_name]
    );
    // Initialize scores
    await pool.query(
      `INSERT INTO blackops_scores (platform, employee_id, employee_name, performance_score, improvement_score, automation_readiness, ai_delta, stage)
       VALUES ($1,$2,$3,0,0,0,0,'observation')
       ON CONFLICT (platform, employee_id) DO NOTHING`,
      [platform, employee_id, employee_name]
    );
    res.json({ ok: true, deployment: rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── POST /api/blackops/toggle ──────────────────────────────────────────────────
router.post("/toggle", async (req, res) => {
  try {
    const { platform, employee_id, is_active } = req.body;
    await pool.query(
      `UPDATE blackops_deployments SET is_active=$3 WHERE platform=$1 AND employee_id=$2`,
      [platform, employee_id, is_active]
    );
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/blackops/stats ────────────────────────────────────────────────────
router.get("/stats", async (req, res) => {
  try {
    const { platform } = req.query as any;
    const params: any[] = [];
    const pFilter = platform ? `AND platform=$1` : "";
    if (platform) params.push(platform);

    const [totals, byType, byEmployee, recent] = await Promise.all([
      pool.query(`SELECT COUNT(*) as total_actions, COUNT(DISTINCT employee_id) as total_agents FROM blackops_activity_log WHERE 1=1 ${pFilter}`, params),
      pool.query(`SELECT action_type, COUNT(*) as count FROM blackops_activity_log WHERE 1=1 ${pFilter} GROUP BY action_type ORDER BY count DESC LIMIT 10`, params),
      pool.query(`SELECT employee_name, employee_id, COUNT(*) as actions, MAX(created_at) as last_seen FROM blackops_activity_log WHERE 1=1 ${pFilter} GROUP BY employee_name, employee_id ORDER BY actions DESC`, params),
      pool.query(`SELECT * FROM blackops_activity_log WHERE 1=1 ${pFilter} ORDER BY created_at DESC LIMIT 20`, params),
    ]);

    res.json({
      total_actions: parseInt(totals.rows[0].total_actions),
      total_agents: parseInt(totals.rows[0].total_agents),
      by_type: byType.rows,
      by_employee: byEmployee.rows,
      recent: recent.rows,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── POST /api/blackops/memory/set ─────────────────────────────────────────────
router.post("/memory/set", async (req, res) => {
  try {
    const { platform, employee_id, employee_name, memory_key, memory_value, confidence } = req.body;
    await pool.query(
      `INSERT INTO blackops_memory (platform, employee_id, employee_name, memory_key, memory_value, confidence, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,NOW())
       ON CONFLICT (platform, employee_id, memory_key)
       DO UPDATE SET memory_value=$5, confidence=$6, updated_at=NOW()`,
      [platform, employee_id, employee_name, memory_key, memory_value, confidence ?? 1.0]
    );
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Phase 2 Routes ─────────────────────────────────────────────────────────────

// GET /api/blackops/fingerprint?platform=&employee_id=
router.get("/fingerprint", async (req, res) => {
  try {
    const { platform, employee_id } = req.query as any;
    let q = `SELECT * FROM blackops_fingerprints WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY updated_at DESC`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/fingerprint/analyze — AI behavioral analysis
router.post("/fingerprint/analyze", async (req, res) => {
  try {
    const { platform, employee_id, employee_name } = req.body;
    if (!platform || !employee_id) return res.status(400).json({ error: "Missing required fields" });

    // Pull recent actions
    const { rows: logs } = await pool.query(
      `SELECT action_type, action_label, payload, created_at FROM blackops_activity_log
       WHERE platform=$1 AND employee_id=$2 ORDER BY created_at DESC LIMIT 60`,
      [platform, employee_id]
    );
    const { rows: mem } = await pool.query(
      `SELECT memory_key, memory_value FROM blackops_memory WHERE platform=$1 AND employee_id=$2`,
      [platform, employee_id]
    );

    if (logs.length === 0) return res.status(400).json({ error: "Not enough data yet — need at least 1 logged action" });

    const logSummary = logs.map(l => `[${l.action_type}] ${l.action_label}`).join("\n");
    const memSummary = mem.map(m => `${m.memory_key}: ${m.memory_value}`).join("\n");

    const prompt = `You are Agent BlackOps — an elite behavioral intelligence system. Analyze this employee's behavioral data and produce a structured fingerprint.

EMPLOYEE: ${employee_name}
PLATFORM: ${platform}

RECENT ACTIONS (${logs.length} logged):
${logSummary}

MEMORY PROFILE:
${memSummary}

Respond in this EXACT JSON structure (no markdown, pure JSON):
{
  "tone_profile": "2-3 sentence description of their messaging/communication tone style",
  "work_style": "2-3 sentence description of their work habits, timing patterns, volume",
  "top_strengths": "3 specific strengths based on observed behavior",
  "risk_flags": "any behavioral patterns that could be risks or inefficiencies",
  "automation_stage": "observation|pattern_learning|replay|enhancement|automation",
  "stage_justification": "1 sentence explaining why they're at this stage",
  "10x_opportunity": "The single highest-leverage improvement you could make to their workflow"
}`;

    const message = await anthropic.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = (message.content[0] as any).text.trim();
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { parsed = { tone_profile: raw, work_style: "", top_strengths: "", risk_flags: "", automation_stage: "observation", stage_justification: "", "10x_opportunity": "" }; }

    await pool.query(
      `INSERT INTO blackops_fingerprints (platform, employee_id, employee_name, tone_profile, work_style, top_strengths, risk_flags, automation_stage, raw_analysis, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
       ON CONFLICT (platform, employee_id) DO UPDATE
       SET tone_profile=$4, work_style=$5, top_strengths=$6, risk_flags=$7, automation_stage=$8, raw_analysis=$9, updated_at=NOW()`,
      [platform, employee_id, employee_name, parsed.tone_profile, parsed.work_style, parsed.top_strengths, parsed.risk_flags, parsed.automation_stage || "observation", raw]
    );

    // Update scores based on stage
    const stageScores: Record<string, number> = { observation: 10, pattern_learning: 25, replay: 45, enhancement: 65, automation: 85 };
    const readiness = stageScores[parsed.automation_stage || "observation"] || 10;
    await pool.query(
      `INSERT INTO blackops_scores (platform, employee_id, employee_name, automation_readiness, stage, last_computed)
       VALUES ($1,$2,$3,$4,$5,NOW())
       ON CONFLICT (platform, employee_id)
       DO UPDATE SET automation_readiness=$4, stage=$5, last_computed=NOW()`,
      [platform, employee_id, employee_name, readiness, parsed.automation_stage || "observation"]
    );

    res.json({ ok: true, fingerprint: parsed, stage_justification: parsed.stage_justification, opportunity: parsed["10x_opportunity"] });
  } catch (e: any) {
    console.error("[BlackOps] Fingerprint error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/suggestions?platform=&employee_id=&limit=
router.get("/suggestions", async (req, res) => {
  try {
    const { platform, employee_id, limit = "50" } = req.query as any;
    let q = `SELECT * FROM blackops_suggestions WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY created_at DESC LIMIT ${Math.min(parseInt(limit), 200)}`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/suggestions/review — approve/reject a suggestion
router.post("/suggestions/review", async (req, res) => {
  try {
    const { id, approved } = req.body;
    await pool.query(`UPDATE blackops_suggestions SET reviewed=TRUE, approved=$2 WHERE id=$1`, [id, approved]);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/subagents — get registry + assignments
router.get("/subagents", async (req, res) => {
  try {
    const { platform } = req.query as any;
    const params: any[] = [];
    let q = `SELECT * FROM blackops_assignments WHERE 1=1`;
    if (platform) { params.push(platform); q += ` AND platform=$${params.length}`; }
    q += ` AND is_active=TRUE`;
    const { rows: assignments } = await pool.query(q, params);

    const registry = SUBAGENT_REGISTRY.map(sa => ({
      ...sa,
      assignments: assignments.filter(a => a.subagent_id === sa.id),
    }));
    res.json(registry);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/subagents/assign
router.post("/subagents/assign", async (req, res) => {
  try {
    const { subagent_id, platform, employee_id, campaign_id } = req.body;
    await pool.query(
      `INSERT INTO blackops_assignments (subagent_id, platform, employee_id, campaign_id, is_active)
       VALUES ($1,$2,$3,$4,TRUE)
       ON CONFLICT (subagent_id, platform, employee_id) DO UPDATE SET is_active=TRUE, assigned_at=NOW()`,
      [subagent_id, platform, employee_id || null, campaign_id || null]
    );
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/subagents/unassign
router.post("/subagents/unassign", async (req, res) => {
  try {
    const { subagent_id, platform, employee_id } = req.body;
    await pool.query(
      `UPDATE blackops_assignments SET is_active=FALSE WHERE subagent_id=$1 AND platform=$2 AND employee_id=$3`,
      [subagent_id, platform, employee_id]
    );
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/scores?platform=
router.get("/scores", async (req, res) => {
  try {
    const { platform } = req.query as any;
    let q = `SELECT s.*,
      (SELECT COUNT(*) FROM blackops_activity_log WHERE platform=s.platform AND employee_id=s.employee_id) as total_actions,
      (SELECT COUNT(*) FROM blackops_suggestions WHERE platform=s.platform AND employee_id=s.employee_id) as total_suggestions,
      (SELECT COUNT(*) FROM blackops_suggestions WHERE platform=s.platform AND employee_id=s.employee_id AND approved=TRUE) as approved_suggestions
     FROM blackops_scores s WHERE 1=1`;
    const params: any[] = [];
    if (platform) { params.push(platform); q += ` AND s.platform=$${params.length}`; }
    q += ` ORDER BY s.performance_score DESC`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/scores/compute — recompute scores for an employee
router.post("/scores/compute", async (req, res) => {
  try {
    const { platform, employee_id, employee_name } = req.body;

    const [actionData, suggData, fp] = await Promise.all([
      pool.query(`SELECT COUNT(*) as cnt, COUNT(DISTINCT action_type) as types FROM blackops_activity_log WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]),
      pool.query(`SELECT COUNT(*) as total, SUM(CASE WHEN approved THEN 1 ELSE 0 END) as approved FROM blackops_suggestions WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]),
      pool.query(`SELECT automation_stage FROM blackops_fingerprints WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]),
    ]);

    const actions = parseInt(actionData.rows[0].cnt);
    const types = parseInt(actionData.rows[0].types);
    const totalSugg = parseInt(suggData.rows[0].total) || 0;
    const approvedSugg = parseInt(suggData.rows[0].approved) || 0;
    const stage = fp.rows[0]?.automation_stage || "observation";

    const stageBonus: Record<string, number> = { observation: 0, pattern_learning: 15, replay: 30, enhancement: 50, automation: 70 };
    const performanceScore = Math.min(100, Math.round((actions * 2) + (types * 5) + stageBonus[stage]));
    const improvementScore = totalSugg > 0 ? Math.min(100, Math.round((approvedSugg / totalSugg) * 100)) : 0;
    const automationReadiness = stageBonus[stage] + Math.min(30, actions);
    const aiDelta = Math.min(100, Math.round(100 - performanceScore + (totalSugg * 2)));

    await pool.query(
      `INSERT INTO blackops_scores (platform, employee_id, employee_name, performance_score, improvement_score, automation_readiness, ai_delta, stage, last_computed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (platform, employee_id)
       DO UPDATE SET performance_score=$4, improvement_score=$5, automation_readiness=$6, ai_delta=$7, stage=$8, last_computed=NOW()`,
      [platform, employee_id, employee_name, performanceScore, improvementScore, automationReadiness, aiDelta, stage]
    );

    res.json({ ok: true, performance_score: performanceScore, improvement_score: improvementScore, automation_readiness: automationReadiness, ai_delta: aiDelta, stage });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/contractors?platform=
router.get("/contractors", async (req, res) => {
  try {
    const { platform } = req.query as any;
    let q = `SELECT * FROM blackops_contractors WHERE 1=1`;
    const params: any[] = [];
    if (platform) { params.push(platform); q += ` AND platform=$${params.length}`; }
    q += ` ORDER BY onboarded_at DESC`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/contractors — register contractor
router.post("/contractors", async (req, res) => {
  try {
    const { platform, employee_id, full_name, role_lane } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO blackops_contractors (platform, employee_id, full_name, role_lane, status)
       VALUES ($1,$2,$3,$4,'onboarding')
       ON CONFLICT (platform, employee_id) DO UPDATE SET full_name=$3, role_lane=$4
       RETURNING *`,
      [platform, employee_id, full_name, role_lane]
    );
    res.json({ ok: true, contractor: rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Internal helpers ──────────────────────────────────────────────────────────

async function updateMemory(platform: string, employee_id: string, employee_name: string, action_type: string, action_label: string, payload: any) {
  try {
    const memories: Array<{ key: string; value: string; confidence: number }> = [];

    const { rows: freq } = await pool.query(
      `SELECT action_type, COUNT(*) as cnt FROM blackops_activity_log WHERE platform=$1 AND employee_id=$2 GROUP BY action_type ORDER BY cnt DESC LIMIT 5`,
      [platform, employee_id]
    );
    if (freq.length > 0) memories.push({ key: "most_frequent_action", value: `${freq[0].action_type} (${freq[0].cnt}x)`, confidence: 1.0 });

    const { rows: hours } = await pool.query(
      `SELECT EXTRACT(HOUR FROM created_at) as hr, COUNT(*) as cnt FROM blackops_activity_log WHERE platform=$1 AND employee_id=$2 GROUP BY hr ORDER BY cnt DESC LIMIT 1`,
      [platform, employee_id]
    );
    if (hours.length > 0) {
      const h = parseInt(hours[0].hr);
      const label = h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`;
      memories.push({ key: "peak_activity_hour", value: label, confidence: 0.9 });
    }

    if (action_type === "lead_move" && payload?.to_status) memories.push({ key: "last_lead_move", value: `${payload.lead_name || "lead"} → ${payload.to_status}`, confidence: 1.0 });
    if (action_type === "outreach_sent" && payload?.template) memories.push({ key: "preferred_template", value: payload.template, confidence: 0.85 });
    if (action_type === "content_created" && payload?.category) memories.push({ key: "content_specialty", value: payload.category, confidence: 0.9 });
    if (action_type === "dm_sent" && payload?.tone) memories.push({ key: "dm_tone", value: payload.tone, confidence: 0.8 });

    const { rows: total } = await pool.query(`SELECT COUNT(*) as cnt FROM blackops_activity_log WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]);
    memories.push({ key: "total_actions_observed", value: total.rows[0].cnt.toString(), confidence: 1.0 });

    for (const m of memories) {
      await pool.query(
        `INSERT INTO blackops_memory (platform, employee_id, employee_name, memory_key, memory_value, confidence, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,NOW())
         ON CONFLICT (platform, employee_id, memory_key) DO UPDATE SET memory_value=$5, confidence=$6, updated_at=NOW()`,
        [platform, employee_id, employee_name, m.key, m.value, m.confidence]
      );
    }
  } catch (e: any) {
    console.error("[BlackOps] Memory update error:", e.message);
  }
}

async function generateSuggestion(log: any) {
  try {
    if (!process.env.ANTHROPIC_API_KEY) return;
    // Only generate for meaningful actions
    const meaningfulTypes = ["lead_move", "outreach_sent", "content_created", "dm_sent", "campaign_launch", "submission_review", "pipeline_update"];
    if (!meaningfulTypes.includes(log.action_type)) return;

    // Check if we already have a suggestion for this log
    const { rows: existing } = await pool.query(`SELECT id FROM blackops_suggestions WHERE action_log_id=$1`, [log.id]);
    if (existing.length > 0) return;

    const prompt = `You are BlackOps-AI, an elite workflow optimization engine. Analyze this employee action and generate improvements.

ACTION TYPE: ${log.action_type}
ACTION: ${log.action_label}
CONTEXT: ${JSON.stringify(log.payload || {})}
EMPLOYEE: ${log.employee_name}

Generate a 10X optimization analysis. Respond in EXACT JSON (no markdown):
{
  "better_version": "An improved version of this action — more effective, sharper, higher converting (2-3 sentences)",
  "high_conv_version": "The highest-converting version possible — pull no punches, maximum impact (2-3 sentences)",
  "missed_opp": "What opportunity was missed or left on the table with this action (1-2 sentences)",
  "impact_score": 7
}

impact_score = 1-10 (how much improvement potential exists, 10 = massive)`;

    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 400,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = (message.content[0] as any).text.trim();
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { return; }

    await pool.query(
      `INSERT INTO blackops_suggestions (platform, employee_id, employee_name, action_log_id, action_label, action_type, better_version, high_conv_version, missed_opp, impact_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [log.platform, log.employee_id, log.employee_name, log.id, log.action_label, log.action_type, parsed.better_version, parsed.high_conv_version, parsed.missed_opp, parsed.impact_score || 5]
    );
  } catch (e: any) {
    // Non-fatal — suggestions are background enrichment
  }
}

// ── Phase 2.5 — Contractor Attribution + Strategy Intelligence ────────────────

async function initAttribution() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS blackops_attribution (
      id            SERIAL PRIMARY KEY,
      platform      TEXT NOT NULL,
      employee_id   TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      source        TEXT NOT NULL DEFAULT 'direct',
      campaign_id   TEXT,
      traffic       FLOAT DEFAULT 0,
      clicks        FLOAT DEFAULT 0,
      leads         FLOAT DEFAULT 0,
      warm_leads    FLOAT DEFAULT 0,
      demos         FLOAT DEFAULT 0,
      closes        FLOAT DEFAULT 0,
      revenue       FLOAT DEFAULT 0,
      engagement    FLOAT DEFAULT 0,
      replication_readiness INTEGER DEFAULT 0,
      scale_potential       INTEGER DEFAULT 0,
      automation_fit        INTEGER DEFAULT 0,
      updated_at    TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id, source)
    );
    CREATE INDEX IF NOT EXISTS idx_attribution_emp ON blackops_attribution (platform, employee_id);

    CREATE TABLE IF NOT EXISTS blackops_strategy_fingerprints (
      id              SERIAL PRIMARY KEY,
      platform        TEXT NOT NULL,
      employee_id     TEXT NOT NULL,
      employee_name   TEXT NOT NULL,
      source          TEXT DEFAULT 'multi',
      hook_structure  TEXT,
      cta_patterns    TEXT,
      follow_up_cadence TEXT,
      conversion_timing TEXT,
      platform_tactics TEXT,
      messaging_structure TEXT,
      enhanced_version TEXT,
      scaled_version   TEXT,
      automation_version TEXT,
      cross_platform_version TEXT,
      raw_fingerprint TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at      TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (platform, employee_id)
    );
  `);
  console.log("[BlackOps] Attribution + Strategy schema ready");
}
initAttribution().catch(e => console.error("[BlackOps] Attribution schema error:", e.message));

// POST /api/blackops/attribution/log — log or upsert attribution metrics
router.post("/attribution/log", async (req, res) => {
  try {
    const { platform, employee_id, employee_name, source = "direct", campaign_id,
            traffic = 0, clicks = 0, leads = 0, warm_leads = 0,
            demos = 0, closes = 0, revenue = 0, engagement = 0 } = req.body;
    if (!platform || !employee_id) return res.status(400).json({ error: "Missing required fields" });

    const { rows } = await pool.query(
      `INSERT INTO blackops_attribution
        (platform, employee_id, employee_name, source, campaign_id,
         traffic, clicks, leads, warm_leads, demos, closes, revenue, engagement, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
       ON CONFLICT (platform, employee_id, source) DO UPDATE SET
         employee_name = $3,
         campaign_id   = COALESCE($5, blackops_attribution.campaign_id),
         traffic       = blackops_attribution.traffic + $6,
         clicks        = blackops_attribution.clicks + $7,
         leads         = blackops_attribution.leads + $8,
         warm_leads    = blackops_attribution.warm_leads + $9,
         demos         = blackops_attribution.demos + $10,
         closes        = blackops_attribution.closes + $11,
         revenue       = blackops_attribution.revenue + $12,
         engagement    = blackops_attribution.engagement + $13,
         updated_at    = NOW()
       RETURNING *`,
      [platform, employee_id, employee_name || "Unknown", source, campaign_id || null,
       traffic, clicks, leads, warm_leads, demos, closes, revenue, engagement]
    );

    // Auto-compute replication readiness
    const row = rows[0];
    const convRate = row.leads > 0 ? (row.closes / row.leads) : 0;
    const replication = Math.min(100, Math.round(
      (row.leads * 3) + (row.demos * 5) + (row.closes * 10) + (convRate * 40)
    ));
    const scalePotential = Math.min(100, Math.round(
      (row.traffic * 0.5) + (row.revenue * 0.1) + (row.engagement * 2) + replication * 0.3
    ));
    const automationFit = Math.min(100, Math.round((replication + scalePotential) / 2));

    await pool.query(
      `UPDATE blackops_attribution SET replication_readiness=$1, scale_potential=$2, automation_fit=$3
       WHERE platform=$4 AND employee_id=$5 AND source=$6`,
      [replication, scalePotential, automationFit, platform, employee_id, source]
    );

    res.json({ ok: true, attribution: rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/attribution?platform=&employee_id=&sort=revenue
router.get("/attribution", async (req, res) => {
  try {
    const { platform, employee_id, sort = "revenue" } = req.query as any;
    const allowedSort = ["revenue", "traffic", "clicks", "leads", "warm_leads", "demos", "closes", "engagement", "replication_readiness", "scale_potential"];
    const sortCol = allowedSort.includes(sort) ? sort : "revenue";

    let q = `SELECT * FROM blackops_attribution WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY ${sortCol} DESC NULLS LAST`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/impact?platform= — aggregated contractor impact leaderboard
router.get("/impact", async (req, res) => {
  try {
    const { platform } = req.query as any;
    const params: any[] = [];
    let pFilter = "";
    if (platform) { params.push(platform); pFilter = `WHERE platform=$${params.length}`; }

    const { rows } = await pool.query(
      `SELECT employee_id, employee_name, platform,
         SUM(traffic)    as total_traffic,
         SUM(clicks)     as total_clicks,
         SUM(leads)      as total_leads,
         SUM(warm_leads) as total_warm_leads,
         SUM(demos)      as total_demos,
         SUM(closes)     as total_closes,
         SUM(revenue)    as total_revenue,
         SUM(engagement) as total_engagement,
         ROUND(AVG(replication_readiness)) as avg_replication,
         ROUND(AVG(scale_potential))       as avg_scale_potential,
         ROUND(AVG(automation_fit))        as avg_automation_fit,
         CASE WHEN SUM(leads) > 0 THEN ROUND((SUM(closes)::numeric / SUM(leads)) * 100, 1) ELSE 0 END as conversion_rate,
         MAX(updated_at) as last_updated
       FROM blackops_attribution ${pFilter}
       GROUP BY employee_id, employee_name, platform
       ORDER BY total_revenue DESC NULLS LAST`,
      params
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/blackops/strategy/extract — AI extract strategy fingerprint from contractor's actions
router.post("/strategy/extract", async (req, res) => {
  try {
    const { platform, employee_id, employee_name } = req.body;
    if (!platform || !employee_id) return res.status(400).json({ error: "Missing required fields" });

    const [{ rows: logs }, { rows: attr }, { rows: fp }] = await Promise.all([
      pool.query(`SELECT action_type, action_label, payload FROM blackops_activity_log WHERE platform=$1 AND employee_id=$2 ORDER BY created_at DESC LIMIT 80`, [platform, employee_id]),
      pool.query(`SELECT * FROM blackops_attribution WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]),
      pool.query(`SELECT * FROM blackops_fingerprints WHERE platform=$1 AND employee_id=$2`, [platform, employee_id]),
    ]);

    if (logs.length === 0 && attr.length === 0) return res.status(400).json({ error: "Not enough data to extract strategy" });

    const attrSummary = attr.map(a => `${a.source}: ${a.leads} leads, ${a.closes} closes, $${a.revenue} revenue, ${a.traffic} traffic`).join("\n");
    const logSummary = logs.slice(0, 40).map(l => `[${l.action_type}] ${l.action_label}`).join("\n");
    const behaviorProfile = fp[0] ? `Tone: ${fp[0].tone_profile || ""}. Work style: ${fp[0].work_style || ""}.` : "";

    const prompt = `You are BlackOps-Strategy, an elite workflow intelligence extractor. Extract a complete strategy fingerprint for this contractor.

CONTRACTOR: ${employee_name}
PLATFORM: ${platform}

BEHAVIORAL PROFILE:
${behaviorProfile}

ATTRIBUTION DATA:
${attrSummary || "No attribution data yet"}

RECENT ACTIONS:
${logSummary || "No actions logged yet"}

Respond in EXACT JSON (no markdown, no extra text):
{
  "hook_structure": "How they open conversations and content — what pattern they use",
  "cta_patterns": "Their call-to-action style — direct, soft, urgency-based, etc.",
  "follow_up_cadence": "How and when they follow up with leads",
  "conversion_timing": "When they push for the close — timing patterns observed",
  "platform_tactics": "Platform-specific tactics they use (IG, TikTok, email, etc.)",
  "messaging_structure": "Overall messaging framework — structure, tone, flow",
  "enhanced_version": "A meaningfully improved version of their best strategy — same style but sharper (2-3 sentences)",
  "scaled_version": "How to scale this strategy 10x — more volume, more channels, more reach (2-3 sentences)",
  "automation_version": "How BlackOps sub-agents could replicate this workflow autonomously under admin approval (2-3 sentences)",
  "cross_platform_version": "How to adapt this strategy across IG, TikTok, email, and SMS (2-3 sentences)"
}`;

    const message = await anthropic.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = (message.content[0] as any).text.trim();
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { parsed = {}; }

    await pool.query(
      `INSERT INTO blackops_strategy_fingerprints
        (platform, employee_id, employee_name, source,
         hook_structure, cta_patterns, follow_up_cadence, conversion_timing,
         platform_tactics, messaging_structure,
         enhanced_version, scaled_version, automation_version, cross_platform_version,
         raw_fingerprint, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
       ON CONFLICT (platform, employee_id) DO UPDATE SET
         source=$4, hook_structure=$5, cta_patterns=$6, follow_up_cadence=$7,
         conversion_timing=$8, platform_tactics=$9, messaging_structure=$10,
         enhanced_version=$11, scaled_version=$12, automation_version=$13,
         cross_platform_version=$14, raw_fingerprint=$15, updated_at=NOW()`,
      [platform, employee_id, employee_name, "multi",
       parsed.hook_structure, parsed.cta_patterns, parsed.follow_up_cadence,
       parsed.conversion_timing, parsed.platform_tactics, parsed.messaging_structure,
       parsed.enhanced_version, parsed.scaled_version, parsed.automation_version,
       parsed.cross_platform_version, raw]
    );

    res.json({ ok: true, fingerprint: parsed });
  } catch (e: any) {
    console.error("[BlackOps] Strategy extract error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/blackops/strategy/fingerprints?platform=&employee_id=
router.get("/strategy/fingerprints", async (req, res) => {
  try {
    const { platform, employee_id } = req.query as any;
    let q = `SELECT * FROM blackops_strategy_fingerprints WHERE 1=1`;
    const params: any[] = [];
    if (platform)    { params.push(platform);    q += ` AND platform=$${params.length}`; }
    if (employee_id) { params.push(employee_id); q += ` AND employee_id=$${params.length}`; }
    q += ` ORDER BY updated_at DESC`;
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;

