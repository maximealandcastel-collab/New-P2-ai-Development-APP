/**
 * seedCatalogAtlas.mjs — seeds 350 catalog trainers directly into Atlas.
 * Self-contained: no TypeScript, uses MONGO_URL directly (same pattern as
 * build-full-photo-pools.mjs which is confirmed to hit Atlas).
 *
 * Usage:
 *   MONGO_URL="mongodb+srv://..." node scripts/seedCatalogAtlas.mjs
 */

import dns from "dns/promises";
import { readFileSync } from "fs";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { createHash } from "crypto";

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1", "1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
const JSON_PATH = process.env.TRAINERS_JSON ||
  "/home/runner/workspace/attached_assets/trainers_1786738927958.json";

if (!MONGO_URL) throw new Error("MONGO_URL not set");

// ── Minimal schemas ────────────────────────────────────────────────────────────
const User    = mongoose.model("User",    new mongoose.Schema({}, { strict: false, timestamps: true }), "users");
const Trainer = mongoose.model("Trainer", new mongoose.Schema({}, { strict: false, timestamps: true }), "trainers");

// ── Specialty map ─────────────────────────────────────────────────────────────
const GOAL_MAP = {
  muscle_gain: "muscle_gain", bodybuilding: "muscle_gain", powerlifting: "muscle_gain",
  strength_conditioning: "muscle_gain", calisthenics: "muscle_gain",
  olympic_weightlifting: "muscle_gain", bodyweight_training: "muscle_gain",
  gymnastics_strength: "muscle_gain", crossfit: "muscle_gain",
  functional_training: "muscle_gain", kettlebell_training: "muscle_gain",
  trx_suspension_training: "muscle_gain", sports_performance: "muscle_gain",
  contest_prep: "muscle_gain", military_tactical_fitness: "muscle_gain",
  weight_loss: "weight_loss", hiit: "weight_loss", cycling_spin: "weight_loss",
  endurance_running: "weight_loss", swimming_performance: "weight_loss",
  triathlon_coaching: "weight_loss", dance_fitness: "weight_loss",
  boxing: "boxing", kickboxing: "boxing", wrestling_conditioning: "boxing",
  martial_arts: "boxing",
  nutrition: "nutrition", sports_nutrition: "nutrition",
};

function mapSpecialty(goal) {
  return GOAL_MAP[goal] ?? "maintain_physique";
}

async function main() {
  console.log(`🔗 Connecting to Atlas (${MONGO_URL.slice(0, 35)}...)...`);
  await mongoose.connect(MONGO_URL);
  console.log("✅ Connected\n");

  // Confirm we're on Atlas
  const trainerCount = await Trainer.countDocuments({});
  const builtInCount = await Trainer.countDocuments({ isBuiltIn: true });
  console.log(`📊 Current Atlas state: ${trainerCount} trainers (${builtInCount} built-in)\n`);

  const raw      = readFileSync(JSON_PATH, "utf-8");
  const trainers = JSON.parse(raw);
  console.log(`📂 Loaded ${trainers.length} catalog records from JSON\n`);

  // Catalog trainers never log in — use a crypto hash as a locked password placeholder
  const hashedPw = "$catalog$" + createHash("sha256").update("CatalogTrainer2026!").digest("hex");
  let created = 0, skipped = 0, errors = 0;

  for (const t of trainers) {
    const email = `${t.id}@p2pfitechai-catalog.com`;

    const existing = await User.findOne({ email }).lean();
    if (existing) { skipped++; continue; }

    try {
      const specialty  = mapSpecialty(t.tags.goal);
      const gender     = t.tags.gender_presentation === "female" ? "female" : "male";
      const nameParts  = t.name.trim().split(" ");
      const firstName  = nameParts[0];
      const lastName   = nameParts.slice(1).join(" ") || "";
      const styleTags  = [t.specialty, t.tags.goal, t.tags.build, t.tags.location_type, t.tags.age_range].filter(Boolean);

      const user = await User.create({
        firstName, lastName, email,
        password: hashedPw, gender,
        role: "trainer", isVerified: true, isDeleted: false,
      });

      await Trainer.create({
        userId: user._id, name: t.name, bio: t.bio,
        specialty, certifications: t.certifications ?? [],
        trainingStyleTags: styleTags,
        yearsExperience: t.years_experience,
        rating: t.rating, gender,
        subscriptionPrice: { free: true },
        subscriberCount: t.reviews_count ?? 0,
        isActive: true, isVerified: true,
        isBuiltIn: false, isPinned: false, pinnedOrder: 9999,
      });

      created++;
      if (created % 50 === 0) console.log(`  ✅ ${created} seeded...`);
    } catch (err) {
      console.error(`  ❌ ${t.id}: ${err.message}`);
      errors++;
    }
  }

  const finalCount = await Trainer.countDocuments({});
  console.log(`\n📊 Seed complete:`);
  console.log(`   ✅ Created : ${created}`);
  console.log(`   ⏭  Skipped : ${skipped}`);
  console.log(`   ❌ Errors  : ${errors}`);
  console.log(`   🗃  Atlas total trainers now: ${finalCount}`);

  await mongoose.disconnect();
  console.log("✅ Done.");
}

main().catch(err => { console.error("❌ Fatal:", err.message); process.exit(1); });
