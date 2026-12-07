export function googleGymQuery(
  address: unknown,
  latitude?: unknown,
  longitude?: unknown,
  kind?: unknown,
) {
  const query = typeof address === "string" ? address.trim() : "";
  if (query.length > 200) {
    throw new Error("Enter a shorter US address or ZIP code");
  }
  const lat = latitude === undefined ? NaN : Number(latitude);
  const lng = longitude === undefined ? NaN : Number(longitude);
  const position =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;
  if (query.length < 3 && !position) {
    throw new Error(
      "Enter a US address, city and state, or ZIP code, or use your location",
    );
  }
  const allowedKinds = [
    "HIIT",
    "Yoga",
    "Pilates",
    "Boxing",
    "Cycling",
    "Strength",
  ];
  const category =
    typeof kind === "string" && allowedKinds.includes(kind) ? `${kind} ` : "";
  return {
    textQuery:
      query.length >= 3
        ? `${category}gyms near ${query}, United States`
        : `${category}gyms nearby`,
    includedType: "gym",
    strictTypeFiltering: true,
    regionCode: "US",
    languageCode: "en",
    pageSize: 15,
    ...(position
      ? {
          locationBias: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: 15_000,
            },
          },
        }
      : {}),
  };
}

export function usGymResults(places: any[]) {
  const seen = new Set<string>();
  return places
    .filter(
      (place) => {
        const valid =
          place?.id &&
          !seen.has(place.id) &&
          place.addressComponents?.some(
          (component: any) =>
            component.types?.includes("country") &&
            component.shortText === "US",
          ) &&
          place.types?.includes("gym") &&
          place.formattedAddress &&
          place.displayName?.text &&
          place.location;
        if (valid) seen.add(place.id);
        return valid;
      },
    )
    .map((place) => {
      const component = (type: string) =>
        place.addressComponents.find((item: any) =>
          item.types?.includes(type),
        );
      return {
        schemaVersion: 1,
        id: `google:${place.id}`,
        name: place.displayName.text,
        logoUrl: "",
        timezone: "UTC",
        primaryColor: "#FF6833",
        secondaryColor: "#1A1A1A",
        accentColor: "#FF6833",
        slogan: place.formattedAddress,
        category: "Fitness Facility",
        tags: ["directory_candidate"],
        photos: [],
        contact: {},
        locations: [
          {
            address: place.formattedAddress,
            city: component("locality")?.longText || "",
            state:
              component("administrative_area_level_1")?.shortText || "",
            countryCode: "US",
            lat: place.location.latitude,
            lng: place.location.longitude,
            source: "google",
            sourceId: place.id,
            attributions: (place.attributions || [])
              .map((attribution: any) => attribution.provider)
              .filter(Boolean),
          },
        ],
      };
    });
}