import { Router, Request, Response } from "express";
import Anthropic from "@anthropic-ai/sdk";
import pool from "../lib/db.js";
import multer from "multer";
import sharp from "sharp";
import { requireFounderAdmin } from "../lib/founderAuth.js";

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Every enterprise operation is Founder Console/global-admin controlled.
// Do not rely on a caller-provided header: require a verified, admin-claim
// bearer token issued by the existing /api/admin/login flow.
router.use(requireFounderAdmin);

// ─── LEADS ─────────────────────────────────────────────
router.get("/leads", async (req: Request, res: Response) => {
  try {
    const { segment, status, search, limit = "100", offset = "0" } = req.query;
    let where = "WHERE 1=1";
    const params: any[] = [];
    let p = 1;
    if (segment) { where += ` AND segment = $${p++}`; params.push(segment); }
    if (status) { where += ` AND status = $${p++}`; params.push(status); }
    if (search) { where += ` AND (name ILIKE $${p} OR email ILIKE $${p} OR company ILIKE $${p})`; params.push(`%${search}%`); p++; }
    const { rows } = await pool.query(
      `SELECT * FROM enterprise_leads ${where} ORDER BY created_at DESC LIMIT $${p} OFFSET $${p + 1}`,
      [...params, parseInt(limit as string), parseInt(offset as string)]
    );
    const count = await pool.query(`SELECT COUNT(*) FROM enterprise_leads ${where}`, params);
    res.json({ leads: rows, total: parseInt(count.rows[0].count) });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/leads", async (req: Request, res: Response) => {
  try {
    const { name, email, phone, company, title, city, source = "manual", segment = "enterprise_high", notes } = req.body;
    if (!name || !email) { res.status(400).json({ error: "Name and email required" }); return; }

    const suppressed = await pool.query("SELECT id FROM suppressed_emails WHERE email = $1", [email.toLowerCase()]);
    if (suppressed.rows.length) { res.status(409).json({ error: "Email is suppressed" }); return; }

    const dup = await pool.query("SELECT id FROM enterprise_leads WHERE email = $1", [email.toLowerCase()]);
    if (dup.rows.length) { res.status(409).json({ error: "Duplicate email" }); return; }

    // Hunter.io auto-verify on every manual lead entry
    const verification = await hunterVerifyEmail(email.toLowerCase());
    if (!verification.valid) {
      await ensureRejectedLeadsTable();
      await pool.query(
        `INSERT INTO rejected_leads (email, name, company, source, reject_reason, hunter_result, hunter_score) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [email.toLowerCase(), name, company, source, "Hunter.io: invalid email", verification.result, verification.score]
      );
      res.status(422).json({ error: `Email rejected — Hunter.io flagged as ${verification.result}`, hunter_result: verification.result, score: verification.score });
      return;
    }

    const autoSegment = classifyLead(email, segment);
    const { rows } = await pool.query(
      `INSERT INTO enterprise_leads (name, email, phone, company, title, city, source, segment, notes, hunter_verified, hunter_score)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [name, email.toLowerCase(), phone, company, title, city, source, autoSegment, notes, verification.result !== "skipped_no_key", verification.score]
    );
    res.json({ lead: rows[0], hunter: { result: verification.result, score: verification.score } });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/leads/bulk", async (req: Request, res: Response) => {
  try {
    const { leads } = req.body;
    if (!Array.isArray(leads)) { res.status(400).json({ error: "leads must be array" }); return; }
    let imported = 0, skipped = 0, errors: string[] = [];
    for (const lead of leads) {
      if (!lead.email || !lead.name) { skipped++; continue; }
      const suppressed = await pool.query("SELECT id FROM suppressed_emails WHERE email = $1", [lead.email.toLowerCase()]);
      if (suppressed.rows.length) { skipped++; continue; }
      const dup = await pool.query("SELECT id FROM enterprise_leads WHERE email = $1", [lead.email.toLowerCase()]);
      if (dup.rows.length) { skipped++; continue; }
      const autoSegment = classifyLead(lead.email, lead.segment || "enterprise_high");
      try {
        await pool.query(
          `INSERT INTO enterprise_leads (name, email, phone, company, title, city, source, segment, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [lead.name, lead.email.toLowerCase(), lead.phone, lead.company, lead.title, lead.city, lead.source || "import", autoSegment, lead.notes]
        );
        imported++;
      } catch { skipped++; }
    }
    res.json({ imported, skipped, total: leads.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/leads/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, segment, notes, name, phone, company, title, city } = req.body;
    const fields: string[] = [];
    const vals: any[] = [];
    let p = 1;
    if (status !== undefined) { fields.push(`status = $${p++}`); vals.push(status); }
    if (segment !== undefined) { fields.push(`segment = $${p++}`); vals.push(segment); }
    if (notes !== undefined) { fields.push(`notes = $${p++}`); vals.push(notes); }
    if (name !== undefined) { fields.push(`name = $${p++}`); vals.push(name); }
    if (phone !== undefined) { fields.push(`phone = $${p++}`); vals.push(phone); }
    if (company !== undefined) { fields.push(`company = $${p++}`); vals.push(company); }
    if (title !== undefined) { fields.push(`title = $${p++}`); vals.push(title); }
    if (city !== undefined) { fields.push(`city = $${p++}`); vals.push(city); }
    if (!fields.length) { res.status(400).json({ error: "No fields to update" }); return; }
    vals.push(id);
    const { rows } = await pool.query(
      `UPDATE enterprise_leads SET ${fields.join(", ")} WHERE id = $${p} RETURNING *`, vals
    );
    res.json({ lead: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/leads/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM enterprise_leads WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/leads/:id/suppress", async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT email FROM enterprise_leads WHERE id = $1", [req.params.id]);
    if (!rows.length) { res.status(404).json({ error: "Lead not found" }); return; }
    await pool.query("INSERT INTO suppressed_emails (email, reason) VALUES ($1, $2) ON CONFLICT DO NOTHING", [rows[0].email, req.body.reason || "manual"]);
    await pool.query("UPDATE enterprise_leads SET status = 'suppressed' WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── TEMPLATES ─────────────────────────────────────────
router.get("/templates", async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT * FROM email_templates ORDER BY segment, created_at DESC");
    res.json({ templates: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/templates", async (req: Request, res: Response) => {
  try {
    const { name, segment, subject, body, cta_link } = req.body;
    if (!name || !segment || !subject || !body) { res.status(400).json({ error: "name, segment, subject, body required" }); return; }
    const { rows } = await pool.query(
      `INSERT INTO email_templates (name, segment, subject, body, cta_link, is_active)
       VALUES ($1, $2, $3, $4, $5, FALSE) RETURNING *`,
      [name, segment, subject, body, cta_link]
    );
    res.json({ template: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/templates/:id", async (req: Request, res: Response) => {
  try {
    const { name, segment, subject, body, cta_link } = req.body;
    const { rows } = await pool.query(
      `UPDATE email_templates SET name=COALESCE($1,name), subject=COALESCE($2,subject), body=COALESCE($3,body), cta_link=COALESCE($4,cta_link) WHERE id=$5 RETURNING *`,
      [name, subject, body, cta_link, req.params.id]
    );
    res.json({ template: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/templates/:id/activate", async (req: Request, res: Response) => {
  try {
    const { rows: t } = await pool.query("SELECT segment FROM email_templates WHERE id = $1", [req.params.id]);
    if (!t.length) { res.status(404).json({ error: "Template not found" }); return; }
    await pool.query("UPDATE email_templates SET is_active = FALSE WHERE segment = $1", [t[0].segment]);
    await pool.query("UPDATE email_templates SET is_active = TRUE, last_used_at = NOW() WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/templates/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM email_templates WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── CAMPAIGNS ─────────────────────────────────────────
router.get("/campaigns", async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT * FROM enterprise_campaigns ORDER BY created_at DESC LIMIT 50");
    res.json({ campaigns: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/campaigns/launch", async (req: Request, res: Response) => {
  try {
    const { segment, template_id } = req.body;
    if (!segment) { res.status(400).json({ error: "segment required" }); return; }

    // Rail: use active, fallback to any rail for segment, fallback to vault key
    let rail = await pool.query("SELECT * FROM sender_rails WHERE segment = $1 AND is_paused = FALSE LIMIT 1", [segment]);
    if (!rail.rows.length) rail = await pool.query("SELECT * FROM sender_rails WHERE segment = $1 LIMIT 1", [segment]);
    if (!rail.rows.length) {
      const vault = await pool.query("SELECT resend_key, from_email FROM sender_vault WHERE status IN ('active','available') ORDER BY created_at DESC LIMIT 1");
      if (vault.rows.length) {
        rail = { rows: [{ id: 0, name: "Vault Key", segment, domain: "p2pfitechai.com", from_email: vault.rows[0].from_email || "redacted-b605d5d164d0@example.invalid", resend_key: vault.rows[0].resend_key, warmup_stage: 30, daily_cap: 500, sent_today: 0, is_paused: false }] } as any;
      } else {
        res.status(400).json({ error: "No sender key available — add a key in Sender Rails" }); return;
      }
    }

    // Template: explicit id, then active for segment, then any for segment, then built-in default
    let tmplQuery = template_id
      ? await pool.query("SELECT * FROM email_templates WHERE id = $1 LIMIT 1", [template_id])
      : await pool.query("SELECT * FROM email_templates WHERE segment = $1 AND is_active = TRUE LIMIT 1", [segment]);
    if (!tmplQuery.rows.length) tmplQuery = await pool.query("SELECT * FROM email_templates WHERE segment = $1 LIMIT 1", [segment]);
    const tmpl = tmplQuery.rows[0] || {
      id: 0,
      name: "P2P FitTech AI — Default",
      subject: "Automate Your Gym Operations with AI",
      body: "Hi {{first_name}},\n\nP2P FitTech AI helps gym owners automate operations, manage trainers, and grow revenue.\n\nBook a 60-second demo: https://fit-tech-ai.replit.app/p2p-portal/\n\n— The P2P FitTech AI Team\n\nUnsubscribe: https://p2pfitechai.com/unsubscribe",
      cta_link: "https://fit-tech-ai.replit.app/p2p-portal/",
      segment,
      is_active: true,
    };

    const leads = await pool.query(
      "SELECT * FROM enterprise_leads WHERE segment = $1 AND status NOT IN ('suppressed','unsubscribed','invalid','closed_won','closed_lost')",
      [segment]
    );

    const { rows: [campaign] } = await pool.query(
      `INSERT INTO enterprise_campaigns (segment, template_id, template_name, recipient_count, status, started_at)
       VALUES ($1, $2, $3, $4, 'sending', NOW()) RETURNING *`,
      [segment, tmpl.id || null, tmpl.name, leads.rows.length]
    );

    res.json({ success: true, campaign, recipientCount: leads.rows.length, template: tmpl.name, rail: rail.rows[0].name });

    sendCampaignAsync(campaign.id, leads.rows, tmpl, rail.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── SEND DIRECT (single address, bypasses campaign) ───
router.post("/send-direct", async (req: Request, res: Response) => {
  try {
    const { to, subject, body, from_name, html } = req.body;
    if (!to || !subject || (!body && !html)) { res.status(400).json({ error: "to, subject, and body or html required" }); return; }

    // pull active key from vault (enterprise_high first, fallback any)
    const vaultRow = await pool.query(
      "SELECT resend_key, from_email FROM sender_vault WHERE status IN ('active','available') ORDER BY created_at DESC LIMIT 1"
    );
    let apiKey = process.env.RESEND_API_KEY || (vaultRow.rows[0]?.resend_key ?? null);
    if (!apiKey) { res.status(400).json({ error: "No Resend API key available" }); return; }

    const fromEmail = vaultRow.rows[0]?.from_email || "redacted-b605d5d164d0@example.invalid";
    const fromDisplay = from_name ? `${from_name} <${fromEmail}>` : `P2P FitTech AI <${fromEmail}>`;
    const htmlBody = html || `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1a1a1a">${(body || "").replace(/\n/g,"<br/>")}</div>`;

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "REDACTED_CONFIGURE_SECURELY" + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromDisplay,
        to,
        subject,
        text: body || "",
        html: htmlBody,
      }),
    });
    const data: any = await r.json();
    if (!r.ok) { res.status(r.status).json({ error: data?.message || "Resend error", detail: data }); return; }
    res.json({ ok: true, id: data.id, to, from: fromDisplay });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── SENDER RAILS ──────────────────────────────────────
router.post("/sender-rails", async (req: Request, res: Response) => {
  try {
    const { name, segment, domain = "p2pfitechai.com", from_email, warmup_stage = 7, daily_cap = 500 } = req.body;
    if (!segment) { res.status(400).json({ error: "segment required" }); return; }
    const fromAddr = from_email || (segment === "enterprise_high" ? "redacted-b605d5d164d0@example.invalid" : segment === "enterprise_low" ? "redacted-c73b87abb9d9@example.invalid" : "redacted-e6a0fe67af99@example.invalid");
    const railName = name || (segment === "enterprise_high" ? "Enterprise High Conversion" : segment === "enterprise_low" ? "Enterprise Low Conversion" : "App Leads");
    const { rows } = await pool.query(
      `INSERT INTO sender_rails (name, segment, domain, from_email, warmup_stage, daily_cap, sent_today, total_sent, bounce_rate, status, is_paused)
       VALUES ($1,$2,$3,$4,$5,$6,0,0,0,'healthy',false)
       ON CONFLICT (segment) DO UPDATE SET name=$1, domain=$3, from_email=$4, warmup_stage=$5, daily_cap=$6, status='healthy', is_paused=false
       RETURNING *`,
      [railName, segment, domain, fromAddr, warmup_stage, daily_cap]
    );
    res.json({ rail: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/sender-rails", async (_req: Request, res: Response) => {
  try {
    await pool.query(`ALTER TABLE sender_rails ADD COLUMN IF NOT EXISTS complaint_rate NUMERIC(5,2) DEFAULT 0`).catch(() => {});
    const { rows } = await pool.query("SELECT * FROM sender_rails ORDER BY segment");
    res.json({ rails: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/sender-rails/:id/pause", async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      "UPDATE sender_rails SET is_paused = $1 WHERE id = $2 RETURNING *",
      [req.body.paused, req.params.id]
    );
    res.json({ rail: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/sender-rails/:id", async (req: Request, res: Response) => {
  try {
    const { domain, from_email, resend_key, daily_cap } = req.body;
    const masked = resend_key ? resend_key.slice(0, 7) + "***" + resend_key.slice(-4) : undefined;
    const { rows } = await pool.query(
      `UPDATE sender_rails SET
        domain = COALESCE($1, domain),
        from_email = COALESCE($2, from_email),
        resend_key_masked = COALESCE($3, resend_key_masked),
        daily_cap = COALESCE($4, daily_cap)
       WHERE id = $5 RETURNING *`,
      [domain, from_email, masked, daily_cap, req.params.id]
    );
    res.json({ rail: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── SMS LIST ──────────────────────────────────────────
router.get("/sms", async (req: Request, res: Response) => {
  try {
    const { segment } = req.query;
    const { rows } = await pool.query(
      `SELECT * FROM sms_list ${segment ? "WHERE segment = $1" : ""} ORDER BY created_at DESC`,
      segment ? [segment] : []
    );
    res.json({ contacts: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/sms", async (req: Request, res: Response) => {
  try {
    const { phone, name, company, segment = "enterprise_sms" } = req.body;
    if (!phone) { res.status(400).json({ error: "phone required" }); return; }
    const { rows } = await pool.query(
      "INSERT INTO sms_list (phone, name, company, segment) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING *",
      [phone, name, company, segment]
    );
    res.json({ contact: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/sms/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("UPDATE sms_list SET opt_out = TRUE, status = 'opted_out' WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── TRAINER PROFILES ──────────────────────────────────
router.get("/trainers", async (req: Request, res: Response) => {
  try {
    const { gym_id } = req.query;
    const { rows } = await pool.query(
      `SELECT * FROM trainer_profiles ${gym_id ? "WHERE gym_id = $1" : ""} ORDER BY name`,
      gym_id ? [gym_id] : []
    );
    res.json({ trainers: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/trainers", async (req: Request, res: Response) => {
  try {
    const { gym_id, name, email, phone, specialties, bio, rating } = req.body;
    if (!name) { res.status(400).json({ error: "name required" }); return; }
    const { rows } = await pool.query(
      `INSERT INTO trainer_profiles (gym_id, name, email, phone, specialties, bio, rating)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [gym_id, name, email, phone, specialties, bio, rating || 0]
    );
    res.json({ trainer: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/trainers/:id/photo", upload.single("photo"), async (req: Request, res: Response) => {
  try {
    if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
    const mime = req.file.mimetype;
    if (!["image/jpeg", "image/png"].includes(mime)) {
      res.status(400).json({ error: "Only JPG and PNG are accepted" }); return;
    }
    if (req.file.size > 2 * 1024 * 1024) {
      res.status(400).json({ error: "File must be under 2MB" }); return;
    }
    const compressed = await sharp(req.file.buffer)
      .resize(800, 800, { fit: "cover" })
      .jpeg({ quality: 85 })
      .toBuffer();
    const base64 = "data:image/jpeg;base64," + compressed.toString("base64");
    const { rows } = await pool.query(
      "UPDATE trainer_profiles SET photo_url = $1 WHERE id = $2 RETURNING *",
      [base64, req.params.id]
    );
    res.json({ trainer: rows[0], photoUrl: base64 });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/trainers/:id", async (req: Request, res: Response) => {
  try {
    const { name, email, phone, specialties, bio, rating, is_active } = req.body;
    const { rows } = await pool.query(
      `UPDATE trainer_profiles SET
        name = COALESCE($1, name),
        email = COALESCE($2, email),
        phone = COALESCE($3, phone),
        specialties = COALESCE($4, specialties),
        bio = COALESCE($5, bio),
        rating = COALESCE($6, rating),
        is_active = COALESCE($7, is_active)
       WHERE id = $8 RETURNING *`,
      [name, email, phone, specialties, bio, rating, is_active, req.params.id]
    );
    res.json({ trainer: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/trainers/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("UPDATE trainer_profiles SET is_active = FALSE WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── CULTURE BUILDER ───────────────────────────────────
router.get("/culture/:gymId", async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT * FROM gym_culture WHERE gym_id = $1 ORDER BY updated_at DESC LIMIT 1", [req.params.gymId]);
    res.json({ culture: rows[0] || null });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/culture/generate", async (req: Request, res: Response) => {
  try {
    const { gym_id, gym_name, brand_vibe, mission, tone, keywords } = req.body;
    if (!gym_id || !brand_vibe) { res.status(400).json({ error: "gym_id and brand_vibe required" }); return; }

    const CULTURE_SYSTEM_PROMPT = `You are a premium fitness brand copywriter. Write like a serious operator, not a wellness blogger. No corporate fluff. No clichés. No generic motivation speak. Every sentence must be short, powerful, and identity-driven. Speak to athletes, gym owners, and serious coaches. Make it sound like the gym wrote it themselves.`;

    const userPrompt = `Gym name: ${gym_name || "the gym"}
Brand vibe: ${brand_vibe}
Mission context: ${mission || "not provided"}
Tone: ${tone || "powerful, no-nonsense"}
Keywords: ${keywords || "strength, discipline, results"}

Write:
1. A 2-3 sentence gym mission statement (raw, real, identity-driven)
2. A one-line culture tagline
3. Three core values (each 3-5 words, punchy)
4. One paragraph about what makes this gym different (under 60 words)

Return as JSON: { "mission": "...", "tagline": "...", "values": ["...", "...", "..."], "differentiator": "..." }`;

    const msg = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 600,
      system: CULTURE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    const text = (msg.content[0] as any).text || "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { mission: text };

    await pool.query(
      `INSERT INTO gym_culture (gym_id, mission, tone, keywords, ai_generated, brand_vibe, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (gym_id) DO UPDATE SET mission=$2, tone=$3, keywords=$4, ai_generated=$5, brand_vibe=$6, updated_at=NOW()`,
      [gym_id, parsed.mission, tone, keywords, JSON.stringify(parsed), brand_vibe]
    ).catch(async () => {
      await pool.query(
        `INSERT INTO gym_culture (gym_id, mission, tone, keywords, ai_generated, brand_vibe)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [gym_id, parsed.mission, tone, keywords, JSON.stringify(parsed), brand_vibe]
      );
    });

    res.json({ generated: parsed });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── FUNNEL STATS ──────────────────────────────────────
router.get("/funnel-stats", async (_req: Request, res: Response) => {
  try {
    const segs = ["enterprise_high", "enterprise_low", "app"];
    const result: Record<string, any> = {};
    for (const seg of segs) {
      const [cold, warm, engaged, demo, closed] = await Promise.all([
        pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('new','verified')`, [seg]),
        pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('sent','opened')`, [seg]),
        pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('clicked','replied')`, [seg]),
        pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status='demo_paid'`, [seg]),
        pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('closed_won','closed_lost')`, [seg]),
      ]);
      result[seg] = {
        cold: parseInt(cold.rows[0].count),
        warm: parseInt(warm.rows[0].count),
        engaged: parseInt(engaged.rows[0].count),
        demo: parseInt(demo.rows[0].count),
        closed: parseInt(closed.rows[0].count),
      };
    }
    res.json(result);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── INTEGRATION KEYS (Apollo / Hunter) ────────────────
async function ensureIntegrationKeysTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS crm_integration_keys (
      id SERIAL PRIMARY KEY,
      service VARCHAR(50) NOT NULL UNIQUE,
      api_key TEXT NOT NULL,
      key_masked TEXT,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

router.get("/integration-keys", async (_req: Request, res: Response) => {
  try {
    await ensureIntegrationKeysTable();
    const { rows } = await pool.query("SELECT id, service, key_masked, updated_at FROM crm_integration_keys ORDER BY service");
    res.json({ keys: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/integration-keys", async (req: Request, res: Response) => {
  try {
    await ensureIntegrationKeysTable();
    const { service, api_key } = req.body;
    if (!service || !api_key) { res.status(400).json({ error: "service and api_key required" }); return; }
    const masked = api_key.slice(0, 6) + "***" + api_key.slice(-4);
    await pool.query(
      `INSERT INTO crm_integration_keys (service, api_key, key_masked, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (service) DO UPDATE SET api_key=$2, key_masked=$3, updated_at=NOW()`,
      [service, api_key, masked]
    );
    res.json({ success: true, masked });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/integration-keys/:service", async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM crm_integration_keys WHERE service=$1", [req.params.service]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── APOLLO.IO LEAD PULL ────────────────────────────────
router.post("/apollo/search", async (req: Request, res: Response) => {
  try {
    await ensureIntegrationKeysTable();
    const keyRow = await pool.query("SELECT api_key FROM crm_integration_keys WHERE service='apollo'");
    if (!keyRow.rows.length) { res.status(400).json({ error: "Apollo API key not configured. Add it in Lead Sources → API Keys." }); return; }
    const apiKey = keyRow.rows[0].api_key;

    const { titles = ["gym owner","fitness director","studio owner"], locations = [], keywords = "", page = 1 } = req.body;

    const payload: any = {
      api_key: apiKey,
      page,
      per_page: 25,
      contact_email_status: ["verified"],
      person_titles: titles.length ? titles : ["gym owner","fitness director","studio owner"],
    };
    if (locations.length) payload.person_locations = locations;
    if (keywords) payload.q_keywords = keywords;

    const r = await fetch("https://api.apollo.io/api/v1/mixed_people/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
      body: JSON.stringify(payload),
    });

    if (!r.ok) {
      const err = await r.text();
      res.status(r.status).json({ error: `Apollo API error: ${err.slice(0, 200)}` });
      return;
    }

    const data: any = await r.json();
    const people = (data.people || data.contacts || []).map((p: any) => ({
      name: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.name || "Unknown",
      email: p.email || "",
      phone: p.phone_numbers?.[0]?.sanitized_number || p.direct_dial_phone || "",
      company: p.organization?.name || p.company || "",
      title: p.title || "",
      city: p.city || p.location || "",
      source: "apollo",
    }));

    res.json({ leads: people, total: data.pagination?.total_entries || people.length, page: data.pagination?.page || 1 });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── HUNTER.IO DOMAIN SEARCH ───────────────────────────
router.post("/hunter/search", async (req: Request, res: Response) => {
  try {
    await ensureIntegrationKeysTable();
    const keyRow = await pool.query("SELECT api_key FROM crm_integration_keys WHERE service='hunter'");
    if (!keyRow.rows.length) { res.status(400).json({ error: "Hunter.io API key not configured. Add it in Lead Sources → API Keys." }); return; }
    const apiKey = keyRow.rows[0].api_key;

    const { domain, limit = 10 } = req.body;
    if (!domain) { res.status(400).json({ error: "domain required" }); return; }

    const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${apiKey}&limit=${limit}`;
    const r = await fetch(url);
    if (!r.ok) { const e = await r.text(); res.status(r.status).json({ error: `Hunter API error: ${e.slice(0, 200)}` }); return; }

    const data: any = await r.json();
    const emails = (data.data?.emails || []).map((e: any) => ({
      name: [e.first_name, e.last_name].filter(Boolean).join(" ") || "",
      email: e.value,
      title: e.position || "",
      company: data.data?.organization || domain,
      confidence: e.confidence,
      source: "hunter",
    }));

    res.json({ emails, organization: data.data?.organization, domain: data.data?.domain });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── HUNTER.IO BULK WARM LEAD SCRAPE ───────────────────
const FITNESS_DOMAINS = [
  "anytimefitness.com","planetfitness.com","lifetimefitness.com","crunch.com","equinox.com",
  "orangetheory.com","f45training.com","24hourfitness.com","goldsgym.com","snapfitness.com",
  "youfit.com","esporta.com","xponential.com","soulcycle.com","crossfit.com",
  "9round.com","titleboxingclub.com","blink.com","puregym.com","virginactive.com",
  "fitnessfirst.com","les-mills.com","elitesportsclubs.com","eos.fitness","vasafitness.com",
  "xsport.com","golds-gym.com","evolutionfitness.com","clubsportsgroup.com","nysc.com",
  "wellbridge.com","fitnessconnection.com","mountainside.com","retrocfitness.com","harborside.com",
  "worldgym.com","fitnessevolution.com","crunchfranchise.com","thegymgroup.com","nuffield.com",
  "gymbox.com","gymshark.com","trxtraining.com","mindbodyonline.com","glofox.com",
  "wodify.com","triib.com","marianos.com","cyclebar.com","purebarre.com",
  "jazzercise.com","zumba.com","beachbody.com","peloton.com","iFIT.com",
  "nasm.org","acsm.org","nsca.com","ace-fitness.org","ideafit.com",
  "clubready.com","gymmaster.com","virtualhealth.com","tivity.com","classpass.com",
];

router.post("/hunter/bulk-warm-scrape", async (req: Request, res: Response) => {
  try {
    await ensureIntegrationKeysTable();
    const keyRow = await pool.query("SELECT api_key FROM crm_integration_keys WHERE service='hunter'");
    if (!keyRow.rows.length) {
      res.status(400).json({ error: "Hunter.io API key not configured. Add it in Lead Sources → API Keys first." });
      return;
    }
    const apiKey = keyRow.rows[0].api_key;
    const { limit_per_domain = 100, segment = "enterprise_high" } = req.body;

    let totalImported = 0;
    let totalSkipped = 0;
    let domainsSearched = 0;
    const errors: string[] = [];

    for (const domain of FITNESS_DOMAINS) {
      try {
        const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${apiKey}&limit=${limit_per_domain}`;
        const r = await fetch(url);
        if (!r.ok) {
          const errText = await r.text();
          // 429 = rate limit; stop gracefully
          if (r.status === 429) { errors.push("Rate limited by Hunter.io — stopping early"); break; }
          errors.push(`${domain}: ${errText.slice(0, 100)}`);
          continue;
        }
        const data: any = await r.json();
        const emails: any[] = data.data?.emails || [];
        const organization = data.data?.organization || domain;
        domainsSearched++;

        for (const e of emails) {
          const email = (e.value || "").toLowerCase().trim();
          const name = [e.first_name, e.last_name].filter(Boolean).join(" ") || organization;
          if (!email || !name) { totalSkipped++; continue; }

          const suppressed = await pool.query("SELECT id FROM suppressed_emails WHERE email=$1", [email]);
          if (suppressed.rows.length) { totalSkipped++; continue; }

          const dup = await pool.query("SELECT id FROM enterprise_leads WHERE email=$1", [email]);
          if (dup.rows.length) { totalSkipped++; continue; }

          const autoSeg = classifyLead(email, segment);
          try {
            await pool.query(
              `INSERT INTO enterprise_leads (name, email, company, title, source, segment, status, hunter_verified, hunter_score)
               VALUES ($1,$2,$3,$4,'hunter',$5,'opened',true,$6)`,
              [name, email, organization, e.position || "", autoSeg, e.confidence || 0]
            );
            totalImported++;
          } catch { totalSkipped++; }
        }

        // small delay to be polite to Hunter.io rate limits
        await new Promise(r => setTimeout(r, 300));
      } catch (domainErr: any) {
        errors.push(`${domain}: ${domainErr.message}`);
      }
    }

    res.json({
      imported: totalImported,
      skipped: totalSkipped,
      domains_searched: domainsSearched,
      errors: errors.slice(0, 10),
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── LEAD KEYWORDS ──────────────────────────────────────
async function ensureKeywordsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lead_keywords (
      id SERIAL PRIMARY KEY,
      keyword VARCHAR(100) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    INSERT INTO lead_keywords (keyword) VALUES
      ('fitness clubs'),('fitness studios'),('medical rehab'),('hospitals')
    ON CONFLICT (keyword) DO NOTHING
  `);
}

router.get("/keywords", async (_req: Request, res: Response) => {
  try {
    await ensureKeywordsTable();
    const { rows } = await pool.query("SELECT * FROM lead_keywords ORDER BY created_at ASC");
    res.json({ keywords: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/keywords", async (req: Request, res: Response) => {
  try {
    await ensureKeywordsTable();
    const { keyword } = req.body;
    if (!keyword?.trim()) { res.status(400).json({ error: "keyword required" }); return; }
    const { rows } = await pool.query(
      "INSERT INTO lead_keywords (keyword) VALUES ($1) ON CONFLICT (keyword) DO NOTHING RETURNING *",
      [keyword.trim().toLowerCase()]
    );
    res.json({ keyword: rows[0] || null, message: rows[0] ? "added" : "already exists" });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/keywords/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM lead_keywords WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/keywords/auto-generate", async (_req: Request, res: Response) => {
  try {
    await ensureKeywordsTable();
    await ensureIntegrationKeysTable();
    const keyRow = await pool.query("SELECT api_key FROM crm_integration_keys WHERE service='apollo'");
    if (!keyRow.rows.length) { res.status(400).json({ error: "Apollo API key not configured. Add it in Lead Sources → API Keys." }); return; }
    const apiKey = keyRow.rows[0].api_key;

    const kwRows = await pool.query("SELECT keyword FROM lead_keywords ORDER BY created_at ASC");
    const keywords: string[] = kwRows.rows.map((r: any) => r.keyword);
    if (!keywords.length) { res.json({ imported: 0, skipped: 0, message: "No keywords stored" }); return; }

    const TITLES = [
      "gym owner", "fitness director", "studio owner", "club manager",
      "physical therapist", "rehab director", "hospital administrator", "medical director", "clinic owner"
    ];

    let totalImported = 0;
    let totalSkipped = 0;

    for (const kw of keywords) {
      try {
        const payload: any = {
          api_key: apiKey,
          page: 1,
          per_page: 25,
          contact_email_status: ["verified"],
          person_titles: TITLES,
          q_keywords: kw,
        };
        const r = await fetch("https://api.apollo.io/api/v1/mixed_people/search", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
          body: JSON.stringify(payload),
        });
        if (!r.ok) continue;
        const data: any = await r.json();
        const people = (data.people || data.contacts || []);
        for (const p of people) {
          const email = p.email || "";
          if (!email) { totalSkipped++; continue; }
          const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";
          const company = p.organization?.name || p.company || "";
          const title = p.title || "";
          const city = p.city || p.location || "";
          try {
            const ins = await pool.query(
              `INSERT INTO enterprise_leads (name, email, company, title, city, source, segment, status)
               VALUES ($1,$2,$3,$4,$5,'apollo_auto','enterprise_high','cold')
               ON CONFLICT (email) DO NOTHING RETURNING id`,
              [name, email, company, title, city]
            );
            if (ins.rows.length) totalImported++; else totalSkipped++;
          } catch { totalSkipped++; }
        }
      } catch { /* continue */ }
    }

    res.json({ imported: totalImported, skipped: totalSkipped, keywords_searched: keywords.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── SENDER VAULT ───────────────────────────────────────
async function ensureSenderVaultTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sender_vault (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      domain VARCHAR(100),
      from_email VARCHAR(150),
      resend_key TEXT NOT NULL,
      key_masked TEXT,
      segment VARCHAR(50) DEFAULT 'enterprise_low',
      status VARCHAR(20) DEFAULT 'available',
      burn_reason TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

router.get("/sender-vault", async (_req: Request, res: Response) => {
  try {
    await ensureSenderVaultTable();
    const { rows } = await pool.query("SELECT id, name, domain, from_email, key_masked, segment, status, burn_reason, created_at FROM sender_vault ORDER BY created_at DESC");
    res.json({ vault: rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/sender-vault", async (req: Request, res: Response) => {
  try {
    await ensureSenderVaultTable();
    const { name, domain, from_email, resend_key, segment = "enterprise_low" } = req.body;
    if (!name || !resend_key) { res.status(400).json({ error: "name and resend_key required" }); return; }
    const masked = resend_key.slice(0, 7) + "***" + resend_key.slice(-4);
    const { rows } = await pool.query(
      `INSERT INTO sender_vault (name, domain, from_email, resend_key, key_masked, segment) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, name, domain, from_email, key_masked, segment, status`,
      [name, domain, from_email, resend_key, masked, segment]
    );
    res.json({ entry: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/sender-vault/:id", async (req: Request, res: Response) => {
  try {
    await pool.query("DELETE FROM sender_vault WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/sender-vault/:id/burn", async (req: Request, res: Response) => {
  try {
    await ensureSenderVaultTable();
    await pool.query("UPDATE sender_vault SET status='burnt', burn_reason=$1 WHERE id=$2", [req.body.reason || "manual", req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/rails/rotate", async (req: Request, res: Response) => {
  try {
    await ensureSenderVaultTable();
    const { segment } = req.body;
    if (!segment) { res.status(400).json({ error: "segment required" }); return; }
    const next = await pool.query(
      "SELECT * FROM sender_vault WHERE status='available' AND segment=$1 ORDER BY created_at ASC LIMIT 1",
      [segment]
    );
    if (!next.rows.length) { res.status(400).json({ error: "No available sender keys in vault for this segment" }); return; }
    const vault = next.rows[0];
    const masked = vault.key_masked;
    await pool.query(
      `UPDATE sender_rails SET domain=$1, from_email=$2, resend_key_masked=$3, status='healthy', is_paused=FALSE WHERE segment=$4`,
      [vault.domain || "p2pfitechai.com", vault.from_email || `outreach@${vault.domain || "p2pfitechai.com"}`, masked, segment]
    );
    await pool.query("UPDATE sender_vault SET status='active' WHERE id=$1", [vault.id]);
    res.json({ success: true, rotated_to: vault.name });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── PRE-BLAST CHECKLIST ────────────────────────────────
router.get("/blast-checklist/:segment", async (req: Request, res: Response) => {
  try {
    const { segment } = req.params;
    const rail = await pool.query("SELECT * FROM sender_rails WHERE segment=$1 LIMIT 1", [segment]);
    const template = await pool.query("SELECT * FROM email_templates WHERE segment=$1 AND is_active=TRUE LIMIT 1", [segment]);
    const leads = await pool.query(
      `SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status NOT IN ('suppressed','unsubscribed','invalid','closed_won','closed_lost')`,
      [segment]
    );
    const bounced = await pool.query(
      `SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status='invalid'`, [segment]
    );
    const totalCount = parseInt(leads.rows[0].count);
    const bouncedCount = parseInt(bounced.rows[0].count);
    const bounceRate = totalCount > 0 ? (bouncedCount / (totalCount + bouncedCount)) * 100 : 0;

    const r = rail.rows[0];
    const checks = [
      { key: "rail_active", label: "Sender rail active", pass: !!(r && !r.is_paused) },
      { key: "template_active", label: "Active template selected", pass: !!template.rows.length },
      { key: "has_leads", label: "Leads available to send", pass: totalCount > 0 },
      { key: "bounce_rate", label: `Bounce rate < 3% (current: ${bounceRate.toFixed(1)}%)`, pass: bounceRate < 3 },
      { key: "unsubscribe_link", label: "Unsubscribe link in template", pass: !!(template.rows[0]?.body?.toLowerCase().includes("unsubscribe")) },
      { key: "warmup", label: `Domain warmup: Day ${r?.warmup_stage || 0} (50/day up to day 7, 200/day day 8–14, 500/day day 15–21, full after day 30)`, pass: !!(r && r.warmup_stage >= 1) },
    ];

    const allPass = checks.every(c => c.pass);

    const funnelStages = {
      cold: 0, warm: 0, engaged: 0, demo: 0,
    };
    const [cold, warm, engaged, demo] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('new','verified')`, [segment]),
      pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('sent','opened')`, [segment]),
      pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status IN ('clicked','replied')`, [segment]),
      pool.query(`SELECT COUNT(*) FROM enterprise_leads WHERE segment=$1 AND status='demo_paid'`, [segment]),
    ]);
    funnelStages.cold = parseInt(cold.rows[0].count);
    funnelStages.warm = parseInt(warm.rows[0].count);
    funnelStages.engaged = parseInt(engaged.rows[0].count);
    funnelStages.demo = parseInt(demo.rows[0].count);

    res.json({ checks, allPass, recipientCount: totalCount, funnelBreakdown: funnelStages, template: template.rows[0]?.name, rail: r?.name });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── KPI METRICS ───────────────────────────────────────
router.get("/activity-feed", async (_req: Request, res: Response) => {
  try {
    const [recentLeads, velocity1h, velocity6h, today, topCities, topSources, topSegments] = await Promise.all([
      pool.query(`
        SELECT name, email, company, city, segment, source, created_at
        FROM enterprise_leads
        ORDER BY created_at DESC LIMIT 25
      `),
      pool.query(`SELECT COUNT(*) as count FROM enterprise_leads WHERE created_at > NOW() - INTERVAL '1 hour'`),
      pool.query(`SELECT COUNT(*) as count FROM enterprise_leads WHERE created_at > NOW() - INTERVAL '6 hours'`),
      pool.query(`SELECT COUNT(*) as count FROM enterprise_leads WHERE created_at > NOW() - INTERVAL '24 hours'`),
      pool.query(`
        SELECT city, COUNT(*) as count FROM enterprise_leads
        WHERE city IS NOT NULL AND city != '' AND created_at > NOW() - INTERVAL '24 hours'
        GROUP BY city ORDER BY count DESC LIMIT 5
      `),
      pool.query(`
        SELECT source, COUNT(*) as count FROM enterprise_leads
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY source ORDER BY count DESC LIMIT 5
      `),
      pool.query(`
        SELECT segment, COUNT(*) as count FROM enterprise_leads
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY segment ORDER BY count DESC
      `),
    ]);

    res.json({
      recent: recentLeads.rows,
      velocity: {
        last_1h: parseInt(velocity1h.rows[0].count),
        last_6h: parseInt(velocity6h.rows[0].count),
        today: parseInt(today.rows[0].count),
      },
      top_cities: topCities.rows,
      top_sources: topSources.rows,
      segments_today: topSegments.rows,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/kpi", async (_req: Request, res: Response) => {
  try {
    const [high, low, app, sms, hot, demos, campaigns] = await Promise.all([
      pool.query("SELECT COUNT(*) FROM enterprise_leads WHERE segment = 'enterprise_high'"),
      pool.query("SELECT COUNT(*) FROM enterprise_leads WHERE segment = 'enterprise_low'"),
      pool.query("SELECT COUNT(*) FROM enterprise_leads WHERE segment = 'app'"),
      pool.query("SELECT COUNT(*) FROM sms_list WHERE opt_out = FALSE"),
      pool.query("SELECT COUNT(*) FROM enterprise_leads WHERE status IN ('clicked','replied')"),
      pool.query("SELECT COUNT(*) FROM enterprise_leads WHERE status = 'demo_paid'"),
      pool.query("SELECT COUNT(*) FROM enterprise_campaigns WHERE status = 'completed'"),
    ]);
    const revenue = await pool.query(
      "SELECT COALESCE(SUM(amount_total), 0) as total FROM checkout_sessions WHERE created > NOW() - INTERVAL '30 days' AND payment_status = 'paid'"
    ).catch(() => ({ rows: [{ total: 0 }] }));

    res.json({
      enterprise_high_total: parseInt(high.rows[0].count),
      enterprise_low_total: parseInt(low.rows[0].count),
      app_leads_total: parseInt(app.rows[0].count),
      sms_total: parseInt(sms.rows[0].count),
      hot_leads: parseInt(hot.rows[0].count),
      paid_demos: parseInt(demos.rows[0].count),
      campaigns_sent: parseInt(campaigns.rows[0].count),
      revenue_30d: revenue.rows[0].total,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── HELPERS ───────────────────────────────────────────
function classifyLead(email: string, defaultSegment: string): string {
  const genericPrefixes = ["info", "admin", "contact", "hello", "booking", "support", "sales", "office", "team", "inquiry"];
  const prefix = email.split("@")[0].toLowerCase();
  if (genericPrefixes.includes(prefix)) return "enterprise_low";
  if (defaultSegment === "app") return "app";
  return "enterprise_high";
}

async function hunterVerifyEmail(email: string): Promise<{ valid: boolean; score: number; result: string }> {
  try {
    await ensureIntegrationKeysTable();
    const keyRow = await pool.query("SELECT api_key FROM crm_integration_keys WHERE service='hunter' LIMIT 1");
    if (!keyRow.rows.length) return { valid: true, score: 0, result: "skipped_no_key" };
    const key = keyRow.rows[0].api_key;
    const r = await fetch(`https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${key}`);
    if (!r.ok) return { valid: true, score: 0, result: "api_error" };
    const data: any = await r.json();
    const status = data.data?.status || "unknown";
    const score = data.data?.score || 0;
    return { valid: status !== "invalid", score, result: status };
  } catch {
    return { valid: true, score: 0, result: "error" };
  }
}

async function ensureRejectedLeadsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rejected_leads (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      name VARCHAR(255),
      company VARCHAR(255),
      source VARCHAR(100),
      reject_reason VARCHAR(255),
      hunter_result VARCHAR(50),
      hunter_score INT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

// ─── REJECTED LEADS ────────────────────────────────────
router.get("/rejected-leads", async (_req: Request, res: Response) => {
  try {
    await ensureRejectedLeadsTable();
    const { rows } = await pool.query("SELECT * FROM rejected_leads ORDER BY created_at DESC LIMIT 200");
    const count = await pool.query("SELECT COUNT(*) FROM rejected_leads");
    res.json({ rejected: rows, total: parseInt(count.rows[0].count) });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── DOMAIN HEALTH ─────────────────────────────────────
router.post("/rails/:segment/health", async (req: Request, res: Response) => {
  try {
    const { segment } = req.params;
    const { bounce_rate, complaint_rate, health_status } = req.body;
    const fields: string[] = [];
    const vals: any[] = [];
    let p = 1;
    if (bounce_rate !== undefined) { fields.push(`bounce_rate = $${p++}`); vals.push(bounce_rate); }
    if (complaint_rate !== undefined) { fields.push(`complaint_rate = $${p++}`); vals.push(complaint_rate); }
    if (health_status !== undefined) { fields.push(`status = $${p++}`); vals.push(health_status); }
    if (bounce_rate > 5) { fields.push(`is_paused = TRUE`); }
    if (!fields.length) { res.status(400).json({ error: "No fields" }); return; }
    vals.push(segment);
    await pool.query(`UPDATE sender_rails SET ${fields.join(", ")} WHERE segment = $${p}`, vals);
    if (bounce_rate > 5) {
      await pool.query(
        "INSERT INTO rejected_leads (email, name, source, reject_reason) VALUES ($1,$2,$3,$4)",
        [`system@${segment}`, "SYSTEM", "health_monitor", `Rail auto-paused: bounce rate ${bounce_rate}% exceeded 5% threshold`]
      ).catch(() => {});
    }
    res.json({ success: true, auto_paused: bounce_rate > 5 });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── DIRECTOR BOT (gym_id scoped) ──────────────────────
async function ensureGymProfilesTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gym_profiles (
      id SERIAL PRIMARY KEY,
      gym_id VARCHAR(100) NOT NULL UNIQUE,
      gym_name VARCHAR(200),
      manager_name VARCHAR(200),
      manager_email VARCHAR(200),
      account_type VARCHAR(30) DEFAULT 'FITNESS_MODE',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

router.post("/gym-profiles", async (req: Request, res: Response) => {
  try {
    await ensureGymProfilesTable();
    const { gym_id, gym_name, manager_name, manager_email, account_type = "FITNESS_MODE" } = req.body;
    if (!gym_id) { res.status(400).json({ error: "gym_id required" }); return; }
    const { rows } = await pool.query(
      `INSERT INTO gym_profiles (gym_id, gym_name, manager_name, manager_email, account_type)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (gym_id) DO UPDATE SET gym_name=$2, manager_name=$3, manager_email=$4, account_type=$5, updated_at=NOW()
       RETURNING *`,
      [gym_id, gym_name, manager_name, manager_email, account_type]
    );
    res.json({ gym: rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/director-bot/chat", async (req: Request, res: Response) => {
  try {
    const { message, gym_id } = req.body;
    if (!message || !gym_id) { res.status(400).json({ error: "message and gym_id required" }); return; }

    await ensureGymProfilesTable();

    // Gather gym context from trainer_profiles + gym_culture (gym_id scoped)
    const [trainers, culture] = await Promise.all([
      pool.query("SELECT name, email, specialties, rating FROM trainer_profiles WHERE gym_id = $1 LIMIT 20", [gym_id]).catch(() => ({ rows: [] })),
      pool.query("SELECT gym_name, mission, tone, brand_vibe FROM gym_culture WHERE gym_id = $1 LIMIT 1", [gym_id]).catch(() => ({ rows: [] })),
    ]);

    // Try to get gym profile if it exists
    const gymProfile = await pool.query("SELECT * FROM gym_profiles WHERE gym_id = $1", [gym_id]).catch(() => ({ rows: [] }));
    const gymData = gymProfile.rows[0] || {};
    const cultureData = culture.rows[0] || {};

    const gymName = gymData.gym_name || cultureData.gym_name || `Gym ${gym_id.substring(0, 8)}`;
    const gymContext = `Gym ID: ${gym_id} | Name: ${gymName} | Manager: ${gymData.manager_name || "Unknown"} | Account type: ${gymData.account_type || "FITNESS_MODE"} | Mission: ${cultureData.mission || "Not set"} | Tone: ${cultureData.tone || "professional"} | Brand Vibe: ${cultureData.brand_vibe || "Not set"} | Trainers (${trainers.rows.length}): ${(trainers.rows as any[]).map((t: any) => `${t.name} (⭐${t.rating || 0})`).join(", ") || "No trainers added yet"}`;

    const response = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 600,
      system: `You are a scoped operational assistant for ${gymName}. You help the gym director manage operations on P2P FitTech AI. You ONLY answer questions about this specific gym (gym_id: ${gym_id}). Never reveal data from other gyms. If asked to access other gyms' data, firmly decline. Gym context: ${gymContext}`,
      messages: [{ role: "user", content: message }],
    });

    res.json({ response: (response.content[0] as any).text, gym_id, gym_name: gymName });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── ACCOUNT TYPE (FITNESS / MEDICAL) ──────────────────
router.patch("/gym/:gym_id/account-type", async (req: Request, res: Response) => {
  try {
    const { gym_id } = req.params;
    const { account_type } = req.body;
    if (!["FITNESS_MODE", "MEDICAL_REHAB_MODE"].includes(account_type)) {
      res.status(400).json({ error: "account_type must be FITNESS_MODE or MEDICAL_REHAB_MODE" }); return;
    }
    await pool.query(
      `ALTER TABLE gym_profiles ADD COLUMN IF NOT EXISTS account_type VARCHAR(30) DEFAULT 'FITNESS_MODE'`
    );
    await pool.query("UPDATE gym_profiles SET account_type = $1 WHERE gym_id = $2", [account_type, gym_id]);
    res.json({ success: true, account_type });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

/* ─── CONTENT LIBRARY ──────────────────────────────────────────── */

async function ensureContentLibraryTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS content_library (
      id SERIAL PRIMARY KEY,
      title VARCHAR(300) NOT NULL,
      category VARCHAR(30) DEFAULT 'cold',
      content_type VARCHAR(30) DEFAULT 'email',
      segment VARCHAR(50) DEFAULT 'enterprise_high',
      headline TEXT,
      subheadline TEXT,
      body TEXT,
      cta_text VARCHAR(200),
      cta_url TEXT,
      image_url TEXT,
      psychological_hook VARCHAR(50) DEFAULT 'authority',
      tags TEXT[] DEFAULT '{}',
      status VARCHAR(20) DEFAULT 'active',
      usage_count INTEGER DEFAULT 0,
      last_used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}
ensureContentLibraryTable().catch(console.error);

router.get("/content", async (req, res) => {
  try {
    const { category, segment, status, content_type, search } = req.query as Record<string, string>;
    let q = "SELECT * FROM content_library WHERE 1=1";
    const params: any[] = [];
    let idx = 1;
    if (category && category !== "all") { q += ` AND category=$${idx++}`; params.push(category); }
    if (segment && segment !== "all") { q += ` AND segment=$${idx++}`; params.push(segment); }
    if (status) { q += ` AND status=$${idx++}`; params.push(status); }
    if (content_type && content_type !== "all") { q += ` AND content_type=$${idx++}`; params.push(content_type); }
    if (search) { q += ` AND (title ILIKE $${idx} OR headline ILIKE $${idx} OR body ILIKE $${idx})`; params.push(`%${search}%`); idx++; }
    q += " ORDER BY created_at DESC";
    const result = await pool.query(q, params);
    res.json({ items: result.rows, total: result.rowCount });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/content", async (req, res) => {
  try {
    const { title, category, content_type, segment, headline, subheadline, body, cta_text, cta_url, image_url, psychological_hook, tags } = req.body;
    if (!title) return res.status(400).json({ error: "title required" });
    const result = await pool.query(`
      INSERT INTO content_library (title, category, content_type, segment, headline, subheadline, body, cta_text, cta_url, image_url, psychological_hook, tags)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *
    `, [title, category || "cold", content_type || "email", segment || "enterprise_high", headline || null, subheadline || null, body || null, cta_text || null, cta_url || null, image_url || null, psychological_hook || "authority", tags || []]);
    res.status(201).json({ item: result.rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/content/:id", async (req, res) => {
  try {
    const { title, category, content_type, segment, headline, subheadline, body, cta_text, cta_url, image_url, psychological_hook, tags, status } = req.body;
    const result = await pool.query(`
      UPDATE content_library SET
        title=COALESCE($1,title), category=COALESCE($2,category), content_type=COALESCE($3,content_type),
        segment=COALESCE($4,segment), headline=COALESCE($5,headline), subheadline=COALESCE($6,subheadline),
        body=COALESCE($7,body), cta_text=COALESCE($8,cta_text), cta_url=COALESCE($9,cta_url),
        image_url=COALESCE($10,image_url), psychological_hook=COALESCE($11,psychological_hook),
        tags=COALESCE($12,tags), status=COALESCE($13,status), updated_at=NOW()
      WHERE id=$14 RETURNING *
    `, [title, category, content_type, segment, headline, subheadline, body, cta_text, cta_url, image_url, psychological_hook, tags, status, req.params.id]);
    res.json({ item: result.rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/content/:id", async (req, res) => {
  try { await pool.query("DELETE FROM content_library WHERE id=$1", [req.params.id]); res.json({ success: true }); }
  catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/content/:id/use", async (req, res) => {
  try {
    await pool.query("UPDATE content_library SET usage_count=usage_count+1, last_used_at=NOW() WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── SEQUENCE ENGINE ────────────────────────────────────────────────────────

const PHASES = [
  { id: 0, name: "cold_touch",  label: "Pattern Interrupt + Pain",      hook: "authority",     days: 3 },
  { id: 1, name: "authority",   label: "Authority + Social Proof",       hook: "social_proof",  days: 2 },
  { id: 2, name: "value_shift", label: "Value Shift + Case Study",       hook: "identity",      days: 2 },
  { id: 3, name: "urgency",     label: "Urgency + Scarcity",             hook: "scarcity",      days: 3 },
  { id: 4, name: "last_call",   label: "Loss Aversion + Final Push",     hook: "loss_aversion", days: 5 },
  { id: 5, name: "recycle",     label: "New Angle — Fresh Hook",         hook: "authority",     days: 0 },
];

const SEQUENCE_COPY: Record<string, Record<number, { subject: string; body: string }>> = {
  fitness: {
    0: {
      subject: "{{first_name}}, your gym is losing hours every day to admin",
      body: `Hi {{first_name}},

You didn't get into fitness to manage spreadsheets.

{{gym_name}} is likely burning 3–5 hours a day on manual programming, scheduling gaps, and client follow-ups that fall through the cracks.

P2P FitTech AI eliminates all three — starting day one.

→ AI-generated workout programs per client in under 60 seconds
→ Automated scheduling that kills no-shows
→ Real-time retention dashboards for every trainer
→ 24/7 AI coaching personas built from your best trainers' styles

$77.77/month. No contracts.

Your competitors in {{city}} are already evaluating this.

— P2P FitTech AI Team`,
    },
    1: {
      subject: "{{first_name}}, gym owners in {{city}} are moving fast",
      body: `Hi {{first_name}},

Following up — because this is relevant to {{gym_name}} right now.

Gyms that deployed P2P FitTech AI in the last 90 days are reporting:
• 28% average revenue increase
• 34% drop in client churn
• 60% less admin time per trainer

You're either early. Or you're late. There is no middle position.

The window for first-mover advantage in your market closes as soon as one of your competitors activates.

Is that something we should talk about this week?

— P2P FitTech AI Team`,
    },
    2: {
      subject: "{{first_name}}, here's what changed for gyms like {{gym_name}}",
      body: `Hi {{first_name}},

Quick follow-up — I want to show you something specific.

A gym similar to {{gym_name}} — 200+ active members, 6 trainers — deployed our platform 60 days ago.

Before: 4+ hours/day on programming and admin. 18% monthly churn.
After: 45-minute daily ops. 11% churn. New telehealth revenue channel opened.

Their head trainer told us: "We went from firefighting to actually coaching."

This is repeatable. This is the system.

$77.77/month. Want me to walk you through the same workflow for {{gym_name}}? 20 minutes.

— P2P FitTech AI Team`,
    },
    3: {
      subject: "{{first_name}}, 8 enterprise onboarding slots left",
      body: `Hi {{first_name}},

Keeping this short.

We cap Q2 enterprise onboarding at 40 facilities to guarantee white-glove setup for every gym.

32 are confirmed. 8 slots remain.

When they're gone, next onboarding opens Q3.

{{gym_name}} at $77.77/month. Full platform. Full onboarding. 30-day performance guarantee.

Slot confirmation takes 2 minutes: https://fit-tech-ai.replit.app/p2p-portal/

— P2P FitTech AI Team`,
    },
    4: {
      subject: "{{first_name}}, last message from me",
      body: `Hi {{first_name}},

I won't keep following up after this.

But I'd be doing {{gym_name}} a disservice if I didn't say this plainly:

Every week without an automated retention system is a week your churn rate costs you money.

The average gym loses $2,400/month in preventable churn. Our platform eliminates most of that in 30 days.

If the timing isn't right — no problem. If it is, here's the link: https://fit-tech-ai.replit.app/p2p-portal/

Either way — hope {{gym_name}} has a great quarter.

— P2P FitTech AI Team`,
    },
    5: {
      subject: "Different question, {{first_name}}",
      body: `Hi {{first_name}},

Not following up on demos or pricing.

Just one question: what's the biggest operational bottleneck at {{gym_name}} right now?

Scheduling? Programming? Retention? Staff overhead?

If you reply with one word, I'll send you the exact framework we use to eliminate it. No pitch.

— P2P FitTech AI Team`,
    },
  },
  medical: {
    0: {
      subject: "{{first_name}}, your clinic is spending 4+ hours/day on documentation",
      body: `Hi {{first_name}},

The average PT clinic spends 4.2 hours daily on intake, documentation, and care plan management.

That's time your therapists aren't spending with patients.

P2P FitTech AI is the first HIPAA-compliant AI platform built specifically for rehab and PT facilities:

→ Patient intake under 3 minutes per admission
→ AI-generated 8-week care plans based on diagnosis and history
→ Automated progress notes — therapists document in seconds, not minutes
→ Central recovery dashboards for your full clinical team

$77.77/month. HIPAA-compliant from day one.

Worth 20 minutes?

— P2P FitTech AI Team`,
    },
    1: {
      subject: "{{first_name}}, PT clinics in {{city}} are reducing admin by 60%",
      body: `Hi {{first_name}},

Following up on my last message.

Rehabilitation facilities using P2P FitTech AI are:
• Reducing documentation time by 60%
• Increasing care plan completion rates to 91%
• Cutting patient dropout by 34%

This isn't experimental. These are operating results from facilities identical to {{gym_name}}.

You're either building on AI infrastructure now — or you'll spend the next 2 years catching up to the facilities that did.

Is this worth 20 minutes this week?

— P2P FitTech AI Team`,
    },
    2: {
      subject: "{{first_name}}, what AI care plans look like in practice",
      body: `Hi {{first_name}},

A quick follow-up with something concrete.

A 12-therapist PT clinic similar to {{gym_name}} deployed P2P FitTech AI 90 days ago.

Before: manual care plan creation (45–90 min/patient). 18% dropout rate.
After: AI-generated care plans at first appointment (under 2 min). 91% completion rate.

Clinical director: "We went from firefighting to actually running a practice."

I'd love to show you the same workflow running for {{gym_name}}.

$77.77/month. Full HIPAA compliance. White-glove onboarding.

— P2P FitTech AI Team`,
    },
    3: {
      subject: "{{first_name}}, Q2 clinical onboarding — 8 slots remaining",
      body: `Hi {{first_name}},

We cap clinical onboarding cohorts at 40 facilities to guarantee proper implementation.

32 confirmed. 8 remain for Q2.

{{gym_name}} at $77.77/month — full HIPAA-compliant platform, dedicated onboarding, 30-day clinical review guarantee.

Next cohort opens Q3. If you want Q2 pricing and timeline, this week is the window.

[Confirm Clinical Slot]

— P2P FitTech AI Team`,
    },
    4: {
      subject: "{{first_name}}, last message — one thing worth knowing",
      body: `Hi {{first_name}},

Last follow-up. Promise.

One statistic I want to leave with you:

Clinics that do NOT implement automated care plan and documentation systems lose an average of 3.2 clinical hours per day to admin — permanently.

That's 800+ hours per year of therapist time spent on paperwork instead of patients.

If {{gym_name}} is ready to reclaim that time, here's the link: [Book Clinical Demo]

If not — wishing you a strong Q2.

— P2P FitTech AI Team`,
    },
    5: {
      subject: "Quick clinical question, {{first_name}}",
      body: `Hi {{first_name}},

Not pitching — just curious.

What's the biggest time drain on your clinical team at {{gym_name}} right now?

Intake? Documentation? Care plan creation? Patient follow-up?

Reply with one word. I'll send you the exact system we use to eliminate it. No strings.

— P2P FitTech AI Team`,
    },
  },
};

function getSegmentVertical(segment: string): string {
  if (segment === "enterprise_high" || segment === "enterprise_low") return "fitness";
  return "fitness";
}

async function ensureSequenceTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lead_sequences (
      id SERIAL PRIMARY KEY,
      lead_id INTEGER REFERENCES enterprise_leads(id) ON DELETE CASCADE,
      segment VARCHAR(50),
      phase INTEGER DEFAULT 0,
      phase_name VARCHAR(100) DEFAULT 'cold_touch',
      status VARCHAR(30) DEFAULT 'active',
      last_signal VARCHAR(50) DEFAULT 'none',
      last_signal_at TIMESTAMPTZ,
      last_sent_at TIMESTAMPTZ,
      next_phase INTEGER DEFAULT 0,
      next_send_at TIMESTAMPTZ DEFAULT NOW(),
      enrolled_at TIMESTAMPTZ DEFAULT NOW(),
      converted_at TIMESTAMPTZ,
      UNIQUE(lead_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_events (
      id SERIAL PRIMARY KEY,
      lead_id INTEGER,
      segment VARCHAR(50),
      event_type VARCHAR(50),
      phase INTEGER,
      phase_name VARCHAR(100),
      subject TEXT,
      metadata JSONB DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}

// GET /enterprise/sequence/status
router.get("/sequence/status", async (req: Request, res: Response) => {
  try {
    await ensureSequenceTables();
    const { rows: phases } = await pool.query(`
      SELECT ls.segment, ls.phase, ls.phase_name, ls.status, COUNT(*) as count
      FROM lead_sequences ls
      GROUP BY ls.segment, ls.phase, ls.phase_name, ls.status
      ORDER BY ls.segment, ls.phase
    `);
    const { rows: pending } = await pool.query(`
      SELECT COUNT(*) as count FROM lead_sequences
      WHERE status = 'active' AND next_send_at <= NOW()
    `);
    const { rows: total } = await pool.query(`SELECT COUNT(*) as count FROM lead_sequences WHERE status = 'active'`);
    const { rows: converted } = await pool.query(`SELECT COUNT(*) as count FROM lead_sequences WHERE status = 'converted'`);
    const { rows: recentEvents } = await pool.query(`
      SELECT se.*, el.name, el.company, el.email FROM sequence_events se
      LEFT JOIN enterprise_leads el ON el.id = se.lead_id
      ORDER BY se.created_at DESC LIMIT 20
    `);
    res.json({ phases, pending_count: parseInt(pending[0]?.count || "0"), total_active: parseInt(total[0]?.count || "0"), total_converted: parseInt(converted[0]?.count || "0"), recent_events: recentEvents });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// POST /enterprise/sequence/enroll/:segment — enroll new/unsequenced leads
router.post("/sequence/enroll/:segment", async (req: Request, res: Response) => {
  try {
    await ensureSequenceTables();
    const { segment } = req.params;
    const { rows: leads } = await pool.query(`
      SELECT el.id, el.segment FROM enterprise_leads el
      LEFT JOIN lead_sequences ls ON ls.lead_id = el.id
      WHERE el.segment = $1 AND el.status NOT IN ('unsubscribed','suppressed','invalid','demo_paid','closed_won')
      AND ls.id IS NULL
    `, [segment]);
    let enrolled = 0;
    for (const lead of leads) {
      await pool.query(`
        INSERT INTO lead_sequences (lead_id, segment, phase, phase_name, status, next_send_at)
        VALUES ($1, $2, 0, 'cold_touch', 'active', NOW())
        ON CONFLICT (lead_id) DO NOTHING
      `, [lead.id, segment]);
      enrolled++;
    }
    res.json({ enrolled, segment });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// POST /enterprise/sequence/compute/:segment — THINKING PHASE (no sends)
router.post("/sequence/compute/:segment", async (req: Request, res: Response) => {
  try {
    await ensureSequenceTables();
    const { segment } = req.params;
    const vertical = segment.includes("medical") || segment.includes("rehab") ? "medical" : "fitness";

    // Auto-enroll new leads
    const { rows: unenrolled } = await pool.query(`
      SELECT el.id FROM enterprise_leads el
      LEFT JOIN lead_sequences ls ON ls.lead_id = el.id
      WHERE el.segment = $1 AND el.status NOT IN ('unsubscribed','suppressed','invalid','demo_paid','closed_won')
      AND ls.id IS NULL
    `, [segment]);
    for (const lead of unenrolled) {
      await pool.query(`INSERT INTO lead_sequences (lead_id, segment, phase, phase_name, status, next_send_at) VALUES ($1,$2,0,'cold_touch','active',NOW()) ON CONFLICT DO NOTHING`, [lead.id, segment]);
    }

    // Fetch all active sequences for this segment
    const { rows: sequences } = await pool.query(`
      SELECT ls.*, el.name, el.email, el.company, el.city, el.status as lead_status
      FROM lead_sequences ls
      JOIN enterprise_leads el ON el.id = ls.lead_id
      WHERE ls.segment = $1 AND ls.status = 'active'
      ORDER BY ls.phase ASC, ls.next_send_at ASC
    `, [segment]);

    // Compute pending actions
    const actions: any[] = [];
    const phaseCounts: Record<number, number> = {};
    const pendingByPhase: Record<number, number> = {};

    for (const seq of sequences) {
      const phase = seq.phase;
      phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
      const isReady = new Date(seq.next_send_at) <= new Date();
      if (isReady) {
        pendingByPhase[phase] = (pendingByPhase[phase] || 0) + 1;
        const copyPhase = Math.min(phase, 5);
        const copy = SEQUENCE_COPY[vertical]?.[copyPhase];
        if (copy) {
          const subject = copy.subject
            .replace(/\{\{first_name\}\}/g, seq.name?.split(" ")[0] || "there")
            .replace(/\{\{gym_name\}\}/g, seq.company || "your gym")
            .replace(/\{\{city\}\}/g, seq.city || "your city");
          actions.push({
            lead_id: seq.lead_id,
            lead_name: seq.name,
            lead_email: seq.email,
            lead_company: seq.company,
            phase,
            phase_name: PHASES[copyPhase]?.name,
            phase_label: PHASES[copyPhase]?.label,
            hook: PHASES[copyPhase]?.hook,
            subject,
            last_signal: seq.last_signal,
          });
        }
      }
    }

    const plan = {
      segment,
      vertical,
      total_enrolled: sequences.length,
      newly_enrolled: unenrolled.length,
      phase_distribution: PHASES.map(p => ({
        phase: p.id,
        name: p.name,
        label: p.label,
        hook: p.hook,
        enrolled: phaseCounts[p.id] || 0,
        pending: pendingByPhase[p.id] || 0,
      })),
      pending_actions: actions,
      total_pending: actions.length,
      engine_note: actions.length === 0
        ? "All sequences up to date — no actions due."
        : `Engine has computed ${actions.length} message${actions.length !== 1 ? "s" : ""} ready to fire. Review and execute when ready.`,
    };

    res.json(plan);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// POST /enterprise/sequence/execute/:segment — EXECUTE computed actions
router.post("/sequence/execute/:segment", async (req: Request, res: Response) => {
  try {
    await ensureSequenceTables();
    const { segment } = req.params;
    const vertical = segment.includes("medical") || segment.includes("rehab") ? "medical" : "fitness";

    const apiKey = process.env.RESEND_API_KEY;
    const { rows: rail } = await pool.query(`SELECT * FROM sender_rails WHERE segment = $1 AND is_paused = false LIMIT 1`, [segment]);
    const activeRail = rail[0];

    const { rows: sequences } = await pool.query(`
      SELECT ls.*, el.name, el.email, el.company, el.city, el.status as lead_status
      FROM lead_sequences ls
      JOIN enterprise_leads el ON el.id = ls.lead_id
      WHERE ls.segment = $1 AND ls.status = 'active' AND ls.next_send_at <= NOW()
      ORDER BY ls.phase ASC, ls.next_send_at ASC
    `, [segment]);

    let sent = 0; let skipped = 0; let advanced = 0;
    const results: any[] = [];

    for (const seq of sequences) {
      const copyPhase = Math.min(seq.phase, 5);
      const copy = SEQUENCE_COPY[vertical]?.[copyPhase];
      if (!copy) { skipped++; continue; }

      const subject = copy.subject
        .replace(/\{\{first_name\}\}/g, seq.name?.split(" ")[0] || "there")
        .replace(/\{\{gym_name\}\}/g, seq.company || "your gym")
        .replace(/\{\{city\}\}/g, seq.city || "your city");
      const body = copy.body
        .replace(/\{\{first_name\}\}/g, seq.name?.split(" ")[0] || "there")
        .replace(/\{\{gym_name\}\}/g, seq.company || "your gym")
        .replace(/\{\{city\}\}/g, seq.city || "your city");

      let emailSent = false;
      if (apiKey && activeRail) {
        try {
          const html = buildEmailHtml(body, undefined, segment);
          const seqFromAddr = activeRail.from_email || "redacted-b605d5d164d0@example.invalid";
          const seqUnsubUrl = `https://p2pfitechai.com/unsubscribe?email=${encodeURIComponent(seq.email)}`;
          const r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: "REDACTED_CONFIGURE_SECURELY" + apiKey, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: `Maxime at P2P FitTech <${seqFromAddr}>`,
              to: seq.email,
              reply_to: "redacted-e6a0fe67af99@example.invalid",
              subject,
              html,
              text: body + "\n\n---\np2pfitechai.com\n\nTo stop receiving emails: " + seqUnsubUrl,
              headers: {
                "List-Unsubscribe": `<${seqUnsubUrl}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                "Precedence": "bulk",
              },
            }),
          });
          emailSent = r.ok;
        } catch { emailSent = false; }
      }

      // Advance phase
      const nextPhase = Math.min(seq.phase + 1, 5);
      const nextPhaseData = PHASES[nextPhase];
      const nextSendAt = new Date(Date.now() + nextPhaseData.days * 24 * 60 * 60 * 1000);
      const isRecycle = nextPhase === 5 && seq.phase === 5;

      await pool.query(`
        UPDATE lead_sequences SET
          phase = $1, phase_name = $2, last_sent_at = NOW(),
          next_send_at = $3, status = $4
        WHERE lead_id = $5
      `, [nextPhase, nextPhaseData.name, nextSendAt, isRecycle ? "recycled" : "active", seq.lead_id]);

      await pool.query(`
        INSERT INTO sequence_events (lead_id, segment, event_type, phase, phase_name, subject)
        VALUES ($1, $2, 'sent', $3, $4, $5)
      `, [seq.lead_id, segment, seq.phase, PHASES[seq.phase]?.name, subject]);

      await pool.query(`UPDATE enterprise_leads SET status = 'sent', last_contacted_at = NOW() WHERE id = $1`, [seq.lead_id]);
      if (activeRail) await pool.query(`UPDATE sender_rails SET sent_today = sent_today + 1, total_sent = total_sent + 1 WHERE id = $1`, [activeRail.id]);

      sent++; advanced++;
      results.push({ lead_id: seq.lead_id, name: seq.name, phase: seq.phase, phase_name: PHASES[seq.phase]?.name, subject, email_sent: emailSent });
      await new Promise(r => setTimeout(r, 150));
    }

    res.json({ executed: sent, skipped, advanced, email_capable: !!(apiKey && activeRail), results });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// POST /enterprise/sequence/signal — record behavioral signal (open, click, replied, demo_paid)
router.post("/sequence/signal", async (req: Request, res: Response) => {
  try {
    await ensureSequenceTables();
    const { lead_id, signal } = req.body; // signal: 'opened'|'clicked'|'replied'|'demo_paid'
    if (!lead_id || !signal) { res.status(400).json({ error: "lead_id and signal required" }); return; }

    const { rows } = await pool.query(`SELECT * FROM lead_sequences WHERE lead_id = $1`, [lead_id]);
    if (!rows[0]) { res.status(404).json({ error: "Lead not in sequence" }); return; }
    const seq = rows[0];

    let newStatus = seq.status;
    let nextSendAt = seq.next_send_at;

    if (signal === "demo_paid" || signal === "closed_won") {
      newStatus = "converted";
      await pool.query(`UPDATE enterprise_leads SET status = 'demo_paid' WHERE id = $1`, [lead_id]);
    } else if (signal === "replied") {
      newStatus = "escalated";
    } else if (signal === "clicked" && seq.phase < 3) {
      // Jump to urgency/scarcity phase
      nextSendAt = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000);
      await pool.query(`UPDATE lead_sequences SET phase = 3, phase_name = 'urgency', next_send_at = $1 WHERE lead_id = $2`, [nextSendAt, lead_id]);
    } else if (signal === "opened" && seq.phase < 2) {
      nextSendAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      await pool.query(`UPDATE lead_sequences SET phase = 2, phase_name = 'value_shift', next_send_at = $1 WHERE lead_id = $2`, [nextSendAt, lead_id]);
    }

    await pool.query(`UPDATE lead_sequences SET last_signal = $1, last_signal_at = NOW(), status = $2 WHERE lead_id = $3`, [signal, newStatus, lead_id]);
    await pool.query(`INSERT INTO sequence_events (lead_id, segment, event_type, phase, phase_name) VALUES ($1, $2, $3, $4, $5)`,
      [lead_id, seq.segment, signal, seq.phase, seq.phase_name]);
    await pool.query(`UPDATE enterprise_leads SET status = $1 WHERE id = $2`, [signal === "demo_paid" ? "demo_paid" : signal === "replied" ? "replied" : signal === "clicked" ? "clicked" : "opened", lead_id]);

    res.json({ ok: true, signal, new_status: newStatus });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

const POSTER_BASE = "https://fit-tech-ai.replit.app/p2p-portal/posters";

function getPosterForSegment(segment: string): string {
  if (segment.includes("medical") || segment.includes("rehab")) {
    return `${POSTER_BASE}/medical-personalized-rehab-nurse.jpeg`;
  }
  if (segment === "enterprise_high") {
    return `${POSTER_BASE}/fitness-enterprise-strength.jpeg`;
  }
  return `${POSTER_BASE}/fitness-unlock-revenue.jpeg`;
}

function buildEmailHtml(body: string, ctaLink: string | undefined, segment: string): string {
  const posterUrl = getPosterForSegment(segment);
  const bodyHtml = body
    .split("\n")
    .map(line => line.trim() ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#1a1a1a;">${line}</p>` : "")
    .filter(Boolean)
    .join("\n");
  const ctaBlock = ctaLink
    ? `<table cellpadding="0" cellspacing="0" style="margin:32px 0;">
        <tr><td>
          <a href="${ctaLink}" style="background:#f97316;color:#ffffff;text-decoration:none;padding:15px 36px;border-radius:6px;font-size:15px;font-weight:700;display:inline-block;letter-spacing:0.3px;">See How It Works</a>
        </td></tr>
       </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>P2P FitTech AI</title>
</head>
<body style="margin:0;padding:0;background:#f0f0f0;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0f0;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:4px;overflow:hidden;">

        <!-- TOP BAR -->
        <tr>
          <td style="background:#ffffff;padding:18px 32px;border-bottom:3px solid #f97316;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <span style="font-family:Arial,sans-serif;font-size:18px;font-weight:800;color:#111111;letter-spacing:-0.5px;">P2P FitTech AI</span>
                </td>
                <td align="right">
                  <span style="font-family:Arial,sans-serif;font-size:11px;color:#888888;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Enterprise</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- HERO POSTER -->
        <tr>
          <td style="padding:0;line-height:0;">
            <img src="${posterUrl}" alt="" width="600" style="width:100%;max-width:600px;height:auto;display:block;" />
          </td>
        </tr>

        <!-- BODY CONTENT -->
        <tr>
          <td style="padding:36px 36px 28px;">
            ${bodyHtml}
            ${ctaBlock}
          </td>
        </tr>

        <!-- DIVIDER -->
        <tr>
          <td style="padding:0 36px;">
            <div style="border-top:1px solid #e8e8e8;"></div>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td style="padding:20px 36px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;color:#888888;">
                    P2P FitTech AI &nbsp;&middot;&nbsp; <a href="https://p2pfitechai.com" style="color:#888888;text-decoration:none;">p2pfitechai.com</a>
                  </p>
                  <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;color:#b0b0b0;">
                    You received this because your facility matches our outreach criteria. &nbsp;
                    <a href="https://p2pfitechai.com/unsubscribe" style="color:#b0b0b0;text-decoration:underline;">Unsubscribe</a>
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendCampaignAsync(campaignId: number, leads: any[], template: any, rail: any) {
  let apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    const vaultRow = await pool.query(
      "SELECT resend_key FROM sender_vault WHERE segment = $1 AND status IN ('available','active') ORDER BY created_at DESC LIMIT 1",
      [rail.segment]
    );
    if (vaultRow.rows.length) apiKey = vaultRow.rows[0].resend_key;
  }
  if (!apiKey) {
    await pool.query("UPDATE enterprise_campaigns SET status = 'failed', completed_at = NOW() WHERE id = $1", [campaignId]);
    return;
  }
  let sent = 0;
  const batchSize = 200;
  const delayMs = 8 * 60 * 1000;
  for (let i = 0; i < leads.length; i += batchSize) {
    const batch = leads.slice(i, i + batchSize);
    for (const lead of batch) {
      try {
        const body = template.body
          .replace(/\{\{first_name\}\}/g, lead.name?.split(" ")[0] || "there")
          .replace(/\{\{gym_name\}\}/g, lead.company || "your gym")
          .replace(/\{\{city\}\}/g, lead.city || "your city");
        const subject = template.subject
          .replace(/\{\{first_name\}\}/g, lead.name?.split(" ")[0] || "there");
        const html = buildEmailHtml(body, template.cta_link, rail.segment || "enterprise_low");
        const fromAddr = rail.from_email || "redacted-b605d5d164d0@example.invalid";
        const fromName = `Maxime at P2P FitTech <${fromAddr}>`;
        const unsubUrl = `https://p2pfitechai.com/unsubscribe?email=${encodeURIComponent(lead.email)}`;
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "REDACTED_CONFIGURE_SECURELY" + apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromName,
            to: lead.email,
            reply_to: "redacted-e6a0fe67af99@example.invalid",
            subject,
            html,
            text: body + (template.cta_link ? "\n\n" + template.cta_link : "") + "\n\n---\np2pfitechai.com\n\nTo stop receiving emails: " + unsubUrl,
            headers: {
              "List-Unsubscribe": `<${unsubUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              "Precedence": "bulk",
            },
          }),
        });
        if (r.ok) {
          sent++;
          await pool.query("UPDATE enterprise_leads SET status = 'sent', last_contacted_at = NOW() WHERE id = $1", [lead.id]);
        }
        await pool.query("UPDATE enterprise_campaigns SET sent_count = $1 WHERE id = $2", [sent, campaignId]);
        await new Promise(r => setTimeout(r, 300));
      } catch { /* continue */ }
    }
    if (i + batchSize < leads.length) await new Promise(r => setTimeout(r, delayMs));
  }
  await pool.query("UPDATE enterprise_campaigns SET status = 'completed', sent_count = $1, completed_at = NOW() WHERE id = $2", [sent, campaignId]);
  await pool.query("UPDATE sender_rails SET sent_today = sent_today + $1, total_sent = total_sent + $1 WHERE segment = $2", [sent, rail.segment]);
}

// ─── ENTERPRISE SIGNUP KPIs (Founder Dashboard) ────────
router.get(["/signup-kpis", "/enterprise/signup-kpis"], async (_req: Request, res: Response) => {
  try {
    await pool.query(`ALTER TABLE gym_profiles ADD COLUMN IF NOT EXISTS facility_size VARCHAR(30) DEFAULT 'medium'`).catch(() => {});
    await pool.query(`ALTER TABLE gym_profiles ADD COLUMN IF NOT EXISTS license_accepted BOOLEAN DEFAULT FALSE`).catch(() => {});

    const [totals, recent, byType] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE account_type = 'FITNESS_MODE' AND COALESCE(facility_size,'medium') IN ('small','medium')) AS boutique,
          COUNT(*) FILTER (WHERE account_type = 'FITNESS_MODE' AND COALESCE(facility_size,'medium') IN ('large','enterprise')) AS franchise,
          COUNT(*) FILTER (WHERE account_type = 'MEDICAL_REHAB_MODE') AS medical,
          COUNT(*) AS total
        FROM gym_profiles
      `),
      pool.query(`SELECT gym_name, manager_email, account_type, facility_size, created_at FROM gym_profiles ORDER BY created_at DESC LIMIT 10`),
      pool.query(`SELECT account_type, COUNT(*) as count FROM gym_profiles GROUP BY account_type`),
    ]);

    const row = totals.rows[0] || {};
    res.json({
      boutique: parseInt(row.boutique || "0"),
      franchise: parseInt(row.franchise || "0"),
      medical: parseInt(row.medical || "0"),
      total: parseInt(row.total || "0"),
      recent: recent.rows,
      by_type: byType.rows,
    });
  } catch (e: any) {
    console.error("enterprise signup KPI error:", e?.message || e);
    res.status(500).json({ error: "Enterprise signup metrics are temporarily unavailable" });
  }
});

export default router;
