type Feature = {
  geometry?: { coordinates?: unknown[] };
  properties?: {
    full_address?: string;
    name?: string;
    place_formatted?: string;
    feature_type?: string;
    context?: {
      place?: { name?: string };
      locality?: { name?: string };
      region?: { name?: string; region_code?: string };
      country?: { country_code?: string };
    };
  };
};

export class GeocodingError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function mapboxGeocodingEnabled() {
  return Boolean(process.env.MAPBOX_GEOCODING_ACCESS_TOKEN?.trim());
}

async function queryMapbox(
  path: "forward" | "reverse",
  parameters: Record<string, string>,
  permanent: boolean,
) {
  const token = process.env.MAPBOX_GEOCODING_ACCESS_TOKEN?.trim();
  if (!token) throw new GeocodingError(503, "Address lookup is unavailable.");
  const url = new URL(`https://api.mapbox.com/search/geocode/v6/${path}`);
  url.search = new URLSearchParams({
    ...parameters,
    access_token: token,
    ...(permanent ? { permanent: "true" } : {}),
  }).toString();
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) {
      throw new GeocodingError(429, "Too many location searches. Retry shortly.");
    }
    if (!response.ok) throw new Error();
    const data = await response.json() as { features?: Feature[] };
    return Array.isArray(data.features) ? data.features : [];
  } catch (error) {
    if (error instanceof GeocodingError) throw error;
    throw new GeocodingError(503, "Address lookup failed. Please retry.");
  }
}

export async function forwardGeocode(address: string, area: boolean, permanent: boolean) {
  const [feature] = await queryMapbox("forward", {
    q: address,
    autocomplete: "false",
    limit: "1",
    ...(area ? { country: "us", types: "postcode" } : {}),
  }, permanent);
  const [longitude, latitude] = feature?.geometry?.coordinates ?? [];
  if (typeof latitude !== "number" || typeof longitude !== "number" ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new GeocodingError(422, "No location found. Check the address or ZIP code.");
  }
  const p = feature?.properties;
  return {
    latitude,
    longitude,
    label: p?.full_address || [p?.name, p?.place_formatted].filter(Boolean).join(", ") || address,
  };
}

export async function reverseGymLocation(latitude: number, longitude: number) {
  const features = await queryMapbox("reverse", {
    latitude: String(latitude),
    longitude: String(longitude),
    country: "us",
    types: "place,locality",
  }, true);
  for (const { properties: p } of features) {
    if (p?.context?.country?.country_code?.toUpperCase() !== "US") continue;
    const city = p.context.place?.name ?? p.context.locality?.name ?? p.name;
    const state = p.context.region?.region_code ?? p.context.region?.name;
    if (city && state) return { city, state };
  }
  throw new GeocodingError(422, "No city or state found. Enter your gym location manually.");
}
