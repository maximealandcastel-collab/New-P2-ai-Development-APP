import { Document, Types } from "mongoose";

export type AchievementTier = "rookie" | "pro" | "advanced_pro";

export interface IAchievementUnlock extends Document {
  achievementId: string;
  userId: Types.ObjectId;
  earnedAt: Date;
  sourceWorkoutId: Types.ObjectId;
  milestoneValue: number;
  tier: AchievementTier;
  name: string;
  headline: string;
  description: string;
  xpAwarded: number;
  presentedAt?: Date;
  sharedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type AchievementUnlockPayload = {
  achievementId: string;
  tier: AchievementTier;
  name: string;
  headline: string;
  description: string;
  milestoneValue: number;
  xpAwarded: number;
  earnedAt: Date;
  presentedAt?: Date;
  sharedAt?: Date;
  workoutCount: number;
  badgeCount: number;
  totalCoreBadges: number;
  nextMilestone?: number;
};

export type AchievementDefinitionPayload = {
  achievementId: string;
  tier: AchievementTier;
  name: string;
  headline: string;
  description: string;
  milestoneValue: number;
  xpAwarded: number;
};

export type AchievementOverviewPayload = {
  unlocks: AchievementUnlockPayload[];
  definitions: AchievementDefinitionPayload[];
  workoutCount: number;
  badgeCount: number;
  currentStreak: number;
  nextMilestone?: number;
};