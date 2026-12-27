import { attachWorkoutVideos } from "./workoutVideoCatalog";
import { managedGrokEnabled } from "../../services/managedGrok";
import { Types } from "mongoose";
import { createHash, randomUUID } from "crypto";
import {
  IAIGeneratedPlan,
  IPlannedExercise,
  ISessionStep,
  IWorkout,
  IWorkoutPreferenceSnapshot,
  IWorkoutProgram,
  IWorkoutSplitOption,
} from "./workoutGoal.interface";
import { WorkoutModel } from "./workoutGoal.model";
import { UserModel } from "../user/user.model";
import { ExerciseBlockModel } from "../exerciseBlock/exerciseBlock.model";
import { ExerciseModel } from "../exercise/exercise.model";
import { ExerciseStepModel } from "../exerciseStep/exerciseStep.model";
import {
  callAI,
  callGrokWorkoutPlan,
  callOpenAIWorkoutPlan,
  parseAIJsonResponse,
  summarizeAIProviderFailure,
  WORKOUT_PROVIDER_TIMEOUTS_MS,
} from "../../services/ai.service";
import { resolveWorkoutTrainer } from "./workoutTrainerResolver";
import { WORKOUT_LIBRARY_DATA } from "./workoutLibraryData";
import { equipmentAvailable, WorkoutEligibilityError } from "./workoutEligibility";
import {
  buildStyleSchedules,
  exerciseMatchesStyle,
  normalizeTrainingStyles,
  requireStyleCoverage,
  selectStyleDayExercises,
} from "./workoutStyles";

type GenerationContext = {
  workout: IWorkout;
  user: any;
  trainer: any;
  memory: any;
};

type LibraryExercise = {
  _id: any;
  name: string;
  muscleGroup?: string;
  difficulty?: string;
  equipment?: string;
  sets?: number;
  reps?: string;
  restTime?: string;
  rpe?: string;
  tags?: string[];
  steps?: any[];
  substitutions?: Record<string, string>;
  trainingStyles?: string[];
  timed?: boolean;
  blockId: any;
  blockName: string;
};

const resolveDaysPerWeek = (value: unknown): number => {
  if (value === null || value === undefined || value === "") return 3;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 2 || parsed > 6) {
    throw new Error("daysPerWeek must be a whole number between 2 and 6");
  }
  return parsed;
};

const cleanStrings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map((item) => String(item).trim()).filter(Boolean)
    : [];

const normalizedToken = (value: unknown) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const emptySafetyValues = new Set([
  "none",
  "no",
  "n_a",
  "na",
  "not_applicable",
  "no_injury",
  "no_injuries",
  "no_limitation",
  "no_limitations",
]);

const cleanSafetyStrings = (value: unknown): string[] =>
  cleanStrings(value).filter(
    (item) => !emptySafetyValues.has(normalizedToken(item)),
  );

const nonEmptyString = (value: unknown, fallback = ""): string => {
  const text = String(value ?? "").trim();
  return text || fallback;
};

const logWorkoutEvent = (
  event: string,
  workoutId: string,
  details: Record<string, unknown> = {},
) => {
  console.info(`[${event}]`, { workoutId, ...details });
};

type GenerationStage = "splits" | "program";
const GENERATION_LEASE_STALE_MS = 70_000;
const GENERATION_FOLLOWER_WAIT_MS = 58_000;

const claimGenerationLease = async (
  userId: string,
  workoutId: string,
  stage: GenerationStage,
  selectedSplitId?: string,
): Promise<string | null> => {
  const leaseId = randomUUID();
  const leasePath = `generationLeases.${stage}`;
  const resultAvailableForGeneration =
    stage === "splits"
      ? { "splitOptions.2": { $exists: false } }
      : {
          $or: [
            { weeklyProgram: { $exists: false } },
            { "selectedSplit.id": { $ne: selectedSplitId } },
          ],
        };
  const claimed = await WorkoutModel.findOneAndUpdate(
    {
      $and: [
        { _id: workoutId, userId },
        resultAvailableForGeneration,
        {
          $or: [
            { [`${leasePath}.leaseId`]: { $exists: false } },
            {
              [`${leasePath}.startedAt`]: {
                $lt: new Date(Date.now() - GENERATION_LEASE_STALE_MS),
              },
            },
          ],
        },
      ],
    },
    {
      $set: {
        [`${leasePath}.leaseId`]: leaseId,
        [`${leasePath}.startedAt`]: new Date(),
      },
    },
    { new: true },
  );
  return claimed ? leaseId : null;
};

const releaseGenerationLease = async (
  userId: string,
  workoutId: string,
  stage: GenerationStage,
  leaseId: string,
) => {
  const leasePath = `generationLeases.${stage}`;
  await WorkoutModel.updateOne(
    {
      _id: workoutId,
      userId,
      [`${leasePath}.leaseId`]: leaseId,
    },
    { $unset: { [leasePath]: 1 } },
  );
};

