jest.mock("../modules/user/user.service", () => ({
  UserService: {
    verifyOTPService: jest.fn().mockResolvedValue({
      token: "registration-access-token",
      name: "Member",
      email: "member@example.com",
    }),
    verifyForgotPasswordOTPService: jest.fn().mockResolvedValue({
      token: "opaque-reset-token",
      name: "Member",
      email: "member@example.com",
    }),
  },
}));
jest.mock("../modules/user/user.model", () => ({
  UserModel: {
    findOne: jest.fn().mockResolvedValue({
      email: "member@example.com",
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
        body: { email: "member@example.com", otp: "123456" },
        headers: { authorization: "Bearer registration-challenge" },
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
          email: "member@example.com",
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
      "member@example.com",
      "123456",
    );
    expect(UserService.verifyOTPService).not.toHaveBeenCalled();
  });

  test("does not treat another purpose as password reset", async () => {
    const res = response();
    await verifyOTP(
      {
        body: {
          email: "member@example.com",
          otp: "123456",
          purpose: "verification",
        },
        headers: { authorization: "Bearer registration-challenge" },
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