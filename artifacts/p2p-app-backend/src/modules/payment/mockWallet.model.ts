import mongoose, { Schema } from "mongoose";

// A separate collection keeps test credits out of payments and trainer earnings.
const mockWalletSchema = new Schema({
  _id: { type: String, required: true },
  balanceCents: { type: Number, required: true, default: 0 },
  refills: [{
    _id: false,
    key: { type: String, required: true },
    amountCents: { type: Number, required: true },
    createdAt: { type: Date, required: true },
  }],
}, { timestamps: true });

export const MockWalletModel = mongoose.model("MockWallet", mockWalletSchema);
