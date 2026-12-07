/**
 * workoutPlan.generator.ts
 * Auto-generates a 7-day workout split immediately after a client subscribes.
 * Called from every subscription activation path (payment, IAP, promo).
 *
 * For weight-loss / muscle-gain / maintain-physique trainers the plan is built
 * dynamically from the 175-exercise library (exercises.ts), matching the
 * client's available equipment, location, and fitness level.
 * Boxing trainers keep the hand-crafted sport-specific split.
 */

import { WorkoutPlanModel, IWorkoutDay, IWorkoutExercise } from "./workoutPlan.model";
import { TrainerModel } from "../trainer/trainer.model";
import { UserModel } from "../user/user.model";
import { sendAppNotification } from "../notifications/notification.helper";
import {
  EXERCISES,
  FOCUS_TO_MUSCLE_GROUPS,
  INTENSITY_TO_REPS,
  INTENSITY_TO_REST,
  INTENSITY_TO_RPE,
  filterExercises,
  parseEquipment,
  parseLocation,
  fitnessLevelToIntensity,
} from "./exercises";

// ── Seeded pseudo-random (deterministic per trainerId+clientId) ────────────
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function sample<T>(arr: T[], n: number, rng: () => number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length > 0; i++) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

// ── 7-day focus rotations by goal ─────────────────────────────────────────
// "REST" days use a minimal recovery template instead of library exercises
const GOAL_FOCUS_ROTATION: Record<string, string[]> = {
  weight_loss:       ["Core", "Upper Body", "Lower Body", "Core", "Back", "Glutes", "REST"],
  muscle_gain:       ["Chest", "Back", "Legs", "Arms", "Shoulders", "Glutes", "REST"],
  maintain_physique: ["Upper Body", "Lower Body", "Core", "Back", "Legs", "Upper Body", "REST"],
};

const DAY_LABELS = [
  "Day 1 — Monday",
  "Day 2 — Tuesday",
  "Day 3 — Wednesday",
  "Day 4 — Thursday",
  "Day 5 — Friday",
  "Day 6 — Saturday",
  "Day 7 — Sunday",
];

const REST_EXERCISES: IWorkoutExercise[] = [
  { name: "Full Body Foam Roll",        sets: 1, reps: "10 min", notes: "Spend extra time on areas worked hardest this week" },
  { name: "Dynamic Stretching Flow",    sets: 1, reps: "10 min", notes: "Hip circles, arm circles, leg swings" },
  { name: "Light Walk or Easy Bike",    sets: 1, reps: "20–30 min", notes: "Zone 2 — keep heart rate conversational" },
];

