import { Request, Response } from "express";
import {
  getTrainerConversation,
  sendTrainerConversationMessage,
  setTrainerConversationTyping,
} from "./trainerConversation.service";

const participantRole = (req: Request): "user" | "trainer" => {
  const role = (req as any).user?.role;
  if (role !== "user" && role !== "trainer") {
    const error = new Error("Trainer messaging is available to customers and trainers");
    (error as any).statusCode = 403;
    throw error;
  }
  return role;
};

const sendError = (res: Response, error: any) => {
  res.status(error?.statusCode || 500).json({
    success: false,
    message: error?.message || "Unable to load trainer conversation",
  });
};

export const loadTrainerConversation = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const user = (req as any).user;
    const data = await getTrainerConversation(
      user.id,
      participantRole(req),
      req.query.userId as string | undefined,
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendError(res, error);
  }
};

export const postTrainerConversationMessage = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const user = (req as any).user;
    const data = await sendTrainerConversationMessage(
      user.id,
      participantRole(req),
      String(req.body?.message || ""),
      req.body?.userId,
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    sendError(res, error);
  }
};

export const postTrainerConversationTyping = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const user = (req as any).user;
    await setTrainerConversationTyping(
      user.id,
      participantRole(req),
      req.body?.isTyping === true,
      req.body?.userId,
    );
    res.status(204).send();
  } catch (error) {
    sendError(res, error);
  }
};