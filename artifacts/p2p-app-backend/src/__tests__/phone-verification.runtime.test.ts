jest.mock("../modules/phoneVerification/phoneVerification.model", () => ({
  PhoneVerificationModel: {
    findOneAndUpdate: jest.fn(),
    findOne: jest.fn(),
    updateOne: jest.fn(),
    deleteOne: jest.fn(),
  },
}));
jest.mock("../modules/user/user.model", () => ({
  UserModel: { findOneAndUpdate: jest.fn() },
}));
jest.mock("../config", () => ({
  twilioAccountSid: "sid",
  twilioAuthToken: "REDACTED_CONFIGURE_SECURELY",
  twilioPhoneNumber: "+10000000000",
}));
jest.mock("twilio", () => ({
  Twilio: jest.fn().mockImplementation(() => ({ messages: { create: jest.fn() } })),
}));

import { PhoneVerificationModel } from "../modules/phoneVerification/phoneVerification.model";
import { UserModel } from "../modules/user/user.model";
import { verifyPhoneVerification } from "../modules/phoneVerification/phoneVerification.service";

const challenge = (phone = "+12125550100") => ({
  _id: "challenge-1",
  phone,
});

describe("phone verification runtime binding", () => {
  beforeEach(() => jest.resetAllMocks());

  test("binds and verifies a user with no prior phone", async () => {
    (PhoneVerificationModel.findOneAndUpdate as jest.Mock).mockResolvedValue(challenge());
    (UserModel.findOneAndUpdate as jest.Mock).mockResolvedValue({ _id: "user-1" });
    await verifyPhoneVerification("user-1", "123456");
    expect(PhoneVerificationModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1" }),
      expect.anything(),
      expect.anything(),
    );
    expect(UserModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "user-1" },
      { $set: { phone: "+12125550100", phoneVerified: true } },
      expect.anything(),
    );
  });

  test("replaces an existing phone with the challenged phone", async () => {
    (PhoneVerificationModel.findOneAndUpdate as jest.Mock).mockResolvedValue(
      challenge("+12125550200"),
    );
    (UserModel.findOneAndUpdate as jest.Mock).mockResolvedValue({ _id: "user-1" });
    await verifyPhoneVerification("user-1", "123456");
    expect(UserModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "user-1" },
      { $set: { phone: "+12125550200", phoneVerified: true } },
      expect.anything(),
    );
  });

  test.each([
    ["wrong user/challenge binding", null],
    ["wrong code", null],
    ["expired challenge", null],
  ])("rejects %s without verifying", async (_label, result) => {
    (PhoneVerificationModel.findOneAndUpdate as jest.Mock).mockResolvedValue(result);
    await expect(verifyPhoneVerification("other-user", "000000")).rejects.toThrow(
      "Invalid or expired",
    );
    expect(UserModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("replay is rejected after the atomic challenge has been consumed", async () => {
    (PhoneVerificationModel.findOneAndUpdate as jest.Mock)
      .mockResolvedValueOnce(challenge())
      .mockResolvedValueOnce(null);
    (UserModel.findOneAndUpdate as jest.Mock).mockResolvedValue({ _id: "user-1" });
    await verifyPhoneVerification("user-1", "123456");
    await expect(verifyPhoneVerification("user-1", "123456")).rejects.toThrow(
      "Invalid or expired",
    );
    expect(UserModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });
});