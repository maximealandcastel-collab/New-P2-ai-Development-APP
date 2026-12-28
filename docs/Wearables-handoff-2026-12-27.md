# P2P wearables · engineering handoff · 27 December 2026

Development handoff for Knacode. Release remains pending. Use the root Flutter project on knacode/fittech-review-dec16 and artifacts/p2p-app-backend from the same commit. The Replit development backend revision e5fcadc1 has the same eight device changes. Replit has partial Flutter copies. Do not replace the GitHub Flutter project with those copies.

## Preserve the existing release work

The parent is d7c3f0052344f89bf4be4ae523d6e0c24ed57b43. Keep the compact split options and results, Watch Video beside Start Workout, exercise demos and related sessions on generated and saved programs (e87a33f), and the My Coach preview (e331237). These features were outside the wearable test run. Preserve existing Hyperhuman rights and feature flags. Retest shared mode before enabling it. A previous run with shared mode on reported a failing test. Verify provider credentials in server secrets and rotate any key previously posted in chat.

## What the member can do

| Entry | Behavior | Boundary |
| --- | --- | --- |
| My Watches → Add a Watch → Apple Watch | Apple Health aggregates today’s steps and reads the latest available heart rate. Sync now saves to the member account. | Requires readable positive steps. Sources can include the phone and other apps. No watchOS app or continuous Apple Watch stream. |
| My Watches → Fitbit & health apps | Read today uses Apple Health or Android Health Connect after the member shares supported data through Google Health. | Local view only. Shared sources and metrics vary. No direct Fitbit OAuth or background collection. |
| My Watches → Live heart rate | Scan for a sensor advertising 180D and subscribe to 2A37 notifications. Clear stale values after 10 seconds. | Foreground only, no upload. Requires broadcast support. A successful generic watch pairing does not establish heart rate capability. |
| FitTech A6 and Fit S3 Ultra | Pair by advertised name. Select one account device. Refresh saved readings. | No proprietary telemetry decoder. Verify each physical model before advertising support. |

Home shows last synced data. It can refresh Apple data after a successful explicit upload to that same device ID during this service lifetime. After a cold restart, use Sync now. The older connect screen now opens the same account flow or local tools when the controller is unavailable. It no longer makes a random serial, impersonates a FitTech watch on Android or writes a seven-day sum as daily data. The offline list requires a matching cached profile ID. Old unscoped caches are ignored.

## Backend contract

- Authenticated member routes under /api/v1/devices. The server owns the user ID, permits three devices per member and checks ownership before changing another connection. A database lease serializes device writes per account.
- POST /pair creates an inactive record. PATCH /{deviceId}/status selects it. Keep the local model on a partial status response. If activation fails, open Watch Details and retry connecting.
- POST /{deviceId}/metrics takes steps, deviceType and UTC syncedAt. Missing heart rate and distance are optional. Older or conflicting snapshots return 409. Identical retries are accepted. Sessions merge by start, end and type. Limit 500 per request and 5,000 stored per device.
- Unpair removes device history. Account deletion now removes associated devices. Review previously deleted accounts and duplicate legacy serials separately with a backup. No historic cleanup or production data changes ran.
- Before rollout test database write failures and lease expiry under load. The 15-second lease and multi-write operations are not database transactions. Verify rate limiting and retention with operations.

## Verification and release gates

1. Replit development reported a clean backend type check and 156 tests passed, including 11 device tests. One live generation test skipped. Run the backend suite again on the integrated checkout with a local mongod executable for src/__tests__/devices.test.ts. Local review also ran 12 validator assertions, XML/plist parsing and source checks.
2. Flutter and native SDKs were unavailable in the editing environment. Run flutter pub get, flutter analyze, flutter test test/wearable_contract_test.dart and the full Flutter suite. Build signed iOS and Android artifacts. Confirm the Bluetooth package commercial license, Apple HealthKit entitlement and provisioning, Android Health Connect permissions, privacy disclosures and store declarations.
3. Test on iPhone and Apple Watch with steps only, both grants, denied access, revoked sharing and no data. Compare totals with Health. Verify Sync now, cold restart, offline recovery, sign-out and account switching. Check that a different member never sees or uploads the previous member’s data.
4. Test Fitbit sharing on both phones, Android with and without Health Connect, Bluetooth disabled, denied permissions, scan timeout, contact loss, disconnect, screen exit and reconnect with a real BLE sensor. Verify unrelated devices remain connected.
5. Use staging to test a fourth device, concurrent switching, stale retry, unpair and account deletion with disposable accounts. Run a generated workout, open its matching demo, open a saved workout, start it and check My Coach. Confirm video access respects entitlements.
6. Confirm Codemagic builds the integrated revision and API_ORIGIN points to the intended backend. Default origin is https://p2pfitechai.com. Check the server revision independently. No production deployment, TestFlight upload or device verification is implied by this commit.

Roll back by reverting this wearables commit in a review branch, retaining the workout parent. Keep server ownership validation in place. Older clients sending zone-less timestamps require a compatibility decision before the stricter backend rolls out.
