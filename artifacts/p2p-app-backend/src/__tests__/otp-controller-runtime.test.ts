jest.mock("../modules/user/user.service", () => ({
  UserService: {
    verifyOTPService: jest.fn().mockResolvedValue({
      token: "REDACTED_CONFIGURE_SECURELY",
      name: "Member",
      email: "redacted-b6e346dee08f@example.invalid",
    }),
    verifyForgotPasswordOTPService: jest.fn().mockResolvedValue({
      token: "REDACTED_CONFIGURE_SECURELY",
      name: "Member",
      email: "redacted-b6e346dee08f@example.invalid",
    }),
  },
}));
jest.mock("../modules/user/user.model", () => ({
  UserModel: {
    findOne: jest.fn().mockResolvedValue({
      email: "redacted-b6e346dee08f@example.invalid",
      role: "user",
      isVerified: false,
    }),
  },
  OTPModel: {},
}));

import { verifyOTP } from "../modules/user/user.controller";
import { UserService } from "../modules/user/user.service";

const response = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("OTP controller runtime purpose routing", () => {
  beforeEach(() => jest.clearAllMocks());

  test("keeps Flutter {email,otp} registration on bearer registration flow", async () => {
    const res = response();
    await verifyOTP(
      {
        body: { email: "redacted-b6e346dee08f@example.invalid", otp: "123456" },
        headers: { authorization: "REDACTED_CONFIGURE_SECURELY" },
      } as any,
      res as any,
      jest.fn(),
    );
    await flush();
    expect(UserService.verifyOTPService).toHaveBeenCalledWith(
      "123456",
      "Bearer registration-challenge",
    );
    expect(UserService.verifyForgotPasswordOTPService).not.toHaveBeenCalled();
  });

  test("routes reset only with explicit purpose", async () => {
    const res = response();
    await verifyOTP(
      {
        body: {
          email: "redacted-b6e346dee08f@example.invalid",
          otp: "123456",
          purpose: "password_reset",
        },
        headers: {},
      } as any,
      res as any,
      jest.fn(),
    );
    await flush();
    expect(UserService.verifyForgotPasswordOTPService).toHaveBeenCalledWith(
      "redacted-b6e346dee08f@example.invalid",
      "123456",
    );
    expect(UserService.verifyOTPService).not.toHaveBeenCalled();
  });

  test("does not treat another purpose as password reset", async () => {
    const res = response();
    await verifyOTP(
      {
        body: {
          email: "redacted-b6e346dee08f@example.invalid",
          otp: "123456",
          purpose: "verification",
        },
        headers: { authorization: "REDACTED_CONFIGURE_SECURELY" },
      } as any,
      res as any,
      jest.fn(),
    );
    await flush();
    expect(UserService.verifyOTPService).toHaveBeenCalledWith(
      "123456",
      "Bearer registration-challenge",
    );
    expect(UserService.verifyForgotPasswordOTPService).not.toHaveBeenCalled();
  });
});