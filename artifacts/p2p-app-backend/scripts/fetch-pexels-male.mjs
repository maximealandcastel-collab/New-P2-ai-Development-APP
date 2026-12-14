/**
 * fetch-pexels-male.mjs
 *
 * 1. Searches Pexels for male indoor-gym photos across multiple queries
 * 2. Downloads each candidate and runs it through Claude vision:
 *    PASS = male face visible + indoor gym + good physique + equipment in frame
 *    FAIL = outdoor / sports team / rockstar / pool / yoga / no gym context
 * 3. Uploads approved photos to GCS under trainer-stock-photos/pexels-male-N.jpg
 * 4. Updates all 516 male seeded trainers + syncs User.profilePicture
 *
 * Run:
 *   MONGO_URL="..." DEFAULT_OBJECT_STORAGE_BUCKET_ID="..." \
 *   PEXELS_API_KEY="REDACTED_CONFIGURE_SECURELY" \
 *   AI_INTEGRATIONS_ANTHROPIC_BASE_URL="..." AI_INTEGRATIONS_ANTHROPIC_API_KEY="REDACTED_CONFIGURE_SECURELY" \
 *   node scripts/fetch-pexels-male.mjs
 */

import { Storage } from "@google-cloud/storage";
import mongoose from "mongoose";
import { writeFileSync, readFileSync, existsSync } from "fs";

// ── Config ────────────────────────────────────────────────────────────────────
const BUCKET        = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const MONGO_URL     = process.env.MONGO_URL;
const PEXELS_KEY    = process.env.PEXELS_API_KEY;
const CLAUDE_BASE   = (process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || "").replace(/\/$/, "");
const CLAUDE_KEY    = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
const SIDECAR       = "http://127.0.0.1:1106";
const PREFIX        = "trainer-stock-photos/";
const BASE_URL      = "https://fit-tech-ai.replit.app";
const CACHE_FILE    = "/tmp/pexels-male-vision-cache.json";
const TARGET_PHOTOS = 100;   // aim for this many approved photos
const CONCURRENCY   = 6;     // parallel Claude calls

if (!BUCKET || !MONGO_URL || !PEXELS_KEY || !CLAUDE_BASE || !CLAUDE_KEY) {
  console.error("Missing env vars: BUCKET, MONGO_URL, PEXELS_API_KEY, CLAUDE_BASE, CLAUDE_KEY");
  process.exit(1);
}

// ── GCS ───────────────────────────────────────────────────────────────────────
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

// ── Mongoose ──────────────────────────────────────────────────────────────────
const Trainer = mongoose.model("Trainer", new mongoose.Schema({}, { strict: false, timestamps: true }));
const User    = mongoose.model("User",    new mongoose.Schema({}, { strict: false, timestamps: true }));

// ── Pexels: collect candidate photos ─────────────────────────────────────────
const SEARCH_TERMS = [
  "man lifting weights gym",
  "male bodybuilder gym workout",
  "man dumbbell workout indoor",
  "muscular man weight training",
  "man barbell squat gym",
  "male fitness trainer gym",
  "man bench press gym",
  "gym athlete male training",
  "man pull up gym",
  "male powerlifter gym",
];

