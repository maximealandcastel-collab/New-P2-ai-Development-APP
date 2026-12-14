import mongoose, { Document, Schema } from "mongoose";

export const GYM_APPLE_PRODUCT_IDS = [
  "p2p_gym_starter_monthly",
  "p2p_gym_pro_monthly",
] as const;

export type GymAppleProductId = (typeof GYM_APPLE_PRODUCT_IDS)[number];

export interface IGymApplication extends Document {
  applicationId: string;
  schemaVersion: number;
  gymName: string;
  shortCode?: string;
  gymType?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  website?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactRole?: string;
  locationCount: number;
  activeMembers: number;
  tier: string;
  authorizedRepresentative: boolean;
  reviewConsent: boolean;
  tenantId?: string;
  franchiseId?: string;
  franchiseName?: string;
  locationId?: string;
  locationAddress?: string;
  rawPayload?: Record<string, unknown>;
  applicantUserId?: mongoose.Types.ObjectId;
  status: "pending_review" | "approved" | "rejected";
  productId: GymAppleProductId;
  appAccountToken: string;
  appleBillingStatus: "not_started" | "prepared" | "verified" | "failed";
  appleTransactionId?: string;
  appleOriginalTransactionId?: string;
  appleExpiresDate?: Date;
  appleVerifiedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const gymApplicationSchema = new Schema<IGymApplication>(
  {
    applicationId: { type: String, required: true, unique: true, index: true },
    schemaVersion: { type: Number, default: 2 },
    gymName: { type: String, required: true, trim: true },
    shortCode: { type: String, trim: true, uppercase: true },
    gymType: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zip: { type: String, trim: true },
    website: { type: String, trim: true },
    logoUrl: { type: String, trim: true },
    primaryColor: { type: String, trim: true },
    secondaryColor: { type: String, trim: true },
    contactName: { type: String, trim: true },
    contactEmail: { type: String, trim: true, lowercase: true, index: true },
    contactPhone: { type: String, trim: true },
    contactRole: { type: String, trim: true },
    locationCount: { type: Number, default: 1, min: 1 },
    activeMembers: { type: Number, default: 0, min: 0 },
    tier: { type: String, default: "starter", trim: true },
    authorizedRepresentative: { type: Boolean, required: true, default: false },
    reviewConsent: { type: Boolean, required: true, default: false },
    tenantId: { type: String, trim: true },
    franchiseId: { type: String, trim: true },
    franchiseName: { type: String, trim: true },
    locationId: { type: String, trim: true },
    locationAddress: { type: String, trim: true },
    rawPayload: { type: Schema.Types.Mixed },
    applicantUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    status: {
      type: String,
      enum: ["pending_review", "approved", "rejected"],
      default: "pending_review",
      index: true,
    },
    productId: {
      type: String,
      enum: GYM_APPLE_PRODUCT_IDS,
      required: true,
      default: "p2p_gym_starter_monthly",
    },
    appAccountToken: { type: String, required: true, unique: true, index: true },
    appleBillingStatus: {
      type: String,
      enum: ["not_started", "prepared", "verified", "failed"],
      default: "not_started",
    },
    appleTransactionId: { type: String, trim: true },
    appleOriginalTransactionId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    appleExpiresDate: { type: Date },
    appleVerifiedAt: { type: Date },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true },
  },
  { timestamps: true },
);

export const GymApplicationModel = mongoose.model<IGymApplication>(
  "GymApplication",
  gymApplicationSchema,
);

export interface IStaffAccessRequest extends Document {
  requestId: string;
  tenantId?: string;
  gymName?: string;
  applicantName?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  requestedRole?: string;
  notes?: string;
  rawPayload?: Record<string, unknown>;
  status: "pending_review" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const staffAccessRequestSchema = new Schema<IStaffAccessRequest>(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, trim: true, index: true },
    gymName: { type: String, trim: true },
    applicantName: { type: String, trim: true },
    applicantEmail: { type: String, trim: true, lowercase: true, index: true },
    applicantPhone: { type: String, trim: true },
    requestedRole: { type: String, trim: true },
    notes: { type: String, trim: true },
    rawPayload: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ["pending_review", "approved", "rejected"],
      default: "pending_review",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true },
  },
  { timestamps: true },
);

export const StaffAccessRequestModel = mongoose.model<IStaffAccessRequest>(
  "StaffAccessRequest",
  staffAccessRequestSchema,
);
