import { Schema, model } from "mongoose";

export const TENANT_ROLES = [
  "member",
  "trainer",
  "staff",
  "admin",
  "owner",
] as const;

export type TenantRole = (typeof TENANT_ROLES)[number];

const roleCodeSchema = new Schema(
  {
    role: { type: String, enum: TENANT_ROLES, required: true },
    codeHash: { type: String, required: true, select: false },
    active: { type: Boolean, default: true },
    rotatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const tenantAccessSchema = new Schema(
  {
    tenantId: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true },
    isLive: { type: Boolean, default: false, index: true },
    // Approved public configuration; only server/admin code may write this.
    branding: {
      logoUrl: String,
      primaryColor: String,
      secondaryColor: String,
      accentColor: String,
      slogan: String,
      timezone: String,
    },
    locations: [{
      _id: false, id: { type: String, required: true },
      name: String, address: String, city: String, state: String, zipCode: String,
    }],
    roleCodes: { type: [roleCodeSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const TenantAccessModel = model(
  "TenantAccess",
  tenantAccessSchema,
);