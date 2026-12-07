import mongoose, { Schema } from "mongoose";

const phoneVerificationSchema = new Schema(
  {
    // normalised E.164 phone, e.g. "+12135551234"
    phone: { type: String, required: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    confirmed: { type: Boolean, default: false },
    confirmedAt: { type: Date, default: null },
    purpose: { type: String, enum: ["phone_verification"], required: true, default: "phone_verification" },
    codeHash: { type: String, required: true, select: false },
    attempts: { type: Number, default: 0 },
    // auto-expire unconfirmed docs after 10 minutes
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// TTL index — MongoDB removes doc when expiresAt passes (only if not confirmed)
phoneVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
phoneVerificationSchema.index({ phone: 1 });
phoneVerificationSchema.index({ userId: 1 });

export const PhoneVerificationModel = mongoose.model(
  "PhoneVerification",
  phoneVerificationSchema,
);