const waitForGenerationResult = async (
  userId: string,
  workoutId: string,
  stage: GenerationStage,
  selectedSplitId?: string,
): Promise<IWorkout> => {
  const deadline = Date.now() + GENERATION_FOLLOWER_WAIT_MS;
  while (Date.now() < deadline) {
    const workout = await WorkoutModel.findOne({ _id: workoutId, userId });
    if (!workout) throw new Error("Workout not found");
    if (stage === "splits" && workout.splitOptions?.length === 3) return workout;
    if (
      stage === "program" &&
      workout.weeklyProgram &&
      workout.selectedSplit?.id === selectedSplitId
    ) {
      return workout;
    }
    if (!workout.generationLeases?.[stage]?.leaseId) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Workout generation is already in progress. Please try again.");
};

const getGenerationContext = async (
  userId: string,
  workoutId: string,
): Promise<GenerationContext> => {
  if (!Types.ObjectId.isValid(workoutId)) {
    throw new Error("Invalid workout ID");
  }

  const workout = await WorkoutModel.findOne({ _id: workoutId, userId });
  if (!workout) throw new Error("Workout not found");

  const user = await UserModel.findById(userId);
  if (!user) throw new Error("User not found");
  const trainer = await resolveWorkoutTrainer(user, workout.trainerId);
  if (!trainer) throw new Error("Trainer not found");

  const memory = user.getMemoryForTrainer(
    (trainer._id as Types.ObjectId).toString(),
  );

  return { workout, user, trainer, memory };
};

const buildPreferenceSnapshot = ({
  workout,
  user,
  memory,
}: GenerationContext): IWorkoutPreferenceSnapshot => {
  const stored = (workout.workoutPreferences || {}) as Partial<IWorkoutPreferenceSnapshot>;
  const memoryLimitations = memory?.profileMemory?.limitations;
  const limitations = Array.isArray(memoryLimitations)
    ? cleanStrings(memoryLimitations)
    : nonEmptyString(memoryLimitations)
      ? [nonEmptyString(memoryLimitations)]
      : [];

  return {
    goal: cleanStrings(workout.goal),
    focusArea: cleanStrings(workout.focusArea),
    workout_environment: cleanStrings(workout.workout_environment),
    equipment_availablity: cleanStrings(workout.equipment_availablity),
    workout_intensity: cleanStrings(workout.workout_intensity),
    duration: Math.min(90, Math.max(20, Number(workout.duration) || 30)),
    daysPerWeek: resolveDaysPerWeek(stored.daysPerWeek),
    experienceLevel:
      nonEmptyString(stored.experienceLevel) ||
      nonEmptyString(memory?.profileMemory?.experienceLevel) ||
      nonEmptyString(user.fitnessLevel, "beginner"),
    cardioPreference: nonEmptyString(stored.cardioPreference, "balanced"),
    trainingStyles: normalizeTrainingStyles(
      stored.trainingStyles ?? stored.trainingStyle,
    ),
    preferredExercises: cleanStrings(stored.preferredExercises),
    excludedExercises: cleanStrings(stored.excludedExercises),
    limitations: cleanStrings(stored.limitations).length
      ? cleanStrings(stored.limitations)
      : limitations,
    injuries: cleanStrings(stored.injuries).length
      ? cleanStrings(stored.injuries)
      : cleanStrings(user.injuries),
  };
};

const splitPatterns: Record<number, Array<{ name: string; schedule: string[] }>> = {
  2: [
    { name: "Full Body A / B", schedule: ["Full Body A", "Full Body B"] },
    { name: "Upper / Lower", schedule: ["Upper Body", "Lower Body"] },
    {
      name: "Strength + Conditioning",
      schedule: ["Total-Body Strength", "Strength + Conditioning"],
    },
    {
      name: "Full Body + Focus",
      schedule: ["Full Body Strength", "Full Body Conditioning"],
    },
  ],
  3: [
    {
      name: "Three-Day Full Body",
      schedule: ["Full Body A", "Full Body B", "Full Body C"],
    },
    {
      name: "Upper / Lower / Full Body",
      schedule: ["Upper Body", "Lower Body", "Full Body"],
    },
    {
      name: "Push / Pull / Legs",
      schedule: ["Push", "Pull", "Legs"],
    },
    {
      name: "Upper / Lower / Conditioning",
      schedule: ["Upper Body", "Lower Body", "Conditioning"],
    },
  ],
  4: [
    {
      name: "Upper / Lower Repeat",
      schedule: ["Upper A", "Lower A", "Upper B", "Lower B"],
    },
    {
      name: "Push / Pull / Legs / Full Body",
      schedule: ["Push", "Pull", "Legs", "Full Body"],
    },
    {
      name: "Strength + Hypertrophy",
      schedule: [
        "Upper Strength",
        "Lower Strength",
        "Upper Hypertrophy",
        "Lower Hypertrophy",
      ],
    },
    {
      name: "Upper / Lower / Full Body / Conditioning",
      schedule: ["Upper Body", "Lower Body", "Full Body", "Conditioning"],
    },
  ],
  5: [
    {
      name: "Push / Pull / Legs / Upper / Lower",
      schedule: ["Push", "Pull", "Legs", "Upper Body", "Lower Body"],
    },
    {
      name: "Upper / Lower / Push / Pull / Legs",
      schedule: ["Upper Body", "Lower Body", "Push", "Pull", "Legs"],
    },
    {
      name: "Balanced Bodybuilding",
      schedule: ["Chest + Back", "Legs", "Shoulders + Arms", "Upper", "Lower"],
    },
    {
      name: "Upper / Lower / Full Body / Push / Pull",
      schedule: ["Upper Body", "Lower Body", "Full Body", "Push", "Pull"],
    },
  ],
  6: [
    {
      name: "Push / Pull / Legs Repeat",
      schedule: ["Push A", "Pull A", "Legs A", "Push B", "Pull B", "Legs B"],
    },
    {
      name: "Upper / Lower Repeat",
      schedule: ["Upper A", "Lower A", "Upper B", "Lower B", "Upper C", "Lower C"],
    },
    {
      name: "Strength + Performance",
      schedule: [
        "Upper Strength",
        "Lower Strength",
        "Push Hypertrophy",
        "Pull Hypertrophy",
        "Legs Hypertrophy",
        "Conditioning + Core",
      ],
    },
    {
      name: "Upper / Lower / Push / Pull / Legs / Core",
      schedule: ["Upper Body", "Lower Body", "Push", "Pull", "Legs", "Core"],
    },
  ],
};

const splitSignature = (
  options: Array<{ weeklySchedule?: unknown }>,
): string =>
  options
    .map((option) =>
      cleanStrings(option.weeklySchedule).map(normalizedToken).join(","),
    )
    .sort()
    .join("|");

const getRecentSplitSignatures = async (
  userId: string,
  workoutId: string,
): Promise<string[]> => {
  const recentWorkouts = await WorkoutModel.find({
    userId,
    _id: { $ne: workoutId },
    "splitOptions.2": { $exists: true },
  })
    .sort({ updatedAt: -1, createdAt: -1 })
    .limit(1)
    .select({ splitOptions: 1 })
    .lean();

  return recentWorkouts
    .map((workout: any) => splitSignature(workout.splitOptions || []))
    .filter(Boolean);
};

const buildFallbackSplits = (
  preferences: IWorkoutPreferenceSnapshot,
  blockedSignatures: string[] = [],
): IWorkoutSplitOption[] => {
  const days = resolveDaysPerWeek(preferences.daysPerWeek);
  const styles = preferences.trainingStyles || [];
  if (styles.length) {
    const patterns = buildStyleSchedules(styles, days);
    const previous = splitSignature(
      patterns.map(({ schedule }) => ({ weeklySchedule: schedule })),
    );
    if (blockedSignatures.includes(previous)) {
      // Rotate whole days so every requested style remains represented.
      // Alternate emphasis even when only one style was selected.
      const emphasis = ["Technique", "Practice", "Consistency"];
      for (const [index, pattern] of patterns.entries()) {
        const rotated = [...pattern.schedule.slice(1), pattern.schedule[0]];
        pattern.schedule = rotated.map((title, day) =>
          title.replace(/ — [^—]+$/, ` — ${emphasis[(index + day) % 3]} ${day + 1}`),
        );
        pattern.name = pattern.name.split(" — ")[0] + " — " + emphasis[index] + " first";
      }
    }
    return patterns.map((pattern, index) => ({
      id: `split_${index + 1}`,
      name: pattern.name,
      weeklySchedule: pattern.schedule,
      primaryGoal: preferences.goal.join(", ") || "general fitness",
      recommendedFor: `${pattern.name} with exact style coverage`,
      reason: `Covers ${styles.join(", ")} across ${days} training days.`,
      estimatedSessionMinutes: preferences.duration,
      difficulty: preferences.experienceLevel || "beginner",
      recoveryRequirement: days >= 5 ? "Prioritize sleep and at least one full rest day." : "Separate demanding sessions with recovery.",
      daysPerWeek: days,
    }));
  }
  const goal = preferences.goal.join(", ") || "general fitness";
  const difficulty = preferences.experienceLevel || "beginner";
  const patterns = splitPatterns[days] || splitPatterns[3];
  const blocked = new Set(blockedSignatures);
  const candidateSets = [
    patterns.slice(0, 3),
    patterns.slice(1, 4),
    [...patterns.slice(0, 2), patterns[3]],
  ].filter((candidate) => candidate.length === 3);
  const selectedPatterns =
    candidateSets.find((candidate) => {
      const signature = splitSignature(
        candidate.map((pattern) => ({ weeklySchedule: pattern.schedule })),
      );
      return !blocked.has(signature);
    }) || candidateSets[0];

  return selectedPatterns.map((pattern, index) => ({
    id: `split_${index + 1}`,
    name: pattern.name,
    weeklySchedule: pattern.schedule,
    primaryGoal: goal,
    recommendedFor:
      index === 0
        ? `${goal} with balanced weekly frequency`
        : index === 1
          ? `${goal} with varied training emphasis`
          : `${goal} with additional specialization`,
    reason: `${pattern.name} fits ${days} available training days, the selected ${preferences.duration}-minute session length, and a ${difficulty} training level while leaving room for recovery.`,
    estimatedSessionMinutes: preferences.duration,
    difficulty,
    recoveryRequirement:
      days >= 5
        ? "High: prioritize sleep and at least one full rest day."
        : "Moderate: separate demanding sessions with rest or light activity.",
    daysPerWeek: days,
  }));
};

const validateSplitOptions = (
  raw: any,
  preferences: IWorkoutPreferenceSnapshot,
  blockedSignatures: string[] = [],
): IWorkoutSplitOption[] => {
  const options = Array.isArray(raw?.splitOptions) ? raw.splitOptions : [];
  const days = resolveDaysPerWeek(preferences.daysPerWeek);
  if (options.length < 3) {
    throw new Error("Workout split response must contain three options");
  }

  const normalized = options.slice(0, 3).map((option: any, index: number) => {
    const schedule = cleanStrings(option.weeklySchedule);
    if (schedule.length !== days) {
      throw new Error(`Split option ${index + 1} does not match ${days} days`);
    }
    requireStyleCoverage(
      schedule.map((name) => ({ name })),
      preferences.trainingStyles || [],
    );

    const name = nonEmptyString(option.name);
    const reason = nonEmptyString(option.reason);
    if (!name || !reason) {
      throw new Error(`Split option ${index + 1} is incomplete`);
    }

    return {
      id: `split_${index + 1}`,
      name,
      weeklySchedule: schedule,
      primaryGoal: nonEmptyString(
        option.primaryGoal,
        preferences.goal.join(", "),
      ),
      recommendedFor: nonEmptyString(option.recommendedFor, reason),
      reason,
      estimatedSessionMinutes: preferences.duration,
      difficulty: nonEmptyString(
        option.difficulty,
        preferences.experienceLevel || "beginner",
      ),
      recoveryRequirement: nonEmptyString(
        option.recoveryRequirement,
        "Use at least one full recovery day each week.",
      ),
      daysPerWeek: days,
    };
  });

  if (
    new Set(
      normalized.map((option: IWorkoutSplitOption) => option.name.toLowerCase()),
    ).size !== 3 ||
    new Set(
      normalized.map((option: IWorkoutSplitOption) => splitSignature([option])),
    ).size !== 3
  ) {
    throw new Error("Workout split options are not materially different");
  }

  if (blockedSignatures.includes(splitSignature(normalized))) {
    throw new Error("Workout split options repeat the user's most recent split set");
  }

  return normalized;
};

const primaryWorkoutProvider = () =>
  managedGrokEnabled() || process.env.XAI_API_KEY?.trim() ? "grok" : "claude";

const callStructuredWorkoutAI = async <T>({
  workoutId,
  stage,
  systemPrompt,
  userMessage,
  maxTokens,
  validate,
  fallback,
}: {
  workoutId: string;
  stage: "splits" | "program";
  systemPrompt: string;
  userMessage: string;
  maxTokens: number;
  validate: (_raw: any) => T;
  fallback: () => T;
}): Promise<{ value: T; provider: "grok" | "openai" | "claude" | "library" }> => {
  if (process.env.WORKOUT_GENERATION_MODE !== "ai") {
    return { value: fallback(), provider: "library" };
  }
  const totalStartedAt = Date.now();
  type Provider = "grok" | "claude" | "openai";
  type Attempt =
    | { ok: true; value: T; provider: Provider }
    | { ok: false; reason: string; provider: Provider };

  const attemptProvider = async (
    provider: Provider,
    timeoutMs: number,
  ): Promise<Attempt> => {
    const providerStartedAt = Date.now();
    logWorkoutEvent("WORKOUT_PROVIDER_STARTED", workoutId, {
      stage,
      provider,
      timeoutMs,
    });

    try {
      const call = { grok: callGrokWorkoutPlan, claude: callAI, openai: callOpenAIWorkoutPlan }[provider];
      const response = await call({ systemPrompt, userMessage, maxTokens, timeoutMs });
      const providerDurationMs = Date.now() - providerStartedAt;
      const validationStartedAt = Date.now();
      const value = validate(parseAIJsonResponse(response));
      const validationDurationMs = Date.now() - validationStartedAt;

      logWorkoutEvent("WORKOUT_PROVIDER_SUCCEEDED", workoutId, {
        stage,
        provider,
        providerDurationMs,
        validationDurationMs,
        totalDurationMs: Date.now() - totalStartedAt,
        fallbackUsed: provider !== primaryWorkoutProvider(),
        finalFallbackUsed: false,
      });
      return { ok: true, value, provider };
    } catch (error) {
      const reason = summarizeAIProviderFailure(error);
      logWorkoutEvent("WORKOUT_PROVIDER_FAILED", workoutId, {
        stage,
        provider,
        providerDurationMs: Date.now() - providerStartedAt,
        totalDurationMs: Date.now() - totalStartedAt,
        reason,
      });
      return { ok: false, reason, provider };
    }
  };

  const timeouts = WORKOUT_PROVIDER_TIMEOUTS_MS[stage];
  // Share the existing deadline so a third provider cannot extend the lease.
  const deadline = totalStartedAt + timeouts.claude + timeouts.openai;
  const providers: Provider[] = primaryWorkoutProvider() === "grok"
    ? ["grok", "claude", "openai"] : ["claude", "openai"];
  const reasons: Partial<Record<Provider, string>> = {};
  for (const [index, provider] of providers.entries()) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const budget = provider === "openai" ? timeouts.openai
      : provider === "claude" && index > 0
        ? Math.max(0, remaining - timeouts.openai) : timeouts.claude;
    if (budget < 1000) continue;
    const attempt = await attemptProvider(provider, Math.min(remaining, budget));
    if (attempt.ok) return { value: attempt.value, provider };
    reasons[provider] = attempt.reason;
    logWorkoutEvent("WORKOUT_PROVIDER_FALLBACK", workoutId, {
      stage,
      fromProvider: provider,
      toProvider: providers[index + 1] ?? "library",
      fallbackReason: attempt.reason,
    });
  }
  const libraryStartedAt = Date.now();
  const value = fallback();
  logWorkoutEvent("WORKOUT_LIBRARY_FALLBACK_SUCCEEDED", workoutId, {
    stage,
    provider: "library",
    providerDurationMs: Date.now() - libraryStartedAt,
    validationDurationMs: 0,
    totalDurationMs: Date.now() - totalStartedAt,
    fallbackUsed: true,
    finalFallbackUsed: true,
    fallbackReason: reasons,
  });
  return { value, provider: "library" };
};

