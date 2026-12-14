import { Types } from "mongoose";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import {
  ITrainerMessage,
  TrainerConversationModel,
} from "./trainerConversation.model";
import { emitTrainerMessage, emitTrainerTyping } from "../../utils/socket";

type ParticipantRole = "user" | "trainer";

interface ConversationAccess {
  customer: any;
  trainer: any;
  trainerUser: any;
}

const resolveAccess = async (
  requesterId: string,
  requesterRole: ParticipantRole,
  requestedUserId?: string,
): Promise<ConversationAccess> => {
  if (requesterRole === "user") {
    const customer = await UserModel.findById(requesterId);
    if (!customer) throw new Error("Customer not found");
    if (!customer.subscribedTrainer) {
      const error = new Error("Subscribe to a trainer before starting a conversation");
      (error as any).statusCode = 403;
      throw error;
    }

    const trainer = await TrainerModel.findById(customer.subscribedTrainer);
    if (!trainer || !trainer.isActive) throw new Error("Assigned trainer not found");
    const trainerUser = await UserModel.findById(trainer.userId);
    if (!trainerUser || trainerUser.isDeleted) throw new Error("Trainer account not found");
    return { customer, trainer, trainerUser };
  }

  const trainer = await TrainerModel.findOne({ userId: requesterId });
  if (!trainer) throw new Error("Trainer profile not found");
  if (!requestedUserId || !Types.ObjectId.isValid(requestedUserId)) {
    const error = new Error("A valid customer userId is required");
    (error as any).statusCode = 400;
    throw error;
  }

  const customer = await UserModel.findOne({
    _id: requestedUserId,
    subscribedTrainer: trainer._id,
    isDeleted: false,
  });
  if (!customer) {
    const error = new Error("This customer is not assigned to your trainer account");
    (error as any).statusCode = 403;
    throw error;
  }

  const trainerUser = await UserModel.findById(requesterId);
  if (!trainerUser) throw new Error("Trainer account not found");
  return { customer, trainer, trainerUser };
};

const serializeMessage = (message: any) => ({
  id: message._id?.toString(),
  senderUserId: message.senderUserId.toString(),
  senderRole: message.senderRole,
  content: message.content,
  createdAt: message.createdAt,
  readAt: message.readAt,
});

const serializeConversation = (
  conversation: any,
  access: ConversationAccess,
  requesterId: string,
) => ({
  id: conversation._id.toString(),
  currentUserId: requesterId,
  customer: {
    id: access.customer._id.toString(),
    name: `${access.customer.firstName} ${access.customer.lastName}`.trim(),
    firstName: access.customer.firstName,
    profileImage: access.customer.profilePicture,
  },
  trainer: {
    id: access.trainer._id.toString(),
    userId: access.trainerUser._id.toString(),
    name: access.trainer.name,
    specialty: access.trainer.specialty,
    profileImage: access.trainer.profileImage,
  },
  messages: conversation.messages.map(serializeMessage),
  lastMessageAt: conversation.lastMessageAt,
});

export const getTrainerConversation = async (
  requesterId: string,
  requesterRole: ParticipantRole,
  requestedUserId?: string,
) => {
  const access = await resolveAccess(
    requesterId,
    requesterRole,
    requestedUserId,
  );
  const conversation = await TrainerConversationModel.findOneAndUpdate(
    { userId: access.customer._id, trainerId: access.trainer._id },
    {
      $setOnInsert: {
        userId: access.customer._id,
        trainerId: access.trainer._id,
        messages: [],
      },
    },
    { new: true, upsert: true },
  );

  let changed = false;
  conversation.messages.forEach((message: any) => {
    if (
      message.senderUserId.toString() !== requesterId &&
      !message.readAt
    ) {
      message.readAt = new Date();
      changed = true;
    }
  });
  if (changed) await conversation.save();

  return serializeConversation(conversation, access, requesterId);
};

export const sendTrainerConversationMessage = async (
  requesterId: string,
  requesterRole: ParticipantRole,
  content: string,
  requestedUserId?: string,
) => {
  const cleanContent = content.trim();
  if (!cleanContent) {
    const error = new Error("Message is required");
    (error as any).statusCode = 400;
    throw error;
  }
  if (cleanContent.length > 2000) {
    const error = new Error("Message cannot exceed 2000 characters");
    (error as any).statusCode = 400;
    throw error;
  }

  const access = await resolveAccess(
    requesterId,
    requesterRole,
    requestedUserId,
  );
  const message: ITrainerMessage = {
    senderUserId: new Types.ObjectId(requesterId),
    senderRole: requesterRole,
    content: cleanContent,
    createdAt: new Date(),
  };

  const conversation = await TrainerConversationModel.findOneAndUpdate(
    { userId: access.customer._id, trainerId: access.trainer._id },
    {
      $setOnInsert: {
        userId: access.customer._id,
        trainerId: access.trainer._id,
      },
      $push: {
        messages: {
          $each: [message],
          $slice: -500,
        },
      },
      $set: { lastMessageAt: message.createdAt },
    },
    { new: true, upsert: true },
  );
  const savedMessage = conversation.messages[conversation.messages.length - 1];
  const responseMessage = serializeMessage(savedMessage);

  emitTrainerMessage(
    [
      access.customer._id.toString(),
      access.trainerUser._id.toString(),
    ],
    {
      conversationId: conversation._id.toString(),
      message: responseMessage,
    },
  );

  return {
    conversationId: conversation._id.toString(),
    message: responseMessage,
  };
};

export const setTrainerConversationTyping = async (
  requesterId: string,
  requesterRole: ParticipantRole,
  isTyping: boolean,
  requestedUserId?: string,
) => {
  const access = await resolveAccess(
    requesterId,
    requesterRole,
    requestedUserId,
  );
  const conversation = await TrainerConversationModel.findOneAndUpdate(
    { userId: access.customer._id, trainerId: access.trainer._id },
    {
      $setOnInsert: {
        userId: access.customer._id,
        trainerId: access.trainer._id,
        messages: [],
      },
    },
    { new: true, upsert: true },
  );
  const recipientUserId =
    requesterRole === "user"
      ? access.trainerUser._id.toString()
      : access.customer._id.toString();

  emitTrainerTyping(recipientUserId, {
    conversationId: conversation._id.toString(),
    senderUserId: requesterId,
    isTyping,
  });
};