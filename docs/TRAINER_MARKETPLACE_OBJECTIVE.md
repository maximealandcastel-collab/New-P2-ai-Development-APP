# Find My Trainer: product objective and implementation boundaries

## The owner's objective

Build a working, tenant-based personal-training marketplace inside the existing
P2P FitTech AI app, using the supplied mobile designs as the visual direction.
Implement the app on **elijah-stabilization**, not main. Preserve current
features; this is an additive booking experience, not a replacement app.

**Strong, reliable backend code is a requirement.** “Strong code” does not mean
a shared string, bypass, gym invitation code, or authentication shortcut.

### Gym tenants and onboarding

Enterprise gyms are actual isolated tenants. Reuse each gym's existing logo,
colors, and identity so its members experience that gym's brand and culture.
Gym owners and administrators must never gain platform-wide administrator
access merely by creating a gym.

Gym onboarding must persist and verify the required business, ownership,
branding, location, role, and licensing/payment information before activation.
Trainer onboarding must persist the required identity, profile, qualification,
approval, service, pricing, availability, and location information before the
corresponding services become bookable.

### Member experience

Find My Trainer should offer an Uber-style interactive map and synchronized
list, actual trainer profiles and locations, optional location permission,
manual search, service filters, and real availability.

Offer **At the Gym / At Home / Virtual** sessions, with separate venue choices
for **Partner Gyms / My Facility / Client Locations** where applicable.
Members should select a trainer, service, duration, meeting location, date, and
time; review authoritative pricing; use the appropriate genuine payment rail;
and receive an accurate saved booking state and receipt.

Support booking acceptance, cancellation, rescheduling, session status,
private person-to-person communication, calendar actions, and eventually real
booking-scoped travel updates and human-trainer video joins. Do not substitute
AI persona calls for a human session.

### Trainer experience

Trainers need reachable controls for their offerings, actual session prices,
public business venue, service area, time zone, availability, incoming requests,
and appointment management. Earnings, reviews, demand maps, and payment status
must come from genuine records, never sample data.

### Backend, payments, and safety

- Enforce tenant membership and participant permissions on the server.
- Recheck current approval, role, account state, and entitlement; cached UI
  state must not grant access.
- Persist bookings and slot reservations atomically. Prevent overlapping
  appointments and make request retries idempotent.
- Validate amounts, time zones, intervals, availability, and permitted venues.
- Protect private addresses, messages, and health information. Fitness-context
  consent belongs to the member and must be revocable.
- Require genuine home-visit clearances, insurance/background-check policy,
  address/travel verification, and any required gym permission before activation.
- Keep digital app subscriptions on the required native IAP rails. Apple Pay
  and Apple IAP are different systems; do not use IAP indiscriminately for
  physical training services. Preserve Clover for web/admin payments; do not
  reintroduce Stripe.
- Revenue sharing must use the owner's approved configuration. The example
  $100 / $75 trainer / $15 platform / $10 gym is not a default policy.
- Never report simulated payments, confirmations, receipts, video rooms, GPS
  positions, ETAs, or safety approvals as real.

## Current code and release boundaries

The native marketplace is connected to `/api/v1/trainer-marketplace` using the
existing app API origin and bearer token. Both existing discovery entry points
remain available, the complete legacy catalog is preserved, and trainers can
open session management from their Requests screen.

The corresponding complete backend source is maintained in the Replit
workspace at `artifacts/p2p-app-backend`, not an older partial backend snapshot.
Publishing native code does not deploy that backend. The backend must be
published with these routes before the new marketplace works against production.

Paid session checkout, home-visit eligibility, human video, and live GPS are
not configured. They fail explicitly rather than pretending to work. A properly
configured zero-price gym service can create a real pending request for an
eligible member and approved trainer; it is not labelled paid or confirmed
before trainer acceptance.

Remaining onboarding verification, payment activation, safety-policy approval,
and real-device release acceptance are still required before a production
marketplace launch. Source checks are not proof of those integrations.

GitHub source, a published backend, a successful iOS archive, and an installed
TestFlight build are separate milestones. Do not claim one proves the others.
