import { TrainerModel } from "./trainer.model";
import { ITrainer, TrainerSpecialty } from "./trainer.interface";
import { getBlocksByTrainer } from "../exerciseBlock/exerciseBlock.service";
import { getKnowledgePackService } from "../trainerKnowledge/trainerKnowledge.service";
import paginationBuilder from "../../utils/paginationBuilder";
import { UserModel } from "../user/user.model";
import { TGoal } from "../user/user.interface";
import { SubscriptionModel } from "../subscription/subscription.model";
import { ContentModel } from "../content/content.model";
import { ExerciseBlockModel } from "../exerciseBlock/exerciseBlock.model";
import { WorkoutPlanModel } from "../workoutPlan/workoutPlan.model";
import {
  assertTrainerMutationAuthorized,
  TrainerMutationActor,
} from "./trainer.authorization";

// ─────────────────────────────────────────────────────────────
// BUILD SYSTEM PROMPT (generated — never taken from request body)
// Derived from the trainer's own profile fields so the AI persona
// always stays in sync with the info the trainer filled in.
// ─────────────────────────────────────────────────────────────

const buildSystemPrompt = (data: Partial<ITrainer>): string => {
  const name = data.name?.trim() || "the trainer";

  const certs = (data.certifications || []).filter(Boolean);
  const certLine = certs.length ? `${certs.join(", ")}. ` : "";

  const specialtyHuman = (data.specialty || "").replace(/_/g, " ").toUpperCase();
  const specialtyLine = specialtyHuman
    ? `Your specialty is ${specialtyHuman}. `
    : "";

  const tags = (data.trainingStyleTags || []).filter(Boolean);
  const styleLine = tags.length
    ? `Your coaching style emphasizes: ${tags.join(", ")}. `
    : "";

  const bioLine = data.bio?.trim() ? `${data.bio.trim()} ` : "";

  return (
    `You are ${name}: ${certLine}` +
    specialtyLine +
    bioLine +
    styleLine +
    `Help users with safe, practical, and structured guidance aligned to your specialty. ` +
    `Never recommend unsafe, extreme, or harmful protocols. Output ONLY valid JSON.`
  );
};

// ─────────────────────────────────────────────────────────────
// GET ALL TRAINERS (browse / discovery)
// ─────────────────────────────────────────────────────────────

