import mongoose, { Schema } from "mongoose";
import { IAchievementUnlock } from "./achievement.interface";

const AchievementUnlockSchema = new Schema<IAchievementUnlock>(
  {
    achievementId: { type: String, required: true, trim: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    earnedAt: { type: Date, required: true },
    sourceWorkoutId: {
      type: Schema.Types.ObjectId,
      ref: "Workout",
      required: true,
    },
    milestoneValue: { type: Number, required: true },
    tier: {
      type: String,
      enum: ["rookie", "pro", "advanced_pro"],
      required: true,
    },
    name: { type: String, required: true },
    headline: { type: String, required: true },
    description: { type: String, required: true },
    xpAwarded: { type: Number, required: true },
    presentedAt: { type: Date },
    sharedAt: { type: Date },
  },
  { timestamps: true },
);

AchievementUnlockSchema.index(
  { userId: 1, achievementId: 1 },
  { unique: true },
);
AchievementUnlockSchema.index({ userId: 1, presentedAt: 1, earnedAt: 1 });

export const AchievementUnlockModel =
  (mongoose.models.AchievementUnlock as mongoose.Model<IAchievementUnlock>) ||
  mongoose.model<IAchievementUnlock>(
    "AchievementUnlock",
    AchievementUnlockSchema,
  );