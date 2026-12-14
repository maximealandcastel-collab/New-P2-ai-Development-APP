# P2P FitTech AI — Isolated Apple IAP Sandbox Backend

This package is a standalone copy of the complete mobile backend (`p2p-app-backend`) pre-configured for **isolated Apple IAP Sandbox testing** for TestFlight 5.1.0 (28).

## 1. Non-Secret Environment Variables (Already Set in `.replit`)
- `APPLE_IAP_ENVIRONMENT=sandbox`
- `APPLE_IAP_DEPLOYMENT_ROLE=isolated-sandbox`
- `APPLE_IAP_BUNDLE_ID=com.p2pfittech.ai`
- `PORT=3000`

## 2. Required Replit Secrets (Add in Secrets Tab — Never Commit Values)
- `APPLE_IAP_SANDBOX_MONGO_URI` — Dedicated MongoDB Atlas replica-set URI whose database name ends in `_iap_sandbox` (for example `.../p2p_iap_sandbox?retryWrites=true&w=majority`). Must NOT point to the production database.
- `APPLE_IAP_ISSUER_ID` — App Store Connect In-App Purchase Issuer ID
- `APPLE_IAP_KEY_ID` — App Store Connect In-App Purchase Key ID
- `APPLE_IAP_PRIVATE_KEY` — Full `.p8` In-App Purchase private key contents
- `SESSION_SECRET` — Fresh random string (separate from production)
- `JWT_SECRET` — Fresh random string (separate from production)
- `RESEND_API_KEY` — For sending test OTP emails during TestFlight signup/password reset

## 3. Publish & Verify
1. Click **Publish** (Autoscale, visibility: **Public**).
2. Verify `GET https://<your-sandbox-url>/api/v1/iap/apple/environment` returns HTTP 200:
```json
{
  "appleEnvironment": "Sandbox",
  "billingIsolation": "dedicated-sandbox",
  "bundleId": "com.p2pfittech.ai",
  "lifecycleReady": true
}
```
3. Paste `https://<your-sandbox-url>` into Codemagic as `IAP_SANDBOX_API_ORIGIN`.
4. Paste `https://<your-sandbox-url>/api/v1/iap/apple/notifications` into App Store Connect as your **App Store Server Notifications V2 Sandbox URL**.
