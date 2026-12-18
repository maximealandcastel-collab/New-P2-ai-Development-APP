import { z } from "zod";

export class MarketplaceError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const fail = (status: number, message: string): never => { throw new MarketplaceError(status, message); };
export const modeSchema = z.enum(["gym", "home", "virtual"]);
export const serviceSchema = z.object({
  mode: modeSchema, durationMinutes: z.number().int().min(15).max(240),
  priceCents: z.number().int().min(0).max(1000000), currency: z.literal("USD"),
}).strict();
export const slotSchema = z.object({
  id: z.string().uuid().optional(),
  startsAt: z.string().datetime({ offset: true }), endsAt: z.string().datetime({ offset: true }),
  mode: modeSchema,
}).strict();
export const offeringSchema = z.object({
  enabled: z.boolean(), venueName: z.string().trim().max(150).default(""),
  venueAddress: z.string().trim().max(400).default(""),
  venuePublished: z.boolean().optional(),
  serviceZip: z.string().trim().regex(/^(?:[0-9]{5})?$/).optional(),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  timezone: z.string().max(80).default("UTC"),
  serviceRadiusKm: z.number().min(0).max(160).default(0),
  services: z.array(serviceSchema).max(24), slots: z.array(slotSchema).max(160),
}).strict();
export const quoteSchema = z.object({
  trainerId: z.string().regex(/^[a-f\d]{24}$/i),
  slotId: z.string().uuid(),
  venueCategory: z.enum(["partner_gym", "my_facility", "client_location", "virtual"]),
  address: z.string().trim().max(400).optional(),
  shareFitnessContext: z.boolean().default(false),
}).strict();
export const bookingSchema = quoteSchema.extend({
  idempotencyKey: z.string().regex(/^[a-zA-Z0-9_-]{16,128}$/),
});
export const activeBookingStatuses = ["pending", "confirmed", "en_route", "in_progress"];
export type BookingStatus = "pending" | "confirmed" | "en_route" | "in_progress" | "completed" | "cancelled" | "rejected";
export function assertTransition(from: string, to: string, trainer: boolean, mode: string) {
  const trainerNext: Record<string, string[]> = {
    pending: ["confirmed", "rejected"],
    confirmed: ["en_route", "in_progress", "cancelled"],
    en_route: ["in_progress", "cancelled"],
    in_progress: ["completed"],
  };
  const allowed = trainer ? trainerNext[from] ?? [] :
    (["pending", "confirmed", "en_route"].includes(from) ? ["cancelled"] : []);
  if (!allowed.includes(to) || (mode === "virtual" && to === "en_route"))
    fail(409, "This booking status change is not allowed.");
}
export function validateOffering(input: z.infer<typeof offeringSchema>, now = Date.now()) {
  try { new Intl.DateTimeFormat("en", { timeZone: input.timezone }); }
  catch { fail(400, "Choose a valid time zone."); }
  if ((input.latitude === null) !== (input.longitude === null)) fail(400, "Both venue coordinates are required.");
  const keys = new Set<string>(), ids = new Set<string>();
  for (const s of input.services) {
    const key = `${s.mode}:${s.durationMinutes}`;
    if (keys.has(key)) fail(400, "Duplicate service duration.");
    keys.add(key);
  }
  for (const s of input.slots) {
    const start = Date.parse(s.startsAt), end = Date.parse(s.endsAt);
    if (end <= start || end - start > 240 * 60000) fail(400, "Availability must be a valid interval up to four hours.");
    // Existing reserved/past slots are retained by the service, not submitted as new availability.
    if (start <= now || start > now + 180 * 86400000) fail(400, "New availability must be in the next 180 days.");
    if (!keys.has(`${s.mode}:${(end - start) / 60000}`)) fail(400, "Every slot must match an offered service duration.");
    if (s.id && ids.has(s.id)) fail(400, "Duplicate availability slot.");
    if (s.id) ids.add(s.id);
  }
}
type Window = { startsAt: Date; endsAt: Date; reservedBy?: unknown };

// Half-open intervals allow adjacent sessions and alternative service durations.
export function reservedOverlap(slot: Window, reservations: Window[], except?: string) {
  return reservations.some(other => other.reservedBy && String(other.reservedBy) !== except &&
    other.startsAt < slot.endsAt && other.endsAt > slot.startsAt);
}

export function quoteAmounts(priceCents: number, currency: string) {
  if (!Number.isSafeInteger(priceCents) || priceCents < 0 || priceCents > 1000000 || currency !== "USD")
    return fail(409, "Invalid service price. Reload the trainer profile.");
  return { priceCents, feeCents: 0, totalCents: priceCents, currency };
}

export function distanceKm(lat: number, lng: number, otherLat: number, otherLng: number) {
  const rad = (n: number) => n * Math.PI / 180;
  const a = Math.sin(rad(otherLat - lat) / 2) ** 2 +
    Math.cos(rad(lat)) * Math.cos(rad(otherLat)) * Math.sin(rad(otherLng - lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}
