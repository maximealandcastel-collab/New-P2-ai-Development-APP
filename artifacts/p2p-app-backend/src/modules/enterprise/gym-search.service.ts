import axios from "axios";
import { googleGymQuery, usGymResults } from "./gym-search.policy";

export async function searchUsGyms(
  address: unknown,
  latitude?: unknown,
  longitude?: unknown,
  kind?: unknown,
) {
  const body = googleGymQuery(address, latitude, longitude, kind);
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    throw new Error(
      "Gym address search is not configured yet. Enter gym details manually.",
    );
  }
  try {
    const result = await axios.post(
      "https://places.googleapis.com/v1/places:searchText",
      body,
      {
        timeout: 8000,
        headers: {
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location,places.types,places.attributions",
        },
      },
    );
    return {
      items: usGymResults(
        Array.isArray(result.data?.places) ? result.data.places : [],
      ),
      provider: "Google Maps",
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const providerMessage = error.response?.data?.error?.message;
      throw new Error(
        typeof providerMessage === "string"
          ? providerMessage
          : `Google Places returned HTTP ${error.response?.status || "unknown"}`,
      );
    }
    throw error;
  }
}