const buildSplitPrompt = (
  preferences: IWorkoutPreferenceSnapshot,
  trainer: any,
  blockedSignatures: string[] = [],
): { systemPrompt: string; userMessage: string } => ({
  systemPrompt: `
You are the workout programming engine for P2P FitTech AI, working with coach ${trainer.name}.
Return one valid JSON object only. Never use markdown or explanatory text.
Create exactly three materially different, physiologically rational split options.
Every option must use exactly the requested number of training days.
Account for ALL selected trainingStyles, goal, experience, focus, equipment, environment, intensity, duration, injuries, limitations, and recovery. A boxing selection requires boxing practice, yoga requires yoga, and mixed selections must each appear in the weekly schedule.
Do not create the exercise program yet.
`.trim(),
  userMessage: `
WORKOUT PREFERENCES:
${JSON.stringify(preferences)}

RECENT SPLIT SETS TO AVOID:
${JSON.stringify(blockedSignatures)}
Do not return a split set with the same weekly schedule signature as any set above.

Return exactly:
{
  "splitOptions": [
    {
      "name": "Split name",
      "weeklySchedule": ["Day title"],
      "primaryGoal": "Primary objective",
      "recommendedFor": "Who this option best serves",
      "reason": "Why it fits these exact selections and recovery needs",
      "estimatedSessionMinutes": ${preferences.duration},
      "difficulty": "${preferences.experienceLevel}",
      "recoveryRequirement": "Specific recovery requirement",
      "daysPerWeek": ${preferences.daysPerWeek}
    }
  ]
}
`.trim(),
});

