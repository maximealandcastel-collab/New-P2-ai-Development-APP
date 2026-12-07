import { Router } from "express";
import { Pool } from "pg";
import Anthropic from "@anthropic-ai/sdk";

const router = Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/* ─── SEED DATA: PT Video Library ─────────────────────────────── */
const PT_VIDEOS_SEED = [
  { title: "Knee ROM After Surgery", category: "post_op", condition_tags: ["post-op knee","ACL recovery"], body_part: "Knee", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 12, difficulty: "beginner", description: "Gentle range-of-motion exercises for post-surgical knee recovery. Targets flexion/extension with minimal load." },
  { title: "Hip Strengthening Protocol", category: "chronic_pain", condition_tags: ["hip pain","arthritis","bursitis"], body_part: "Hip", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 18, difficulty: "intermediate", description: "Progressive hip strengthening targeting glute med, glute max, and hip flexors for pain reduction." },
  { title: "Lumbar Stabilization Basics", category: "back_pain", condition_tags: ["lower back pain","disc herniation","sciatica"], body_part: "Lumbar Spine", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 22, difficulty: "beginner", description: "Core co-activation and neutral spine awareness for lower back pain management." },
  { title: "Shoulder Rotator Cuff Rehab", category: "shoulder", condition_tags: ["rotator cuff","shoulder impingement","frozen shoulder"], body_part: "Shoulder", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 16, difficulty: "intermediate", description: "External/internal rotation loading for rotator cuff healing and scapular stability." },
  { title: "Balance & Gait Training", category: "neurological", condition_tags: ["stroke rehab","balance disorder","fall prevention"], body_part: "Full Body", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 25, difficulty: "beginner", description: "Single-leg balance progressions and gait re-training drills for neurological rehab patients." },
  { title: "Cardiac Recovery Walk Protocol", category: "cardiac", condition_tags: ["cardiac recovery","post-cardiac surgery","heart failure"], body_part: "Cardiovascular", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 30, difficulty: "beginner", description: "Supervised walking program for cardiac rehab with heart rate monitoring cues." },
  { title: "Ankle Stability After Sprain", category: "post_op", condition_tags: ["ankle sprain","ankle fracture"], body_part: "Ankle", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 14, difficulty: "beginner", description: "Proprioception and strength progressions from acute ankle sprain to sport-specific activity." },
  { title: "Cervical Spine Mobilization", category: "neck_pain", condition_tags: ["neck pain","cervical spondylosis","whiplash"], body_part: "Cervical Spine", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 11, difficulty: "beginner", description: "Gentle cervical mobility and deep neck flexor strengthening for chronic neck pain." },
  { title: "Diabetes Exercise Management", category: "chronic_disease", condition_tags: ["diabetes management","metabolic syndrome","obesity"], body_part: "Full Body", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 35, difficulty: "intermediate", description: "Structured aerobic + resistance circuit designed for T2D management with blood sugar monitoring checkpoints." },
  { title: "ACL Return-to-Sport Protocol", category: "post_op", condition_tags: ["ACL recovery","post-op knee","sport rehab"], body_part: "Knee", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 40, difficulty: "advanced", description: "Progressive plyometric and sport-specific drills for ACL recovery — weeks 16–24 phase." },
  { title: "Osteoporosis Safe Strength", category: "chronic_disease", condition_tags: ["osteoporosis","bone density","fracture prevention"], body_part: "Full Body", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 20, difficulty: "beginner", description: "Weight-bearing and resistance exercises safe for osteoporosis — avoids spinal flexion under load." },
  { title: "COPD Breathing & Conditioning", category: "pulmonary", condition_tags: ["COPD","pulmonary rehab","breathing disorders"], body_part: "Respiratory", video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", thumbnail_url: "", duration_minutes: 28, difficulty: "beginner", description: "Pursed-lip breathing, diaphragmatic training, and low-intensity conditioning for COPD patients." },
];

/* ─── DB SETUP ─────────────────────────────────────────────────── */
async function ensureRehabTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rehab_patients (
      id SERIAL PRIMARY KEY,
      mrn VARCHAR(20) UNIQUE,
      gym_id VARCHAR(100),
      name VARCHAR(200) NOT NULL,
      dob DATE,
      gender VARCHAR(20),
      phone VARCHAR(30),
      email VARCHAR(200),
      conditions TEXT[] DEFAULT '{}',
      injuries TEXT[] DEFAULT '{}',
      referring_physician VARCHAR(200),
      insurance VARCHAR(200),
      therapist_id INTEGER,
      status VARCHAR(30) DEFAULT 'pending',
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rehab_care_plans (
      id SERIAL PRIMARY KEY,
      patient_id INTEGER REFERENCES rehab_patients(id) ON DELETE CASCADE,
      gym_id VARCHAR(100),
      title VARCHAR(300) NOT NULL,
      condition VARCHAR(200),
      goals TEXT[] DEFAULT '{}',
      exercises JSONB DEFAULT '[]',
      frequency_per_week INTEGER DEFAULT 3,
      duration_weeks INTEGER DEFAULT 8,
      ai_generated BOOLEAN DEFAULT FALSE,
      status VARCHAR(30) DEFAULT 'active',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rehab_progress_notes (
      id SERIAL PRIMARY KEY,
      patient_id INTEGER REFERENCES rehab_patients(id) ON DELETE CASCADE,
      gym_id VARCHAR(100),
      therapist_name VARCHAR(200),
      session_date DATE DEFAULT CURRENT_DATE,
      pain_level INTEGER CHECK (pain_level >= 0 AND pain_level <= 10),
      exercises_completed TEXT[] DEFAULT '{}',
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS pt_video_library (
      id SERIAL PRIMARY KEY,
      title VARCHAR(300) NOT NULL,
      category VARCHAR(100),
      condition_tags TEXT[] DEFAULT '{}',
      body_part VARCHAR(100),
      video_url TEXT,
      thumbnail_url TEXT,
      duration_minutes INTEGER,
      difficulty VARCHAR(30),
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Auto-generate MRN sequence and seed video library if empty
  const videoCount = await pool.query("SELECT COUNT(*) FROM pt_video_library");
  if (parseInt(videoCount.rows[0].count) === 0) {
    for (const v of PT_VIDEOS_SEED) {
      await pool.query(`
        INSERT INTO pt_video_library (title, category, condition_tags, body_part, video_url, thumbnail_url, duration_minutes, difficulty, description)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      `, [v.title, v.category, v.condition_tags, v.body_part, v.video_url, v.thumbnail_url, v.duration_minutes, v.difficulty, v.description]);
    }
  }
}

ensureRehabTables().catch(console.error);

function generateMRN(): string {
  return "MRN-" + String(Math.floor(1000 + Math.random() * 9000));
}

/* ─── PATIENTS ─────────────────────────────────────────────────── */

// GET /rehab/patients
router.get("/patients", async (req, res) => {
  try {
    const { gym_id, status, condition, search } = req.query as Record<string, string>;
    let q = `SELECT * FROM rehab_patients WHERE 1=1`;
    const params: any[] = [];
    let idx = 1;
    if (gym_id) { q += ` AND gym_id = $${idx++}`; params.push(gym_id); }
    if (status && status !== "all") { q += ` AND status = $${idx++}`; params.push(status); }
    if (condition) { q += ` AND $${idx++} = ANY(conditions)`; params.push(condition); }
    if (search) {
      q += ` AND (name ILIKE $${idx} OR mrn ILIKE $${idx} OR $${idx} ILIKE ANY(conditions))`;
      params.push(`%${search}%`); idx++;
    }
    q += ` ORDER BY created_at DESC`;
    const result = await pool.query(q, params);
    res.json({ patients: result.rows, total: result.rowCount });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /rehab/patients/:id
router.get("/patients/:id", async (req, res) => {
  try {
    const patient = await pool.query("SELECT * FROM rehab_patients WHERE id=$1", [req.params.id]);
    if (!patient.rows.length) return res.status(404).json({ error: "Patient not found" });
    const plans = await pool.query("SELECT * FROM rehab_care_plans WHERE patient_id=$1 ORDER BY created_at DESC", [req.params.id]);
    const notes = await pool.query("SELECT * FROM rehab_progress_notes WHERE patient_id=$1 ORDER BY session_date DESC LIMIT 10", [req.params.id]);
    res.json({ patient: patient.rows[0], care_plans: plans.rows, progress_notes: notes.rows });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /rehab/patients
router.post("/patients", async (req, res) => {
  try {
    const { gym_id, name, dob, gender, phone, email, conditions, injuries, referring_physician, insurance, therapist_id, notes } = req.body;
    if (!name) return res.status(400).json({ error: "Name is required" });
    const mrn = generateMRN();
    const result = await pool.query(`
      INSERT INTO rehab_patients (mrn, gym_id, name, dob, gender, phone, email, conditions, injuries, referring_physician, insurance, therapist_id, notes, status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending')
      RETURNING *
    `, [mrn, gym_id, name, dob || null, gender || null, phone || null, email || null,
        conditions || [], injuries || [], referring_physician || null, insurance || null,
        therapist_id || null, notes || null]);
    res.status(201).json({ patient: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /rehab/patients/:id
router.patch("/patients/:id", async (req, res) => {
  try {
    const { name, dob, gender, phone, email, conditions, injuries, referring_physician, insurance, therapist_id, status, notes } = req.body;
    const result = await pool.query(`
      UPDATE rehab_patients SET
        name = COALESCE($1, name),
        dob = COALESCE($2, dob),
        gender = COALESCE($3, gender),
        phone = COALESCE($4, phone),
        email = COALESCE($5, email),
        conditions = COALESCE($6, conditions),
        injuries = COALESCE($7, injuries),
        referring_physician = COALESCE($8, referring_physician),
        insurance = COALESCE($9, insurance),
        therapist_id = COALESCE($10, therapist_id),
        status = COALESCE($11, status),
        notes = COALESCE($12, notes),
        updated_at = NOW()
      WHERE id=$13 RETURNING *
    `, [name, dob, gender, phone, email, conditions, injuries, referring_physician, insurance, therapist_id, status, notes, req.params.id]);
    res.json({ patient: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /rehab/patients/:id
router.delete("/patients/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM rehab_patients WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/* ─── CARE PLANS ───────────────────────────────────────────────── */

// GET /rehab/care-plans?gym_id=&patient_id=
router.get("/care-plans", async (req, res) => {
  try {
    const { gym_id, patient_id } = req.query as Record<string, string>;
    let q = `SELECT cp.*, p.name as patient_name, p.mrn FROM rehab_care_plans cp JOIN rehab_patients p ON cp.patient_id=p.id WHERE 1=1`;
    const params: any[] = [];
    let idx = 1;
    if (gym_id) { q += ` AND cp.gym_id = $${idx++}`; params.push(gym_id); }
    if (patient_id) { q += ` AND cp.patient_id = $${idx++}`; params.push(patient_id); }
    q += ` ORDER BY cp.created_at DESC`;
    const result = await pool.query(q, params);
    res.json({ care_plans: result.rows, total: result.rowCount });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /rehab/care-plans
router.post("/care-plans", async (req, res) => {
  try {
    const { patient_id, gym_id, title, condition, goals, exercises, frequency_per_week, duration_weeks } = req.body;
    if (!patient_id || !title) return res.status(400).json({ error: "patient_id and title are required" });
    const result = await pool.query(`
      INSERT INTO rehab_care_plans (patient_id, gym_id, title, condition, goals, exercises, frequency_per_week, duration_weeks, ai_generated)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false) RETURNING *
    `, [patient_id, gym_id, title, condition || null, goals || [], JSON.stringify(exercises || []), frequency_per_week || 3, duration_weeks || 8]);
    res.status(201).json({ care_plan: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /rehab/care-plans/generate — AI generation
router.post("/care-plans/generate", async (req, res) => {
  try {
    const { patient_id, gym_id } = req.body;
    if (!patient_id) return res.status(400).json({ error: "patient_id required" });

    const patient = await pool.query("SELECT * FROM rehab_patients WHERE id=$1", [patient_id]);
    if (!patient.rows.length) return res.status(404).json({ error: "Patient not found" });
    const p = patient.rows[0];

    const conditions = (p.conditions || []).join(", ") || "general rehabilitation";
    const injuries = (p.injuries || []).join(", ") || "none specified";

    const prompt = `You are a licensed physical therapist AI assistant. Create a structured 8-week rehabilitation care plan for the following patient:

Patient: ${p.name}
Age/DOB: ${p.dob || "unknown"}
Conditions: ${conditions}
Injuries: ${injuries}
Notes: ${p.notes || "none"}

Return ONLY valid JSON (no markdown, no explanation) in this exact format:
{
  "title": "Care plan title here",
  "condition": "Primary condition",
  "goals": ["Goal 1", "Goal 2", "Goal 3", "Goal 4"],
  "frequency_per_week": 3,
  "duration_weeks": 8,
  "exercises": [
    {
      "week_range": "Weeks 1-2",
      "phase": "Phase name",
      "exercises": [
        {"name": "Exercise name", "sets": 3, "reps": "10-12", "notes": "Cue/instruction"},
        {"name": "Exercise name", "sets": 2, "reps": "30 sec", "notes": "Cue/instruction"}
      ]
    },
    {
      "week_range": "Weeks 3-4",
      "phase": "Phase name",
      "exercises": [
        {"name": "Exercise name", "sets": 3, "reps": "12-15", "notes": "Cue/instruction"}
      ]
    },
    {
      "week_range": "Weeks 5-8",
      "phase": "Phase name",
      "exercises": [
        {"name": "Exercise name", "sets": 4, "reps": "15", "notes": "Cue/instruction"}
      ]
    }
  ]
}`;

    const msg = await anthropic.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }]
    });

    const raw = (msg.content[0] as any).text?.trim();
    let plan: any;
    try {
      plan = JSON.parse(raw);
    } catch {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      plan = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    }
    if (!plan) return res.status(500).json({ error: "AI failed to return valid JSON" });

    const result = await pool.query(`
      INSERT INTO rehab_care_plans (patient_id, gym_id, title, condition, goals, exercises, frequency_per_week, duration_weeks, ai_generated)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true) RETURNING *
    `, [patient_id, gym_id, plan.title, plan.condition, plan.goals || [], JSON.stringify(plan.exercises || []), plan.frequency_per_week || 3, plan.duration_weeks || 8]);

    res.status(201).json({ care_plan: result.rows[0], generated: plan });
  } catch (err: any) {
    console.error("AI care plan error:", err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /rehab/care-plans/:id/status
router.patch("/care-plans/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const result = await pool.query("UPDATE rehab_care_plans SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *", [status, req.params.id]);
    res.json({ care_plan: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/* ─── PROGRESS NOTES ───────────────────────────────────────────── */

// POST /rehab/progress-notes
router.post("/progress-notes", async (req, res) => {
  try {
    const { patient_id, gym_id, therapist_name, session_date, pain_level, exercises_completed, notes } = req.body;
    if (!patient_id) return res.status(400).json({ error: "patient_id required" });
    const result = await pool.query(`
      INSERT INTO rehab_progress_notes (patient_id, gym_id, therapist_name, session_date, pain_level, exercises_completed, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *
    `, [patient_id, gym_id, therapist_name || null, session_date || null, pain_level ?? null, exercises_completed || [], notes || null]);
    // Auto-update patient status to active once first note is logged
    await pool.query("UPDATE rehab_patients SET status='active', updated_at=NOW() WHERE id=$1 AND status='pending'", [patient_id]);
    res.status(201).json({ progress_note: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /rehab/progress-notes?patient_id=
router.get("/progress-notes", async (req, res) => {
  try {
    const { patient_id } = req.query;
    const result = await pool.query("SELECT * FROM rehab_progress_notes WHERE patient_id=$1 ORDER BY session_date DESC, created_at DESC", [patient_id]);
    res.json({ notes: result.rows });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/* ─── PT VIDEO LIBRARY ─────────────────────────────────────────── */

// GET /rehab/videos
router.get("/videos", async (req, res) => {
  try {
    const { category, body_part, difficulty, search, condition } = req.query as Record<string, string>;
    let q = `SELECT * FROM pt_video_library WHERE 1=1`;
    const params: any[] = [];
    let idx = 1;
    if (category) { q += ` AND category = $${idx++}`; params.push(category); }
    if (body_part) { q += ` AND body_part ILIKE $${idx++}`; params.push(`%${body_part}%`); }
    if (difficulty) { q += ` AND difficulty = $${idx++}`; params.push(difficulty); }
    if (search) { q += ` AND (title ILIKE $${idx} OR description ILIKE $${idx})`; params.push(`%${search}%`); idx++; }
    if (condition) { q += ` AND $${idx++} ILIKE ANY(condition_tags)`; params.push(`%${condition}%`); }
    q += ` ORDER BY category, title`;
    const result = await pool.query(q, params);
    res.json({ videos: result.rows, total: result.rowCount });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /rehab/videos — add video to library
router.post("/videos", async (req, res) => {
  try {
    const { title, category, condition_tags, body_part, video_url, thumbnail_url, duration_minutes, difficulty, description } = req.body;
    if (!title || !video_url) return res.status(400).json({ error: "title and video_url required" });
    const result = await pool.query(`
      INSERT INTO pt_video_library (title, category, condition_tags, body_part, video_url, thumbnail_url, duration_minutes, difficulty, description)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
    `, [title, category || "general", condition_tags || [], body_part || null, video_url, thumbnail_url || null, duration_minutes || null, difficulty || "beginner", description || null]);
    res.status(201).json({ video: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /rehab/videos/:id
router.delete("/videos/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM pt_video_library WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/* ─── STATS ────────────────────────────────────────────────────── */

// GET /rehab/stats?gym_id=
router.get("/stats", async (req, res) => {
  try {
    const { gym_id } = req.query;
    const where = gym_id ? "WHERE gym_id=$1" : "";
    const params = gym_id ? [gym_id] : [];
    const [total, active, at_risk, plans, notes_today] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM rehab_patients ${where}`, params),
      pool.query(`SELECT COUNT(*) FROM rehab_patients ${where ? where + " AND status='active'" : "WHERE status='active'"}`, params),
      pool.query(`SELECT COUNT(*) FROM rehab_patients ${where ? where + " AND status='at-risk'" : "WHERE status='at-risk'"}`, params),
      pool.query(`SELECT COUNT(*) FROM rehab_care_plans ${where ? "WHERE gym_id=$1" : ""}`, params),
      pool.query(`SELECT COUNT(*) FROM rehab_progress_notes WHERE DATE(created_at)=CURRENT_DATE ${gym_id ? "AND gym_id=$1" : ""}`, params),
    ]);
    res.json({
      total_patients: parseInt(total.rows[0].count),
      active_patients: parseInt(active.rows[0].count),
      at_risk_patients: parseInt(at_risk.rows[0].count),
      total_care_plans: parseInt(plans.rows[0].count),
      sessions_today: parseInt(notes_today.rows[0].count),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
