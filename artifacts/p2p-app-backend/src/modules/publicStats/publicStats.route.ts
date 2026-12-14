import { Router } from "express";
import { TrainerModel } from "../trainer/trainer.model";
import { UserModel } from "../user/user.model";

const router = Router();

router.get("/stats", async (_req, res, next) => {
  try {
    const [totalAppAccounts, activeMemberUsers, activeTrainerProfiles] =
      await Promise.all([
        UserModel.countDocuments({}),
        UserModel.countDocuments({ role: "user", isDeleted: { $ne: true } }),
        TrainerModel.countDocuments({ isActive: { $ne: false } }),
      ]);

    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=90");
    res.json({
      success: true,
      data: {
        totalAppAccounts,
        activeMemberUsers,
        activeTrainerProfiles,
        liveUserCount: activeMemberUsers + activeTrainerProfiles,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

export const PublicStatsRoutes = router;