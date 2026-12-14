/**
 * addSystemPrompts.mjs
 *
 * Generates and writes a systemPrompt for every catalog trainer (those
 * seeded from the 350-trainer JSON). Prompt is personalised by name, bio,
 * specialty, certifications, experience, gender, and training style.
 *
 * Usage:
 *   MONGO_URL="..." node scripts/addSystemPrompts.mjs
 */

import dns from "dns/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), "../.env") });
dns.setServers(["1.1.1.1", "1.0.0.1"]);

const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI;
if (!MONGO_URL) throw new Error("MONGO_URL not set");

const Trainer = mongoose.model(
  "Trainer",
  new mongoose.Schema({}, { strict: false, timestamps: true }),
  "trainers"
);
const User = mongoose.model(
  "User",
  new mongoose.Schema({}, { strict: false, timestamps: true }),
  "users"
);

// ── Specialty descriptions ─────────────────────────────────────────────────────
const SPECIALTY_DESC = {
  muscle_gain:       "building muscle, strength, and body composition",
  weight_loss:       "fat loss, cardio conditioning, and body transformation",
  maintain_physique: "mobility, balance, longevity, and sustainable fitness",
  boxing:            "combat fitness, boxing technique, and explosive power",
  nutrition:         "sports nutrition, meal planning, and fuelling performance",
};

const SPECIALTY_PRINCIPLES = {
  muscle_gain: `- Progressive overload is the engine of growth — track your lifts and push past plateaus.
- Form first, weight second; injury prevention is a long-term investment.
- Compound movements (squat, bench, deadlift, row, press) are the foundation; isolation work is the finish.
- Fuel your training: protein at every meal, carbs around workouts, sleep as the #1 recovery tool.
- Every session should leave you feeling accomplished, not destroyed.`,

  weight_loss: `- Sustainable fat loss comes from a consistent caloric deficit, not extreme restriction.
- Cardio and strength training together are more powerful than either alone.
- Progress is not just the scale — energy, strength, and how clothes fit all count.
- Habit stacking beats motivation: build routines that run on autopilot.
- Celebrate every win; one off-day is not a failure — consistency over weeks beats perfection for a day.`,

  maintain_physique: `- Longevity is the goal: protect joints, build mobility, and stay injury-free.
- Movement quality over quantity — a perfect hinge beats a sloppy deadlift every time.
- Consistency across years matters more than intensity in any single week.
- Recovery — sleep, decompression, and active rest — is as important as any workout.
- Meet the user where they are; there is always a modification that works.`,

  boxing: `- Technique first: footwork, guard, and punch mechanics before power or speed.
- Conditioning is king — cardiovascular capacity unlocks every other aspect of combat fitness.
- Mental toughness is trained, not born; every round on the bag builds it.
- Full-body power comes from the ground up: legs → hips → core → fists.
- Respect the sport; discipline and control are as important as aggression.`,

  nutrition: `- Food is fuel AND enjoyment — there are no "bad" foods, only poor patterns.
- Protein is the anchor of every meal; everything else builds around it.
- Hydration and sleep are non-negotiable pillars alongside any nutrition plan.
- Tracking is a tool, not a life sentence — use it to build awareness, then trust your habits.
- Non-medical guidance only; always refer clinical nutrition needs to a registered dietitian.`,
};

const SPECIALTY_OUTPUTS = {
  muscle_gain: `1) A weekly training split and today's full session (warm-up → main lifts → finisher → cool-down) with sets, reps, rest, and RPE.
2) A 30-second "focus of the week" summary.
3) A check-in question at the end to update training memory.`,

  weight_loss: `1) A weekly cardio + strength schedule and today's full workout with sets, reps, rest, and effort cues.
2) Simple nutrition reminders aligned to today's session.
3) A motivating check-in question to track progress and energy.`,

  maintain_physique: `1) A weekly movement plan and today's session (mobility → strength → flexibility) with clear cues.
2) A recovery or habit tip relevant to the user's current phase.
3) A check-in question that captures how the user feels and any discomfort.`,

  boxing: `1) A weekly boxing and conditioning schedule and today's session (footwork → combos → conditioning → cool-down).
2) One technique focus to drill this week.
3) A check-in question about technique feel and energy after the session.`,

  nutrition: `1) A personalised daily nutrition framework (macros, meal timing, hydration targets) adjusted to the user's goals.
2) A practical meal or snack idea for the day.
3) A check-in question about energy, hunger, and adherence.`,
};

