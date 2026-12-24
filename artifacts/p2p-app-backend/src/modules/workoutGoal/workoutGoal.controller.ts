import { Request, Response } from "express";
import { randomUUID } from "crypto";
import {
  completeExerciseService,
  completeSessionService,
  createWorkoutPreferences,
  deleteWorkoutService,
  getTodaysWorkoutService,
  getTodaysWorkoutOverviewService,
  getMonthlyProgressionService,
  getUserWorkoutsService,
  getWorkoutByIdService,
  skipSessionService,
  startSessionService,
} from "./workoutGoal.service";
import {
  generateSelectedWorkoutProgram,
  generateWorkoutSplits,
} from "./workoutProgram.service";
import { WorkoutEligibilityError } from "./workoutEligibility";
import { JwtPayloadWithUser } from "../../middlewares/userVerification";

const workoutTraceId = (req: Request): string => {
  const incoming = String(req.header("x-workout-trace-id") || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 80);
  return incoming || `server-${randomUUID()}`;
};

const logWorkoutHandoff = (
  event: string,
  traceId: string,
  workoutId: string,
  details: Record<string, unknown> = {},
) => {
  console.info(`[WORKOUT_${event}]`, { traceId, workoutId, ...details });
};

// ─────────────────────────────────────────────────────────────
// POST /workouts
// User fills preferences form and saves it — no AI plan yet
// ─────────────────────────────────────────────────────────────

export const createWorkout = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const traceId = workoutTraceId(req);
  res.setHeader("X-Workout-Trace-Id", traceId);
  logWorkoutHandoff("REQUEST_RECEIVED", traceId, "pending", {
    stage: "create",
  });
  try {
    const {
      goal,
      focusArea,
      workout_environment,
      equipment_availablity,
      workout_intensity,
      duration,
      date,
      workoutPreferences,
    } = req.body;

    const userId = (req.user as JwtPayloadWithUser).id;
    if (
      !goal ||
      !focusArea ||
      !workout_environment ||
      !equipment_availablity ||
      !workout_intensity ||
      !duration ||
      !date
    ) {
      res.status(400).json({
        success: false,
        message:
          "All fields are required: goal, focusArea, workout_environment, equipment_availablity, workout_intensity, duration, date",
      });
      return;
    }

    const workout = await createWorkoutPreferences(userId, {
      goal,
      focusArea,
      workout_environment,
      equipment_availablity,
      workout_intensity,
      duration,
      date,
      workoutPreferences,
    });
    logWorkoutHandoff("RESPONSE_VALIDATED", traceId, String(workout._id), {
      stage: "create",
    });

    res.status(201).json({
      success: true,
      message: "Workout preferences saved. Call /generate to get your AI plan.",
      data: workout,
    });
  } catch (err: any) {
    logWorkoutHandoff("REQUEST_FAILED", traceId, "pending", {
      stage: "create",
      reason: err instanceof Error ? err.message : "unknown",
    });
    res.status(400).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// POST /workouts/:id/generate
// Backward-compatible one-step generation for installed clients that predate
// the split-selection flow. New clients use /splits followed by /program.
// ─────────────────────────────────────────────────────────────

export const generatePlan = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const traceId = workoutTraceId(req);
  res.setHeader("X-Workout-Trace-Id", traceId);
  logWorkoutHandoff("REQUEST_RECEIVED", traceId, req.params.id, {
    stage: "legacy_generate",
  });
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const splitResult = await generateWorkoutSplits(
      userId,
      req.params.id,
      traceId,
    );
    const selectedSplit = splitResult.splitOptions?.[0];
    if (!selectedSplit?.id) {
      throw new Error("Generated split response was empty or incomplete");
    }

    await generateSelectedWorkoutProgram(
      userId,
      req.params.id,
      selectedSplit.id,
      traceId,
    );
    const workout = await getWorkoutByIdService(userId, req.params.id);
    if (!workout?.aiPlan || !workout.weeklyProgram) {
      throw new Error("Generated workout response was empty or incomplete");
    }

    res.status(200).json({
      success: true,
      message: "Your workout plan is ready!",
      data: workout,
    });
    logWorkoutHandoff("RESPONSE_VALIDATED", traceId, req.params.id, {
      stage: "legacy_generate",
      selectedSplitId: selectedSplit.id,
      workoutDays: workout.weeklyProgram.workouts.length,
    });
  } catch (err: any) {
    logWorkoutHandoff("REQUEST_FAILED", traceId, req.params.id, {
      stage: "legacy_generate",
      reason: err instanceof Error ? err.message : "unknown",
    });
    const status =
      err.message.includes("already in progress")
        ? 409
        : err instanceof WorkoutEligibilityError
        ? 400
        : err.message === "Invalid workout ID" ||
      err.message === "Workout not found" ||
      err.message.includes("No subscribed trainer") ||
      err.message.includes("approved exercises") ||
      err.message.includes("selected equipment") ||
      err.message.includes("trainer review") ||
      err.message.includes("Rehabilitation")
        ? 400
        : 500;
    res.status(status).json({
      success: false,
      message:
        status === 500
          ? "We couldn't complete your workout yet. Please try again."
          : err.message,
    });
  }
};

