/**
 * Uploads trainer headshot photos to GCS under trainer-headshots/ prefix.
 * Run once to populate the bucket; idempotent (overwrites same key).
 *
 * Usage:
 *   pnpm exec ts-node-dev --transpile-only --rs src/scripts/uploadTrainerHeadshots.ts
 */

import fs from "fs";
import path from "path";
import { Storage } from "@google-cloud/storage";

const SIDECAR = "http://127.0.0.1:1106";
const BUCKET = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const PREFIX = "trainer-headshots/";
const BASE_URL = "https://fit-tech-ai.replit.app";

const storage = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`,
    type: "external_account",
    credential_source: {
      url: `${SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

// Map of GCS filename → local file path
const ROOT = "/home/runner/workspace";

const UPLOADS: Array<{ gcsName: string; localPath: string }> = [
  { gcsName: "jessica-swivrowsky.jpg",  localPath: `${ROOT}/attached_assets/trainer-jessica_2.jpg` },
  { gcsName: "marcus-herbert.jpg",      localPath: `${ROOT}/artifacts/p2p-website/public/images/trainer-devon-new.jpeg` },
  { gcsName: "ryan-mitchell.jpg",       localPath: `${ROOT}/attached_assets/trainer-ryan_2.jpg` },
  { gcsName: "matthew-colidrena.jpg",   localPath: `${ROOT}/attached_assets/trainer-matthew_2.jpg` },
  { gcsName: "coach-max.jpg",           localPath: `${ROOT}/attached_assets/trainer-coach-max_2.jpg` },
  { gcsName: "gabriel-rowling.jpeg",    localPath: `${ROOT}/artifacts/p2p-website/public/images/trainer-gabriel-new.jpeg` },
  { gcsName: "jonathan-eldino.jpeg",    localPath: `${ROOT}/artifacts/p2p-website/public/images/trainer-jonathan-new.jpeg` },
  { gcsName: "natalie-telmina.jpeg",    localPath: `${ROOT}/artifacts/p2p-website/public/images/trainer-natalie-new.jpeg` },
];

async function main() {
  if (!BUCKET) throw new Error("DEFAULT_OBJECT_STORAGE_BUCKET_ID not set");

  console.log(`\n📤 Uploading ${UPLOADS.length} trainer headshots to GCS...\n`);

  for (const { gcsName, localPath } of UPLOADS) {
    const absPath = path.resolve(localPath);
    if (!fs.existsSync(absPath)) {
      console.error(`  ❌ File not found: ${localPath}`);
      continue;
    }

    const gcsPath = `${PREFIX}${gcsName}`;
    const contentType = gcsName.endsWith(".jpeg") || gcsName.endsWith(".jpg")
      ? "image/jpeg"
      : "image/png";

    try {
      await storage.bucket(BUCKET).upload(absPath, {
        destination: gcsPath,
        metadata: { contentType },
      });
      const url = `${BASE_URL}/api/v1/content/video-stream/${gcsPath}`;
      console.log(`  ✅ ${gcsName} → ${url}`);
    } catch (err: any) {
      console.error(`  ❌ Failed to upload ${gcsName}: ${err.message}`);
    }
  }

  console.log("\n✅ All uploads complete!\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