const platformLibraryObjectId = (scope: string, value: string) =>
  new Types.ObjectId(
    createHash("sha256")
      .update(`${scope}:${value}`)
      .digest("hex")
      .slice(0, 24),
  );

const loadPlatformApprovedLibrary = (): LibraryExercise[] =>
  WORKOUT_LIBRARY_DATA.map((exercise) => ({
    _id: platformLibraryObjectId("p2p-library-v1", exercise.id),
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    equipment: exercise.equipment,
    trainingStyles: exercise.trainingStyles,
    timed: exercise.timed,
    difficulty: "beginner",
    sets: 2,
    reps: exercise.timed ? "30 seconds" : "8-12",
    restTime: "45s",
    rpe: "5-6",
    tags: exercise.trainingStyles,
    steps: exercise.instructions.map((instruction, index) => ({ order: index + 1, instruction })),
    substitutions: {},
    blockId: platformLibraryObjectId("p2p-library-v1-block", exercise.muscleGroup),
    blockName: "Personalized exercise library",
  }));

const loadApprovedLibrary = async (
  trainerId: Types.ObjectId,
  allowPlatformFallback = false,
) => {
  const approvedBlocks = await ExerciseBlockModel.find({
    trainerId,
    isApproved: true,
  }).lean();

  const blocks = await Promise.all(
    approvedBlocks.map(async (block: any) => {
      const exercises = await ExerciseModel.find({
        blockId: block._id,
        isApproved: true,
      }).lean();
      const withSteps = await Promise.all(
        exercises.map(async (exercise: any) => ({
          ...exercise,
          steps: await ExerciseStepModel.find({ exerciseId: exercise._id })
            .sort({ order: 1 })
            .lean(),
          blockId: block._id,
          blockName: block.name,
        })),
      );
      return { ...block, exercises: withSteps };
    }),
  );

  let exercises: LibraryExercise[] = blocks.flatMap((block: any) =>
    block.exercises.map((exercise: any) => ({
      ...exercise,
      blockId: block._id,
      blockName: block.name,
    })),
  );

  // Older built-in trainer seeds created approved exercises with a valid
  // blockId but did not persist the parent ExerciseBlock document. Preserve
  // exercise-level approval while excluding exercises from an explicitly
  // unapproved parent block.
  if (!exercises.length) {
    const [trainerBlocks, directlyApproved] = await Promise.all([
      ExerciseBlockModel.find({ trainerId }).lean(),
      ExerciseModel.find({ trainerId, isApproved: true }).lean(),
    ]);
    const blockById = new Map(
      trainerBlocks.map((block: any) => [String(block._id), block]),
    );
    const eligibleDirect = directlyApproved.filter((exercise: any) => {
      const parent = blockById.get(String(exercise.blockId));
      return !parent || parent.isApproved === true;
    });

    exercises = await Promise.all(
      eligibleDirect.map(async (exercise: any) => ({
        ...exercise,
        steps: await ExerciseStepModel.find({ exerciseId: exercise._id })
          .sort({ order: 1 })
          .lean(),
        blockName:
          blockById.get(String(exercise.blockId))?.name || "Approved Exercises",
      })),
    );

    if (exercises.length) {
      console.info("[Workout Library Compatibility]", {
        trainerId: String(trainerId),
        approvedExercisesLoaded: exercises.length,
        source: "exercise_level_approval",
      });
    }
  }

  const bundled = loadPlatformApprovedLibrary();
  const knownNames = new Set(exercises.map((exercise) => normalizedToken(exercise.name)));
  const supplemented = bundled.filter((exercise) => !knownNames.has(normalizedToken(exercise.name)));
  if (!exercises.length && !allowPlatformFallback) {
    console.info("[Workout Library Compatibility]", {
      trainerId: String(trainerId),
      source: "bundled_personalized_library",
      approvedExercisesLoaded: bundled.length,
    });
  }
  return [...exercises, ...supplemented];
};

type AutomatedSafetyPolicy = {
  forbiddenExerciseTokens: string[];
};