export const generateSplits = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const traceId = workoutTraceId(req);
  res.setHeader("X-Workout-Trace-Id", traceId);
  logWorkoutHandoff("REQUEST_RECEIVED", traceId, req.params.id, {
    stage: "splits",
  });
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const result = await generateWorkoutSplits(userId, req.params.id, traceId);
    if (!Array.isArray(result?.splitOptions) || result.splitOptions.length !== 3) {
      throw new Error("Generated split response was empty or incomplete");
    }
    logWorkoutHandoff("RESPONSE_VALIDATED", traceId, req.params.id, {
      stage: "splits",
      optionCount: result.splitOptions.length,
    });
    res.status(200).json({
      success: true,
      message: "Your recommended workout splits are ready.",
      data: result,
    });
  } catch (err: any) {
    logWorkoutHandoff("REQUEST_FAILED", traceId, req.params.id, {
      stage: "splits",
      reason: err instanceof Error ? err.message : "unknown",
    });
    const status =
      err.message.includes("already in progress")
        ? 409
        : err instanceof WorkoutEligibilityError
        ? 400
        :
      err.message === "Invalid workout ID" ||
      err.message === "Workout not found" ||
      err.message.includes("No subscribed trainer")
        ? 400
        : 500;
    res.status(status).json({
      success: false,
      message:
        status === 500
          ? "We couldn't complete your workout yet. Please try again."
          : err.message,
    });
  }
};

export const generateProgram = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const traceId = workoutTraceId(req);
  res.setHeader("X-Workout-Trace-Id", traceId);
  logWorkoutHandoff("REQUEST_RECEIVED", traceId, req.params.id, {
    stage: "program",
  });
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const selectedSplitId = String(req.body?.selectedSplitId || "").trim();
    if (!selectedSplitId) {
      res.status(400).json({
        success: false,
        message: "selectedSplitId is required",
      });
      return;
    }
    const result = await generateSelectedWorkoutProgram(
      userId,
      req.params.id,
      selectedSplitId,
      traceId,
    );
    const workouts = result?.program?.workouts;
    if (
      !Array.isArray(workouts) ||
      workouts.length === 0 ||
      workouts.some(
        (day: any) => !Array.isArray(day?.exercises) || day.exercises.length === 0,
      )
    ) {
      throw new Error("Generated program response was empty or incomplete");
    }
    logWorkoutHandoff("RESPONSE_VALIDATED", traceId, req.params.id, {
      stage: "program",
      workoutCount: workouts.length,
    });
    res.status(200).json({
      success: true,
      message: "Your personalized workout program is ready.",
      data: result,
    });
  } catch (err: any) {
    logWorkoutHandoff("REQUEST_FAILED", traceId, req.params.id, {
      stage: "program",
      reason: err instanceof Error ? err.message : "unknown",
    });
    const status =
      err.message.includes("already in progress")
        ? 409
        : err instanceof WorkoutEligibilityError
        ? 400
        :
      err.message === "Invalid workout ID" ||
      err.message === "Workout not found" ||
      err.message.includes("Choose one of") ||
      err.message.includes("No subscribed trainer") ||
      err.message.includes("approved exercises") ||
      err.message.includes("selected equipment") ||
      err.message.includes("trainer review") ||
      err.message.includes("daysPerWeek")
        ? 400
        : 500;
    res.status(status).json({
      success: false,
      message:
        status === 500
          ? "We couldn't complete your workout yet. Please try again."
          : err.message,
    });
  }
};

