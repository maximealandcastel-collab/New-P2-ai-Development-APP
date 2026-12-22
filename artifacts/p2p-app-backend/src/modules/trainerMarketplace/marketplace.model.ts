import { Schema, model } from "mongoose";

const slot = new Schema({
  id: { type: String, required: true }, mode: { type: String, required: true },
  startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true },
  reservedBy: { type: Schema.Types.ObjectId, default: null },
}, { _id: false });
const service = new Schema({
  mode: { type: String, enum: ["gym", "home", "virtual"], required: true },
  durationMinutes: { type: Number, required: true }, priceCents: { type: Number, required: true },
  currency: { type: String, enum: ["USD"], required: true },
}, { _id: false });
const offering = new Schema({
  trainerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  tenantId: { type: String, default: null, index: true },
  enabled: { type: Boolean, default: false },
  venueName: { type: String, default: "" }, venueAddress: { type: String, default: "" },
  venuePublished: { type: Boolean, default: false },
  serviceZip: { type: String, default: "" },
  areaLatitude: Number, areaLongitude: Number,
  latitude: { type: Number, default: null }, longitude: { type: Number, default: null },
  timezone: { type: String, default: "UTC" }, serviceRadiusKm: { type: Number, default: 0 },
  // Only a separately authorized clearance process can set these.
  homeVisitsApproved: { type: Boolean, default: false },
  videoReady: { type: Boolean, default: false },
  services: { type: [service], default: [] }, slots: { type: [slot], default: [] },
}, { timestamps: true });
offering.index({ tenantId: 1, enabled: 1, venuePublished: 1, latitude: 1, longitude: 1 });
export const TrainerOfferingModel = model("TrainerMarketplaceOffering", offering);

const booking = new Schema({
  trainerId: { type: Schema.Types.ObjectId, required: true, index: true },
  trainerUserId: { type: Schema.Types.ObjectId, required: true, index: true },
  customerId: { type: Schema.Types.ObjectId, required: true, index: true },
  tenantId: { type: String, default: null, index: true },
  trainerName: String, customerName: String, slotId: String, mode: String,
  venueCategory: String, venueName: String, venueAddress: { type: String, select: false },
  startsAt: Date, endsAt: Date, durationMinutes: Number,
  priceCents: Number, feeCents: Number, totalCents: Number, currency: String,
  status: { type: String, enum: ["pending", "confirmed", "en_route", "in_progress", "completed", "cancelled", "rejected"], default: "pending", index: true },
  paymentStatus: { type: String, enum: ["not_required", "paid", "refund_pending", "refunded"], required: true },
  shareFitnessContext: { type: Boolean, default: false },
  idempotencyKey: { type: String, required: true, select: false },
  requestHash: { type: String, required: true, select: false },
}, { timestamps: true });
booking.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
booking.index({ trainerId: 1, startsAt: 1, endsAt: 1, status: 1 });
export const TrainerBookingModel = model("TrainerMarketplaceBooking", booking);
const message = new Schema({
  bookingId: { type: Schema.Types.ObjectId, required: true, index: true },
  senderId: { type: Schema.Types.ObjectId, required: true },
  text: { type: String, required: true, maxlength: 2000 },
}, { timestamps: true });
message.index({ bookingId: 1, createdAt: 1 });
export const BookingMessageModel = model("TrainerMarketplaceMessage", message);
