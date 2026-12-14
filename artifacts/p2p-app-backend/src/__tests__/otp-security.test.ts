import {
  generateOTP,
  isOtpResendAllowed,
  OTP_EXPIRATION_MS,
  OTP_RESEND_COOLDOWN_MS,
} from "../modules/user/user.utils";

describe("OTP security controls", () => {
  test("generates cryptographic six-digit codes", () => {
    const otp = generateOTP();
    expect(otp).toMatch(/^\d{6}$/);
    expect(Number(otp)).toBeGreaterThanOrEqual(100000);
    expect(Number(otp)).toBeLessThanOrEqual(999999);
  });

  test("uses one expiration window and blocks rapid or verified resends", () => {
    expect(OTP_EXPIRATION_MS).toBe(10 * 60 * 1000);
    expect(OTP_RESEND_COOLDOWN_MS).toBe(60 * 1000);
    const sentAt = new Date("2025-01-01T00:00:00.000Z");
    expect(isOtpResendAllowed(sentAt, undefined, sentAt.getTime() + 59_999)).toBe(false);
    expect(isOtpResendAllowed(sentAt, undefined, sentAt.getTime() + 60_000)).toBe(true);
    expect(isOtpResendAllowed(sentAt, new Date(), sentAt.getTime() + 60_000)).toBe(false);
  });
});