// ── Build one day's workout from the exercise library ─────────────────────
function buildDay(opts: {
  dayIndex:     number;
  focus:        string;
  equipment:    string[];
  location:     string;
  intensity:    string;
  durationMin:  number;
  rng:          () => number;
}): IWorkoutDay {
  const { dayIndex, focus, equipment, location, intensity, durationMin, rng } = opts;
  const label = DAY_LABELS[dayIndex];

  // ── REST day ──────────────────────────────────────────────────────────────
  if (focus === "REST") {
    return {
      dayLabel:      label,
      focus:         "Rest & Recovery",
      warmupNotes:   "Optional: 5 min gentle movement to shake out the week",
      cooldownNotes: "Prioritise sleep (7-9 hrs) and hydration — recovery is where adaptation happens",
      exercises:     REST_EXERCISES,
    };
  }

  const muscleGroups = FOCUS_TO_MUSCLE_GROUPS[focus] ?? [focus];

  // ── Warm-up ───────────────────────────────────────────────────────────────
  const warmupMinutes = Math.max(3, Math.round(durationMin * 0.12));
  let warmupPool = filterExercises({ equipment, location, muscleGroups, intensity, warmup: true });
  if (warmupPool.length === 0) warmupPool = EXERCISES.filter(e => e.is_warmup);
  const warmupEx = pick(warmupPool, rng);
  const warmupNotes = `${warmupEx.name} — ${warmupMinutes} min light cardio plus dynamic stretching`;

  // ── Main work — progressive fallback to keep workouts full ───────────────
  let mainPool = filterExercises({ equipment, location, muscleGroups, intensity, warmup: false });

  if (mainPool.length < 3) {
    // relax intensity first
    const relaxed = EXERCISES.filter(e =>
      !e.is_warmup &&
      e.location.includes(location) &&
      muscleGroups.includes(e.muscle_group) &&
      (equipment.includes(e.equipment) || e.equipment === "Bodyweight"),
    );
    mainPool = [...new Map([...mainPool, ...relaxed].map(e => [e.name, e])).values()];
  }
  if (mainPool.length < 3) {
    // relax equipment
    const relaxed = EXERCISES.filter(e =>
      !e.is_warmup && e.location.includes(location) && muscleGroups.includes(e.muscle_group),
    );
    mainPool = [...new Map([...mainPool, ...relaxed].map(e => [e.name, e])).values()];
  }
  if (mainPool.length === 0) {
    mainPool = EXERCISES.filter(e => !e.is_warmup);
  }

  const numExercises = Math.max(2, Math.min(8, Math.round((durationMin - warmupMinutes) / 6)));
  const chosen = sample(mainPool, numExercises, rng);

  const [repLo, repHi] = INTENSITY_TO_REPS[intensity] ?? [10, 12];
  const [restLo, restHi] = INTENSITY_TO_REST[intensity] ?? [45, 60];
  const [rpeLo, rpeHi] = INTENSITY_TO_RPE[intensity] ?? [6, 8];
  const sets = intensity === "Hard" ? 4 : 3;

  const exercises: IWorkoutExercise[] = chosen.map(ex => ({
    name:        ex.name,
    sets,
    reps:        `${repLo}–${repHi}`,
    restSeconds: rng() > 0.5 ? restHi : restLo,
    rpe:         rpeLo + Math.floor(rng() * (rpeHi - rpeLo + 1)),
  }));

  const cooldownMap: Record<string, string> = {
    "Chest":      "Chest opener stretch + cross-body shoulder stretch, 30 sec each",
    "Back":       "Lat stretch, thoracic rotation, and child's pose",
    "Shoulders":  "Overhead tricep stretch + cross-body shoulder stretch",
    "Arms":       "Bicep wall stretch + overhead tricep extension hold",
    "Legs":       "Quad stretch, pigeon pose, and seated hamstring stretch",
    "Glutes":     "Pigeon pose + figure-four stretch, 45 sec each side",
    "Core":       "Cat-cow x 10, child's pose 45 sec, spinal twist",
    "Upper Body": "Full upper body stretch circuit — chest, lats, shoulders",
    "Lower Body": "Hip flexor stretch, quad stretch, calf stretch",
  };

  return {
    dayLabel:      label,
    focus:         `${focus} — ${intensity} intensity`,
    warmupNotes,
    cooldownNotes: cooldownMap[focus] ?? "Full body static stretch, hold each 30 sec",
    exercises,
  };
}

