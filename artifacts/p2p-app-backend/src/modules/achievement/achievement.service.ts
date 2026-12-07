import { Types } from "mongoose";
import { WorkoutModel } from "../workoutGoal/workoutGoal.model";
import {
  AchievementTier,
  AchievementOverviewPayload,
  AchievementUnlockPayload,
  IAchievementUnlock,
} from "./achievement.interface";
import { AchievementUnlockModel } from "./achievement.model";

type AchievementDefinition = {
  achievementId: string;
  tier: AchievementTier;
  name: string;
  headline: string;
  description: string;
  milestoneValue: number;
  xpAwarded: number;
};

export const CORE_ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    achievementId: "workout_1_rookie",
    tier: "rookie",
    name: "Rookie",
    headline: "You're Official.",
    description:
      "You showed up. Historically, that's the part most people never do.",
    milestoneValue: 1,
    xpAwarded: 100,
  },
  {
    achievementId: "workout_50_pro",
    tier: "pro",
    name: "Pro",
    headline: "Fifty Down.",
    description:
      "Fifty sessions in. This isn't a phase - it's who you are now.",
    milestoneValue: 50,
    xpAwarded: 500,
  },
  {
    achievementId: "workout_100_advanced_pro",
    tier: "advanced_pro",
    name: "Advanced Pro",
    headline: "Triple Digits.",
    description:
      "One hundred workouts. You're not chasing the standard - you set it.",
    milestoneValue: 100,
    xpAwarded: 1000,
  },
] as const;

const isDuplicateKeyError = (error: unknown): boolean =>
  Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: number }).code === 11000,
  );

const toPayload = (
  unlock: IAchievementUnlock,
  workoutCount: number,
  badgeCount: number,
): AchievementUnlockPayload => {
  const next = CORE_ACHIEVEMENTS.find(
    (definition) => definition.milestoneValue > workoutCount,
  );
  return {
    achievementId: unlock.achievementId,
    tier: unlock.tier,
    name: unlock.name,
    headline: unlock.headline,
    description: unlock.description,
    milestoneValue: unlock.milestoneValue,
    xpAwarded: unlock.xpAwarded,
    earnedAt: unlock.earnedAt,
    presentedAt: unlock.presentedAt,
    sharedAt: unlock.sharedAt,
    workoutCount,
    badgeCount,
    totalCoreBadges: CORE_ACHIEVEMENTS.length,
    nextMilestone: next?.milestoneValue,
  };
};

export const evaluateWorkoutAchievements = async (
  userId: string,
  workoutId: string,
): Promise<{
  workoutCount: number;
  badgeCount: number;
  newlyUnlocked: AchievementUnlockPayload[];
}> => {
  const workoutCount = await WorkoutModel.countDocuments({
    userId,
    status: "completed",
  });
  const earnedDefinitions = CORE_ACHIEVEMENTS.filter(
    (definition) => workoutCount >= definition.milestoneValue,
  );
  const newlyCreated: IAchievementUnlock[] = [];

  for (const definition of earnedDefinitions) {
    try {
      const unlock = await AchievementUnlockModel.create({
        ...definition,
        userId: new Types.ObjectId(userId),
        sourceWorkoutId: new Types.ObjectId(workoutId),
        earnedAt: new Date(),
      });
      newlyCreated.push(unlock);
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }

  const badgeCount = await AchievementUnlockModel.countDocuments({ userId });
  return {
    workoutCount,
    badgeCount,
    newlyUnlocked: newlyCreated.map((unlock) =>
      toPayload(unlock, workoutCount, badgeCount),
    ),
  };
};

export const getAchievementUnlocks = async (
  userId: string,
  pendingOnly = false,
): Promise<AchievementUnlockPayload[]> => {
  const [workoutCount, badgeCount, unlocks] = await Promise.all([
    WorkoutModel.countDocuments({ userId, status: "completed" }),
    AchievementUnlockModel.countDocuments({ userId }),
    AchievementUnlockModel.find({
      userId,
      ...(pendingOnly ? { presentedAt: { $exists: false } } : {}),
    }).sort({ earnedAt: 1 }),
  ]);
  return unlocks.map((unlock) => toPayload(unlock, workoutCount, badgeCount));
};

const getCurrentStreak = (
  completedWorkouts: Array<{ date?: Date; completedAt?: Date }>,
): number => {
  const completedDays = new Set(
    completedWorkouts
      .map((workout) => workout.completedAt || workout.date)
      .filter((date): date is Date => date instanceof Date)
      .map((date) => {
        const normalized = new Date(date);
        normalized.setHours(0, 0, 0, 0);
        return normalized.getTime();
      }),
  );
  if (completedDays.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = today.getTime() - 24 * 60 * 60 * 1000;
  let cursor = completedDays.has(today.getTime()) ? today.getTime() : yesterday;
  let streak = 0;

  while (completedDays.has(cursor)) {
    streak += 1;
    cursor -= 24 * 60 * 60 * 1000;
  }
  return streak;
};

export const getAchievementOverview = async (
  userId: string,
): Promise<AchievementOverviewPayload> => {
  const [workoutCount, unlocks, completedWorkouts] = await Promise.all([
    WorkoutModel.countDocuments({ userId, status: "completed" }),
    AchievementUnlockModel.find({ userId }).sort({ earnedAt: 1 }),
    WorkoutModel.find({ userId, status: "completed" })
      .select("date completedAt")
      .lean(),
  ]);
  const badgeCount = unlocks.length;
  const next = CORE_ACHIEVEMENTS.find(
    (definition) => definition.milestoneValue > workoutCount,
  );

  return {
    unlocks: unlocks.map((unlock) =>
      toPayload(unlock, workoutCount, badgeCount),
    ),
    definitions: CORE_ACHIEVEMENTS.map(
      ({ achievementId, tier, name, headline, description, milestoneValue, xpAwarded }) => ({
        achievementId,
        tier,
        name,
        headline,
        description,
        milestoneValue,
        xpAwarded,
      }),
    ),
    workoutCount,
    badgeCount,
    currentStreak: getCurrentStreak(completedWorkouts),
    nextMilestone: next?.milestoneValue,
  };
};

export const markAchievementPresented = async (
  userId: string,
  achievementId: string,
): Promise<void> => {
  await AchievementUnlockModel.updateOne(
    { userId, achievementId, presentedAt: { $exists: false } },
    { $set: { presentedAt: new Date() } },
  );
};

export const markAchievementShared = async (
  userId: string,
  achievementId: string,
): Promise<void> => {
  await AchievementUnlockModel.updateOne(
    { userId, achievementId },
    { $set: { sharedAt: new Date() } },
  );
};