async function pexelsSearch(query, perPage = 40, page = 1) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}&orientation=portrait`;
  const res = await fetch(url, { headers: { Authorization: PEXELS_KEY } });
  if (!res.ok) throw new Error(`Pexels ${res.status}: ${await res.text()}`);
  return await res.json();
}

async function collectCandidates() {
  const seen = new Set();
  const candidates = [];

  console.log("🔍 Searching Pexels...\n");
  for (const term of SEARCH_TERMS) {
    // Fetch 2 pages per term (80 results per term)
    for (const page of [1, 2]) {
      try {
        const data = await pexelsSearch(term, 40, page);
        for (const photo of data.photos || []) {
          if (seen.has(photo.id)) continue;
          seen.add(photo.id);
          // Prefer portrait/square, skip obvious landscapes (width >> height)
          if (photo.width > photo.height * 1.5) continue;
          candidates.push({
            id:       photo.id,
            url:      photo.src.large,      // ~940px wide — good for vision, not too large
            original: photo.src.original,
            alt:      photo.alt || "",
          });
        }
        process.stdout.write(`  "${term}" (p${page}): ${candidates.length} unique so far\r`);
        await new Promise(r => setTimeout(r, 200)); // rate-limit courtesy
      } catch (err) {
        console.warn(`\n  ⚠ Pexels error for "${term}" p${page}: ${err.message}`);
      }
    }
  }
  console.log(`\n\n📸 Total unique Pexels candidates: ${candidates.length}\n`);
  return candidates;
}

// ── Claude vision gate ────────────────────────────────────────────────────────
async function claudeVisionCheck(photoId, imageUrl, retries = 4) {
  // Download image
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error(`Download failed ${imgRes.status}`);
  const buf    = Buffer.from(await imgRes.arrayBuffer());
  const base64 = buf.toString("base64");
  const mime   = imageUrl.includes(".png") ? "image/png" : "image/jpeg";

  const body = {
    model: "claude-haiku-4-5",
    max_tokens: 60,
    messages: [{
      role: "user",
      content: [
        {
          type: "image",
          source: { type: "base64", media_type: mime, data: base64 },
        },
        {
          type: "text",
          text: `You are reviewing gym stock photos for a fitness app.

PASS only if ALL of these are true:
1. A male person is clearly visible (face or body prominent)
2. Setting is INDOORS — gym, weight room, studio
3. The person has a fit/athletic physique (not overweight, not extremely underweight)
4. Gym equipment is visible (dumbbells, barbells, machines, cables, bench, rack, etc.)

FAIL if ANY of these apply:
- Outdoors (park, street, beach, field, stadium)
- Sports team or group sport (basketball, football, soccer, etc.)
- Musician / rockstar / performer
- Swimming pool or aquatic setting
- Yoga, pilates, or meditation without weights
- No clear male face or body visible
- Primarily female subject

