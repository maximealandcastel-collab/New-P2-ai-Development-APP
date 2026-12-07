import mongoose, { Schema } from "mongoose";

// Selection is a preference, never a membership or an authorization grant.
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true },
  tenantId: { type: String, default: null },
  locationId: { type: String, default: null },
}, { timestamps: true });

export const EnterpriseSessionModel = mongoose.models.EnterpriseSession ||
  mongoose.model("EnterpriseSession", schema);
