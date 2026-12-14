import { Request, Response } from "express";
import { JwtPayloadWithUser } from "../../middlewares/userVerification";
import {
  getAchievementOverview,
  getAchievementUnlocks,
  markAchievementPresented,
  markAchievementShared,
} from "./achievement.service";

export const getAchievements = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    const pendingOnly = req.query.pending === "true";
    const data = pendingOnly
      ? await getAchievementUnlocks(userId, true)
      : await getAchievementOverview(userId);
    res.status(200).json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const presentedAchievement = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    await markAchievementPresented(userId, req.params.achievementId);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const sharedAchievement = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req.user as JwtPayloadWithUser).id;
    await markAchievementShared(userId, req.params.achievementId);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};