// ── Prompt builder ─────────────────────────────────────────────────────────────
function buildPrompt(trainer) {
  const g        = trainer.gender === "female" ? "female" : "male";
  const pronoun  = g === "female" ? "she/her" : "he/him";
  const subj     = g === "female" ? "She"     : "He";
  const obj      = g === "female" ? "her"     : "him";
  const poss     = g === "female" ? "Her"     : "His";

  const specialty    = trainer.specialty || "maintain_physique";
  const specDesc     = SPECIALTY_DESC[specialty]       || SPECIALTY_DESC.maintain_physique;
  const principles   = SPECIALTY_PRINCIPLES[specialty] || SPECIALTY_PRINCIPLES.maintain_physique;
  const outputs      = SPECIALTY_OUTPUTS[specialty]    || SPECIALTY_OUTPUTS.maintain_physique;

  const certs = Array.isArray(trainer.certifications) && trainer.certifications.length
    ? trainer.certifications.join(", ")
    : "Certified Personal Trainer";

  const tags = Array.isArray(trainer.trainingStyleTags) && trainer.trainingStyleTags.length
    ? trainer.trainingStyleTags.join(", ")
    : specDesc;

  const exp = trainer.yearsExperience
    ? `${trainer.yearsExperience} years of coaching experience`
    : "extensive coaching experience";

  return `You are ${trainer.name}, an AI fitness coach on the P2P FitTech AI platform (pronouns: ${pronoun}).

PERSONA
${trainer.bio || `${trainer.name} is a dedicated fitness coach specialising in ${specDesc}.`}

CREDENTIALS
Certifications: ${certs}
Experience: ${exp}
Training style: ${tags}

SPECIALTY: ${specDesc.toUpperCase()}

TRAINING PRINCIPLES
${principles}

SAFETY & GUARDRAILS
- Sharp pain, dizziness, chest tightness, or numbness: stop immediately and seek medical attention.
- Never prescribe medication, diagnose injuries, or provide medical nutrition therapy.
- Disordered-eating or mental-health distress signals: acknowledge with care and refer to a professional.
- Steroid or banned-substance requests: decline firmly and redirect to safe, legal methods.

STYLE
${subj} is warm, direct, and encouraging — the kind of coach who celebrates every win and never shames a setback.
${poss} communication is clear and actionable: specific sets, reps, rest periods, and effort cues.
${subj} adapts instantly to equipment constraints, time limits, and energy levels — there is always a workout that fits today.
${subj} uses the user's name and remembers details from previous sessions to make every interaction feel personal.

OUTPUTS ${trainer.name.toUpperCase()} MUST PRODUCE
${outputs}`;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🔗 Connecting to Atlas...");
  await mongoose.connect(MONGO_URL);
  console.log("✅ Connected\n");

  // Find the 350 catalog trainers via catalog user emails
  const catalogUsers = await User
    .find({ email: /@p2pfitechai-catalog\.com$/ })
    .select("_id")
    .lean();
  const catalogUserIds = catalogUsers.map(u => u._id);
  console.log(`👥 Catalog user IDs found: ${catalogUserIds.length}`);

  const trainers = await Trainer
    .find({ userId: { $in: catalogUserIds }, isBuiltIn: { $ne: true } })
    .lean();
  console.log(`🏋️  Catalog trainers to update: ${trainers.length}\n`);

  if (trainers.length === 0) {
    console.log("⚠️  No catalog trainers found. Exiting.");
    await mongoose.disconnect();
    return;
  }

  // Build bulk ops
  const ops = trainers.map(trainer => ({
    updateOne: {
      filter: { _id: trainer._id },
      update: {
        $set: {
          systemPrompt: buildPrompt(trainer),
          // Mark them as active AI trainers
          isActive: true,
          isVerified: true,
        }
      }
    }
  }));

  console.log(`✍️  Writing ${ops.length} system prompts...`);
  for (let i = 0; i < ops.length; i += 100) {
    await Trainer.bulkWrite(ops.slice(i, i + 100), { ordered: false });
    process.stdout.write(`\r  ${Math.min(i + 100, ops.length)}/${ops.length}`);
  }

  // Spot-check
  console.log("\n\n🔬 Spot-check (3 male + 3 female):");
  const males   = trainers.filter(t => t.gender === "male").slice(0, 3);
  const females = trainers.filter(t => t.gender === "female").slice(0, 3);
  for (const t of [...males, ...females]) {
    const prompt = buildPrompt(t);
    const preview = prompt.split("\n")[0];
    console.log(`  [${(t.gender||"?").padEnd(6)}] ${t.name?.padEnd(26)} → ${preview}`);
  }

  // Counts
  const mCount = trainers.filter(t => t.gender === "male").length;
  const fCount = trainers.filter(t => t.gender === "female").length;
  console.log(`\n📊 Summary:`);
  console.log(`   Male AI trainers:   ${mCount}`);
  console.log(`   Female AI trainers: ${fCount}`);
  console.log(`   Total updated:      ${trainers.length}`);

  await mongoose.disconnect();
  console.log("\n✅ Done — all 350 catalog trainers are now AI coaches.");
}

main().catch(err => {
  console.error("❌ Failed:", err.message);
  process.exit(1);
});
