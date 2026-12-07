import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import {
  getAchievements,
  presentedAchievement,
  sharedAchievement,
} from "./achievement.controller";

const router = Router();
const allowedRoles = guardRole(["admin", "user", "trainer"]);

router.get("/", allowedRoles, getAchievements);
router.patch("/:achievementId/presented", allowedRoles, presentedAchievement);
router.patch("/:achievementId/shared", allowedRoles, sharedAchievement);

export const AchievementRoutes = router;