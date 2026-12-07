import mongoose, { Schema, Document } from "mongoose";

// ─────────────────────────────────────────────────────────────
// SUB-SCHEMA: Partner Withdrawal Request
// ─────────────────────────────────────────────────────────────
export interface IPartnerWithdrawal {
  _id?: mongoose.Types.ObjectId;
  requestedAt: Date;
  amountCents: number;
  paymentMethod: "paypal" | "bank_transfer" | "zelle" | "cashapp" | "clover";
  paymentEmail: string;
  status: "pending" | "paid" | "rejected";
  adminNote?: string;
  processedAt?: Date;
}

const partnerWithdrawalSchema = new Schema<IPartnerWithdrawal>(
  {
    requestedAt: { type: Date, default: Date.now },
    amountCents: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ["paypal", "bank_transfer", "zelle", "cashapp", "clover"],
      required: true,
    },
    paymentEmail: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "paid", "rejected"],
      default: "pending",
    },
    adminNote: { type: String },
    processedAt: { type: Date },
  },
  { _id: true },
);

// ─────────────────────────────────────────────────────────────
// SUB-SCHEMA: Bank / Payout Account Info
// Stored so admin can process payouts via Clover or any
// payment processor when ready. Fields are freeform strings
// so the schema never needs to change when processors do.
// ─────────────────────────────────────────────────────────────
export interface IAffiliateBankInfo {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;   // last 4 stored for display; full stored encrypted-at-rest via MongoDB
  routingNumber?: string;
  accountType?: "checking" | "savings";
  // Flexible extra fields — e.g. Clover merchant ID, Zelle email, PayPal
  notes?: string;
  updatedAt?: Date;
}

const bankInfoSchema = new Schema<IAffiliateBankInfo>(
  {
    accountHolderName: { type: String },
    bankName: { type: String },
    accountNumber: { type: String },
    routingNumber: { type: String },
    accountType: { type: String, enum: ["checking", "savings"] },
    notes: { type: String },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

// ─────────────────────────────────────────────────────────────
// MAIN AFFILIATE SCHEMA
// ─────────────────────────────────────────────────────────────
export interface IAffiliate extends Document {
  name: string;
  email?: string;              // optional — for sending them reports
  phone?: string;              // optional contact
  promoCode: string;           // uppercase, shared with users (e.g. "MARCUS")
  revenueSharePercent: number; // e.g. 60
  balanceCents: number;        // available for withdrawal
  totalEarnedCents: number;    // all-time credited
  totalWithdrawnCents: number; // all-time paid out
  withdrawals: IPartnerWithdrawal[];
  bankInfo?: IAffiliateBankInfo; // payout account details
  isActive: boolean;           // soft-disable without deleting
  notes?: string;              // internal admin notes
  createdAt: Date;
  updatedAt: Date;
}

const affiliateSchema = new Schema<IAffiliate>(
  {
    name: { type: String, required: true },
    email: { type: String },
    phone: { type: String },
    promoCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    revenueSharePercent: { type: Number, required: true, default: 60 },
    balanceCents: { type: Number, default: 0 },
    totalEarnedCents: { type: Number, default: 0 },
    totalWithdrawnCents: { type: Number, default: 0 },
    withdrawals: [partnerWithdrawalSchema],
    bankInfo: { type: bankInfoSchema },
    isActive: { type: Boolean, default: true },
    notes: { type: String },
  },
  { timestamps: true },
);

export const AffiliateModel =
  (mongoose.models.Affiliate as mongoose.Model<IAffiliate>) ||
  mongoose.model<IAffiliate>("Affiliate", affiliateSchema);