const automatedLimitationRules: Array<{
  matches: (value: string) => boolean;
  forbiddenExerciseTokens: string[];
}> = [
  {
    matches: (value) =>
      /\b(no|avoid|without)\b.*\b(jump|jumping|plyometric|high impact)\b/.test(
        value,
      ) || /\blow impact\b/.test(value),
    forbiddenExerciseTokens: [
      "jump",
      "burpee",
      "plyometric",
      "skipping",
      "jump_rope",
      "box_jump",
    ],
  },
  {
    matches: (value) =>
      /\b(no|avoid|without)\b.*\b(run|running|sprint|sprinting)\b/.test(value),
    forbiddenExerciseTokens: ["running", "sprint", "treadmill_run"],
  },
  {
    matches: (value) =>
      /\b(no|avoid|without)\b.*\b(overhead|over head)\b/.test(value),
    forbiddenExerciseTokens: [
      "overhead",
      "military_press",
      "shoulder_press",
      "push_press",
      "arnold_press",
    ],
  },
];

const resolveAutomatedSafetyPolicy = (
  preferences: IWorkoutPreferenceSnapshot,
): AutomatedSafetyPolicy => {
  const injuries = cleanSafetyStrings(preferences.injuries);
  if (injuries.length > 0) {
    throw new Error(
      "This workout requires trainer review because an injury is on file.",
    );
  }

  const forbiddenExerciseTokens = new Set<string>();
  for (const limitation of cleanSafetyStrings(preferences.limitations)) {
    const normalizedLimitation = limitation.toLowerCase();
    const matchingRules = automatedLimitationRules.filter((rule) =>
      rule.matches(normalizedLimitation),
    );
    if (matchingRules.length === 0) {
      throw new Error(
        "This workout requires trainer review because a limitation cannot be safely automated.",
      );
    }
    matchingRules.forEach((rule) =>
      rule.forbiddenExerciseTokens.forEach((token) =>
        forbiddenExerciseTokens.add(token),
      ),
    );
  }

  return { forbiddenExerciseTokens: [...forbiddenExerciseTokens] };
};

const filterLibraryForPreferences = (
  exercises: LibraryExercise[],
  preferences: IWorkoutPreferenceSnapshot,
): LibraryExercise[] => {
  const safetyPolicy = resolveAutomatedSafetyPolicy(preferences);
  if (preferences.trainingStyles?.includes("rehabilitation")) {
    throw new Error("Rehabilitation requires an individually reviewed program; automatic generation is unavailable.");
  }
  const excluded = new Set(
    (preferences.excludedExercises || []).map((name) => normalizedToken(name)),
  );
  const styles = preferences.trainingStyles || [];
  const allowed = exercises.filter((exercise) => {
    if (styles.length && !styles.some((style) => exerciseMatchesStyle(exercise, style))) {
      return false;
    }
    if (excluded.has(normalizedToken(exercise.name))) return false;
    const searchableExercise = [
      exercise.name,
      exercise.muscleGroup,
      ...(exercise.tags || []),
    ]
      .map(normalizedToken)
      .join("_");
    if (
      safetyPolicy.forbiddenExerciseTokens.some((token) =>
        searchableExercise.includes(token),
      )
    ) {
      return false;
    }
    return equipmentAvailable(exercise.equipment, preferences.equipment_availablity);
  });

  requireStyleCoverage(allowed, styles);
  if (allowed.length < 2) {
    throw new Error(
      "Trainer library does not contain enough approved exercises for the selected equipment.",
    );
  }
  return allowed;
};

const defaultWarmUp = (): ISessionStep[] => [
  { order: 1, instruction: "Easy movement to raise body temperature", duration: "3 minutes" },
  { order: 2, instruction: "Dynamic mobility for today's primary joints", duration: "2 minutes" },
  { order: 3, instruction: "Light rehearsal sets for the first exercise", duration: "2 minutes" },
];

const defaultCoolDown = (): ISessionStep[] => [
  { order: 1, instruction: "Easy walking and controlled breathing", duration: "2 minutes" },
  { order: 2, instruction: "Gentle mobility for the trained muscles", duration: "3 minutes" },
];

const snapshotExercise = (
  raw: any,
  source: LibraryExercise,
  order: number,
): IPlannedExercise => ({
  exerciseId: new Types.ObjectId(String(source._id)),
  blockId: new Types.ObjectId(String(source.blockId)),
  blockName: source.blockName,
  exerciseName: source.name,
  muscleGroup: source.muscleGroup,
  sets: Math.min(6, Math.max(1, Math.round(Number(raw.sets) || source.sets || 3))),
  reps: nonEmptyString(raw.reps, source.reps || "8-12"),
  restTime: nonEmptyString(raw.restTime, source.restTime || "60s"),
  rpe: nonEmptyString(raw.rpe, source.rpe || "7-8"),
  steps: source.steps || [],
  substitutions: source.substitutions || {},
  order,
  isCompleted: false,
});

const validateSessionSteps = (raw: any, label: string): ISessionStep[] => {
  if (!Array.isArray(raw) || raw.length < 2) {
    throw new Error(`${label} must contain at least two steps`);
  }
  return raw.slice(0, 4).map((step: any, index: number) => {
    const instruction = nonEmptyString(step.instruction);
    const duration = nonEmptyString(step.duration);
    if (!instruction || !duration) throw new Error(`${label} step is incomplete`);
    return { order: index + 1, instruction, duration };
  });
};

