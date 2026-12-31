/**
 * HyperHuman Content API Service
 * Fitness content infrastructure: AI workout generation, AI coach chat,
 * personalized recommendations, and end-user management.
 *
 * Docs: https://content.api.hyperhuman.cc/llms-full.txt
 * Auth: X-Api-Key header
 * OrgID: "default" — auto-resolves from API key
 */

const BASE_URL = "https://content.api.hyperhuman.cc";
const ORG_ID = "default";

function apiKey(): string {
  const key = process.env.HYPERHUMAN_API_KEY;
  if (!key) throw new Error("HYPERHUMAN_API_KEY not configured");
  return key;
}

async function hhFetch(
  path: string,
  options: RequestInit = {}
): Promise<any> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "X-Api-Key": apiKey(),
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  let body: any;
  const text = await res.text();
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  if (!res.ok) {
    const msg =
      body?.error?.message || body?.message || `HTTP ${res.status}`;
    const err = new Error(`HyperHuman API error: ${msg}`) as any;
    err.status = res.status;
    err.body = body;
    throw err;
  }

  return body;
}

// ─────────────────────────────────────────────────────────────
// METADATA
// ─────────────────────────────────────────────────────────────

export interface WorkoutMetadata {
  categories: { id: string; name: string }[];
  difficulties: string[];
}

let _metadataCache: WorkoutMetadata | null = null;
let _metadataCachedAt = 0;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export async function getWorkoutMetadata(): Promise<WorkoutMetadata> {
  const now = Date.now();
  if (_metadataCache && now - _metadataCachedAt < CACHE_TTL_MS) {
    return _metadataCache;
  }
  const data = await hhFetch("/v1/workouts/metadata");
  _metadataCache = data as WorkoutMetadata;
  _metadataCachedAt = now;
  return _metadataCache;
}

// Map trainer specialty/category to HyperHuman category name (fuzzy match)
const SPECIALTY_TO_HH_CATEGORY: Record<string, string> = {
  "weight-loss": "Weight Loss",
  "muscle-building": "Strength",
  "maintain_physique": "Full Body",
  nutrition: "Yoga", // closest wellness match
  boxing: "HIIT",
  hiit: "HIIT",
  strength: "Strength",
  cardio: "Cardio",
  yoga: "Yoga",
  pilates: "Pilates",
  crossfit: "HIIT",
  "body-building": "Strength",
  running: "Cardio",
  flexibility: "Flexibility",
  mobility: "Flexibility",
  recovery: "Yoga",
};

export async function resolveCategoryId(
  trainerCategory: string,
  trainerSpecialty?: string
): Promise<string | undefined> {
  const meta = await getWorkoutMetadata();
  const sources = [
    (trainerSpecialty || "").toLowerCase(),
    (trainerCategory || "").toLowerCase(),
  ];

  for (const src of sources) {
    const mapped = SPECIALTY_TO_HH_CATEGORY[src];
    if (mapped) {
      const found = meta.categories.find((c) =>
        c.name.toLowerCase().includes(mapped.toLowerCase())
      );
      if (found) return found.id;
    }
  }

  // Fuzzy fallback: search category names directly
  for (const src of sources) {
    const found = meta.categories.find(
      (c) =>
        c.name.toLowerCase().includes(src) ||
        src.includes(c.name.toLowerCase())
    );
    if (found) return found.id;
  }

  return undefined; // let HyperHuman pick the best category
}

// ─────────────────────────────────────────────────────────────
// WORKOUT GENERATION
// ─────────────────────────────────────────────────────────────

export interface UserProfile {
  age?: number;
  gender?: "male" | "female" | "other";
  fitnessLevels?: ("beginner" | "intermediate" | "advanced")[];
  trainingDaysPerWeek?: number;
  preferredEquipmentCategoryIds?: string[];
}

export interface GenerateWorkoutParams {
  userProfile: UserProfile;
  trainerCategory?: string;
  trainerSpecialty?: string;
  durationMinutes?: { min: number; max: number };
  userRequirements?: string; // free-text personalisation
}