// ─────────────────────────────────────────────────────────────
// PATCH /workouts/:id/start
// ─────────────────────────────────────────────────────────────

export const startSession = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const workout = await startSessionService(userId, req.params.id);

    res.status(200).json({
      success: true,
      message: "Session started. Let's go!",
      data: workout,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PATCH /workouts/:id/exercises/:exerciseId/complete
// ─────────────────────────────────────────────────────────────

export const completeExercise = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const { completedSets, actualWeight, actualRpe, notes } = req.body;

    const workout = await completeExerciseService(
      userId,
      req.params.id,
      req.params.exerciseId,
      { completedSets, actualWeight, actualRpe, notes },
    );

    res.status(200).json({
      success: true,
      message: "Exercise logged",
      data: workout,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// POST /workouts/:id/complete
// Finish session + answer check-in + update memory
// ─────────────────────────────────────────────────────────────

export const completeSession = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { checkInResponse, actualDurationMinutes } = req.body;
    const userId = (req.user as JwtPayloadWithUser).id;
    if (!checkInResponse) {
      res.status(400).json({
        success: false,
        message: "checkInResponse is required to complete the session",
      });
      return;
    }

    const result = await completeSessionService(
      userId,
      req.params.id,
      checkInResponse,
      actualDurationMinutes,
    );

    res.status(200).json({
      success: true,
      message: "Session completed and memory updated. Great work!",
      data: result,
    });
  } catch (err: any) {
    const validationError =
      err.message.includes("Start the workout") ||
      err.message.includes("Complete all exercises") ||
      err.message.includes("trackable exercises") ||
      err.message.includes("actualDurationMinutes");
    res
      .status(validationError ? 400 : 500)
      .json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PATCH /workouts/:id/skip
// ─────────────────────────────────────────────────────────────

export const skipSession = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const wordoutId = req.params.id;
    const workout = await skipSessionService(userId, wordoutId);

    res.status(200).json({
      success: true,
      message: "Session skipped",
      data: workout,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /workouts
// ─────────────────────────────────────────────────────────────

export const getUserWorkouts = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { status, limit } = req.query;
    const userId = (req.user as JwtPayloadWithUser).id;
    const workouts = await getUserWorkoutsService(userId, {
      status: status as string | undefined,
      limit: limit ? parseInt(limit as string) : 20,
    });

    res.status(200).json({ success: true, data: workouts });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /workouts/today
// ─────────────────────────────────────────────────────────────

export const getTodaysWorkout = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const workout = await getTodaysWorkoutService(userId);

    if (!workout) {
      res
        .status(404)
        .json({ success: false, message: "No workout found for today" });
      return;
    }

    res.status(200).json({ success: true, data: workout });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /workouts/today/overview
// ─────────────────────────────────────────────────────────────

export const getTodaysOverview = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const overview = await getTodaysWorkoutOverviewService(userId);

    if (!overview) {
      res
        .status(404)
        .json({ success: false, message: "No workout found for today" });
      return;
    }

    res.status(200).json({ success: true, data: overview });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /workouts/progression/monthly
// ─────────────────────────────────────────────────────────────

export const getMonthlyProgression = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const progression = await getMonthlyProgressionService(userId);

    res.status(200).json({ success: true, data: progression });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /workouts/:id
// ─────────────────────────────────────────────────────────────

export const getWorkout = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const workout = await getWorkoutByIdService(userId, req.params.id);

    if (!workout) {
      res.status(404).json({ success: false, message: "Workout not found" });
      return;
    }

    res.status(200).json({ success: true, data: workout });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE /workouts/:id
// ─────────────────────────────────────────────────────────────

export const deleteWorkout = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    await deleteWorkoutService(userId, req.params.id);

    res.status(200).json({ success: true, message: "Workout deleted" });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};
