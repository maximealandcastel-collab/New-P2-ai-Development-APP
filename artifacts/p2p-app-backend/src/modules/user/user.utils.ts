import { OTPModel, UserModel } from "./user.model";
import { IUser } from "./user.interface";
import argon2 from "argon2";
import ApiError from "../../errors/ApiError";
import { Resend } from "resend";
import crypto from "crypto";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = "P2P FitTech <noreply@p2pfitechai.com>";
const APP_NAME = process.env.AppName || "P2P FitTech";

// ─── Shared helper ────────────────────────────────────────────────────────────
async function sendEmail(to: string, subject: string, html: string) {
  const { data, error } = await resend.emails.send({ from: FROM, to, subject, html });
  if (error) {
    console.error("[Resend] Email send failed");
    throw new ApiError(500, "Unexpected error occurred during email sending.");
  }
  console.log("[Resend] Email sent successfully, id:", data?.id);
}

function otpBox(otp: string) {
  return `<div style="text-align:center;margin:30px 0;padding:20px;background-color:#111;color:#fff;border-radius:8px;font-size:24px;font-weight:bold;">
    <h3 style="margin:0;color:#fff;">Your OTP is: <strong>${otp}</strong></h3>
  </div>
  <p style="text-align:center;color:#e10600;font-weight:bold;font-size:14px;margin-top:20px;">This OTP will expire in 10 minutes.</p>`;
}

function emailWrapper(body: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background-color:#f2f9fc;padding:30px 20px;border-radius:10px;">
  <h1 style="text-align:center;color:#111;font-size:28px;letter-spacing:2px;">${APP_NAME}</h1>
  <div style="background-color:#fff;padding:25px;border-radius:10px;box-shadow:0 4px 15px rgba(0,0,0,0.1);">
    ${body}
  </div>
  <p style="font-size:12px;color:#666;margin-top:10px;text-align:center;">This is an automated message — please do not reply.</p>
</div>`;
}

// ─── OTP: Registration ─────────────────────────────────────────────────────────
export const sendOTPEmailRegister = async (
  name: string,
  email: string,
  otp: string,
): Promise<void> => {
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello ${name}!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      You are receiving this email because we received a registration request for your account.
    </p>
    ${otpBox(otp)}
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(email, "Registration OTP", html);
};

// ─── OTP: Account Verification ────────────────────────────────────────────────
export const sendOTPEmailVerification = async (
  name: string,
  email: string,
  otp: string,
): Promise<void> => {
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello ${name}!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      Your account is not yet verified. Please use the OTP below to complete your verification.
    </p>
    ${otpBox(otp)}
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(email, "Verify Your Account", html);
};

// ─── OTP: Generic send ────────────────────────────────────────────────────────
export const sendOTPEmail = async (
  email: string,
  otp: string,
): Promise<void> => {
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      You are receiving this email because we received a registration request for your account.
    </p>
    ${otpBox(otp)}
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(email, "Registration OTP", html);
};

// ─── OTP: Resend ──────────────────────────────────────────────────────────────
export const resendOTPEmail = async (
  email: string,
  otp: string,
): Promise<void> => {
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      We noticed you requested another OTP. Use the code below to complete your process.
    </p>
    ${otpBox(otp)}
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(email, "Resend OTP", html);
};

// ─── OTP: Password Reset ──────────────────────────────────────────────────────
export const sendResetOTPEmail = async (
  email: string,
  otp: string,
  name: string,
): Promise<void> => {
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello ${name}!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      You are receiving this email because we received a password reset request for your account.
    </p>
    ${otpBox(otp)}
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;margin-top:20px;">
      If you did not request a password reset, no further action is required.
    </p>
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(email, "Reset Password OTP", html);
};

// ─── Email: Manager Request ───────────────────────────────────────────────────
export const sendManagerRequest = async (
  emails: string | string[],
  name: string,
  email: string,
): Promise<void> => {
  const to = Array.isArray(emails) ? emails[0] : emails;
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello Admin!</h2>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;">
      A new manager request has been submitted by <strong>${name}</strong> (<strong>${email}</strong>).
    </p>
    <p style="font-size:16px;color:#333;text-align:center;line-height:1.6;margin-top:20px;">
      Please review the request and take the appropriate action.
    </p>
    <p style="font-size:16px;color:#333;text-align:center;margin-top:20px;">Regards,<br>${APP_NAME}</p>
  `);
  await sendEmail(to, "New Manager Request Notification", html);
};