const validateWorkoutProgram = (
  raw: any,
  preferences: IWorkoutPreferenceSnapshot,
  split: IWorkoutSplitOption,
  library: LibraryExercise[],
): IWorkoutProgram => {
  const workouts = Array.isArray(raw?.workouts) ? raw.workouts : [];
  if (workouts.length !== split.daysPerWeek) {
    throw new Error("Program does not contain the selected number of workout days");
  }

  const byId = new Map(library.map((exercise) => [String(exercise._id), exercise]));
  const byName = new Map(
    library.map((exercise) => [exercise.name.toLowerCase(), exercise]),
  );
  const excluded = new Set(
    (preferences.excludedExercises || []).map((name) => name.toLowerCase()),
  );
  const usedSources: LibraryExercise[] = [];

  const normalizedWorkouts = workouts.map((day: any, dayIndex: number) => {
    const rawExercises = Array.isArray(day.exercises) ? day.exercises : [];
    if (rawExercises.length < 2 || rawExercises.length > 8) {
      throw new Error(`Workout day ${dayIndex + 1} has an unrealistic exercise count`);
    }

    const seen = new Set<string>();
    const exercises = rawExercises.map((exercise: any, index: number) => {
      const source =
        byId.get(String(exercise.exerciseId || "")) ||
        byName.get(nonEmptyString(exercise.exerciseName).toLowerCase());
      if (!source) {
        throw new Error(`Workout day ${dayIndex + 1} contains an unapproved exercise`);
      }
      if (excluded.has(source.name.toLowerCase())) {
        throw new Error(`Workout day ${dayIndex + 1} contains an excluded exercise`);
      }
      usedSources.push(source);
      const key = String(source._id);
      if (seen.has(key)) {
        throw new Error(`Workout day ${dayIndex + 1} contains a duplicate exercise`);
      }
      seen.add(key);
      if (!nonEmptyString(exercise.reps) || !nonEmptyString(exercise.restTime)) {
        throw new Error(`Workout day ${dayIndex + 1} has an incomplete prescription`);
      }
      return snapshotExercise(exercise, source, index + 1);
    });

    return {
      day: dayIndex + 1,
      title: split.weeklySchedule[dayIndex],
      muscleGroups: cleanStrings(day.muscleGroups),
      warmUp: validateSessionSteps(day.warmUp, "Warm-up"),
      exercises,
      coolDown: validateSessionSteps(day.coolDown, "Cool-down"),
      estimatedDurationMinutes: preferences.duration,
      cardioGuidance: nonEmptyString(day.cardioGuidance),
    };
  });

  const progressionMethod = nonEmptyString(raw?.progression?.method);
  const progressionGuidance = nonEmptyString(raw?.progression?.guidance);
  const recoveryGuidance = nonEmptyString(raw?.recovery?.guidance);
  const cardioGuidance = nonEmptyString(raw?.cardio?.guidance);
  if (
    !progressionMethod ||
    !progressionGuidance ||
    !recoveryGuidance ||
    !cardioGuidance
  ) {
    throw new Error("Program is missing progression, recovery, or cardio guidance");
  }

  requireStyleCoverage(usedSources, preferences.trainingStyles || []);
  return {
    name: nonEmptyString(raw.name, split.name),
    goal: preferences.goal.join(", ") || "general fitness",
    experienceLevel: preferences.experienceLevel || "beginner",
    daysPerWeek: split.daysPerWeek,
    estimatedSessionMinutes: preferences.duration,
    weeklySchedule: split.weeklySchedule,
    workouts: normalizedWorkouts,
    progression: {
      method: progressionMethod,
      guidance: progressionGuidance,
    },
    recovery: {
      guidance: recoveryGuidance,
      restDays: cleanStrings(raw?.recovery?.restDays),
    },
    cardio: {
      guidance: cardioGuidance,
      frequency: nonEmptyString(raw?.cardio?.frequency),
    },
    generatedAt: new Date(),
  };
};

const selectFallbackDay = (
  rankedLibrary: LibraryExercise[],
  styles: string[],
  split: IWorkoutSplitOption,
  day: number,
  count: number,
) => {
  const variant = Math.max(0, ["split_1", "split_2", "split_3"].indexOf(split.id));
  const offset = variant + (split.name.endsWith(" first") ? 1 : 0);
  if (styles.length) {
    return selectStyleDayExercises(
      rankedLibrary, styles, split.weeklySchedule[day], day + offset, count,
    );
  }
  if (!rankedLibrary.length) return [];
  const start = (day * count + offset) % rankedLibrary.length;
  return [...rankedLibrary.slice(start), ...rankedLibrary.slice(0, start)].slice(0, count);
};

const buildFallbackProgram = (
  preferences: IWorkoutPreferenceSnapshot,
  split: IWorkoutSplitOption,
  library: LibraryExercise[],
): IWorkoutProgram => {
  resolveAutomatedSafetyPolicy(preferences);
  if (preferences.trainingStyles?.includes("rehabilitation")) {
    throw new Error("Rehabilitation requires an individually reviewed program; automatic fallback is unavailable.");
  }

  const focus = new Set(preferences.focusArea.map(normalizedToken));
  const rankedLibrary = [...library].sort((left, right) => {
    const score = (exercise: LibraryExercise) => {
      const muscle = normalizedToken(exercise.muscleGroup);
      const tags = (exercise.tags || []).map(normalizedToken);
      let value = focus.has(muscle) ? 4 : 0;
      if (preferences.preferredExercises?.some((name) => normalizedToken(name) === normalizedToken(exercise.name))) value += 8;
      if (focus.has("full_body")) value += 1;
      if (tags.some((tag) => focus.has(tag))) value += 2;
      return value;
    };
    return score(right) - score(left);
  });
  const exercisesPerDay = preferences.duration <= 30 ? 3 : preferences.duration <= 50 ? 4 : 5;
  const workouts = split.weeklySchedule.map((title, dayIndex) => {
    const selected = selectFallbackDay(
      rankedLibrary, preferences.trainingStyles || [], split, dayIndex, exercisesPerDay,
    );
    const beginner = preferences.experienceLevel === "beginner";
    const light = preferences.workout_intensity.some((value) => normalizedToken(value).includes("light"));
    const strength = preferences.goal.some((value) => normalizedToken(value).includes("strength"));
    const endurance = preferences.goal.some((value) => normalizedToken(value).includes("endurance"));
    const rest = light ? 60 : strength ? 90 : 45;
    const repCount = strength ? 8 : endurance ? 12 : 10;
    const planned = selected.map((exercise, index) => snapshotExercise({
      sets: light ? 2 : beginner ? 3 : 4,
      reps: exercise.timed || /seconds|minutes|\bs\b/i.test(exercise.reps || "")
        ? (exercise.reps || "30 seconds")
        : String(repCount),
      restTime: `${rest}s`,
      rpe: light ? "4-5" : beginner ? "5-6" : "6-7",
    }, exercise, index + 1));
    return {
      day: dayIndex + 1,
      title,
      muscleGroups: [title],
      warmUp: defaultWarmUp(),
        exercises: planned,
      coolDown: defaultCoolDown(),
      estimatedDurationMinutes: preferences.duration,
        cardioGuidance:
        preferences.cardioPreference === "none"
            ? "No additional cardio requested."
            : "Keep additional cardio easy enough to recover for the next session.",
    };
  });

  return {
    name: split.name,
    goal: preferences.goal.join(", ") || "general fitness",
    experienceLevel: preferences.experienceLevel || "beginner",
    daysPerWeek: split.daysPerWeek,
    estimatedSessionMinutes: preferences.duration,
    weeklySchedule: split.weeklySchedule,
    workouts,
    progression: {
      method: "Double progression",
      guidance:
        "When every set reaches the top of the prescribed rep range with good form and the target RPE, increase resistance slightly and restart at the lower end.",
    },
    recovery: {
      guidance:
        "Keep at least one full rest day each week, prioritize sleep, and reduce load or volume if pain or unusual fatigue appears.",
      restDays: ["Place rest days between the most demanding sessions when possible."],
    },
    cardio: {
      guidance:
        "Use low-to-moderate cardio that does not interfere with strength recovery.",
      frequency:
        preferences.cardioPreference === "none"
          ? "None"
          : "1-3 short sessions per week as recovery allows.",
    },
    generatedAt: new Date(),
  };
};

