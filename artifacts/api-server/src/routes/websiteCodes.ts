import { readFileSync } from "fs";
import { join } from "path";
import pool from "../lib/db";

const DATA_DIR =
  process.env.NODE_ENV === "production"
    ? join(process.cwd(), "artifacts/api-server/dist/data")
    : join(process.cwd(), "artifacts/api-server/src/data");

// ── Schema init ───────────────────────────────────────────────────────────────
async function initWebsiteCodesSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS website_access_codes (
      id           SERIAL PRIMARY KEY,
      code         TEXT UNIQUE NOT NULL,
      assigned     BOOLEAN NOT NULL DEFAULT FALSE,
      session_id   TEXT,
      email        TEXT,
      assigned_at  TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_wac_assigned ON website_access_codes(assigned);
  `);

  // Bulk-seed 30,000 P2PW codes (safe — ON CONFLICT DO NOTHING)
  try {
    const seedPath = join(DATA_DIR, "website-codes-seed.json");
    const codes: string[] = JSON.parse(readFileSync(seedPath, "utf-8"));
    const CHUNK = 1000;
    for (let i = 0; i < codes.length; i += CHUNK) {
      const chunk = codes.slice(i, i + CHUNK);
      const values = chunk.map(c => `('${c.replace(/'/g, "''")}')`).join(",");
      await pool.query(`
        INSERT INTO website_access_codes (code)
        VALUES ${values}
        ON CONFLICT (code) DO NOTHING
      `);
    }
    console.log(`[WebsiteCodes] Seeded ${codes.length} website access codes`);
  } catch (e) {
    console.warn("[WebsiteCodes] Seed file not loaded:", (e as Error).message);
  }

  console.log("[WebsiteCodes] Schema ready");
}

initWebsiteCodesSchema().catch(e => console.error("[WebsiteCodes] Init failed:", e));

// ── Claim one unassigned code atomically ──────────────────────────────────────
export async function claimWebsiteCode(sessionId: string, email: string): Promise<string | null> {
  const { rows } = await pool.query<{ code: string }>(`
    UPDATE website_access_codes
    SET    assigned    = TRUE,
           session_id  = $1,
           email       = $2,
           assigned_at = NOW()
    WHERE  id = (
      SELECT id FROM website_access_codes
      WHERE  assigned = FALSE
      ORDER  BY id
      LIMIT  1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING code
  `, [sessionId, email]);
  return rows[0]?.code ?? null;
}

// ── Stats endpoint (for portal) ───────────────────────────────────────────────
export { pool as websiteCodesPool };
