import { NotificationModel } from "../notifications/notification.model";
import { createHash } from "crypto";
import mongoose, { ClientSession, Types } from "mongoose";
import { TrainerBookingModel, TrainerOfferingModel } from "./marketplace.model";
import { Viewer, trainerFor } from "./marketplace.catalog";
import { activeBookingStatuses, reservedOverlap, quoteAmounts, assertTransition, bookingSchema, fail, quoteSchema } from "./marketplace.policy";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import { IAPSubscriptionModel } from "../iap/iap.model";
import { SubscriptionModel } from "../subscription/subscription.model";
import { resolveStoreProduct } from "../iap/store-policy";

const notices = {
  requested: "A customer requested a training session.",
  confirmed: "Your trainer confirmed your session.",
  rejected: "Your trainer declined your session request.",
  cancelled: "Your training session was cancelled.",
  rescheduled: "Your training session has a new time and is waiting for confirmation.",
  en_route: "Your trainer is on the way.",
  in_progress: "Your training session has started.",
  completed: "Your training session is complete.",
};

// Persist with the booking so transaction retries cannot duplicate inbox entries.
// Do not include home addresses, health context or contact information.
async function notifyParticipant(row: { _id: unknown; trainerUserId?: unknown; customerId?: unknown },
  viewer: Viewer, event: keyof typeof notices, session: ClientSession) {
  const trainerActed = String(row.trainerUserId) === String(viewer.user._id);
  await NotificationModel.create([{
    userId: trainerActed ? row.customerId : row.trainerUserId,
    bookingId: String(row._id), status: event,
    userMsgTittle: "Trainer booking", userMsg: notices[event],
  }], { session });
}

