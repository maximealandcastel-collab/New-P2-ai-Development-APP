import { PhoneVerificationModel } from "./phoneVerification.model";
import { UserModel } from "../user/user.model";
import crypto from "crypto";
import { Twilio } from "twilio";
import { twilioAccountSid, twilioAuthToken, twilioPhoneNumber } from "../../config";
import { generateOTP, OTP_EXPIRATION_MS, OTP_MAX_FAILED_ATTEMPTS } from "../user/user.utils";
import ApiError from "../../errors/ApiError";

/** Normalise to E.164.  Accepts "2135551234", "+12135551234", "12135551234". */
function normalisePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return `+${digits}`;
}

const normaliseCode = (value: string) => String(value).trim();
const hashCode = (value: string) => crypto.createHash("sha256").update(normaliseCode(value)).digest("hex");
const smsClient =
  twilioAccountSid && twilioAuthToken && twilioPhoneNumber
    ? new Twilio(twilioAccountSid, twilioAuthToken)
    : null;

export async function sendPhoneVerification(
  userId: string,
  rawPhone: string,
): Promise<void> {
  const phone = normalisePhone(rawPhone);
  if (!smsClient || !twilioPhoneNumber) {
    throw new ApiError(503, "Phone verification is not configured");
  }
  const code = generateOTP();
  const challenge = await PhoneVerificationModel.findOneAndUpdate(
    { userId, purpose: "phone_verification" },
    {
      phone,
      userId,
      purpose: "phone_verification",
      codeHash: hashCode(code),
      confirmed: false,
      confirmedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + OTP_EXPIRATION_MS),
    },
    { upsert: true, new: true },
  );
  try {
    await smsClient.messages.create({
      body: `Your P2P FitTech verification code is ${code}`,
      from: twilioPhoneNumber,
      to: phone,
    });
  } catch (error) {
    await PhoneVerificationModel.deleteOne({ _id: challenge._id, confirmed: false });
    throw new ApiError(502, "Phone verification delivery failed");
  }
}

export async function verifyPhoneVerification(userId: string, rawCode: string): Promise<void> {
  const now = new Date();
  const challenge = await PhoneVerificationModel.findOneAndUpdate(
    {
      userId,
      purpose: "phone_verification",
      codeHash: hashCode(rawCode),
      expiresAt: { $gt: now },
      confirmed: false,
      attempts: { $lt: OTP_MAX_FAILED_ATTEMPTS },
    },
    { $set: { confirmed: true, confirmedAt: now }, $inc: { attempts: 1 } },
    { new: true },
  );
  if (!challenge) {
    await PhoneVerificationModel.updateOne(
      { userId, purpose: "phone_verification", confirmed: false, expiresAt: { $gt: now } },
      { $inc: { attempts: 1 } },
    );
    throw new ApiError(400, "Invalid or expired phone verification code");
  }
  const updated = await UserModel.findOneAndUpdate(
    // The challenge is already bound to userId above. Do not require the
    // previous profile phone to match: first-time verification and replacement
    // numbers are both valid flows.
    { _id: userId },
    { $set: { phone: challenge.phone, phoneVerified: true } },
    { new: true },
  );
  if (!updated) {
    await PhoneVerificationModel.updateOne(
      { _id: challenge._id },
      { $set: { confirmed: false, confirmedAt: null } },
    );
    throw new ApiError(404, "User not found");
  }
}

// ─── Poll status ─────────────────────────────────────────────────────────────

export async function getPhoneStatus(
  userId: string,
): Promise<{ verified: boolean; phone: string | null }> {
  const doc = await PhoneVerificationModel.findOne({ userId }).sort({
    createdAt: -1,
  });
  if (!doc) return { verified: false, phone: null };
  return { verified: doc.confirmed, phone: doc.phone };
}

// ─── Sendblue inbound webhook ─────────────────────────────────────────────────
export async function handleSendblueWebhook(body: Record<string, unknown>): Promise<void> {
  // Webhook payloads contain phone numbers and message content; do not put
  // either in logs.
  console.log("[Sendblue] Inbound message received");
}
