import { NotificationModel } from "../notifications/notification.model";
import { createHash, randomUUID } from "crypto";
import mongoose, { ClientSession, Types } from "mongoose";
import { openSandboxPayments } from "./marketplace.sandbox";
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
const checkoutDisabled = "Paid session checkout is not configured. No payment has been taken.";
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
  if (amounts.totalCents > 0) blockers.push(checkoutDisabled);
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
  return commitBooking(viewer, raw);
}

// Internal sandbox path only. Public booking requests never supply a payment ID.
async function commitBooking(viewer: Viewer, raw: unknown, capturedId?: string) {
  const input = bookingSchema.parse(raw);
  const { idempotencyKey, ...quoteInput } = input;
  const requestHash = createHash("sha256").update(JSON.stringify(quoteInput)).digest("hex");
  const previous = await TrainerBookingModel.findOne({ customerId: viewer.user._id, idempotencyKey })
    .select("+requestHash +venueAddress");
  if (previous) {
    if (capturedId && String(previous._id) !== capturedId) return fail(409, "Payment conflict.");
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
      if (capturedId && String(duplicate._id) !== capturedId) return fail(409, "Payment conflict.");
      if ((duplicate.tenantId || null) !== viewer.tenantId) return fail(404, "Booking not found.");
      if (duplicate.requestHash !== requestHash) return fail(409, "This request key was used for another booking.");
      return bookingView(duplicate, viewer);
    }
    const quote = await buildQuote(currentViewer, quoteInput, session);
    if (capturedId) {
      if (quote.mode !== "gym" || quote.totalCents <= 0 || quote.blockers.length !== 1 ||
          quote.blockers[0] !== checkoutDisabled) return fail(409, "Paid appointment no longer available.");
      const capture = await mongoose.connection.collection("trainer_sandbox_captures").findOne({
        bookingId: capturedId, tenantId: viewer.tenantId, amountCents: quote.totalCents,
        currency: quote.currency, status: "captured",
      }, { session });
      if (!capture) return fail(409, "Payment verification required.");
      const bound = await mongoose.connection.collection("trainer_sandbox_orders").updateOne({
        bookingId: capturedId, customerId: String(viewer.user._id), requestHash, idempotencyKey,
        merchantId: capture.merchantId, chargeId: capture.paymentId, state: "bound",
        startsAt: quote.startsAt, endsAt: quote.endsAt,
      }, { $set: { state: "booked" } }, { session });
      if (!bound.modifiedCount) return fail(409, "Checkout details changed.");
      await mongoose.connection.collection("trainer_sandbox_intents").updateOne(
        {bookingId:capturedId,held:true},{$set:{held:false}},{session});
    } else if (!quote.canBook) return fail(409, quote.blockers.join(" "));
    await overlap(viewer, quote.trainerId, quote.startsAt, quote.endsAt, session);
    const id = new Types.ObjectId(capturedId);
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
      tenantId: viewer.tenantId, status: "pending", paymentStatus: capturedId ? "paid" : "not_required",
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
    const refund = row.paymentStatus === "paid" && ["cancelled","rejected"].includes(status);
    if (refund) {
      const queued = await mongoose.connection.collection("trainer_sandbox_orders").updateOne(
        { bookingId: id, state: "booked" }, { $set: { state: "refund_pending" } }, { session });
      if (!queued.modifiedCount) return fail(409, "Payment record unavailable.");
    }
    const changed = await TrainerBookingModel.findOneAndUpdate({ _id: row._id, status: row.status },
      { $set: { status, ...(refund ? { paymentStatus: "refund_pending" } : {}) } }, { new: true, session }).select("+venueAddress");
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
    if (row.paymentStatus === "paid") {
      if (quote.mode !== "gym" || quote.totalCents !== row.totalCents || quote.currency !== row.currency ||
          quote.blockers.length !== 1 || quote.blockers[0] !== checkoutDisabled)
        return fail(409, "Choose an eligible appointment at the same price.");
    } else if (!quote.canBook) return fail(409, quote.blockers.join(" "));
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
  if (paymentStatus !== "not_required") {
    const order = await mongoose.connection.collection("trainer_sandbox_orders").findOne({
      bookingId: String(row._id), customerId: String(row.customerId), tenantId: viewer.tenantId,
      state: paymentStatus === "paid" ? "booked" : paymentStatus,
    });
    const refunded = paymentStatus === "refunded";
    const capture = order && await mongoose.connection.collection("trainer_sandbox_captures").findOne({
      bookingId: order.bookingId, merchantId: order.merchantId, paymentId: order.chargeId,
      tenantId: viewer.tenantId, amountCents: totalCents, currency, status: refunded ? "refunded" : "captured",
    });
    if (!capture || !Number.isSafeInteger(totalCents) || !totalCents || totalCents < 0 ||
        priceCents !== totalCents || feeCents !== 0 || currency !== "USD" ||
        !["paid","refund_pending","refunded"].includes(paymentStatus))
      return fail(409, "Payment receipt requires reconciliation.");
    const refundedCents = refunded ? totalCents : order?.refundedCents ?? 0;
    if (!Number.isSafeInteger(refundedCents) || refundedCents < 0 ||
        (!refunded && refundedCents >= totalCents) || (paymentStatus === "paid" && refundedCents !== 0))
      return fail(409, "Refund totals could not be verified.");
    return { bookingId: String(row._id), paymentStatus, priceCents, feeCents, totalCents, currency,
      createdAt: row.createdAt, refundedCents, netCents: totalCents - refundedCents,
      environment: "sandbox" };
  }
  if (![priceCents, feeCents, totalCents].every(n => Number.isSafeInteger(n) && Number(n) >= 0) ||
      priceCents == null || feeCents == null || totalCents !== priceCents + feeCents ||
      currency !== "USD" || paymentStatus !== "not_required" || totalCents !== 0) {
    return fail(409, "Booking totals could not be verified. Please contact support.");
  }
  return { bookingId: String(row._id), paymentStatus: row.paymentStatus,
    priceCents: row.priceCents, feeCents: row.feeCents, totalCents: row.totalCents,
    currency: row.currency, createdAt: row.createdAt };
}

