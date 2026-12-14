import { TrainerModel } from "./trainer.model";
import { ExerciseBlockModel } from "../exerciseBlock/exerciseBlock.model";

export interface TrainerMutationActor {
  id: string;
  role?: string;
}

export const assertTrainerResourceAuthorized = async (
  trainerId: string,
  actor: TrainerMutationActor,
): Promise<void> => {
  await assertTrainerMutationAuthorized(trainerId, actor);
};

/**
 * Nested trainer resources must be owned by the route trainer as well as
 * authorized for mutation. This prevents a caller from combining an
 * authorized trainer ID with an unrelated block ID.
 */
export const assertExerciseBlockMutationAuthorized = async (
  trainerId: string,
  blockId: string,
  actor: TrainerMutationActor,
): Promise<void> => {
  await assertTrainerMutationAuthorized(trainerId, actor);

  const block = await ExerciseBlockModel.findById(blockId)
    .select("trainerId")
    .lean();
  if (!block) throw new Error("Block not found");
  if (String(block.trainerId) !== String(trainerId)) {
    throw new Error("Block does not belong to this trainer");
  }
};

/**
 * Trainer mutations are scoped to the authenticated trainer's own profile.
 * Global admins may manage any trainer, but tenant/member identities may not.
 */
export const assertTrainerMutationAuthorized = async (
  trainerId: string,
  actor: TrainerMutationActor,
): Promise<void> => {
  if (actor.role === "admin") return;

  const trainer = await TrainerModel.findById(trainerId).select("userId").lean();
  if (!trainer) throw new Error("Trainer not found");

  if (String(trainer.userId) !== String(actor.id)) {
    throw new Error("You may only manage your own trainer profile");
  }
};