async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } catch (error: any) {
    if (error?.code === 20 || /Transaction numbers are only allowed|replica set/i.test(error?.message || ""))
      return fail(503, "Booking requires a transaction-capable database. No appointment was changed.");
    throw error;
  } finally { await session.endSession(); }
}
export async function hasBookingAccess(viewer: Viewer, session?: ClientSession) {
  const now = new Date(), userId = viewer.user._id;
  if (await SubscriptionModel.exists({ userId, status: "active", startDate: { $lte: now }, endDate: { $gt: now } }).session(session || null)) return true;
  const iaps = await IAPSubscriptionModel.find({ userId }).session(session || null).lean();
  if (iaps.some(i => i.status === "active" && i.startDate <= now && i.endDate > now &&
    resolveStoreProduct(i.productId)?.accessTier)) return true;
  const user = viewer.user;
  const managed = iaps.some(i => user.subscriptionEndDate &&
    new Date(user.subscriptionEndDate).getTime() === i.endDate.getTime());
  return !managed && user.subscriptionTier !== "free" && !!user.subscriptionTier &&
    !!user.subscriptionEndDate && new Date(user.subscriptionEndDate) > now;
}
export async function buildQuote(viewer: Viewer, raw: unknown, session?: ClientSession, allowedReservation?: string) {
  const input = quoteSchema.parse(raw);
  const trainer = await trainerFor(viewer, input.trainerId, session);
  let query = TrainerOfferingModel.findOne({ trainerId: trainer._id, tenantId: viewer.tenantId });
  if (session) query = query.session(session);
  const offering = await query;
  const slot = offering?.slots.find(s => s.id === input.slotId);
  if (!offering || !slot) return fail(404, "This trainer has not published that availability.");
  if (reservedOverlap(slot, offering.slots, allowedReservation)) return fail(409, "This appointment is no longer available.");
  if (slot.startsAt.getTime() <= Date.now()) return fail(409, "Choose a future appointment.");
  const durationMinutes = (slot.endsAt.getTime() - slot.startsAt.getTime()) / 60000;
  const service = offering.services.find(s => s.mode === slot.mode && s.durationMinutes === durationMinutes);
  if (!service) return fail(409, "This service changed. Reload the trainer profile.");
  if (slot.mode === "gym" && !["partner_gym", "my_facility"].includes(input.venueCategory) ||
      slot.mode === "home" && input.venueCategory !== "client_location" ||
      slot.mode === "virtual" && input.venueCategory !== "virtual")
    return fail(400, "Choose a meeting location that matches this service.");
  const blockers: string[] = [];
  if (!trainer.isVerified || !offering.enabled) blockers.push("This trainer has not enabled approved session bookings.");
  if (String(trainer.userId) === String(viewer.user._id)) blockers.push("You cannot book your own trainer profile.");
  const trainerUser = await UserModel.findById(trainer.userId).select("isDeleted isVerified role tenantId").session(session || null).lean();
  if (!trainerUser || trainerUser.isDeleted || !trainerUser.isVerified || trainerUser.role !== "trainer")
    blockers.push("This trainer account is not available for bookings.");
  if (!(await hasBookingAccess(viewer, session))) blockers.push("An active app subscription is required to book a trainer.");
  const amounts = quoteAmounts(service.priceCents, service.currency);
  if (amounts.totalCents > 0) blockers.push("Paid session checkout is not configured. No payment has been taken.");
  if (slot.mode === "home") {
    if (!offering.homeVisitsApproved) blockers.push("Home visits require approved safety and insurance checks.");
    // No address-geocoding/travel/clearance integration has been configured.
    // Never treat a typed address or client radius claim as verified eligibility.
    blockers.push("Home-visit address and travel eligibility verification is not configured.");
  }
  if (slot.mode === "virtual") blockers.push("Live trainer video sessions are not configured.");
  if (slot.mode === "gym" && (!offering.venueName || !offering.venueAddress))
    blockers.push("This trainer must configure a meeting venue.");
  if (input.venueCategory === "partner_gym") {
    const locations = viewer.tenant?.locations || [];
    if (!viewer.tenantId || !locations.some((l: any) =>
      l.address && l.address.trim().toLowerCase() === offering.venueAddress.trim().toLowerCase()))
      blockers.push("This venue has not been verified as an approved location for your gym.");
  }
  return {
    trainerId: String(trainer._id), trainerName: trainer.name, slotId: slot.id, mode: slot.mode,
    startsAt: slot.startsAt, endsAt: slot.endsAt, durationMinutes,
    venueCategory: input.venueCategory,
    venueName: slot.mode === "home" ? "Client location" : slot.mode === "virtual" ? "Virtual session" : offering.venueName,
    venueAddress: slot.mode === "home" ? input.address || "" : slot.mode === "virtual" ? "" : offering.venueAddress,
    ...amounts, canBook: blockers.length === 0, blockers,
  };
}
export function bookingView(row: any, viewer: Viewer) {
  const trainer = String(row.trainerUserId) === String(viewer.user._id);
  const hideHomeAddress = row.mode === "home" && trainer && ["pending", "rejected", "cancelled"].includes(row.status);
  return {
    id: String(row._id), trainerId: String(row.trainerId), trainerUserId: String(row.trainerUserId),
    customerId: String(row.customerId), customerName: row.customerName, trainerName: row.trainerName,
    tenantId: row.tenantId || null, slotId: row.slotId, mode: row.mode,
    venueCategory: row.venueCategory, venueName: row.venueName,
    venueAddress: hideHomeAddress ? "" : row.venueAddress || "",
    startsAt: row.startsAt, endsAt: row.endsAt, durationMinutes: row.durationMinutes,
    priceCents: row.priceCents, feeCents: row.feeCents, totalCents: row.totalCents,
    currency: row.currency, status: row.status, paymentStatus: row.paymentStatus,
    shareFitnessContext: row.shareFitnessContext, isTrainer: trainer,
    createdAt: row.createdAt, updatedAt: row.updatedAt,
  };
}
export async function participantBooking(viewer: Viewer, id: string, session?: ClientSession) {
  if (!Types.ObjectId.isValid(id)) return fail(404, "Booking not found.");
  let query = TrainerBookingModel.findOne({
    _id: id, tenantId: viewer.tenantId,
    $or: [{ customerId: viewer.user._id }, { trainerUserId: viewer.user._id }],
  }).select("+venueAddress");
  if (session) query = query.session(session);
  const row = await query;
  if (!row) return fail(404, "Booking not found.");
  return row;
}
async function overlap(viewer: Viewer, trainerId: any, start: Date, end: Date, session: ClientSession, except?: string) {
  const row = await TrainerBookingModel.exists({
    ...(except ? { _id: { $ne: except } } : {}),
    $or: [{ trainerId }, { customerId: viewer.user._id }],
    status: { $in: activeBookingStatuses }, startsAt: { $lt: end }, endsAt: { $gt: start },
  }).session(session);
  if (row) fail(409, "This time conflicts with an existing appointment.");
}
export async function createBooking(viewer: Viewer, raw: unknown) {
  const input = bookingSchema.parse(raw);
  const { idempotencyKey, ...quoteInput } = input;
  const requestHash = createHash("sha256").update(JSON.stringify(quoteInput)).digest("hex");
  const previous = await TrainerBookingModel.findOne({ customerId: viewer.user._id, idempotencyKey })
    .select("+requestHash +venueAddress");
  if (previous) {
    if (previous.requestHash !== requestHash) return fail(409, "This request key was used for a different booking.");
    if ((previous.tenantId || null) !== viewer.tenantId) return fail(404, "Booking not found.");
    return bookingView(previous, viewer);
  }
  return withTransaction(async session => {
    // Serializes concurrent appointments by the same customer, even across trainers.
    const userLock = await UserModel.updateOne({ _id: viewer.user._id, isDeleted: { $ne: true },
      tenantId: viewer.tenantId ? viewer.tenantId : { $in: [null, ""] } }, { $inc: { __v: 1 } }, { session });
    if (!userLock.matchedCount) return fail(409, "Your account context changed. Sign in again.");
    const currentCustomer = await UserModel.findById(viewer.user._id).session(session).lean();
    if (!currentCustomer || !currentCustomer.isVerified) return fail(403, "Your account is not available.");
    const currentViewer = { ...viewer, user: currentCustomer };
    const duplicate = await TrainerBookingModel.findOne({ customerId: viewer.user._id, idempotencyKey })
      .select("+requestHash +venueAddress").session(session);
    if (duplicate) {
      if ((duplicate.tenantId || null) !== viewer.tenantId) return fail(404, "Booking not found.");
      if (duplicate.requestHash !== requestHash) return fail(409, "This request key was used for another booking.");
      return bookingView(duplicate, viewer);
    }
    const quote = await buildQuote(currentViewer, quoteInput, session);
    if (!quote.canBook) return fail(409, quote.blockers.join(" "));
    await overlap(viewer, quote.trainerId, quote.startsAt, quote.endsAt, session);
    const id = new Types.ObjectId();
    const reserved = await TrainerOfferingModel.updateOne({
      trainerId: quote.trainerId, tenantId: viewer.tenantId, enabled: true,
      slots: { $elemMatch: { id: quote.slotId, reservedBy: null } },
    }, { $set: { "slots.$.reservedBy": id }, $inc: { __v: 1 } }, { session });
    if (!reserved.modifiedCount) return fail(409, "This appointment is no longer available.");
    const trainer = await trainerFor(viewer, quote.trainerId, session);
    await lockApprovedTrainer(viewer, trainer._id, trainer.userId, session);
    const [row] = await TrainerBookingModel.create([{
      _id: id, ...quote, trainerUserId: trainer.userId, customerId: viewer.user._id,
      customerName: `${currentCustomer.firstName || ""} ${currentCustomer.lastName || ""}`.trim() || "Member",
      tenantId: viewer.tenantId, status: "pending", paymentStatus: "not_required",
      shareFitnessContext: input.shareFitnessContext, idempotencyKey, requestHash,
    }], { session });
    await notifyParticipant(row, viewer, "requested", session);
    return bookingView(row, viewer);
  });
}
export async function changeBookingStatus(viewer: Viewer, id: string, status: string) {
  return withTransaction(async session => {
    const row = await participantBooking(viewer, id, session);
    const isTrainer = String(row.trainerUserId) === String(viewer.user._id);
    if (isTrainer && viewer.user.role !== "trainer") return fail(403, "Only the currently authorized trainer can manage this request.");
    // A lost response can trigger a retry after the slot has already been reused.
    if (row.status === status && (status === "cancelled" || (isTrainer && ["confirmed", "rejected"].includes(status))))
      return bookingView(row, viewer);
    assertTransition(row.status, status, isTrainer, row.mode || "");
    if (isTrainer && !["cancelled", "rejected"].includes(status))
      await lockApprovedTrainer(viewer, row.trainerId, row.trainerUserId, session);
    const earlyWindow = status === "en_route" ? 2 * 3600000 : status === "completed" ? 0 : 15 * 60000;
    if (["in_progress", "completed", "en_route"].includes(status) && row.startsAt &&
      row.startsAt.getTime() > Date.now() + earlyWindow)
      return fail(409, "It is too early to start this appointment.");
    const changed = await TrainerBookingModel.findOneAndUpdate({ _id: row._id, status: row.status },
      { $set: { status } }, { new: true, session }).select("+venueAddress");
    if (!changed) return fail(409, "Booking changed. Reload before trying again.");
    if (["cancelled", "rejected"].includes(status))
      await TrainerOfferingModel.updateOne({ trainerId: row.trainerId,
        slots: { $elemMatch: { id: row.slotId, reservedBy: row._id } } },
      { $set: { "slots.$.reservedBy": null }, $inc: { __v: 1 } }, { session });
    await notifyParticipant(changed, viewer, status as keyof typeof notices, session);
    return bookingView(changed, viewer);
  });
}
export async function rescheduleBooking(viewer: Viewer, id: string, slotId: string) {
  return withTransaction(async session => {
    const row = await participantBooking(viewer, id, session);
    if (!["pending", "confirmed"].includes(row.status)) return fail(409, "This appointment cannot be rescheduled.");
    const isTrainer = String(row.trainerUserId) === String(viewer.user._id);
    if (isTrainer && viewer.user.role !== "trainer") return fail(403, "Only the currently authorized trainer can manage this request.");
    // A replay after acceptance must not reopen the request.
    if (row.slotId === slotId) return bookingView(row, viewer);
    await UserModel.updateOne({ _id: row.customerId }, { $inc: { __v: 1 } }, { session });
    const customer = await UserModel.findById(row.customerId).session(session).lean();
    if (!customer || customer.isDeleted || !customer.isVerified ||
      (customer.tenantId || null) !== viewer.tenantId) return fail(403, "Customer is unavailable in this gym context.");
    const quote = await buildQuote({ ...viewer, user: customer }, { trainerId: String(row.trainerId), slotId,
      venueCategory: row.venueCategory, address: row.venueAddress,
      shareFitnessContext: row.shareFitnessContext }, session, String(row._id));
    if (!quote.canBook) return fail(409, quote.blockers.join(" "));
    // The booked customer's conflicts, not the trainer actor's, must be checked.
    await lockApprovedTrainer(viewer, row.trainerId, row.trainerUserId, session);
    await overlap({ ...viewer, user: customer }, row.trainerId, quote.startsAt, quote.endsAt, session, id);
    const offering = await TrainerOfferingModel.findOne({ trainerId: row.trainerId }).session(session);
    if (!offering) return fail(404, "Trainer availability is unavailable.");
    const slot = offering.slots.find(s => s.id === slotId);
    if (!slot || slot.reservedBy && String(slot.reservedBy) !== id) return fail(409, "This appointment is no longer available.");
    for (const old of offering.slots) if (String(old.reservedBy) === id) old.reservedBy = null;
    slot.reservedBy = row._id;
    await offering.save({ session });
    Object.assign(row, quote, { status: "pending" });
    await row.save({ session });
    await notifyParticipant(row, viewer, "rescheduled", session);
    return bookingView(row, viewer);
  });
}