// No public route. A trusted checkout worker supplies the sandbox charge reference.
// Scope the entire rehearsal to an isolated test database.
export async function sandboxBookingFlow(merchant: {id:string; sandboxKey:string}, request: typeof fetch) {
  const db = mongoose.connection;
  if (process.env.NODE_ENV !== "test" || !db.name.startsWith("fittech_test_"))
    throw Error("Isolated booking rehearsal only");
  const payments = await openSandboxPayments(db, merchant, request);
  const orders = db.collection("trainer_sandbox_orders");
  await orders.createIndex({bookingId:1},{unique:true});
  await orders.createIndex({merchantId:1,chargeId:1},{unique:true});
  await orders.createIndex({customerId:1,idempotencyKey:1},{unique:true});
  const intents = db.collection("trainer_sandbox_intents");
  await intents.createIndex({customerId:1,idempotencyKey:1},{unique:true});
  await intents.createIndex({trainerId:1,slotId:1},{unique:true,partialFilterExpression:{held:true}});
  return {
    // Private test database only. No public endpoint or live credentials.
    async checkout(viewer: Viewer, raw: unknown, source: string) {
      const {idempotencyKey,...input} = bookingSchema.parse(raw);
      const key = {customerId:String(viewer.user._id),idempotencyKey};
      const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
      const prior = await intents.findOne(key);
      if (prior) {
        if (prior.requestHash !== requestHash || prior.merchantId !== merchant.id ||
            prior.tenantId !== viewer.tenantId || prior.state !== "bound")
          return fail(409,"Checkout already attempted. Reconcile before retrying.");
        return this.complete(viewer,raw,prior.chargeId);
      }
      if (typeof source !== "string" || !/^clv_[a-zA-Z0-9_-]{4,250}$/.test(source))
        return fail(400,"A Clover sandbox token is required.");
      const quote = await buildQuote(viewer,input);
      if (quote.mode !== "gym" || quote.totalCents <= 0 || quote.currency !== "USD" ||
          quote.blockers.length !== 1 || quote.blockers[0] !== checkoutDisabled)
        return fail(409,"Checkout unavailable.");
      const providerKey = randomUUID();
      // A timeout leaves a durable hold. Never automatically repeat a financial POST.
      const intent = await intents.insertOne({...key,merchantId:merchant.id,tenantId:viewer.tenantId,
        requestHash,providerKey,trainerId:quote.trainerId,slotId:quote.slotId,startsAt:quote.startsAt,
        endsAt:quote.endsAt,totalCents:quote.totalCents,state:"unconfirmed",held:true,createdAt:new Date()
      }).catch((e:unknown)=>{
        if ((e as {code?:number})?.code === 11000) return fail(409,"Checkout already in progress.");
        throw e;
      });
      const selector={_id:intent.insertedId};
      const response = await request("https://scl-sandbox.dev.clover.com/v1/charges",{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
        headers:{Authorization:"Bearer "+merchant.sandboxKey,"Content-Type":"application/json","Idempotency-Key":providerKey},
        body:JSON.stringify({amount:quote.totalCents,currency:"usd",source,captured:true})
      });
      const result = await response.json();
      if (!response.ok || result?.livemode !== false || typeof result.id !== "string" ||
          !/^[a-zA-Z0-9_-]{1,128}$/.test(result.id))
        return fail(409,"Sandbox payment unconfirmed. Reconcile before retrying.");
      const chargeId = result.id;
      await intents.updateOne(selector,{$set:{chargeId,state:"review"}});
      const bookingId = await this.prepare(viewer,raw,chargeId,quote);
      await intents.updateOne(selector,{$set:{bookingId,state:"bound"}});
      return this.complete(viewer,raw,chargeId);
    },
    async prepare(viewer: Viewer, raw: unknown, chargeId: string, original?: Awaited<ReturnType<typeof buildQuote>>) {
      const {idempotencyKey,...input} = bookingSchema.parse(raw);
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(chargeId)) return fail(400,"Invalid charge reference.");
      const quote = await buildQuote(viewer,input);
      if (original && (quote.totalCents !== original.totalCents || +quote.startsAt !== +original.startsAt ||
          +quote.endsAt !== +original.endsAt)) return fail(409,"Quote changed. Payment review required.");
      if (quote.mode !== "gym" || quote.totalCents <= 0 || quote.blockers.length !== 1 ||
          quote.blockers[0] !== checkoutDisabled) return fail(409,"Checkout unavailable.");
      const key = {customerId:String(viewer.user._id),idempotencyKey};
      const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
      const binding = {...key,requestHash,merchantId:merchant.id,chargeId,tenantId:viewer.tenantId,
        startsAt:quote.startsAt,endsAt:quote.endsAt,totalCents:quote.totalCents};
      const order = await orders.findOneAndUpdate(binding,{$setOnInsert:{
        ...binding,bookingId:String(new Types.ObjectId()),state:"bound",
      }},{upsert:true,returnDocument:"after"}).catch(async (error: unknown) => {
        // Concurrent requests can collide on either unique index. Only replay an exact binding.
        if ((error as {code?: number})?.code !== 11000) throw error;
        const existing = await orders.findOne(binding);
        if (!existing) return fail(409,"Checkout reference already used for different details.");
        return existing;
      });
      if (!order || order.state !== "bound") return fail(409,"Checkout already processed.");
      await payments.bind({...quote,bookingId:order.bookingId,merchantId:merchant.id,tenantId:viewer.tenantId},chargeId);
      return order.bookingId as string;
    },
    async complete(viewer: Viewer, raw: unknown, chargeId: string) {
      const {idempotencyKey,...input} = bookingSchema.parse(raw);
      const order = await orders.findOne({merchantId:merchant.id,chargeId,customerId:String(viewer.user._id),
        tenantId:viewer.tenantId,idempotencyKey,requestHash:createHash("sha256").update(JSON.stringify(input)).digest("hex")});
      if (!order || !["bound","booked"].includes(order.state)) return fail(409,"Checkout unavailable.");
      if (order.state === "booked") return bookingView(await participantBooking(viewer,order.bookingId),viewer);
      const capture = await payments.reconcile(chargeId);
      if (!capture || capture.bookingId !== order.bookingId) return fail(409,"Capture not verified.");
      try {
        return await commitBooking(viewer,raw,order.bookingId);
      } catch (error) {
        // A capture without a reservation must remain visible for compensation.
        await orders.updateOne({_id:order._id,state:"bound"},{$set:{state:"refund_pending"}});
        throw error;
      }
    },
    // At most one dispatch. An uncertain provider result requires reconciliation,
    // never an automatic second refund. This does not mark a refund as settled.
    async requestRefund(bookingId: string, send: (instruction: {
      chargeId:string; amountCents:number; currency:string; idempotencyKey:string;
    }) => Promise<void>) {
      return dispatchSandboxRefund(bookingId,merchant.id,send);
    },
    async reconcileRefund(bookingId: string) {
      const order = await orders.findOne({bookingId,merchantId:merchant.id,state:{$in:["refund_pending","refunded"]}});
      if (!order) return fail(409,"No refund pending.");
      if (order.state === "refunded") return "refunded";
      const response = await request("https://scl-sandbox.dev.clover.com/v1/charges/"+order.chargeId,{
        method:"GET",redirect:"error",signal:AbortSignal.timeout(8000),
        headers:{Authorization:"Bearer "+merchant.sandboxKey,Accept:"application/json"},
      });
      if (!response.ok) return "refund_pending";
      const c = await response.json();
      if (!c || c.id !== order.chargeId || c.livemode !== false || c.amount !== order.totalCents ||
          typeof c.currency !== "string" || c.currency.toUpperCase() !== "USD" ||
          !Number.isSafeInteger(c.amount_refunded) || c.amount_refunded <= 0 ||
          c.amount_refunded > order.totalCents) return "refund_pending";
      if (c.amount_refunded < order.totalCents) {
        // Provider totals are cumulative. An older callback must not reverse a credit.
        await orders.updateOne({_id:order._id,state:"refund_pending"},
          {$max:{refundedCents:c.amount_refunded}});
        return "refund_pending";
      }
      if (c.refunded !== true) return "refund_pending";
      return withTransaction(async session => {
        const done = await orders.updateOne({_id:order._id,state:"refund_pending"},
          {$set:{state:"refunded",refundedCents:order.totalCents,refundedAt:new Date()}},{session});
        if (!done.modifiedCount) return "refunded";
        const ledger = await db.collection("trainer_sandbox_captures").updateOne({
          bookingId,merchantId:merchant.id,paymentId:order.chargeId,tenantId:order.tenantId,
          amountCents:order.totalCents,currency:"USD",status:"captured",
        },{$set:{status:"refunded"}},{session});
        if (!ledger.modifiedCount) return fail(409,"Capture mismatch.");
        const booking = await TrainerBookingModel.findById(bookingId).session(session);
        if (booking) {
          if (booking.paymentStatus !== "refund_pending" || booking.totalCents !== order.totalCents ||
              !["cancelled","rejected"].includes(booking.status)) return fail(409,"Booking mismatch.");
          booking.paymentStatus = "refunded";
          await booking.save({session});
        }
        return "refunded";
      });
    },
  };
}

async function dispatchSandboxRefund(bookingId:string, merchantId:string, send:(instruction:{
  chargeId:string; amountCents:number; currency:string; idempotencyKey:string;
})=>Promise<void>) {
  const db = mongoose.connection;
  const orders = db.collection("trainer_sandbox_orders");
  const instruction = await withTransaction(async session => {
    const order = await orders.findOneAndUpdate({
      bookingId,merchantId,state:"refund_pending",refundRequestedAt:{$exists:false},
      refundedCents:{$exists:false},
    },{$set:{refundRequestedAt:new Date()}},{returnDocument:"after",session});
    if (!order) return null;
    const capture = await db.collection("trainer_sandbox_captures").findOne({
      bookingId,merchantId,paymentId:order.chargeId,tenantId:order.tenantId,
      amountCents:order.totalCents,currency:"USD",status:"captured",
    },{session});
    if (!capture) return fail(409,"Cannot refund an unverified payment.");
    return {chargeId:String(order.chargeId),amountCents:Number(order.totalCents),
      currency:"USD",idempotencyKey:"refund-"+bookingId};
  });
  if (!instruction) return false;
  await send(instruction);
  return true;
}
