import pool from "./lib/db.js";

const sql = `
CREATE TABLE IF NOT EXISTS enterprise_leads (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  company TEXT,
  title TEXT,
  city TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  segment TEXT NOT NULL DEFAULT 'enterprise_high',
  status TEXT NOT NULL DEFAULT 'new',
  hunter_verified BOOLEAN DEFAULT FALSE,
  hunter_score INTEGER,
  notes TEXT,
  last_contacted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS email_templates (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  segment TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  cta_link TEXT,
  is_active BOOLEAN DEFAULT FALSE,
  last_used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS enterprise_campaigns (
  id SERIAL PRIMARY KEY,
  segment TEXT NOT NULL,
  template_id INTEGER,
  template_name TEXT,
  recipient_count INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  open_count INTEGER DEFAULT 0,
  click_count INTEGER DEFAULT 0,
  bounce_count INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sender_rails (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  segment TEXT NOT NULL,
  domain TEXT,
  from_email TEXT,
  resend_key_masked TEXT,
  warmup_stage INTEGER DEFAULT 0,
  warmup_started_at TIMESTAMP,
  daily_cap INTEGER DEFAULT 50,
  sent_today INTEGER DEFAULT 0,
  total_sent INTEGER DEFAULT 0,
  bounce_rate DECIMAL(5,2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'warming',
  is_paused BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sms_list (
  id SERIAL PRIMARY KEY,
  phone TEXT NOT NULL,
  name TEXT,
  company TEXT,
  segment TEXT NOT NULL DEFAULT 'enterprise_sms',
  opt_in BOOLEAN DEFAULT TRUE,
  opt_out BOOLEAN DEFAULT FALSE,
  last_sms_sent_at TIMESTAMP,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS trainer_profiles (
  id SERIAL PRIMARY KEY,
  gym_id TEXT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  photo_url TEXT,
  specialties TEXT,
  bio TEXT,
  rating DECIMAL(3,2) DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gym_culture (
  id SERIAL PRIMARY KEY,
  gym_id TEXT NOT NULL,
  mission TEXT,
  tone TEXT,
  keywords TEXT,
  ai_generated TEXT,
  brand_vibe TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS suppressed_emails (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
`;

async function run() {
  try {
    await pool.query(sql);
    console.log("[Migration] Tables created");

    await pool.query(`
      INSERT INTO sender_rails (name, segment, domain, from_email, resend_key_masked, daily_cap, status)
      SELECT * FROM (VALUES
        ('Enterprise High Conversion', 'enterprise_high', 'p2pfitechai.com', 'redacted-b605d5d164d0@example.invalid', 're_***_primary', 50, 'warming'),
        ('Enterprise Low Conversion', 'enterprise_low', 'p2pfitechai-mail.com', 'redacted-0e2459c976c7@example.invalid', 're_***_secondary', 200, 'warming'),
        ('App Leads', 'app', 'p2pfitechai-app.com', 'redacted-ebd668194a2f@example.invalid', 're_***_app', 150, 'warming')
      ) AS v(name, segment, domain, from_email, resend_key_masked, daily_cap, status)
      WHERE NOT EXISTS (SELECT 1 FROM sender_rails LIMIT 1)
    `);
    console.log("[Migration] Sender rails seeded");

    await pool.query(`
      INSERT INTO email_templates (name, segment, subject, body, cta_link, is_active)
      SELECT * FROM (VALUES
        ('Enterprise High — Cold Touch', 'enterprise_high', 'Your gym is leaving money on the table',
         E'Most gym owners are still managing operations manually.\\n\\nThat ends with P2P FitTech AI.\\n\\nWe built an enterprise platform that automates your operations, trainer schedules, and member management.\\n\\nSee the platform in 60 seconds →',
         'https://fit-tech-ai.replit.app/p2p-portal/', true),
        ('Enterprise Low — Direct Outreach', 'enterprise_low', 'AI just changed what gym owners can see',
         E'P2P FitTech AI gives fitness facilities enterprise-grade AI tools.\\n\\nStart your full demo for $77.77 — no long-term commitment.\\n\\nSee the platform →',
         'https://fit-tech-ai.replit.app/p2p-portal/', true),
        ('App Users — Transform Your Training', 'app', 'The AI personal trainer built for you',
         E'P2P FitTech AI is now on the App Store.\\n\\nBasic plan: $7.77 for 2 months. Premium plan: $57 for 6 months.\\n\\nDownload now →',
         'https://apps.apple.com/us/app/p2p-fit-tech-ai/id6757503524', true)
      ) AS v(name, segment, subject, body, cta_link, is_active)
      WHERE NOT EXISTS (SELECT 1 FROM email_templates LIMIT 1)
    `);
    console.log("[Migration] Templates seeded");
  } catch (e: any) {
    console.error("[Migration] Error:", e.message);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

run();
