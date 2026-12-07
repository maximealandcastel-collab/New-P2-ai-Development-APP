import { randomUUID } from "crypto";
import { ClientSession, Types } from "mongoose";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import { TenantAccessModel } from "../tenantAccess/tenantAccess.model";
import { TrainerOfferingModel } from "./marketplace.model";
import { distanceKm, fail, offeringSchema, validateOffering } from "./marketplace.policy";

export const marketplaceCapabilities = Object.freeze({
  paidCheckout: false, videoSessions: false, liveTracking: false,
});
export type Viewer = { user: any; tenantId: string | null; tenant: any };
export async function viewerFor(id: string): Promise<Viewer> {
  if (!Types.ObjectId.isValid(id)) return fail(401, "Sign in to continue.");
  const user = await UserModel.findById(id).lean();
  if (!user || user.isDeleted || !user.isVerified) return fail(403, "Your account is not available.");
  const tenantId = user.tenantId || null;
  const tenant = tenantId ? await TenantAccessModel.findOne({ tenantId, isLive: true }).lean() : null;
  if (tenantId && !tenant) return fail(403, "This gym is not available.");
  return { user, tenantId, tenant };
}
async function visibleTrainerFilter(viewer: Viewer) {
  const owners = await UserModel.distinct("_id", viewer.tenantId ?
    { tenantId: viewer.tenantId, isDeleted: { $ne: true } } :
    { tenantId: { $exists: true, $nin: [null, ""] } });
  return { isActive: true, userId: viewer.tenantId ? { $in: owners } : { $nin: owners } };
}
export function offeringView(row: any) {
  if (!row) return null;
  return {
    trainerId: String(row.trainerId), tenantId: row.tenantId || null, enabled: row.enabled,
    venueName: row.venueName, venueAddress: row.venueAddress,
    latitude: row.latitude ?? null, longitude: row.longitude ?? null,
    timezone: row.timezone, serviceRadiusKm: row.serviceRadiusKm,
    homeVisitsApproved: row.homeVisitsApproved, videoReady: false,
    services: row.services.map((s: any) => ({
      mode: s.mode, durationMinutes: s.durationMinutes, priceCents: s.priceCents, currency: s.currency,
    })),
    slots: row.slots.filter((s: any) => new Date(s.endsAt).getTime() > Date.now()).map((s: any) => ({
      id: s.id, mode: s.mode, startsAt: s.startsAt, endsAt: s.endsAt,
      available: !s.reservedBy && new Date(s.startsAt).getTime() > Date.now(),
    })),
  };
}
export function trainerView(t: any, offering: any) {
  // Never return user account documents, credentials or internal clearance evidence.
  return {
    id: String(t._id), userId: String(t.userId), name: t.name, bio: t.bio || "",
    specialty: t.specialty || "", profileImage: t.profileImage || "",
    certifications: t.certifications || [], isVerified: t.isVerified === true,
    offering: offeringView(offering),
  };
}
export async function trainerFor(viewer: Viewer, id: string, session?: ClientSession) {
  if (!Types.ObjectId.isValid(id)) return fail(404, "Trainer not found.");
  const filter = await visibleTrainerFilter(viewer);
  const query = TrainerModel.findOne({ ...filter, _id: id });
  if (session) query.session(session);
  const trainer = await query.lean();
  if (!trainer) return fail(404, "Trainer not found.");
  return trainer;
}
export async function catalog(viewer: Viewer, params: Record<string, any>) {
  const page = Math.max(1, Math.min(1000, Math.floor(Number(params.page) || 1)));
  const limit = Math.max(1, Math.min(60, Math.floor(Number(params.limit) || 24)));
  const filter: any = await visibleTrainerFilter(viewer);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const venues = await TrainerOfferingModel.distinct("trainerId", {
      tenantId: viewer.tenantId, $or: [{ venueName: regex }, { venueAddress: regex }],
    });
    filter.$or = [{ name: regex }, { specialty: regex }, { bio: regex }, { _id: { $in: venues } }];
  }
  if (params.mode && !["gym", "home", "virtual"].includes(params.mode)) fail(400, "Unknown training mode.");
  if (params.mode) {
    filter._id = { $in: await TrainerOfferingModel.distinct("trainerId", {
      tenantId: viewer.tenantId, enabled: true, "services.mode": params.mode,
    }) };
  }
  const lat = params.lat !== undefined ? Number(params.lat) : null;
  const lng = params.lng !== undefined ? Number(params.lng) : null;
  if ((lat === null) !== (lng === null) || (lat !== null &&
    (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng!) > 180)))
    fail(400, "Choose valid search coordinates.");
  if (params.radiusKm !== undefined && (!Number.isFinite(Number(params.radiusKm)) ||
    Number(params.radiusKm) <= 0 || Number(params.radiusKm) > 500 || lat === null))
    fail(400, "A radius requires valid coordinates and must be at most 500 km.");
  // Geographic filtering precedes pagination; unlocated trainers remain discoverable
  // without a radius but never receive an invented map position or distance.
  let rows = await TrainerModel.find(filter).sort({ name: 1, _id: 1 }).lean();
  const offers = await TrainerOfferingModel.find({
    trainerId: { $in: rows.map(t => t._id) }, tenantId: viewer.tenantId,
  }).lean();
  const byId = new Map(offers.map(o => [String(o.trainerId), o]));
  let trainers = rows.map(t => {
    const offering = byId.get(String(t._id));
    const result: any = trainerView(t, offering);
    if (lat !== null && offering?.latitude != null && offering?.longitude != null)
      result.distanceKm = Math.round(distanceKm(lat, lng!, offering.latitude, offering.longitude) * 100) / 100;
    return result;
  });
  if (params.radiusKm !== undefined)
    trainers = trainers.filter(t => t.distanceKm !== undefined && t.distanceKm <= Number(params.radiusKm));
  if (lat !== null) trainers.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  const offset = (page - 1) * limit;
  return {
    trainers: trainers.slice(offset, offset + limit), page,
    hasMore: offset + limit < trainers.length, capabilities: marketplaceCapabilities,
    tenant: viewer.tenant ? { id: viewer.tenantId, name: viewer.tenant.displayName,
      branding: viewer.tenant.branding } : null,
  };
}
export async function ownTrainer(viewer: Viewer) {
  const trainer = await TrainerModel.findOne({ userId: viewer.user._id }).lean();
  if (!trainer) return fail(403, "Create your trainer profile first.");
  return trainer;
}
export async function ownOffering(viewer: Viewer) {
  const trainer = await ownTrainer(viewer);
  const row = await TrainerOfferingModel.findOne({ trainerId: trainer._id, tenantId: viewer.tenantId }).lean();
  return { trainerId: String(trainer._id), offering: offeringView(row) };
}
export async function saveOffering(viewer: Viewer, raw: unknown) {
  const input = offeringSchema.parse(raw);
  validateOffering(input);
  const trainer = await ownTrainer(viewer);
  const current = await TrainerOfferingModel.findOne({ trainerId: trainer._id });
  if (current && (current.tenantId || null) !== viewer.tenantId)
    return fail(409, "Your gym context changed. Contact support before updating existing bookings.");
  const reserved = (current?.slots || []).filter((s: any) => s.reservedBy);
  const reservedIds = new Set(reserved.map((s: any) => s.id));
  if (input.slots.some(s => s.id && reservedIds.has(s.id))) fail(409, "Reserved availability cannot be edited.");
  const slots = [...reserved.map((s: any) => s.toObject()), ...input.slots.map(s => ({
    id: s.id || randomUUID(), mode: s.mode, startsAt: new Date(s.startsAt),
    endsAt: new Date(s.endsAt), reservedBy: null,
  }))];
  const update = { ...input, tenantId: viewer.tenantId, slots };
  let saved;
  if (current) {
    saved = await TrainerOfferingModel.findOneAndUpdate(
      { _id: current._id, __v: current.__v },
      { $set: update, $inc: { __v: 1 } }, { new: true, runValidators: true });
    if (!saved) fail(409, "Availability changed. Reload before saving.");
  } else {
    saved = await TrainerOfferingModel.create({ trainerId: trainer._id, ...update });
  }
  return { trainerId: String(trainer._id), offering: offeringView(saved) };
}
