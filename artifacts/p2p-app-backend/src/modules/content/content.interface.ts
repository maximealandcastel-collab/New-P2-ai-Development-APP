import { Document, Types } from "mongoose";

// ─────────────────────────────────────────────────────────────
// ENUMS
// ─────────────────────────────────────────────────────────────

export type TContentType = "video" | "article" | "pdf";
export type TDifficultyLevel = "beginner" | "intermediate" | "advanced" | "all";
export type TMuscleGroup =
  | "upper_body"
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "lower_body"
  | "legs"
  | "glutes"
  | "core"
  | "full_body"
  | "cardio"
  | "boxing";
export type TFeedEligibility = "eligible" | "ineligible" | "review";

// ─────────────────────────────────────────────────────────────
// CONTENT INTERFACE
// ─────────────────────────────────────────────────────────────

export interface IContent extends Document {
  trainerId: Types.ObjectId; // ref → Trainer
  categoryId: Types.ObjectId; // ref → Category

  // Basic info
  audience?: "trainer" | "community";
  title: string;
  description: string; // detailed description — used by AI for matching
  contentType: TContentType;

  // Video specific — stored paths served from /public (e.g. /media/file.mp4, /images/thumb.jpg)
  videoUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number; // video length in seconds

  // Exercise metadata — used by AI to match user questions to relevant content
  exerciseName?: string; // e.g. "Bench Press", "Pull Up"
  muscleGroups: TMuscleGroup[];
  difficulty: TDifficultyLevel;
  equipment?: string[]; // e.g. ["barbell", "bench"]

  // Searchable tags — AI uses these for matching
  // e.g. ["compound", "push", "form guide", "beginner friendly", "chest day"]
  tags: string[];

  // Feed policy metadata describes the content, never the creator.
  feedEligibility: TFeedEligibility;
  contentLanguage?: string;
  market?: string;
  themes?: string[];
  eligibilityReason?: string;
  classificationVersion?: number;
  classifiedAt?: Date;

  // AI search metadata — pre-built summary for fast AI matching
  // Combine title + description + exerciseName + tags into one searchable string
  searchText: string;

  // Mux video infrastructure (Phase 2 — added alongside legacy videoUrl)
  muxAssetId?: string;       // Mux asset ID after upload
  muxPlaybackId?: string;    // Mux playback ID — drives HLS URL
  muxUploadId?: string;      // Mux direct upload ID (transient)
  processingStatus?:         // Migration / processing lifecycle
    | 'pending'
    | 'uploading'
    | 'processing'
    | 'ready'
    | 'failed'
    | 'legacy';

  // Visibility
  isPublished: boolean;
  isActive: boolean;

  // Stats
  viewCount: number;

  createdAt: Date;
  updatedAt: Date;
}