// ─── Email: Invoice ───────────────────────────────────────────────────────────
export const sendInvoiceEmail = async (
  email: string,
  name: string,
  trainerName: string,
  amountCents: number,
  description: string,
  paymentUrl: string,
  pdfUrl?: string,
): Promise<void> => {
  const amountFormatted = `$${(amountCents / 100).toFixed(2)}`;
  const html = emailWrapper(`
    <h2 style="color:#111;text-align:center;">Hello ${name}!</h2>
    <p style="font-size:16px;color:#333;line-height:1.6;">
      Your trainer <strong>${trainerName}</strong> has sent you an invoice for personal training.
    </p>
    <div style="background-color:#f9f9f9;padding:15px;border-radius:8px;margin:20px 0;border-left:4px solid #0073e6;">
      <p style="margin:5px 0;font-size:15px;color:#555;"><strong>Description:</strong> ${description}</p>
      <p style="margin:5px 0;font-size:15px;color:#555;"><strong>Amount Due:</strong> <span style="font-size:18px;color:#111;font-weight:bold;">${amountFormatted}</span></p>
    </div>
    <div style="text-align:center;margin:30px 0;">
      <a href="${paymentUrl}" style="background-color:#0073e6;color:#fff;padding:12px 30px;font-size:16px;font-weight:bold;text-decoration:none;border-radius:5px;display:inline-block;">
        Continue payment in the P2P FitTech app
      </a>
    </div>
    ${pdfUrl ? `<p style="font-size:14px;text-align:center;color:#666;margin-top:15px;">
      View or download your <a href="${pdfUrl}" target="_blank" style="color:#0073e6;">PDF Invoice</a>.
    </p>` : ""}
    <p style="font-size:14px;color:#333;text-align:center;line-height:1.6;margin-top:30px;">
      Regards,<br>${APP_NAME} Team
    </p>
  `);
  await sendEmail(email, `New Invoice from ${trainerName} - P2P FitTech`, html);
};

// ─── Utilities ────────────────────────────────────────────────────────────────
export const getStoredOTP = async (email: string): Promise<string | null> => {
  const otpRecord = await OTPModel.findOne({ email });
  return otpRecord ? otpRecord.otp : null;
};

export const verifyPassword = async (
  inputPassword: string,
  storedPassword: string,
): Promise<boolean> => {
  try {
    return await argon2.verify(storedPassword, inputPassword);
  } catch (error) {
    throw new Error("Password verification failed");
  }
};

export const hashPassword = async (password: string): Promise<string> => {
  try {
    return await argon2.hash(password);
  } catch (error) {
    throw new Error("Password hashing failed");
  }
};

export const generateOTP = (): string => {
  // Rejection sampling avoids modulo bias while guaranteeing six digits.
  const max = 900000;
  const limit = Math.floor(0x100000000 / max) * max;
  let value: number;
  do {
    value = crypto.randomBytes(4).readUInt32BE(0);
  } while (value >= limit);
  return String(100000 + (value % max)).padStart(6, "0");
};

export const OTP_EXPIRATION_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_FAILED_ATTEMPTS = 5;
export const isOtpResendAllowed = (
  sentAt?: Date | string,
  verifiedAt?: Date | string,
  now = Date.now(),
): boolean =>
  !verifiedAt &&
  (!sentAt ||
    now - new Date(sentAt).getTime() >= OTP_RESEND_COOLDOWN_MS);

export const saveOTP = async (
  rawEmail: string,
  otp: string,
  purpose: "verification" | "password_reset" = "verification",
): Promise<any> => {
  const email = rawEmail.trim().toLowerCase();
  if (purpose === "password_reset") {
    // Supersede any prior unconsumed password-reset challenges without being
    // blocked by a previously consumed signup verification OTP.
    await OTPModel.deleteMany({
      email,
      purpose: "password_reset",
      consumedAt: { $exists: false },
    });
    const created = await OTPModel.create({
      email,
      otp: String(otp).trim(),
      purpose: "password_reset",
      expiresAt: new Date(Date.now() + OTP_EXPIRATION_MS),
      sentAt: new Date(),
      failedAttempts: 0,
    });
    return created._id;
  }

  // Never revive signup verification OTPs for an already-verified account.
  const user = await UserModel.findOne({ email }).select("isVerified").lean();
  if (user?.isVerified) return null;

  const existing = await OTPModel.findOne({
    email,
    purpose: { $ne: "password_reset" },
  }).select("consumedAt verifiedAt");
  if (existing?.consumedAt || existing?.verifiedAt) return null;

  const saved = await OTPModel.findOneAndUpdate(
    {
      email,
      purpose: { $ne: "password_reset" },
      consumedAt: { $exists: false },
      verifiedAt: { $exists: false },
    },
    {
      email,
      otp: String(otp).trim(),
      expiresAt: new Date(Date.now() + OTP_EXPIRATION_MS),
      sentAt: new Date(),
      failedAttempts: 0,
      purpose: "verification",
      $unset: { verifiedAt: 1, lockedUntil: 1, resetTokenHash: 1, resetTokenExpiresAt: 1 },
    },
    { upsert: true, new: true },
  );
  return saved?._id || null;
};

export const findUserByEmail = async (email: string): Promise<IUser | null> => {
  return UserModel.findOne({ email });
};

export const findUserById = async (id: string): Promise<IUser | null> => {
  return UserModel.findById(id);
};
