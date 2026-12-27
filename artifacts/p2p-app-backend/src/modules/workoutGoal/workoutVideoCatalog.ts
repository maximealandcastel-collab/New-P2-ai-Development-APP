import type { IWorkoutProgram } from "./workoutGoal.interface";

function signature(names: string[]) {
  return JSON.stringify(names.map((name) => name.trim().replace(/\s+/g, " ").toLowerCase()));
}

export function parseWorkoutVideoCatalog(raw: string): ReadonlyMap<string, string> {
  const entries: unknown = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.length > 2000) {
    throw new Error("Expected up to 2,000 workout video entries");
  }

  const catalog = new Map<string, string>();
  for (const entry of entries) {
    const { exerciseNames, url } = entry ?? {};
    if (!Array.isArray(exerciseNames) || exerciseNames.length < 1 ||
        exerciseNames.length > 8 ||
        exerciseNames.some((name) => typeof name !== "string" || !name.trim()) ||
        typeof url !== "string") {
      throw new Error("Invalid workout video entry");
    }
    const playbackUrl = new URL(url);
    if (playbackUrl.protocol !== "https:" || playbackUrl.username || playbackUrl.password) {
      throw new Error("Use an HTTPS playback URL");
    }

    const key = signature(exerciseNames);
    if (catalog.has(key)) throw new Error("Duplicate workout video mapping");
    catalog.set(key, playbackUrl.href);
  }
  return catalog;
}

let configuredCatalog: ReadonlyMap<string, string> | undefined;

function getCatalog() {
  if (configuredCatalog) return configuredCatalog;
  try {
    configuredCatalog = parseWorkoutVideoCatalog(process.env.WORKOUT_VIDEO_CATALOG_JSON || "[]");
  } catch {
    // Keep workouts available during a media configuration error.
    console.warn("[WorkoutVideo] Invalid catalog configuration; videos disabled.");
    configuredCatalog = new Map();
  }
  return configuredCatalog;
}

export function attachWorkoutVideos(
  program: IWorkoutProgram,
  catalog = getCatalog(),
): IWorkoutProgram {
  return {
    ...program,
    workouts: program.workouts.map((day) => {
      const names = day.exercises.map((exercise) => exercise.exerciseName);
      return {
        ...day,
        suggestedVideo: names.length > 1 ? catalog.get(signature(names)) : undefined,
        exercises: day.exercises.map((exercise) => ({
          ...exercise,
          suggestedVideo: catalog.get(signature([exercise.exerciseName])),
        })),
      };
    }),
  };
}
