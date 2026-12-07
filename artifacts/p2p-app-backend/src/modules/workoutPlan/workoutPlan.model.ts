import mongoose, { Schema } from "mongoose";

export interface IWorkoutExercise {
  name: string;
  sets: number;
  reps: string;       // e.g. "8-12" or "AMRAP"
  weight?: string;    // e.g. "bodyweight" or "60% 1RM"
  restSeconds?: number;
  notes?: string;
  videoUrl?: string;  // optional Funxtion video link
}

export interface IWorkoutDay {
  dayLabel: string;   // e.g. "Day 1 — Push", "Monday"
  focus: string;      // e.g. "Chest & Triceps"
  exercises: IWorkoutExercise[];
  warmupNotes?: string;
  cooldownNotes?: string;
}

export interface IWorkoutPlan {
  _id?: any;
  trainerId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;    // the subscribed user
  title: string;
  description?: string;
  durationWeeks: number;
  daysPerWeek: number;
  goal: string;                         // e.g. "weight loss", "muscle gain"
  difficulty: "beginner" | "intermediate" | "advanced";
  weeks: IWorkoutDay[][];               // weeks[weekIndex][dayIndex]
  nutritionNotes?: string;
  recoveryNotes?: string;
  isActive: boolean;
  startDate?: Date;
  endDate?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const exerciseSchema = new Schema<IWorkoutExercise>({
  name:        { type: String, required: true },
  sets:        { type: Number, required: true },
  reps:        { type: String, required: true },
  weight:      { type: String },
  restSeconds: { type: Number },
  notes:       { type: String },
  videoUrl:    { type: String },
}, { _id: false });

const workoutDaySchema = new Schema<IWorkoutDay>({
  dayLabel:      { type: String, required: true },
  focus:         { type: String, required: true },
  exercises:     [exerciseSchema],
  warmupNotes:   { type: String },
  cooldownNotes: { type: String },
}, { _id: false });

const workoutPlanSchema = new Schema<IWorkoutPlan>({
  trainerId:     { type: Schema.Types.ObjectId, ref: "Trainer", required: true, index: true },
  clientId:      { type: Schema.Types.ObjectId, ref: "User",    required: true, index: true },
  title:         { type: String, required: true },
  description:   { type: String },
  durationWeeks: { type: Number, default: 4 },
  daysPerWeek:   { type: Number, default: 3 },
  goal:          { type: String, required: true },
  difficulty:    { type: String, enum: ["beginner", "intermediate", "advanced"], default: "beginner" },
  weeks:         [[workoutDaySchema]],
  nutritionNotes:{ type: String },
  recoveryNotes: { type: String },
  isActive:      { type: Boolean, default: true },
  startDate:     { type: Date },
  endDate:       { type: Date },
}, { timestamps: true });

workoutPlanSchema.index({ trainerId: 1, clientId: 1 });

export const WorkoutPlanModel =
  (mongoose.models.WorkoutPlan as mongoose.Model<IWorkoutPlan>) ||
  mongoose.model<IWorkoutPlan>("WorkoutPlan", workoutPlanSchema);
