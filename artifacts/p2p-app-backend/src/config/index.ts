import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.join(process.cwd(), ".env") });

// Twilio Config

export const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
export const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
export const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

// Port comes from the environment (Replit assigns it); falls back to 8080 for local dev.
export const PORT = Number(process.env.PORT) || 8080;
// On Replit, DATABASE_URL is a managed Postgres URL — MONGO_URI/MONGO_URL take priority for Mongo.
import { iapDatabaseUrl } from "../modules/iap/apple-environment";
export const DATABASE_URL = iapDatabaseUrl(
  process.env.MONGO_URI || process.env.MONGO_URL || process.env.DATABASE_URL,
);
// One signing key for every JWT issued and verified by this service. Do not
// silently substitute another environment variable or a development key.
export const SESSION_SECRET = process.env.SESSION_SECRET;
export const getSessionSecret = (): string | undefined =>
  process.env.SESSION_SECRET;
if (!SESSION_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("SESSION_SECRET must be configured for P2P authentication");
}
export const Nodemailer_GMAIL = process.env.Nodemailer_GMAIL;
export const Nodemailer_GMAIL_PASSWORD = process.env.Nodemailer_GMAIL_PASSWORD;
export const UPLOAD_FOLDER = process.env.UPLOAD_FOLDER;
export const max_file_size = 52428800; //-> 50MB;

{
  const dbUrl = process.env.MONGO_URI || process.env.MONGO_URL || process.env.DATABASE_URL || "";
  if (!/^mongodb(\+srv)?:\/\//.test(dbUrl)) {
    console.warn(
      "[CONFIG] WARNING: No valid MongoDB URL found (MONGO_URI / MONGO_URL). Database connection will fail. Add MONGO_URL to deployment secrets.",
    );
  }
}
export const NODE_ENV = process.env.NODE_ENV;
// Fallback default app trainer for promo / website subscribers
// (preferred: mark a Trainer with isDefault=true via POST /promo/default-trainer)
export const DEFAULT_TRAINER_ID = process.env.DEFAULT_TRAINER_ID;
export const ANAM_API_KEY = process.env.ANAM_API_KEY || "";
/** Disables Anam's built-in LLM — Flutter uses Bazz /anam/session/:id/message + talk() */
export const ANAM_CUSTOM_LLM_ID =
  process.env.ANAM_CUSTOM_LLM_ID || "CUSTOMER_CLIENT_V1";
export const REDIS_HOST = "localhost";
export const REDIS_PORT = 8002;
export const REDIS_PASSWORD = process.env.REDIS_PASSWORD;
export const REDIS_DB = 0;
export const ONE_SIGNAL_APP_ID = "b57562d8-42a1-4d60-9751-a4040b8b46ab";
export const ONE_SIGNAL_REST_API_KEY = process.env.ONE_SIGNAL_REST_API_KEY;

export const FIREBASE_SERVICE_ACCOUNT_PATH =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
  path.resolve(
    process.cwd(),
    "src/config/chorefit-ceefb-firebase-adminsdk-fbsvc-4d9a708a0d.json",
  );