// ── Boxing split (kept hand-crafted — sport-specific) ─────────────────────
const BOXING_SPLIT: IWorkoutDay[] = [
  {
    dayLabel: "Day 1 — Monday",
    focus: "Boxing Technique & Bag Work",
    warmupNotes: "Jump rope 3 min, shadow boxing 2 rounds",
    cooldownNotes: "Wrist and shoulder stretches",
    exercises: [
      { name: "Jab-Cross Combinations",        sets: 5, reps: "3 min rounds", restSeconds: 60, notes: "Focus on form over power" },
      { name: "Hook-Uppercut Combos",           sets: 3, reps: "3 min rounds", restSeconds: 60 },
      { name: "Heavy Bag Power Shots",          sets: 4, reps: "2 min rounds", restSeconds: 60 },
      { name: "Slip & Counter Drill",           sets: 3, reps: "2 min",        restSeconds: 60 },
      { name: "Double-End Bag",                 sets: 3, reps: "2 min rounds", restSeconds: 45, notes: "If available" },
    ],
  },
  {
    dayLabel: "Day 2 — Tuesday",
    focus: "Conditioning & Footwork",
    warmupNotes: "Agility ladder drills, high knees",
    cooldownNotes: "Full body stretch + deep breathing",
    exercises: [
      { name: "Jump Rope",                      sets: 5, reps: "3 min", restSeconds: 60 },
      { name: "Lateral Cone Drills",            sets: 4, reps: "30 sec", restSeconds: 30 },
      { name: "Box Step Footwork",              sets: 4, reps: "2 min", restSeconds: 45, notes: "In, out, pivot patterns" },
      { name: "Burpees",                        sets: 4, reps: "12",    restSeconds: 45 },
      { name: "Core Circuit (Planks, Twists, Leg Raises)", sets: 3, reps: "1 min each", restSeconds: 30 },
    ],
  },
  {
    dayLabel: "Day 3 — Wednesday",
    focus: "Rest & Recovery",
    warmupNotes: "Light walk, gentle stretching",
    cooldownNotes: "Ice any sore joints — hands, wrists, shoulders",
    exercises: [
      { name: "Light Shadow Boxing",            sets: 3, reps: "2 min", notes: "No power — pure technique visualization" },
      { name: "Foam Rolling",                   sets: 1, reps: "15 min" },
      { name: "Shoulder & Wrist Mobility",      sets: 2, reps: "5 min" },
    ],
  },
  {
    dayLabel: "Day 4 — Thursday",
    focus: "Strength for Fighters",
    warmupNotes: "Resistance band activation — shoulders and hips",
    cooldownNotes: "Hip flexor + rotator cuff stretch",
    exercises: [
      { name: "Deadlift",                       sets: 4, reps: "5",    weight: "heavy", restSeconds: 120, notes: "Power for punch generation" },
      { name: "Pull-Ups",                       sets: 4, reps: "8-10", restSeconds: 90 },
      { name: "Medicine Ball Rotational Throw", sets: 4, reps: "10 each side", notes: "Against wall" },
      { name: "Farmer's Carry",                 sets: 3, reps: "40 meters", weight: "heavy", restSeconds: 90 },
      { name: "Explosive Push-Ups",             sets: 4, reps: "12",   restSeconds: 60 },
      { name: "Plank",                          sets: 3, reps: "60 sec", restSeconds: 30 },
    ],
  },
  {
    dayLabel: "Day 5 — Friday",
    focus: "Heavy Bag Rounds + Combinations",
    warmupNotes: "Shadow boxing 3 rounds, jump rope 3 min",
    cooldownNotes: "Stretch hands, forearms, shoulders",
    exercises: [
      { name: "Full Combination Rounds",        sets: 6, reps: "3 min rounds", restSeconds: 60, notes: "1-2-3-4 power combos" },
      { name: "Body Shot Emphasis",             sets: 3, reps: "3 min rounds", restSeconds: 60 },
      { name: "Speed Bag",                      sets: 4, reps: "2 min",        restSeconds: 30, notes: "If available" },
      { name: "Shadow Boxing — Defensive",      sets: 3, reps: "2 min",        restSeconds: 45 },
    ],
  },
  {
    dayLabel: "Day 6 — Saturday",
    focus: "Sparring Simulation or Circuit",
    warmupNotes: "Full warm-up — 15 min total",
    cooldownNotes: "Thorough cool-down — this is your hardest day",
    exercises: [
      { name: "Controlled Sparring or Mitts",   sets: 6, reps: "3 min rounds", restSeconds: 60, notes: "Full protective gear always" },
      { name: "Post-Sparring Conditioning",     sets: 3, reps: "3 min rounds", restSeconds: 60 },
      { name: "Core Finisher",                  sets: 3, reps: "2 min", restSeconds: 30 },
    ],
  },
  {
    dayLabel: "Day 7 — Sunday",
    focus: "Rest & Mental Preparation",
    warmupNotes: "Visualization is training",
    cooldownNotes: "Watch fight film — study your own and others",
    exercises: [
      { name: "Mental Visualization",           sets: 1, reps: "10 min", notes: "See yourself executing combinations perfectly" },
      { name: "Foam Rolling",                   sets: 1, reps: "15 min" },
      { name: "Nutrition Check",                sets: 1, reps: "—", notes: "Review hydration and carb intake for fight prep" },
    ],
  },
];

// ── Specialty → goal key ───────────────────────────────────────────────────
function resolveGoalKey(
  primaryGoal?: string,
  specialty?: string,
  category?: string,
): string {
  const pg = (primaryGoal || "").toLowerCase().replace(/[- ]/g, "_");
  const s  = (specialty   || "").toLowerCase();
  const c  = (category    || "").toLowerCase();

  if (pg === "boxing" || s.includes("box") || s.includes("muay") || s.includes("martial") || c === "boxing") {
    return "boxing";
  }
  if (pg === "muscle_gain" || s.includes("muscle") || s.includes("strength") ||
      s.includes("hypertrophy") || s.includes("powerlifting") || s.includes("bodybuilding") ||
      c === "muscle-building" || c === "muscle_gain") {
    return "muscle_gain";
  }
  if (pg === "maintain_physique" || s.includes("maintain") || c === "maintain_physique") {
    return "maintain_physique";
  }
  // Default: weight_loss covers HIIT, cardio, nutrition, endurance, etc.
  return "weight_loss";
}

// ── Nutrition & recovery copy by goal ─────────────────────────────────────
const NUTRITION_NOTES: Record<string, string> = {
  boxing:
    "Stay hydrated — minimum 3 L water daily. Carb-load before hard sessions (rice, oats, sweet potato). Protein at every meal (0.8 g/lb) for muscle repair.",
  muscle_gain:
    "Target 0.8–1 g protein per lb of bodyweight daily. Eat in a slight caloric surplus (200–300 kcal above maintenance). Prioritise carbs around training sessions.",
  maintain_physique:
    "Eat at maintenance calories. Keep protein high (0.7–0.9 g/lb). Balance carbs and fats; focus on whole foods and nutrient density.",
  weight_loss:
    "Aim for a 300–500 calorie daily deficit. High protein (0.7–1 g/lb) preserves muscle while cutting. Prioritise fibre-rich whole foods and limit liquid calories.",
};