async function lockApprovedTrainer(viewer: Viewer, trainerId: any, userId: any, session: ClientSession) {
  // Writes participate in the same transaction, so an approval/tenant/role
  // revocation racing with a reservation causes a retry, never a stale grant.
  const account = await UserModel.updateOne({
    _id: userId, role: "trainer", isVerified: true, isDeleted: { $ne: true },
    tenantId: viewer.tenantId ? viewer.tenantId : { $in: [null, ""] },
  }, { $inc: { __v: 1 } }, { session });
  const profile = await TrainerModel.updateOne({
    _id: trainerId, userId, isActive: true, isVerified: true,
  }, { $inc: { __v: 1 } }, { session });
  if (!account.matchedCount || !profile.matchedCount) return fail(403, "This trainer is no longer approved for bookings.");
}

export async function bookingReceipt(viewer: Viewer, id: string) {
  const row = await participantBooking(viewer, id);
  // Never render an incomplete or inconsistent ledger entry as a free receipt.
  const {priceCents, feeCents, totalCents, currency, paymentStatus} = row;
  if (![priceCents, feeCents, totalCents].every(n => Number.isSafeInteger(n) && Number(n) >= 0) ||
      priceCents == null || feeCents == null || totalCents !== priceCents + feeCents ||
      currency !== "USD" || paymentStatus !== "not_required" || totalCents !== 0) {
    return fail(409, "Booking totals could not be verified. Please contact support.");
  }
  return { bookingId: String(row._id), paymentStatus: row.paymentStatus,
    priceCents: row.priceCents, feeCents: row.feeCents, totalCents: row.totalCents,
    currency: row.currency, createdAt: row.createdAt };
}
