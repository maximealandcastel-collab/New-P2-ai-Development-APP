import mongoose, { Schema, Types } from "mongoose";

export interface ITrainerMessage {
  _id?: Types.ObjectId;
  senderUserId: Types.ObjectId;
  senderRole: "user" | "trainer";
  content: string;
  createdAt: Date;
  readAt?: Date;
}

export interface ITrainerConversation {
  userId: Types.ObjectId;
  trainerId: Types.ObjectId;
  messages: ITrainerMessage[];
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const trainerMessageSchema = new Schema<ITrainerMessage>(
  {
    senderUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderRole: {
      type: String,
      enum: ["user", "trainer"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    createdAt: { type: Date, default: Date.now },
    readAt: { type: Date },
  },
  { _id: true },
);

const trainerConversationSchema = new Schema<ITrainerConversation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    trainerId: {
      type: Schema.Types.ObjectId,
      ref: "Trainer",
      required: true,
      index: true,
    },
    messages: { type: [trainerMessageSchema], default: [] },
    lastMessageAt: { type: Date, index: true },
  },
  { timestamps: true },
);

trainerConversationSchema.index(
  { userId: 1, trainerId: 1 },
  { unique: true },
);

export const TrainerConversationModel =
  (mongoose.models
    .TrainerConversation as mongoose.Model<ITrainerConversation>) ||
  mongoose.model<ITrainerConversation>(
    "TrainerConversation",
    trainerConversationSchema,
  );