const RECOVERY_NOTES =
  "Sleep 7–9 hours nightly. Foam roll after every session. Take rest days seriously — adaptation and muscle growth happen during recovery, not training.";

// ── Main export ────────────────────────────────────────────────────────────
export const autoGenerateWorkoutPlan = async (
  trainerId: string,
  clientId:  string,
): Promise<void> => {
  try {
    // Don't create a duplicate
    const existing = await WorkoutPlanModel.findOne({ trainerId, clientId, isActive: true });
    if (existing) return;

    const [trainer, client] = await Promise.all([
      TrainerModel.findById(trainerId).lean(),
      UserModel.findById(clientId).lean(),
    ]);
    if (!trainer || !client) return;

    const goalKey = resolveGoalKey(
      (client as any).primaryGoal,
      (trainer as any).specialty,
      (trainer as any).category,
    );

    // ── Boxing: use the sport-specific hand-crafted split ──────────────────
    if (goalKey === "boxing") {
      const startDate = new Date();
      const endDate   = new Date();
      endDate.setDate(endDate.getDate() + 28);

      await WorkoutPlanModel.create({
        trainerId,
        clientId,
        title:         `${(trainer as any).name}'s 4-Week Boxing Program`,
        description:   `Your personalized boxing training plan created by ${(trainer as any).name}. Follow each day in order — technique days and conditioning days alternate for peak performance.`,
        durationWeeks:  4,
        daysPerWeek:    6,
        goal:           "boxing",
        difficulty:     "intermediate",
        weeks:          [BOXING_SPLIT, BOXING_SPLIT, BOXING_SPLIT, BOXING_SPLIT],
        nutritionNotes: NUTRITION_NOTES.boxing,
        recoveryNotes:  RECOVERY_NOTES,
        isActive:       true,
        startDate,
        endDate,
      });

      await sendAppNotification({
        userId:  clientId,
        title:   "🥊 Your Boxing Plan is Ready!",
        message: `${(trainer as any).name} just set up your 4-week boxing training program. Tap to see your weekly schedule!`,
      });
      return;
    }

    // ── All other goals: dynamic generation from the exercise library ───────
    const equipment = parseEquipment((client as any).availableEquipment);
    const location  = parseLocation(equipment);
    const intensity = fitnessLevelToIntensity((client as any).fitnessLevel);

    // Duration: use client's preference or a sensible default per intensity
    const durationMin: number =
      (client as any).workoutDurationMinutes ??
      (intensity === "Hard" ? 60 : intensity === "Medium" ? 45 : 30);

    const focusRotation = GOAL_FOCUS_ROTATION[goalKey] ?? GOAL_FOCUS_ROTATION.weight_loss;

    // Seed from trainer + client id bytes so the plan is deterministic but unique per pair
    const seedStr = `${trainerId}${clientId}`;
    let seedNum = 0;
    for (let i = 0; i < seedStr.length; i++) seedNum = (seedNum * 31 + seedStr.charCodeAt(i)) & 0xffffffff;
    const rng = seededRand(Math.abs(seedNum));

    const days: IWorkoutDay[] = focusRotation.map((focus, i) =>
      buildDay({ dayIndex: i, focus, equipment, location, intensity, durationMin, rng }),
    );

    // 4-week plan — same structure repeats each week
    const startDate = new Date();
    const endDate   = new Date();
    endDate.setDate(endDate.getDate() + 28);

    const goalLabels: Record<string, string> = {
      weight_loss:       "Fat Loss",
      muscle_gain:       "Muscle Building",
      maintain_physique: "Physique Maintenance",
    };

    await WorkoutPlanModel.create({
      trainerId,
      clientId,
      title:         `${(trainer as any).name}'s 4-Week ${goalLabels[goalKey] ?? "Fitness"} Program`,
      description:   `Your personalised 7-day weekly split created by ${(trainer as any).name}. Exercises are matched to your available equipment (${equipment.join(", ")}) and ${intensity.toLowerCase()} intensity level.`,
      durationWeeks:  4,
      daysPerWeek:    6,
      goal:           goalKey,
      difficulty:     (client as any).fitnessLevel ?? "beginner",
      weeks:          [days, days, days, days],
      nutritionNotes: NUTRITION_NOTES[goalKey] ?? NUTRITION_NOTES.weight_loss,
      recoveryNotes:  RECOVERY_NOTES,
      isActive:       true,
      startDate,
      endDate,
    });

    await sendAppNotification({
      userId:  clientId,
      title:   "🎉 Your Workout Plan is Ready!",
      message: `${(trainer as any).name} just created your personalised 4-week training plan — matched to your equipment and goals. Tap to view!`,
    });

  } catch (err) {
    // Fire-and-forget — never crash the subscription flow
    console.error("[WorkoutPlan] Auto-generate failed:", err);
  }
};
