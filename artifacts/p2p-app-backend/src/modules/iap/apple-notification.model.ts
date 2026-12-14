import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  notificationUUID: { type: String, required: true },
  environment: { type: String, required: true, enum: ["Production", "Sandbox"] },
  notificationType: { type: String, required: true },
  receivedAt: { type: Date, default: Date.now },
  outcome: { type: String, required: true },
});
schema.index({ notificationUUID: 1, environment: 1 }, { unique: true });
// No raw signed payload, receipt, or private account data is retained.
export const AppleNotificationModel = mongoose.models.AppleNotification ||
  mongoose.model("AppleNotification", schema);
