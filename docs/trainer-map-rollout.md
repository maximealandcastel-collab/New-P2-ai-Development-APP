# Find My Trainer rollout

Deploy the updated mobile API before the Flutter client. The existing MongoDB trainer offerings and authenticated trainer marketplace routes are used. No PostgreSQL migration is needed. Keep the current API origin, credentials, billing and checkout settings.

## Server

- Configure `MARKETPLACE_GEOCODER_URL` with the complete HTTPS search endpoint of a private Nominatim-compatible service that permits storing results. Use a provider appropriate for the data sent. Address search uses the free-form query and service areas use a US postal code. Keep addresses and coordinates out of logs. Without this setting, GPS and manual public coordinates still work. New ZIP matching and address lookup will report an error.
- Use a shared rate limit across replicas if running more than one server. The application limits requests per process and spaces lookup calls at least 1.1 seconds apart per process.
- Existing listings start with map publication off. Ask trainers to verify their public business addresses. Do not infer publication consent from an address, profile, or previous booking. Never geocode client addresses for trainer pins.
- Serve the app over HTTPS. Verify the authenticated map and catalog in the intended tenant before distributing the mobile build.

## Test on two accounts

1. In the trainer's offering, enable bookings, add an in-gym service and a future time, and enter a public gym name and address. Check the result of Find venue coordinates or use GPS at that gym. Turn on Show this venue on the map and save. Reopen the offering to verify it persisted.
2. In the customer account, open Find My Trainer. Search the city or ZIP and choose Use as city, ZIP or address, or use location. Check the public pin, pan and zoom, tap the pin, and select Book Now. Check that the trainer, time, and price match before proceeding. A trainer outside the loaded cards opens directly in the booking profile. Existing checkout restrictions still apply.
3. Turn publication off, save, and refresh the customer's map. The pin should disappear. Check another tenant cannot see the venue.
4. For an approved home-visit trainer, set the service ZIP and radius. Check nearby results inside and outside that radius. Home-only and virtual offerings should never show a public pin. A virtual service stays discoverable regardless of distance.
5. Deny location permission, test manual search, check a shared venue with multiple trainers, and verify the list remains usable during a map failure.

The map refreshes on movement. This does not track a trainer's device, enable paid checkout, or create sponsor placements.
