/**
 * funxtion.service.ts
 * Wrapper for the Funxtion Platform API.
 * Set FUNXTION_API_KEY + FUNXTION_BASE_URL in environment secrets when
 * the Funxtion partnership is activated. All routes below will go live
 * automatically once those env vars are present.
 *
 * Funxtion API docs: https://info.funxtion.com/on-demand-videos
 * Contact: https://www.funxtion.com/ → Request a demo / Partnership
 */

import axios from "axios";

const BASE_URL  = process.env.FUNXTION_BASE_URL  || "https://api.funxtion.com/v1";
const API_KEY   = process.env.FUNXTION_API_KEY   || "";
const IS_ACTIVE = !!API_KEY;

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  },
  timeout: 10_000,
});

export type FunxtionVideo = {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  streamUrl: string;
  durationSeconds: number;
  category: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  muscleGroups: string[];
  equipment: string[];
  trainer?: string;
};

// ── Check if Funxtion is configured ───────────────────────────────────────

export const funxtionStatus = () => ({
  active: IS_ACTIVE,
  message: IS_ACTIVE
    ? "Funxtion API connected"
    : "Funxtion API key not configured — contact Funxtion at funxtion.com to activate",
});

// ── Get video library for a trainer specialty ─────────────────────────────

export const getFunxtionVideoLibrary = async (
  specialty: string,
  category: string,
  page = 1,
  limit = 20,
): Promise<{ videos: FunxtionVideo[]; total: number }> => {
  if (!IS_ACTIVE) {
    // Return placeholder structure so Flutter app doesn't break
    return { videos: _placeholderVideos(specialty, category, limit), total: limit };
  }

  const response = await client.get("/videos", {
    params: { specialty, category, page, limit },
  });

  return {
    videos: response.data.data || [],
    total:  response.data.total || 0,
  };
};

// ── Get a single video (for streaming) ────────────────────────────────────

export const getFunxtionVideoById = async (videoId: string): Promise<FunxtionVideo | null> => {
  if (!IS_ACTIVE) return null;

  const response = await client.get(`/videos/${videoId}`);
  return response.data.data || null;
};

// ── Get a Funxtion streaming token for a video (post-purchase) ────────────

export const getFunxtionStreamToken = async (
  videoId: string,
  userId: string,
): Promise<string | null> => {
  if (!IS_ACTIVE) return null;

  const response = await client.post(`/videos/${videoId}/stream-token`, { userId });
  return response.data.token || null;
};

// ── Search Funxtion video library ─────────────────────────────────────────

export const searchFunxtionVideos = async (
  query: string,
  filters: { difficulty?: string; muscleGroups?: string[]; equipment?: string[] } = {},
): Promise<FunxtionVideo[]> => {
  if (!IS_ACTIVE) return [];

  const response = await client.get("/videos/search", {
    params: { q: query, ...filters },
  });
  return response.data.data || [];
};

// ── Placeholder videos shown before Funxtion key is configured ────────────
// These give the Flutter app real structure to render without breaking.

function _placeholderVideos(specialty: string, category: string, count: number): FunxtionVideo[] {
  const titles = category === "weight-loss"
    ? [
        "HIIT Fat Burn — Full Body Blast",
        "Cardio Endurance Circuit",
        "Metabolic Conditioning 30-Min",
        "Fat Loss Tabata Session",
        "Body Transformation Core Burn",
        "Lean Legs & Glutes Shred",
        "Calorie Torch Upper Body",
        "Low-Impact Fat Burn",
        "Sprint Interval Cardio",
        "Abs & Cardio Combo",
        "Power Walk Fat Burn",
        "Dance Cardio Sweat Session",
        "Boxing Cardio Knockout",
        "Kickboxing Fat Burn",
        "Jump Rope Conditioning",
        "Step Aerobics Classic",
        "Rowing Machine HIIT",
        "Cycling Intervals",
        "Pool Cardio Burn",
        "Morning Wake-Up Cardio",
      ]
    : [
        "Hypertrophy Upper Body Push",
        "Leg Day Volume Protocol",
        "Back & Bicep Builder",
        "Chest & Tricep Strength",
        "Shoulder Press & Lateral Raises",
        "Deadlift Progression Guide",
        "Squat Mechanics & Volume",
        "Full Body Compound Strength",
        "Powerlifting Accessory Work",
        "Muscle Gain Nutrition Briefing",
        "Barbell Row Technique",
        "Romanian Deadlift Form Guide",
        "Bulgarian Split Squat Mastery",
        "Bench Press Progression",
        "Pull-Up & Chin-Up Volume",
        "Overhead Press Strength",
        "Leg Press & Extensions",
        "Calf Raise Protocol",
        "Forearm & Grip Training",
        "Rest-Pause Hypertrophy Set",
      ];

  const difficulties: Array<"beginner" | "intermediate" | "advanced"> = ["beginner", "intermediate", "advanced"];
  const muscleMap: Record<string, string[][]> = {
    "weight-loss": [["full body"],["legs","glutes"],["core"],["arms"],["back"]],
    "muscle-building": [["chest","triceps"],["back","biceps"],["legs","glutes"],["shoulders"],["core"]],
  };

  return Array.from({ length: Math.min(count, titles.length) }, (_, i) => ({
    id:              `placeholder-${specialty.replace(/\s/g,"-")}-${i}`,
    title:           titles[i],
    description:     `Professional ${specialty} training video — unlocks after subscription`,
    thumbnailUrl:    `https://images.unsplash.com/photo-157${1000000 + i * 12345}?w=640&h=360&fit=crop`,
    streamUrl:       "",          // empty until Funxtion key is set
    durationSeconds: 600 + i * 180,
    category,
    difficulty:      difficulties[i % 3],
    muscleGroups:    muscleMap[category]?.[i % 5] || ["full body"],
    equipment:       i % 2 === 0 ? ["dumbbells"] : ["bodyweight"],
    trainer:         specialty,
  }));
}