export async function generateWorkout(params: GenerateWorkoutParams) {
  const {
    userProfile,
    trainerCategory,
    trainerSpecialty,
    durationMinutes = { min: 20, max: 45 },
    userRequirements,
  } = params;

  const categoryId = await resolveCategoryId(
    trainerCategory || "",
    trainerSpecialty
  );

  const body: any = {
    endUserProfileDetails: {
      age: userProfile.age || 28,
      gender: userProfile.gender || "male",
      fitnessLevels: userProfile.fitnessLevels || ["intermediate"],
      trainingDaysPerWeek: userProfile.trainingDaysPerWeek || 3,
      ...(userProfile.preferredEquipmentCategoryIds?.length
        ? { preferredEquipmentCategoryIds: userProfile.preferredEquipmentCategoryIds }
        : {}),
    },
    exerciseSources: ["premium_stock"],
    durationOptions: {
      minMinutes: durationMinutes.min,
      maxMinutes: durationMinutes.max,
    },
    ...(categoryId ? { categoryId } : {}),
    ...(userRequirements ? { userRequirements } : {}),
  };

  return hhFetch(`/v1/orgs/${ORG_ID}/workouts/generate`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// ─────────────────────────────────────────────────────────────
// WORKOUT RECOMMENDATIONS
// ─────────────────────────────────────────────────────────────

export async function recommendWorkouts(params: {
  userProfile: UserProfile;
  trainerCategory?: string;
  trainerSpecialty?: string;
  limit?: number;
}) {
  const { userProfile, trainerCategory, trainerSpecialty, limit = 5 } = params;
  const categoryId = await resolveCategoryId(
    trainerCategory || "",
    trainerSpecialty
  );

  const body: any = {
    endUserProfileDetails: {
      age: userProfile.age || 28,
      gender: userProfile.gender || "male",
      fitnessLevels: userProfile.fitnessLevels || ["intermediate"],
      trainingDaysPerWeek: userProfile.trainingDaysPerWeek || 3,
    },
    exerciseSources: ["premium_stock"],
    limit,
    ...(categoryId ? { categoryId } : {}),
  };

  return hhFetch(`/v1/orgs/${ORG_ID}/workouts/recommend`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// ─────────────────────────────────────────────────────────────
// AI COACH CHAT
// ─────────────────────────────────────────────────────────────

export async function startChatConversation(params: {
  userExternalUUID: string;
  message: string;
  userProfile?: UserProfile;
}) {
  const { userExternalUUID, message, userProfile } = params;

  const body: any = {
    organizationId: ORG_ID,
    userExternalUUID,
    message,
    ...(userProfile
      ? {
          endUserProfileDetails: {
            age: userProfile.age,
            gender: userProfile.gender,
            fitnessLevels: userProfile.fitnessLevels,
            trainingDaysPerWeek: userProfile.trainingDaysPerWeek,
          },
        }
      : {}),
  };

  return hhFetch("/v1/chat/conversations", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function sendChatMessage(params: {
  conversationId: string;
  message: string;
}) {
  return hhFetch(`/v1/chat/conversations/${params.conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ message: params.message }),
  });
}

export async function getChatMessages(conversationId: string) {
  return hhFetch(`/v1/chat/conversations/${conversationId}/messages`);
}

export async function getUserConversations(userExternalUUID: string) {
  return hhFetch(
    `/v1/chat/conversations?organizationId=${ORG_ID}&userExternalUUID=${encodeURIComponent(userExternalUUID)}`
  );
}

export async function confirmChatAction(
  conversationId: string,
  actionId: string
) {
  return hhFetch(
    `/v1/chat/conversations/${conversationId}/actions/confirm`,
    {
      method: "POST",
      body: JSON.stringify({ actionId }),
    }
  );
}

// ─────────────────────────────────────────────────────────────
// END USER MANAGEMENT
// ─────────────────────────────────────────────────────────────

export async function inviteEndUser(params: {
  email: string;
  externalUUID: string;
  firstName?: string;
  lastName?: string;
}) {
  return hhFetch(`/v1/orgs/${ORG_ID}/endusers/invite`, {
    method: "POST",
    body: JSON.stringify({
      email: params.email,
      externalUUID: params.externalUUID,
      firstName: params.firstName,
      lastName: params.lastName,
    }),
  });
}

export async function findEndUser(userExternalUUID: string) {
  return hhFetch(
    `/v1/orgs/${ORG_ID}/endusers/find?externalUUID=${encodeURIComponent(userExternalUUID)}`
  );
}

// ─────────────────────────────────────────────────────────────
// WORKOUT DETAILS + PLAYLIST
// ─────────────────────────────────────────────────────────────

export async function getWorkoutDetails(workoutId: string) {
  return hhFetch(`/v1/workouts/${workoutId}`);
}

export async function getWorkoutPlaylist(workoutId: string) {
  return hhFetch(`/v1/workouts/${workoutId}/playlist`);
}

export async function getWorkoutVideoUrl(workoutId: string) {
  return hhFetch(`/v1/workouts/${workoutId}/export/video/stream_url`);
}


// Read the published workspace catalog, not individual stock exercise clips.
export async function listPublishedWorkouts(offset = 0, limit = 50) {
  const org = process.env.HYPERHUMAN_ORG_ID || ORG_ID;
  return hhFetch(`/v1/orgs/${encodeURIComponent(org)}/workouts?visibility=public&limit=${limit}&offset=${offset}&locale=en-US`);
}


/** Kimba uses the documented identity-scoped Hyperhuman coaching API.
 * The authenticated P2P account id is supplied by the server, never by the app.
 * This endpoint does not confirm or execute pending actions.
 */
export async function askKimbaCoach(params: {
  userExternalUUID: string;
  message: string;
  conversationId?: string;
}): Promise<{ reply: string; conversationId: string; pendingActionSummary: string | null }> {
  const org = process.env.HYPERHUMAN_ORG_ID?.trim() || ORG_ID;
  const body = { organizationId: org, userExternalUUID: params.userExternalUUID, message: params.message };
  const existing = params.conversationId;
  if (existing && !/^[a-f0-9]{24}$/i.test(existing)) throw new Error("Invalid conversation");
  const path = existing ? `/v1/chat/conversations/${encodeURIComponent(existing)}/messages` : "/v1/chat/conversations";
  const result = await hhFetch(path, {
    method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout(50000),
  });
  const assistant = result?.assistantMessage;
  const id = result?.conversation?.id;
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id) ||
      (existing && id !== existing) || typeof assistant?.content !== "string" ||
      !assistant.content.trim() || assistant.status === "failed") throw new Error("Invalid coaching response");
  const action = assistant.metadata?.pendingAction;
  return {
    reply: assistant.content,
    conversationId: id,
    pendingActionSummary: typeof action?.summary === "string" ? action.summary : null,
  };
}
