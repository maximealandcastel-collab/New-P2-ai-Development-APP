/**
 * Seed community video feed from GCS p2p-app-videos/ bucket.
 *
 * Creates ContentModel documents so /api/v1/content/feed returns videos.
 * Each doc gets: audience:"community", isPublished:true, isActive:true.
 * Safe to re-run: existing docs are updated (not duplicated).
 *
 * Usage:
 *   npx ts-node --transpile-only src/scripts/seedCommunityVideos.ts
 */

import dns from "dns";
import mongoose from "mongoose";
import { Storage } from "@google-cloud/storage";
import { DATABASE_URL } from "../config";
import { ContentModel } from "../modules/content/content.model";
import { TMuscleGroup } from "../modules/content/content.interface";
import { TrainerModel } from "../modules/trainer/trainer.model";
import { CategoryModel } from "../modules/category/category.model";

dns.setServers(["1.1.1.1", "1.0.0.1"]);

const SIDECAR = "http://127.0.0.1:1106";
const BUCKET = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";
const VIDEO_PREFIX = "p2p-app-videos/";
const API_BASE = "https://fit-tech-ai.replit.app";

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

function filenameToTitle(name: string): string {
  return name
    .replace(/\.[^/.]+$/i, "") // strip extension
    .replace(/[_\-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function guessMuscleGroups(name: string): TMuscleGroup[] {
  const lower = name.toLowerCase();
  const groups: TMuscleGroup[] = [];
  if (lower.match(/chest|push.?up|bench|pec/)) groups.push("chest");
  if (lower.match(/back|pull|row|lat|deadlift/)) groups.push("back");
  if (lower.match(/shoulder|press|delt|ohp/)) groups.push("shoulders");
  if (lower.match(/arm|bicep|tricep|curl|dip/)) groups.push("arms");
  if (lower.match(/leg|squat|lunge|quad|hamstring|calf/)) groups.push("legs");
  if (lower.match(/glute|hip|bridge|thrust/)) groups.push("glutes");
  if (lower.match(/core|ab|crunch|plank|sit.?up/)) groups.push("core");
  if (lower.match(/cardio|run|jump|hiit|sprint|burpee/)) groups.push("cardio");
  if (lower.match(/box|punch|jab|hook|cross|uppercut/)) groups.push("boxing");
  return groups.length > 0 ? groups : ["full_body"];
}

function guessDifficulty(name: string): "beginner" | "intermediate" | "advanced" | "all" {
  const lower = name.toLowerCase();
  if (lower.match(/beginner|basic|easy|intro|start/)) return "beginner";
  if (lower.match(/advanced|expert|hard|intense|elite/)) return "advanced";
  if (lower.match(/intermediate|medium|moderate/)) return "intermediate";
  return "all";
}

async function main() {
  if (!DATABASE_URL) throw new Error("DATABASE_URL / MONGO_URI is not set");
  if (!BUCKET) throw new Error("DEFAULT_OBJECT_STORAGE_BUCKET_ID is not set");

  await mongoose.connect(DATABASE_URL);
  console.log("✅ Connected to MongoDB");

  // Use Coach Max (or first built-in trainer as fallback)
  let trainer = await TrainerModel.findOne({ name: /coach.?max/i }).lean();
  if (!trainer) {
    trainer = await TrainerModel.findOne({}).lean();
  }
  if (!trainer) throw new Error("No trainers found in DB. Run seedBuiltInTrainers first.");
  console.log(`🏋️  Using trainer: ${(trainer as any).name} (${(trainer as any)._id})`);

  // Get or create a "Community" category owned by this trainer
  let category = await CategoryModel.findOne({
    trainerId: (trainer as any)._id,
    slug: "community",
  });
  if (!category) {
    category = await CategoryModel.create({
      trainerId: (trainer as any)._id,
      category: "Community",
      slug: "community",
      description: "Community workout videos for the P2P feed",
      isActive: true,
    });
    console.log(`📁 Created Community category: ${category._id}`);
  } else {
    console.log(`📁 Found Community category: ${category._id}`);
  }

  // List all video files in GCS
  console.log(`\n🔍 Listing GCS bucket: ${BUCKET} prefix: ${VIDEO_PREFIX}`);
  const [files] = await storage.bucket(BUCKET).getFiles({ prefix: VIDEO_PREFIX });
  const videoFiles = files.filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f.name));
  console.log(`📹 Found ${videoFiles.length} video files in GCS\n`);

  let created = 0;
  let updated = 0;
  let errors = 0;

  for (const file of videoFiles) {
    const filename = file.name.replace(VIDEO_PREFIX, "");
    if (!filename || filename === "") continue;

    // Full HTTPS URL — required so ContentMediaResolver doesn't treat it as a local file path
    const videoUrl = `${API_BASE}/api/v1/content/video-stream/${file.name}`;
    const title = filenameToTitle(filename);
    const muscleGroups = guessMuscleGroups(filename);
    const difficulty = guessDifficulty(filename);

    try {
      const existing = await ContentModel.findOne({ videoUrl }).lean();

      if (existing) {
        // Ensure community audience, published, active
        await ContentModel.updateOne(
          { _id: existing._id },
          {
            $set: {
              audience: "community",
              isActive: true,
              isPublished: true,
            },
          }
        );
        updated++;
      } else {
        await ContentModel.create({
          trainerId: (trainer as any)._id,
          categoryId: category._id,
          title,
          description: `${title} — P2P FitTech AI community workout video`,
          contentType: "video",
          videoUrl,
          audience: "community",
          isPublished: true,
          isActive: true,
          muscleGroups,
          difficulty,
          tags: [title.toLowerCase(), ...muscleGroups],
        });
        created++;
      }

      if ((created + updated) % 20 === 0) {
        console.log(`  … ${created} created, ${updated} updated so far`);
      }
    } catch (err: any) {
      console.error(`  ❌ Error seeding "${filename}": ${err.message}`);
      errors++;
    }
  }

  console.log(`\n✅ Done!`);
  console.log(`   Created : ${created}`);
  console.log(`   Updated : ${updated}`);
  console.log(`   Errors  : ${errors}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
