import { locate } from "./marketplace.geo";
import { Router, Request, Response } from "express";
import { z, ZodError } from "zod";
import { guardRole } from "../../middlewares/roleGuard";
import { TrainerBookingModel, TrainerOfferingModel, BookingMessageModel } from "./marketplace.model";
import { catalog, ownOffering, ownTrainer, offeringView, saveOffering, trainerFor, trainerView, viewerFor, Viewer } from "./marketplace.catalog";
import { bookingView, buildQuote, changeBookingStatus, createBooking, participantBooking, rescheduleBooking } from "./marketplace.booking";
import { fail, MarketplaceError } from "./marketplace.policy";

type Operation = (req: Request, viewer: Viewer) => Promise<any>;
function endpoint(operation: Operation) {
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const viewer = await viewerFor((req.user as any)?.id);
      return res.json({ success: true, data: await operation(req, viewer) });
    } catch (e: any) {
      if (e instanceof ZodError) return res.status(400).json({
        success: false, message: e.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      if (e instanceof MarketplaceError) return res.status(e.status).json({ success: false, message: e.message });
      if (e?.code === 11000) return res.status(409).json({ success: false, message: "This request changed. Reload and try again." });
      // No addresses, account documents, request bodies, or provider payloads in logs/responses.
      console.error("[trainer-marketplace] Request failed", e?.name || "Error");
      return res.status(503).json({ success: false, message: "Trainer booking is temporarily unavailable. Please retry." });
    }
  };
}
const router = Router();
router.use(guardRole(["user", "trainer", "admin"]));
// Per-process burst control. Deployments with replicas should also enforce a shared edge limit.
const requests = new Map<string, {until: number; count: number}>();
function throttle(max: number) {
  return (req: Request, res: Response, next: () => void) => {
    const key = req.path + ":" + (req.user as any)?.id;
    const now = Date.now();
    if (requests.size > 5000) {
      requests.forEach((value, k) => { if (value.until <= now) requests.delete(k); });
    }
    let bucket = requests.get(key);
    if (!bucket || bucket.until <= now) {
      bucket = {until: now + 60000, count: 0};
      requests.set(key, bucket);
    }
    if (++bucket.count > max) {
      res.status(429).json({success:false, message:"Too many searches. Please retry shortly."});
      return;
    }
    next();
  };
}
router.get("/map", throttle(90), endpoint((req, viewer) => catalog(viewer, req.query, true)));
router.post("/geocode", throttle(12), endpoint(async (req) => {
  const address = z.string().trim().min(3).max(400).parse(req.body?.address);
  return locate(address);
}));
router.get("/catalog", throttle(120), endpoint((req, viewer) => catalog(viewer, req.query)));
router.get("/me/offering", endpoint((_req, viewer) => ownOffering(viewer)));
router.put("/me/offering", guardRole(["trainer"]), throttle(20), endpoint((req, viewer) => saveOffering(viewer, req.body)));
router.get("/trainers/:id", endpoint(async (req, viewer) => {
  const trainer = await trainerFor(viewer, req.params.id);
  const offering = await TrainerOfferingModel.findOne({ trainerId: trainer._id, tenantId: viewer.tenantId }).lean();
  return trainerView(trainer, offering);
}));
router.post("/quotes", endpoint((req, viewer) => buildQuote(viewer, req.body)));
router.post("/bookings", endpoint((req, viewer) => createBooking(viewer, req.body)));
router.get("/bookings", endpoint(async (_req, viewer) => {
  const rows = await TrainerBookingModel.find({
    tenantId: viewer.tenantId,
    $or: [{ customerId: viewer.user._id }, { trainerUserId: viewer.user._id }],
  }).select("+venueAddress").sort({ startsAt: -1 }).limit(200).lean();
  const trainer = await ownTrainer(viewer).catch(e => {
    if (e instanceof MarketplaceError && e.status === 403) return null;
    throw e;
  });
  return { bookings: rows.map(row => bookingView(row, viewer)), trainerId: trainer ? String(trainer._id) : null };
}));
router.get("/bookings/:id", endpoint(async (req, viewer) =>
  bookingView(await participantBooking(viewer, req.params.id), viewer)));
router.patch("/bookings/:id/status", endpoint((req, viewer) => {
  const { status } = z.object({ status: z.enum(["confirmed", "rejected", "en_route", "in_progress", "completed", "cancelled"]) }).strict().parse(req.body);
  return changeBookingStatus(viewer, req.params.id, status);
}));
router.post("/bookings/:id/reschedule", endpoint((req, viewer) => {
  const { slotId } = z.object({ slotId: z.string().uuid() }).strict().parse(req.body);
  return rescheduleBooking(viewer, req.params.id, slotId);
}));
router.patch("/bookings/:id/consent", endpoint(async (req, viewer) => {
  const { shareFitnessContext } = z.object({ shareFitnessContext: z.boolean() }).strict().parse(req.body);
  const row = await participantBooking(viewer, req.params.id);
  if (String(row.customerId) !== String(viewer.user._id)) return fail(403, "Only the member controls fitness-data consent.");
  row.shareFitnessContext = shareFitnessContext;
  await row.save();
  return bookingView(row, viewer);
}));
router.get("/bookings/:id/receipt", endpoint(async (req, viewer) => {
  const row = await participantBooking(viewer, req.params.id);
  return { bookingId: String(row._id), paymentStatus: row.paymentStatus,
    priceCents: row.priceCents, feeCents: row.feeCents, totalCents: row.totalCents,
    currency: row.currency, createdAt: row.createdAt };
}));
router.get("/bookings/:id/messages", endpoint(async (req, viewer) => {
  const row = await participantBooking(viewer, req.params.id);
  const messages = await BookingMessageModel.find({ bookingId: row._id }).sort({ createdAt: -1, _id: -1 }).limit(200).lean();
  return { messages: messages.reverse().map(m => ({ id: String(m._id),
    senderId: String(m.senderId), text: m.text, createdAt: m.createdAt })),
    currentUserId: String(viewer.user._id) };
}));
router.post("/bookings/:id/messages", endpoint(async (req, viewer) => {
  const { text } = z.object({ text: z.string().trim().min(1).max(2000) }).strict().parse(req.body);
  const row = await participantBooking(viewer, req.params.id);
  if (["cancelled", "rejected"].includes(row.status)) return fail(409, "Messaging is closed for this booking.");
  const message = await BookingMessageModel.create({ bookingId: row._id, senderId: viewer.user._id, text });
  return { id: String(message._id), senderId: String(message.senderId),
    text: message.text, createdAt: message.createdAt };
}));
export const TrainerMarketplaceRoutes = router;
