import { Types } from "mongoose";
import { TrainerModel } from "../trainer/trainer.model";

type WorkoutUser = {
  _id: Types.ObjectId;
  role?: string;
  subscribedTrainer?: Types.ObjectId;
};

export const resolveWorkoutTrainer = async (
  user: WorkoutUser,
  preferredTrainerId?: unknown,
) => {
  const assignedTrainerId = preferredTrainerId || user.subscribedTrainer;
  if (assignedTrainerId && Types.ObjectId.isValid(String(assignedTrainerId))) {
    const assignedTrainer = await TrainerModel.findById(assignedTrainerId);
    if (assignedTrainer) return assignedTrainer;
  }

  // Trainer/admin accounts are allowed to test the user workout flow, but they
  // do not subscribe to themselves. Prefer their own trainer profile.
  if (user.role === "trainer" || user.role === "admin") {
    const ownTrainer = await TrainerModel.findOne({
      userId: user._id,
      isActive: { $ne: false },
    });
    if (ownTrainer) return ownTrainer;
  }

  // Workout generation is available to every authenticated user, including
  // users who have not selected a paid trainer yet. Use the platform's
  // seeded default coach as the programming context without subscribing the
  // user or changing booking entitlements.
  return (
    (await TrainerModel.findOne({
      isDefault: true,
      isActive: { $ne: false },
    })) ||
    (await TrainerModel.findOne({
      isBuiltIn: true,
      isActive: { $ne: false },
    }).sort({ onboardingPriority: 1, createdAt: 1 }))
  );
};