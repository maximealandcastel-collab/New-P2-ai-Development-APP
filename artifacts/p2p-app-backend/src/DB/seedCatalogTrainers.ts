/**
 * seedCatalogTrainers.ts
 *
 * Seeds the 350 AI-generated catalog trainers from trainers.json.
 * Safe to re-run — skips any trainer whose email already exists.
 * Does NOT touch the 8 built-in trainers (isBuiltIn: true).
 *
 * Photos are assigned separately by build-full-photo-pools.mjs after seeding.
 */

import { readFileSync } from "fs";
import { UserModel } from "../modules/user/user.model";
import { TrainerModel } from "../modules/trainer/trainer.model";
import { hashPassword } from "../modules/user/user.utils";

const CATALOG_PASSWORD_ENV = "CATALOG_TRAINER_PASSWORD";
const EMAIL_DOMAIN = "p2pfitechai-catalog.com";

type TrainerSpecialty =
  | "maintain_physique"
  | "muscle_gain"
  | "weight_loss"
  | "nutrition"
  | "boxing";

/** Map JSON goal tags → the 5 app specialty values used for filtering */
const GOAL_TO_SPECIALTY: Record<string, TrainerSpecialty> = {
  // Muscle / strength
  muscle_gain: "muscle_gain",
  bodybuilding: "muscle_gain",
  powerlifting: "muscle_gain",
  strength_conditioning: "muscle_gain",
  calisthenics: "muscle_gain",
  olympic_weightlifting: "muscle_gain",
  bodyweight_training: "muscle_gain",
  gymnastics_strength: "muscle_gain",
  crossfit: "muscle_gain",
  functional_training: "muscle_gain",
  kettlebell_training: "muscle_gain",
  trx_suspension_training: "muscle_gain",
  sports_performance: "muscle_gain",
  contest_prep: "muscle_gain",
  military_tactical_fitness: "muscle_gain",
  // Weight loss / cardio
  weight_loss: "weight_loss",
  hiit: "weight_loss",
  cycling_spin: "weight_loss",
  endurance_running: "weight_loss",
  swimming_performance: "weight_loss",
  triathlon_coaching: "weight_loss",
  dance_fitness: "weight_loss",
  // Combat
  boxing: "boxing",
  kickboxing: "boxing",
  wrestling_conditioning: "boxing",
  martial_arts: "boxing",
  // Nutrition
  nutrition: "nutrition",
  sports_nutrition: "nutrition",
  // Default → maintain_physique (yoga, pilates, mobility, senior, prenatal, etc.)
};

function mapSpecialty(goal: string): TrainerSpecialty {
  return GOAL_TO_SPECIALTY[goal] ?? "maintain_physique";
}

interface CatalogTrainerRecord {
  id: string;
  name: string;
  specialty: string;
  certifications: string[];
  bio: string;
  years_experience: number;
  tags: {
    goal: string;
    gender_presentation: string;
    skin_tone: string;
    age_range: string;
    build: string;
    location_type: string;
  };
  rating: number;
  reviews_count: number;
  booking_enabled: boolean;
  photo_url: string | null;
}

export async function seedCatalogTrainers(jsonPath: string) {
  console.log(`\n📂 Loading catalog trainers from: ${jsonPath}`);
  const raw = readFileSync(jsonPath, "utf-8");
  const trainers: CatalogTrainerRecord[] = JSON.parse(raw);
  console.log(`   Found ${trainers.length} trainer records`);

  const configuredPassword = process.env[CATALOG_PASSWORD_ENV];
  if (!configuredPassword) {
    throw new Error(`${CATALOG_PASSWORD_ENV} must be configured before catalog seeding`);
  }
  const hashedPassword = await hashPassword(configuredPassword);
  let created = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const t of trainers) {
    const email = `${t.id}@${EMAIL_DOMAIN}`;

    // Idempotent — skip if already exists
    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      skipped++;
      continue;
    }

    try {
      const specialty = mapSpecialty(t.tags.goal);
      const gender = t.tags.gender_presentation === "female" ? "female" : "male";

      // Rich training style tags for display / search
      const trainingStyleTags = [
        t.specialty,
        t.tags.goal,
        t.tags.build,
        t.tags.location_type,
        t.tags.age_range,
      ].filter(Boolean);

      const nameParts = t.name.trim().split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ") || "";

      // 1. User record
      const user = await UserModel.create({
        firstName,
        lastName,
        email,
        password: hashedPassword,
        gender,
        role: "trainer",
        isVerified: true,
        isDeleted: false,
      });

      // 2. Trainer profile
      await TrainerModel.create({
        userId: user._id,
        name: t.name,
        bio: t.bio,
        specialty,
        certifications: t.certifications ?? [],
        trainingStyleTags,
        yearsExperience: t.years_experience,
        rating: t.rating,
        gender,
        subscriptionPrice: { free: true },
        subscriberCount: t.reviews_count ?? 0,
        isActive: true,
        isVerified: true,
        isBuiltIn: false,
        isPinned: false,
        pinnedOrder: 9999,
        // profileImage assigned later by build-full-photo-pools.mjs
      });

      created++;
      if (created % 50 === 0) {
        console.log(`  ✅ ${created} created so far...`);
      }
    } catch (err: any) {
      errors.push(`${t.id}: ${err.message}`);
    }
  }

  console.log(`\n📊 Catalog seed complete:`);
  console.log(`   ✅ Created : ${created}`);
  console.log(`   ⏭  Skipped : ${skipped} (already exist)`);
  if (errors.length) {
    console.log(`   ❌ Errors  : ${errors.length}`);
    errors.slice(0, 5).forEach(e => console.log(`      ${e}`));
  }

  return { created, skipped, errors: errors.length };
}
