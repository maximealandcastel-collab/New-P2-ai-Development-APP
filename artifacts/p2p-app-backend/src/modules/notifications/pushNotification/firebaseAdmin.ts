/**
 * Firebase Admin singleton — initialised once from the
 * FIREBASE_SERVICE_ACCOUNT_JSON environment variable (raw JSON string).
 *
 * How to set it up:
 *   1. Firebase Console → Project Settings → Service accounts
 *      → Generate new private key → download the JSON file
 *   2. Copy the entire file contents (the JSON object)
 *   3. In Replit Secrets (or Codemagic env vars), add:
 *        Key:   FIREBASE_SERVICE_ACCOUNT_JSON
 *        Value: (paste the JSON)
 */
import admin from "firebase-admin";

let initialised = false;

export function getFirebaseAdmin(): typeof admin {
  if (initialised || admin.apps.length > 0) return admin;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    console.warn(
      "[Firebase] FIREBASE_SERVICE_ACCOUNT_JSON env var not set — push notifications disabled",
    );
    return admin;
  }

  try {
    const serviceAccount = JSON.parse(raw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    initialised = true;
    console.log("[Firebase] Admin SDK initialised ✅");
  } catch (err: any) {
    console.error("[Firebase] Failed to initialise Admin SDK:", err.message);
  }

  return admin;
}