const buildProgramPrompt = (
  preferences: IWorkoutPreferenceSnapshot,
  split: IWorkoutSplitOption,
  trainer: any,
  memory: any,
  library: LibraryExercise[],
): { systemPrompt: string; userMessage: string } => {
  const compactLibrary = library.map((exercise) => ({
    exerciseId: String(exercise._id),
    exerciseName: exercise.name,
    blockId: String(exercise.blockId),
    blockName: exercise.blockName,
    muscleGroup: exercise.muscleGroup,
    difficulty: exercise.difficulty,
    equipment: exercise.equipment,
    defaultSets: exercise.sets,
    defaultReps: exercise.reps,
    defaultRestTime: exercise.restTime,
    tags: exercise.tags || [],
  }));

  return {
    systemPrompt: `
You are the production workout programming engine for P2P FitTech AI, working with coach ${trainer.name}.
Return one valid JSON object only, with no markdown or extra text.
Build the complete weekly program for the exact selected split. Represent EVERY selected trainingStyles value with matching approved exercises across the week. Do not substitute generic strength exercises for another discipline.
Select only exercises from the supplied approved library and copy their exact IDs and names.
Respect all selected equipment, duration, focus areas, experience, injuries, limitations, exclusions, intensity, and recovery constraints.
Order compound movements before accessory and isolation work unless there is a stated programming reason.
Use realistic volume, sets, reps, rest, RPE, warm-ups, cool-downs, recovery, cardio, and double-progression guidance.
Every training day must fit the requested session duration and contain 2-8 unique exercises.
Return exactly ${split.daysPerWeek} workouts, one per scheduled day, in schedule order. The template shows only one day.
Every day needs at least two distinct warmUp instructions and two distinct coolDown instructions, each with a duration.
Return compact minified JSON. Keep every instruction and guidance string to one short sentence.
`.trim(),
    userMessage: `
WORKOUT PREFERENCES:
${JSON.stringify(preferences)}

SELECTED SPLIT:
${JSON.stringify(split)}

RECENT CONTEXT:
${JSON.stringify({
  flags: memory?.rollingMemory?.flags || [],
  lastSessions: (memory?.rollingMemory?.last3Sessions || []).map((session: any) => ({
    workoutSummary: session.workoutSummary,
    adherence: session.adherence,
    painNotes: session.painNotes,
    flags: session.flags,
  })),
})}

APPROVED EXERCISE LIBRARY:
${JSON.stringify(compactLibrary)}

Return exactly:
{
  "name": "${split.name}",
  "weeklySchedule": ${JSON.stringify(split.weeklySchedule)},
  "workouts": [
    {
      "day": 1,
      "title": "Exact selected schedule title",
      "muscleGroups": ["Primary muscle"],
      "warmUp": [
        { "order": 1, "instruction": "Specific warm-up one", "duration": "3 minutes" },
        { "order": 2, "instruction": "Different warm-up two", "duration": "2 minutes" }
      ],
      "exercises": [
        {
          "exerciseId": "Exact library ID",
          "exerciseName": "Exact library name",
          "sets": 3,
          "reps": "8-12",
          "restTime": "90s",
          "rpe": "7-8",
          "order": 1
        }
      ],
      "coolDown": [
        { "order": 1, "instruction": "Specific cool-down one", "duration": "2 minutes" },
        { "order": 2, "instruction": "Different cool-down two", "duration": "2 minutes" }
      ],
      "estimatedDurationMinutes": ${preferences.duration},
      "cardioGuidance": "Optional day-specific guidance"
    }
  ],
  "progression": {
    "method": "Double progression",
    "guidance": "Specific progression rule"
  },
  "recovery": {
    "guidance": "Specific recovery guidance",
    "restDays": ["Placement guidance"]
  },
  "cardio": {
    "guidance": "Goal-appropriate cardio guidance",
    "frequency": "Weekly frequency"
  }
}
`.trim(),
  };
};

// Every error raised by these pure planner checks is a user-actionable refusal.
const asEligibility = <T>(check: () => T): T => {
  try {
    return check();
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) {
      throw new WorkoutEligibilityError(error.message);
    }
    throw error;
  }
};

/** Shared by splits and programs, so splits are only offered when they can be built. */
const loadEligibleLibrary = async (
  context: GenerationContext,
  preferences: IWorkoutPreferenceSnapshot,
): Promise<LibraryExercise[]> => {
  const approvedLibrary = await loadApprovedLibrary(
    context.trainer._id as Types.ObjectId,
    !context.user.subscribedTrainer &&
      (context.user.role === "trainer" || context.user.role === "admin"),
  );
  return asEligibility(() => {
    const eligible = filterLibraryForPreferences(approvedLibrary, preferences);
    // Dry run: also proves every training day can be filled without AI.
    buildFallbackProgram(preferences, buildFallbackSplits(preferences)[0], eligible);
    return eligible;
  });
};

export const generateWorkoutSplits = async (
  userId: string,
  workoutId: string,
  traceId?: string,
) => {
  const requestStartedAt = Date.now();
  let leaseId: string | null = null;
  logWorkoutEvent("WORKOUT_GENERATION_STARTED", workoutId, {
    stage: "splits",
    traceId,
  });
  try {
    const context = await getGenerationContext(userId, workoutId);
    const preferences = buildPreferenceSnapshot(context);

    if (context.workout.splitOptions?.length === 3) {
      logWorkoutEvent("WORKOUT_GENERATION_COMPLETED", workoutId, {
        stage: "splits",
        traceId,
        provider: "cached",
        totalDurationMs: Date.now() - requestStartedAt,
        fallbackUsed: false,
        finalFallbackUsed: false,
      });
      return {
        workoutId,
        userPreferences: preferences,
        splitOptions: context.workout.splitOptions,
      };
    }

    await loadEligibleLibrary(context, preferences);

    const recentSplitSignatures = await getRecentSplitSignatures(
      userId,
      workoutId,
    );
    leaseId = await claimGenerationLease(userId, workoutId, "splits");
    if (!leaseId) {
      logWorkoutEvent("WORKOUT_GENERATION_FOLLOWER_WAITING", workoutId, {
        stage: "splits",
      });
      const completed = await waitForGenerationResult(
        userId,
        workoutId,
        "splits",
      );
      return {
        workoutId,
        userPreferences: preferences,
        splitOptions: completed.splitOptions,
      };
    }

    const prompts = buildSplitPrompt(
      preferences,
      context.trainer,
      recentSplitSignatures,
    );
    const generated = await callStructuredWorkoutAI({
      workoutId,
      stage: "splits",
      ...prompts,
      maxTokens: 2600,
      validate: (raw) =>
        validateSplitOptions(raw, preferences, recentSplitSignatures),
      fallback: () => buildFallbackSplits(preferences, recentSplitSignatures),
    });

    context.workout.workoutPreferences = preferences;
    context.workout.splitOptions = generated.value;
    await context.workout.save();
    await releaseGenerationLease(userId, workoutId, "splits", leaseId);
    leaseId = null;
    logWorkoutEvent("WORKOUT_SPLITS_GENERATED", workoutId, {
      provider: generated.provider,
      count: generated.value.length,
    });
    logWorkoutEvent("WORKOUT_SAVED", workoutId, { stage: "splits" });
    logWorkoutEvent("WORKOUT_GENERATION_COMPLETED", workoutId, {
      stage: "splits",
      traceId,
      provider: generated.provider,
      totalDurationMs: Date.now() - requestStartedAt,
      fallbackUsed: generated.provider !== primaryWorkoutProvider(),
      finalFallbackUsed: generated.provider === "library",
    });

    return {
      workoutId,
      userPreferences: preferences,
      splitOptions: generated.value,
    };
  } catch (error) {
    if (leaseId) {
      await releaseGenerationLease(userId, workoutId, "splits", leaseId).catch(
        () => undefined,
      );
    }
    logWorkoutEvent("WORKOUT_GENERATION_FAILED", workoutId, {
      stage: "splits",
      traceId,
      reason: error instanceof Error ? error.message : "unknown",
      totalDurationMs: Date.now() - requestStartedAt,
    });
    throw error;
  }
};