export const getAllTrainers = async (
  filters: {
    specialty?: string;
    isVerified?: boolean;
    isBuiltIn?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    catalogOnly?: boolean;
    gender?: string;
    skipPinned?: boolean;
  } = {},
) => {
  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const limit = filters.limit && filters.limit > 0 ? filters.limit : 10;
  const skip = (page - 1) * limit;

  const query: any = { isActive: true };

  // catalogOnly=true — show only AI catalog trainers + built-ins (no stock-photo seeded trainers)
  if (filters.catalogOnly) {
    query.$or = [
      { email: { $regex: /@p2pfitechai-catalog\.com$/ } },
      { isBuiltIn: true },
    ];
  }

  // specialty filter — only applied on top of catalogOnly when set
  if (filters.specialty) {
    if (filters.catalogOnly) {
      // narrow within the catalog+built-in set by specialty
      query.$and = [
        { $or: query.$or },
        { specialty: filters.specialty },
      ];
      delete query.$or;
    } else {
      query.$or = [
        { isPinned: true },
        { isBuiltIn: true },
        { specialty: filters.specialty },
      ];
    }
  }

  if (filters.isVerified !== undefined) query.isVerified = filters.isVerified;
  if (filters.isBuiltIn !== undefined) query.isBuiltIn = filters.isBuiltIn;
  if (filters.gender && filters.gender !== "all") query.gender = filters.gender;
  // skipPinned=true — exclude the top 8 built-in/pinned trainers so gender
  // sections show authentic seeded faces instead of the same faces every time
  if (filters.skipPinned) {
    query.isPinned = { $ne: true };
    query.isBuiltIn = { $ne: true };
  }
  if (filters.search?.trim()) {
    query.name = { $regex: filters.search.trim(), $options: "i" };
  }

  const [trainers, totalData] = await Promise.all([
    TrainerModel.find(query)
      .select(
        "name specialty certifications trainingStyleTags profileImage subscriptionPrice subscriberCount bio gender rating yearsExperience",
      )
      .populate("userId", "firstName lastName profilePicture coverPhoto")
      .sort({ isBuiltIn: -1, isPinned: -1, pinnedOrder: 1, displayIndex: 1, createdAt: -1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TrainerModel.countDocuments(query),
  ]);

  // Ensure profilePicture / coverPicture are always present.
  // Fall back to "" when the trainer's user hasn't uploaded them.
  const normalizedTrainers = trainers.map((trainer: any) => {
    const user = trainer.userId || {};
    return {
      ...trainer,
      userId: {
        ...user,
        profilePicture: user.profilePicture || "",
        coverPicture: user.coverPhoto || "",
      },
    };
  });

  const pagination = paginationBuilder({ totalData, currentPage: page, limit });

  return { trainers: normalizedTrainers, pagination };
};

// ─────────────────────────────────────────────────────────────
// GET SINGLE TRAINER (profile only — no blocks)
// ─────────────────────────────────────────────────────────────

const normalizeTrainerProfile = (trainer: any) => {
  if (!trainer) return trainer;

  const user = trainer.userId || {};
  return {
    ...trainer,
    userId: {
      ...user,
      profilePicture: user.profilePicture || "",
      coverPicture: user.coverPhoto || "",
    },
  };
};

export const getTrainerById = async (trainerId: string) => {
  const trainer: any = await TrainerModel.findById(trainerId)
    .populate("userId", "firstName lastName email profilePicture coverPhoto")
    .lean();

  return normalizeTrainerProfile(trainer);
};

export const getTrainerByUserId = async (userId: string) => {
  const trainer: any = await TrainerModel.findOne({ userId })
    .populate("userId", "firstName lastName email profilePicture coverPhoto")
    .lean();

  return normalizeTrainerProfile(trainer);
};

// ─────────────────────────────────────────────────────────────
// GET TRAINER FULL PROFILE
// Trainer + knowledgePack + blocks + exercises + steps
// ─────────────────────────────────────────────────────────────

export const getTrainerFullProfile = async (trainerId: string) => {
  const trainer = await TrainerModel.findById(trainerId)
    .populate("userId", "firstName lastName email")
    .lean();

  if (!trainer) throw new Error("Trainer not found");

  const [knowledgePack, exerciseBlocks] = await Promise.all([
    getKnowledgePackService(trainerId),
    getBlocksByTrainer(trainerId),
  ]);

  return { ...trainer, knowledgePack, exerciseBlocks };
};

// ─────────────────────────────────────────────────────────────
// GET TRAINER BY SPECIALTY (auto-assign at onboarding)
// ─────────────────────────────────────────────────────────────

export const getTrainerBySpecialty = async (specialty: TrainerSpecialty) => {
  return await TrainerModel.find({
    specialty,
    isActive: true,
    isVerified: true,
  })
    .select(
      "name specialty systemPrompt certifications profileImage trainingStyleTags slug personaKey isBuiltIn onboardingGoal onboardingPriority",
    )
    .sort({ isBuiltIn: -1, onboardingPriority: 1, name: 1 })
    .lean();
};

// ─────────────────────────────────────────────────────────────
// BUILT-IN TRAINER RESOLUTION (onboarding auto-assign)
// ─────────────────────────────────────────────────────────────

export const resolveBuiltInTrainerForGoal = async (
  goal: TGoal,
  preferredTrainerId?: string,
): Promise<ITrainer> => {
  if (preferredTrainerId) {
    const preferred = await TrainerModel.findOne({
      _id: preferredTrainerId,
      isBuiltIn: true,
      isActive: true,
      isVerified: true,
    });
    if (!preferred) {
      throw new Error("Preferred trainer not found or is not a built-in trainer");
    }
    if (preferred.onboardingGoal && preferred.onboardingGoal !== goal) {
      throw new Error(
        `Trainer ${preferred.name} does not match your selected goal`,
      );
    }
    return preferred;
  }

  const trainer = await TrainerModel.findOne({
    isBuiltIn: true,
    isActive: true,
    isVerified: true,
    onboardingGoal: goal,
  }).sort({ onboardingPriority: 1, createdAt: 1 });

  if (!trainer) {
    throw new Error(`No built-in trainer configured for goal: ${goal}`);
  }

  return trainer;
};

export const assignBuiltInTrainerOnboarding = async (
  userId: string,
  goal: TGoal,
  options: {
    preferredTrainerId?: string;
    preferredName?: string;
    motivationStyle?: string;
    fitnessLevel?: string;
    availableEquipment?: string;
    trainingDaysPerWeek?: number;
    injuries?: string[];
  } = {},
) => {
  const trainerDoc = await resolveBuiltInTrainerForGoal(
    goal,
    options.preferredTrainerId,
  );
  const trainerId = trainerDoc.id;

  const user = await UserModel.findById(userId);
  if (!user) throw new Error("User not found");

  const existingMemory = user.getMemoryForTrainer(trainerId);

  const updateData: Record<string, unknown> = {
    $set: {
      subscribedTrainer: trainerDoc._id,
      subscriptionTier: "free",
      subscriptionStartDate: new Date(),
    },
  };

  if (!existingMemory) {
    const motivationStyles = ["tough_love", "gentle", "balanced"] as const;
    const motivationStyle =
      options.motivationStyle &&
      motivationStyles.includes(options.motivationStyle as (typeof motivationStyles)[number])
        ? options.motivationStyle
        : "balanced";

    updateData.$push = {
      memory: {
        trainerId: trainerDoc._id,
        profileMemory: {
          preferredName: options.preferredName || user.firstName,
          goal,
          experienceLevel: options.fitnessLevel || user.fitnessLevel,
          scheduleDaysPerWeek:
            options.trainingDaysPerWeek || user.trainingDaysPerWeek,
          equipment: options.availableEquipment || user.availableEquipment,
          limitations: (options.injuries || user.injuries || []).join(", ") || "none",
          preferences: "",
          motivationStyle,
          updatedAt: new Date(),
        },
        rollingMemory: {
          last3Sessions: [],
          lastKnownLoads: {},
          adherenceNotes: "",
          recoveryNotes: "",
          flags: [],
          updatedAt: new Date(),
        },
        lastUpdatedAt: new Date(),
      },
    };
  }

  await UserModel.findByIdAndUpdate(userId, updateData);

  return {
    trainerId,
    trainerName: trainerDoc.name,
    specialty: trainerDoc.specialty,
    personaKey: trainerDoc.personaKey,
    subscriptionTier: "free" as const,
  };
};

// ─────────────────────────────────────────────────────────────
// CREATE TRAINER PROFILE
// ─────────────────────────────────────────────────────────────

export const createTrainerService = async (
  userId: string,
  data: Partial<ITrainer>,
): Promise<ITrainer> => {
  const existing = await TrainerModel.findOne({ userId });
  if (existing) throw new Error("Trainer profile already exists for this user");

  // systemPrompt is generated from the profile, never accepted from the body.
  const { systemPrompt: _ignored, ...rest } = data;

  const trainer = new TrainerModel({
    userId,
    ...rest,
    systemPrompt: buildSystemPrompt(rest),
  });
  return await trainer.save();
};

// ─────────────────────────────────────────────────────────────
// UPDATE TRAINER PROFILE
// ─────────────────────────────────────────────────────────────

export const updateTrainerService = async (
  trainerId: string,
  updates: Partial<ITrainer>,
  actor: TrainerMutationActor,
) => {
  await assertTrainerMutationAuthorized(trainerId, actor);

  // Protect fields that should never be set directly here
  delete (updates as any).userId;
  delete (updates as any).subscriberCount;
  delete (updates as any).systemPrompt; // generated, not client-supplied

  const existing = await TrainerModel.findById(trainerId);
  if (!existing) throw new Error("Trainer not found");

  // Regenerate systemPrompt if any of the fields it's derived from changed.
  const SOURCE_FIELDS: (keyof ITrainer)[] = [
    "name",
    "bio",
    "certifications",
    "specialty",
    "trainingStyleTags",
  ];
  const finalUpdates: Partial<ITrainer> = { ...updates };
  if (SOURCE_FIELDS.some((f) => f in updates)) {
    finalUpdates.systemPrompt = buildSystemPrompt({
      name: updates.name ?? existing.name,
      bio: updates.bio ?? existing.bio,
      certifications: updates.certifications ?? existing.certifications,
      specialty: updates.specialty ?? existing.specialty,
      trainingStyleTags: updates.trainingStyleTags ?? existing.trainingStyleTags,
    });
  }

  return await TrainerModel.findByIdAndUpdate(
    trainerId,
    { $set: finalUpdates },
    { new: true },
  );
};

// ─────────────────────────────────────────────────────────────
// DELETE TRAINER (cascade handled in service layer)
// ─────────────────────────────────────────────────────────────

export const deleteTrainerService = async (
  trainerId: string,
  actor: TrainerMutationActor,
) => {
  await assertTrainerMutationAuthorized(trainerId, actor);

  // Note: in production also clean up blocks/exercises/steps/knowledgePack
  await TrainerModel.findByIdAndDelete(trainerId);
  return { message: "Trainer deleted" };
};

// ─────────────────────────────────────────────────────────────
// GET TRAINER DASHBOARD STATS (for logged-in trainer)
// ─────────────────────────────────────────────────────────────

export const getTrainerDashboardStatsService = async (
  userId: string,
  role: string = "trainer",
) => {
  const trainer = await TrainerModel.findOne({ userId });
  if (!trainer && role !== "admin") {
    return {
      trainerId: null,
      trainerName: "Trainer",
      activeUsersCount: 0,
      newUsersThisWeek: { calendarWeek: 0, rolling7Days: 0 },
      contentStats: { total: 0, published: 0, draft: 0 },
      mealsAssigned: 0,
      workoutBlocksStats: { total: 0, approved: 0, aiGenerated: 0 },
    };
  }

  // Admin preview has no Trainer document of its own. An empty filter means
  // the preview reflects the same real records trainers see, across trainers.
  const trainerFilter = trainer ? { trainerId: trainer._id } : {};

  // 1. Active Users (Subscriptions with status: "active" for this trainer)
  const activeUsersCount = await SubscriptionModel.countDocuments({
    ...trainerFilter,
    status: "active",
  });

  // 2. New Users This Week (Subscriptions created/started this week)
  const now = new Date();

  // Rolling 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const newUsersRolling7DaysCount = await SubscriptionModel.countDocuments({
    ...trainerFilter,
    createdAt: { $gte: sevenDaysAgo },
  });

  // Calendar week (starting Monday)
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
  const startOfWeek = new Date(now.setDate(diff));
  startOfWeek.setHours(0, 0, 0, 0);

  const newUsersThisWeekCount = await SubscriptionModel.countDocuments({
    ...trainerFilter,
    createdAt: { $gte: startOfWeek },
  });

  // 3. Total Content (ContentModel)
  const totalContentCount = await ContentModel.countDocuments({
    ...trainerFilter,
  });

  const publishedContentCount = await ContentModel.countDocuments({
    ...trainerFilter,
    isPublished: true,
  });

  const draftContentCount = await ContentModel.countDocuments({
    ...trainerFilter,
    isPublished: false,
  });

  // 4. Assigned plans. Nutrition-only plans count as meal assignments;
  // plans with workout weeks count as workout assignments.
  const [mealsAssignedCount, workoutsAssignedCount] = await Promise.all([
    WorkoutPlanModel.countDocuments({
      ...trainerFilter,
      nutritionNotes: { $exists: true, $nin: ["", null] },
    }),
    WorkoutPlanModel.countDocuments({
      ...trainerFilter,
      "weeks.0": { $exists: true },
    }),
  ]);

  const approvedWorkoutBlocksCount = await ExerciseBlockModel.countDocuments({
    ...trainerFilter,
    isApproved: true,
  });

  const aiGeneratedWorkoutBlocksCount = await ExerciseBlockModel.countDocuments({
    ...trainerFilter,
    isAiGenerated: true,
  });

  return {
    trainerId: trainer?._id ?? null,
    trainerName: trainer?.name ?? "Admin",
    activeUsersCount,
    newUsersThisWeek: {
      calendarWeek: newUsersThisWeekCount,
      rolling7Days: newUsersRolling7DaysCount,
    },
    contentStats: {
      total: totalContentCount,
      published: publishedContentCount,
      draft: draftContentCount,
    },
    mealsAssigned: mealsAssignedCount,
    workoutBlocksStats: {
      total: workoutsAssignedCount,
      approved: approvedWorkoutBlocksCount,
      aiGenerated: aiGeneratedWorkoutBlocksCount,
    },
  };
};

export const getTrainerClientsService = async (
  userId: string,
  role: string = "trainer",
) => {
  const trainer = await TrainerModel.findOne({ userId }).select("_id").lean();
  if (!trainer && role !== "admin") {
    return [];
  }

  const query: Record<string, unknown> = { status: "active" };
  if (trainer) query.trainerId = trainer._id;

  const subscriptions = await SubscriptionModel.find(query)
    .populate(
      "userId",
      "firstName lastName email profilePicture primaryGoal fitnessLevel createdAt",
    )
    .populate("trainerId", "name")
    .sort({ createdAt: -1 })
    .lean();

  return subscriptions
    .filter((subscription: any) => subscription.userId)
    .map((subscription: any) => {
      const client = subscription.userId;
      const clientId = String(client._id);
      const trainerName =
        typeof subscription.trainerId === "object"
          ? subscription.trainerId?.name || ""
          : "";

      return {
        id: clientId,
        name: [client.firstName, client.lastName].filter(Boolean).join(" "),
        email: client.email || "",
        profilePicture: client.profilePicture || "",
        primaryGoal: client.primaryGoal || "",
        fitnessLevel: client.fitnessLevel || "",
        joinedAt: subscription.createdAt,
        trainerName,
      };
    });
};
