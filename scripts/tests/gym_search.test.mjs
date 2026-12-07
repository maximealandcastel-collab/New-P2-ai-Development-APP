import { test } from "node:test";
import assert from "node:assert/strict";
import {
  googleGymQuery,
  usGymResults,
} from "../../artifacts/p2p-app-backend/src/modules/enterprise/gym-search.policy.ts";

const place = (id, country) => ({
  id,
  displayName: { text: "Gym" },
  formattedAddress: "123 Main St",
  types: ["gym"],
  location: { latitude: 40, longitude: -73 },
  addressComponents: [
    { types: ["country"], shortText: country },
    { types: ["locality"], longText: "New York" },
  ],
});

test("address search requests gym type and US region", () => {
  const query = googleGymQuery("78701");
  assert.equal(query.regionCode, "US");
  assert.equal(query.strictTypeFiltering, true);
  assert.match(query.textQuery, /78701, United States/);
  assert.equal(query.locationBias, undefined);
});

test("nearby search uses explicit permitted coordinates", () => {
  const query = googleGymQuery("", 40, -73);
  assert.equal(query.locationBias.circle.center.latitude, 40);
  assert.throws(() => googleGymQuery(""));
  assert.throws(() => googleGymQuery("", 999, -73));
});

test("foreign and missing countries never appear", () => {
  const result = usGymResults([
    place("us", "US"),
    place("gb", "GB"),
    place("ca", "CA"),
    place("unknown", undefined),
    place("us", "US"),
  ]);
  assert.deepEqual(
    result.map((item) => item.id),
    ["google:us"],
  );
  assert.equal(result[0].locations[0].countryCode, "US");
});

test("non-gym address matches are removed", () => {
  assert.equal(
    usGymResults([{ ...place("address", "US"), types: ["street_address"] }])
      .length,
    0,
  );
});

test("filter pills change the search", () => {
  assert.match(
    googleGymQuery("78701", undefined, undefined, "Boxing").textQuery,
    /^Boxing gyms near/,
  );
  assert.doesNotMatch(
    googleGymQuery("78701", undefined, undefined, "fake").textQuery,
    /fake/,
  );
});