Reply with EXACTLY one word: PASS or FAIL`,
        },
      ],
    }],
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${CLAUDE_BASE}/v1/messages`, {
      method:  "POST",
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         CLAUDE_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    if (res.status === 529 || res.status === 429) {
      const wait = Math.min(3000 * Math.pow(2, attempt), 30000);
      await new Promise(r => setTimeout(r, wait));
      continue;
    }
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Claude ${res.status}: ${txt.slice(0, 200)}`);
    }

    const json   = await res.json();
    const answer = (json.content?.[0]?.text || "").trim().toUpperCase();
    const passed = answer.startsWith("PASS");
    // Return buffer too so we can upload without re-downloading
    return { passed, buf, mime };
  }
  throw new Error("Claude rate-limit — exhausted retries");
}

// ── GCS upload ────────────────────────────────────────────────────────────────
async function uploadToGCS(buf, mime, index) {
  const ext      = mime === "image/png" ? "png" : "jpg";
  const gcsName  = `${PREFIX}pexels-male-${index}.${ext}`;
  const file     = storage.bucket(BUCKET).file(gcsName);
  await file.save(buf, { metadata: { contentType: mime, cacheControl: "public, max-age=31536000" } });
  return `${BASE_URL}/api/v1/content/video-stream/${gcsName}`;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("━━━ P2P Male Trainer Photo Pipeline (Pexels + Claude) ━━━\n");

  // ── Phase 1: collect candidates ──────────────────────────────────────────
  const candidates = await collectCandidates();

  // ── Phase 2: vision gate + GCS upload ───────────────────────────────────
  // Load cache (for resumability)
  let cache = {};
  if (existsSync(CACHE_FILE)) {
    cache = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
    console.log(`♻️  Cache loaded — ${Object.keys(cache).filter(k=>cache[k].passed).length} previously approved\n`);
  }

  const approvedUrls = Object.entries(cache)
    .filter(([, v]) => v.passed && v.gcsUrl)
    .map(([, v]) => v.gcsUrl);

  let uploadIndex = approvedUrls.length + 1;

  const uncached = candidates.filter(c => !(c.id in cache));
  console.log(`🤖 Claude vision check on ${uncached.length} new candidates (${approvedUrls.length} already approved)...\n`);

  let checked = 0, passed = approvedUrls.length, failed = 0;

  for (let i = 0; i < uncached.length; i += CONCURRENCY) {
    if (passed >= TARGET_PHOTOS) {
      console.log(`\n✅ Reached target of ${TARGET_PHOTOS} approved photos — stopping vision checks.`);
      break;
    }

    const slice = uncached.slice(i, i + CONCURRENCY);
    await Promise.all(slice.map(async (photo) => {
      try {
        const { passed: ok, buf, mime } = await claudeVisionCheck(photo.id, photo.url);
        let gcsUrl = null;
        if (ok) {
          gcsUrl = await uploadToGCS(buf, mime, uploadIndex++);
          approvedUrls.push(gcsUrl);
          passed++;
        } else {
          failed++;
        }
        cache[photo.id] = { passed: ok, gcsUrl, alt: photo.alt };
        checked++;
      } catch (err) {
        cache[photo.id] = { passed: false, gcsUrl: null, error: err.message };
        failed++;
        checked++;
      }
      process.stdout.write(
        `\r  🔍 checked: ${checked}  ✅ approved: ${passed}  ❌ failed: ${failed}   `
      );
    }));

    writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    await new Promise(r => setTimeout(r, 400));
  }

  console.log(`\n\n📊 Vision results:`);
  console.log(`   Approved & uploaded: ${approvedUrls.length}`);
  console.log(`   Rejected:            ${failed}`);

  if (approvedUrls.length === 0) {
    console.error("\n❌ No photos approved — aborting DB update.");
    process.exit(1);
  }

  // ── Phase 3: update DB ───────────────────────────────────────────────────
  console.log("\n🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);

  const maleTrainers = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "male" })
    .sort({ displayIndex: 1, createdAt: 1 })
    .select("_id userId name")
    .lean();

  console.log(`\n👥 Male trainers to update: ${maleTrainers.length}`);
  console.log(`🖼  Approved male photos:    ${approvedUrls.length}`);
  console.log(`🔁 Max repeats:             ~${Math.ceil(maleTrainers.length / approvedUrls.length)}x\n`);

  // Assign photos cycling through the approved pool
  const trainerOps = maleTrainers.map((t, i) => ({
    updateOne: {
      filter: { _id: t._id },
      update: { $set: { profileImage: approvedUrls[i % approvedUrls.length] } },
    },
  }));

  console.log("✍️  Updating Trainer.profileImage...");
  for (let i = 0; i < trainerOps.length; i += 100) {
    await Trainer.bulkWrite(trainerOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, trainerOps.length)}/${trainerOps.length}`);
  }

  // Sync User.profilePicture (critical — browse API reads from User model)
  console.log("\n\n🔄 Syncing User.profilePicture...");
  const refreshed = await Trainer
    .find({ isBuiltIn: { $ne: true }, gender: "male" })
    .select("userId profileImage")
    .lean();

  const userOps = refreshed
    .filter(t => t.userId && t.profileImage)
    .map(t => ({
      updateOne: {
        filter: { _id: t.userId },
        update: { $set: { profilePicture: t.profileImage } },
      },
    }));

  for (let i = 0; i < userOps.length; i += 100) {
    await User.bulkWrite(userOps.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, userOps.length)}/${userOps.length}`);
  }
  console.log(`\n  ✅ Synced ${userOps.length} User.profilePicture fields`);

  // ── Spot-check ───────────────────────────────────────────────────────────
  console.log("\n🔬 Spot-check (10 male trainers):");
  const sample = await Trainer
    .find({ gender: "male", isBuiltIn: { $ne: true } })
    .limit(10)
    .select("name profileImage")
    .lean();
  sample.forEach(t => {
    const fn = t.profileImage?.split("/").pop() ?? "none";
    console.log(`  ${t.name?.padEnd(28)} → ${fn}`);
  });

  console.log("\n\n🎉 Done!");
  console.log(`   ${maleTrainers.length} male trainers × ${approvedUrls.length} photos = ~${Math.ceil(maleTrainers.length / approvedUrls.length)}x repeats each`);

  await mongoose.disconnect();
}

main().catch(e => { console.error("\n❌", e); process.exit(1); });
