import { forwardGeocode, GeocodingError, mapboxGeocodingEnabled } from "../location/mapboxGeocoding";
import { z } from "zod";
import { distanceKm, fail } from "./marketplace.policy";

export const boundsSchema = z.object({
  west: z.coerce.number().min(-180).max(180),
  east: z.coerce.number().min(-180).max(180),
  south: z.coerce.number().min(-90).max(90),
  north: z.coerce.number().min(-90).max(90),
}).refine(b => b.south <= b.north, "Invalid latitude bounds");

type Venue = {
  enabled: boolean; venuePublished?: boolean; venueName: string; venueAddress: string;
  latitude?: number | null; longitude?: number | null;
  services: {mode: string}[]; serviceRadiusKm: number; homeVisitsApproved: boolean;
  areaLatitude?: number | null; areaLongitude?: number | null;
};

export function published(row?: Venue | null) {
  return !!row && row.enabled && row.venuePublished === true &&
    typeof row.venueName === "string" && !!row.venueName.trim() &&
    typeof row.venueAddress === "string" && !!row.venueAddress.trim() &&
    Array.isArray(row.services) && row.services.every(s => !!s) &&
    row.services.some(s => s.mode === "gym") &&
    Number.isFinite(row.latitude) && Number.isFinite(row.longitude) &&
    Math.abs(row.latitude!) <= 90 && Math.abs(row.longitude!) <= 180;
}

export function nearby(row: Venue | undefined, lat: number, lng: number, radius: number, mode?: string) {
  if (!row?.enabled) return null;
  const offers = (m: string) => (!mode || mode === m) && row.services.some(s => s.mode === m);
  if (offers("gym") && published(row)) {
    const km = distanceKm(lat, lng, row.latitude!, row.longitude!);
    if (km <= radius) return {distanceKm: Math.round(km * 100) / 100};
  }
  // Do not expose service centroids or their exact distances.
  if (offers("home") && row.homeVisitsApproved && row.serviceRadiusKm > 0 &&
      row.areaLatitude != null && row.areaLongitude != null &&
      distanceKm(lat, lng, row.areaLatitude, row.areaLongitude) <= Math.min(radius, row.serviceRadiusKm))
    return {};
  return offers("virtual") ? {} : null;
}

// Configure a private Nominatim-compatible service approved for stored results.
let nextLookup = 0;
export async function locate(text: string, area = false, permanent = area) {
  if (mapboxGeocodingEnabled()) {
    try {
      return await forwardGeocode(text, area, permanent);
    } catch (error) {
      if (error instanceof GeocodingError) return fail(error.status, error.message);
      throw error;
    }
  }
  const origin = process.env.MARKETPLACE_GEOCODER_URL;
  if (!origin || !origin.startsWith("https://"))
    return fail(503, "Address lookup is unavailable. Enter public venue coordinates manually.");
  if (Date.now() < nextLookup) return fail(429, "Please wait a moment and try again.");
  nextLookup = Date.now() + 1100;
  const url = new URL(origin);
  url.searchParams.set(area ? "postalcode" : "q", text);
  if (area) url.searchParams.set("countrycodes", "us");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  let result;
  try {
    const response = await fetch(url, {
      redirect: "error", signal: AbortSignal.timeout(8000),
      headers: {"User-Agent": "P2PFitTechAI/1.0 (https://p2pfitechai.com)"},
    });
    if (!response.ok) throw new Error();
    result = (await response.json() as any[])[0];
  } catch { return fail(503, "Address lookup failed. Please retry."); }
  if (!result || result.lat == null || result.lon == null ||
      !(Math.abs(Number(result.lat)) <= 90 && Math.abs(Number(result.lon)) <= 180))
    return fail(422, "No location found. Check the address or ZIP code.");
  return {latitude: Number(result.lat), longitude: Number(result.lon), label: String(result.display_name || text)};
}