export const generateSelectedWorkoutProgram = async (
  userId: string,
  workoutId: string,
  selectedSplitId: string,
  traceId?: string,
) => {
  const requestStartedAt = Date.now();
  let leaseId: string | null = null;
  logWorkoutEvent("WORKOUT_GENERATION_STARTED", workoutId, {
    stage: "program",
    traceId,
  });
  try {
    const context = await getGenerationContext(userId, workoutId);
    const preferences = buildPreferenceSnapshot(context);
    asEligibility(() => resolveAutomatedSafetyPolicy(preferences));
    const selectedSplit = (context.workout.splitOptions || []).find(
      (option) => option.id === selectedSplitId,
    );
    if (!selectedSplit) {
      throw new Error("Choose one of the generated workout split options");
    }
    logWorkoutEvent("WORKOUT_SPLIT_SELECTED", workoutId, {
      splitId: selectedSplit.id,
    });

    if (
      context.workout.weeklyProgram &&
      context.workout.selectedSplit?.id === selectedSplit.id
    ) {
      logWorkoutEvent("WORKOUT_GENERATION_COMPLETED", workoutId, {
        stage: "program",
        traceId,
        provider: "cached",
        totalDurationMs: Date.now() - requestStartedAt,
        fallbackUsed: false,
        finalFallbackUsed: false,
      });
      return {
        workoutId,
        selectedSplit,
        program: context.workout.weeklyProgram,
        aiPlan: context.workout.aiPlan,
      };
    }

    // Refuse before claiming a lease when the request cannot be built.
    const eligibleLibrary = await loadEligibleLibrary(context, preferences);

    leaseId = await claimGenerationLease(
      userId,
      workoutId,
      "program",
      selectedSplit.id,
    );
    if (!leaseId) {
      logWorkoutEvent("WORKOUT_GENERATION_FOLLOWER_WAITING", workoutId, {
        stage: "program",
      });
      const completed = await waitForGenerationResult(
        userId,
        workoutId,
        "program",
        selectedSplit.id,
      );
      return {
        workoutId,
        selectedSplit: completed.selectedSplit,
        program: completed.weeklyProgram,
        aiPlan: completed.aiPlan,
      };
    }

    const prompts = buildProgramPrompt(
      preferences,
      selectedSplit,
      context.trainer,
      context.memory,
      eligibleLibrary,
    );
    const generated = await callStructuredWorkoutAI({
      workoutId,
      stage: "program",
      ...prompts,
      maxTokens: 6500,
      validate: (raw) =>
        validateWorkoutProgram(raw, preferences, selectedSplit, eligibleLibrary),
      fallback: () =>
        buildFallbackProgram(preferences, selectedSplit, eligibleLibrary),
    });

    const program = attachWorkoutVideos(generated.value);
    const firstDay = program.workouts[0];
    const aiPlan: IAIGeneratedPlan = {
      coachNote: `${context.trainer.name} built this ${selectedSplit.daysPerWeek}-day ${selectedSplit.name} program around your selections.`,
      thisWeekFocus: preferences.focusArea.slice(0, 3),
      nutritionTip:
        "Hydrate consistently and spread protein across meals to support training and recovery.",
      warmUp: firstDay.warmUp,
      mainWork: firstDay.exercises,
      suggestedVideo: firstDay.suggestedVideo,
      accessories: [],
      finisher: [],
      coolDown: firstDay.coolDown,
      estimatedDurationMinutes: preferences.duration,
      cardioGuidance: firstDay.cardioGuidance || generated.value.cardio.guidance,
      checkInQuestion:
        "Did you complete today's session? What loads did you use and how hard was it (RPE 1-10)? Any pain or equipment issues?",
      generatedAt: new Date(),
      trainerPersona: context.trainer.name,
      trainerSpecialty: context.trainer.specialty,
      aiContextSnapshot: {
        userGoal: preferences.goal.join(", "),
        fitnessLevel: preferences.experienceLevel || "unknown",
        memoryFlags: context.memory?.rollingMemory?.flags || [],
        exerciseBlocksUsed: [
          ...new Set(firstDay.exercises.map((exercise) => exercise.blockName).filter(Boolean)),
        ] as string[],
      },
    };

    context.workout.workoutPreferences = preferences;
    context.workout.selectedSplit = selectedSplit;
    context.workout.weeklyProgram = program;
    context.workout.aiPlan = aiPlan;
    context.workout.status = "pending";
    await context.workout.save();
    await releaseGenerationLease(userId, workoutId, "program", leaseId);
    leaseId = null;

    logWorkoutEvent("WORKOUT_PROGRAM_GENERATED", workoutId, {
      provider: generated.provider,
      days: generated.value.workouts.length,
    });
    logWorkoutEvent("WORKOUT_SAVED", workoutId, { stage: "program" });
    logWorkoutEvent("WORKOUT_GENERATION_COMPLETED", workoutId, {
      stage: "program",
      traceId,
      provider: generated.provider,
      totalDurationMs: Date.now() - requestStartedAt,
      fallbackUsed: generated.provider !== primaryWorkoutProvider(),
      finalFallbackUsed: generated.provider === "library",
    });

    return {
      workoutId,
      selectedSplit,
      program,
      aiPlan,
    };
  } catch (error) {
    if (leaseId) {
      await releaseGenerationLease(userId, workoutId, "program", leaseId).catch(
        () => undefined,
      );
    }
    logWorkoutEvent("WORKOUT_GENERATION_FAILED", workoutId, {
      stage: "program",
      traceId,
      reason: error instanceof Error ? error.message : "unknown",
      totalDurationMs: Date.now() - requestStartedAt,
    });
    throw error;
  }
};

// Focused planner tests use these pure helpers; generation endpoints remain the
// only production entry points.
export {
  validateSplitOptions,
  splitSignature,
  buildFallbackSplits,
  buildFallbackProgram,
  callStructuredWorkoutAI,
  filterLibraryForPreferences,
  loadPlatformApprovedLibrary,
};