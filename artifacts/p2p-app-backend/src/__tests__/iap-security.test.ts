import axios from "axios";
import {
  verifyAppleTransaction,
  verifyAppleTransactionById,
} from "../modules/iap/apple-verifier.service";

jest.mock("axios");
jest.mock("jsonwebtoken", () => ({
  sign: jest.fn(() => "unit-test-api-token"),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe("Apple IAP verification boundary", () => {
  const originalEnvironment = { ...process.env };

  beforeEach(() => {
    process.env = { NODE_ENV: "test" };
  });

  afterEach(() => {
    process.env = { ...originalEnvironment };
    jest.clearAllMocks();
  });

  test("rejects an invalid transaction ID without contacting the store", async () => {
    await expect(
      verifyAppleTransaction("not-a-jws", "transaction-1", "month_1"),
    ).rejects.toThrow("Apple transaction ID is invalid");

    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  test("rejects a JWS-shaped receipt when server verification is not configured", async () => {
    await expect(
      verifyAppleTransaction("header.payload.signature", "100000001", "month_1"),
    ).rejects.toThrow("Apple App Store Server API verification is not configured");

    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  test("server-held transaction IDs still require a numeric ID", async () => {
    await expect(
      verifyAppleTransactionById("../transactions/other", "month_1"),
    ).rejects.toThrow("Apple transaction ID is invalid");
    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  const configureApple = () => {
    process.env.APPLE_IAP_ISSUER_ID = "test-issuer";
    process.env.APPLE_IAP_KEY_ID = "test-key-id";
    process.env.APPLE_IAP_PRIVATE_KEY = "REDACTED_CONFIGURE_SECURELY";
  };

  const appleResponse = (overrides: Record<string, unknown> = {}) => {
    const payload = {
      bundleId: "com.p2pfittech.ai",
      productId: "month_1",
      transactionId: "100000001",
      originalTransactionId: "100000000",
      purchaseDate: Date.now() - 1000,
      expiresDate: Date.now() + 3600000,
      environment: "Production",
      appAccountToken: "test-account-binding",
      ...overrides,
    };
    return {
      data: {
        signedTransactionInfo:
          "header." +
          Buffer.from(JSON.stringify(payload)).toString("base64url") +
          ".signature",
      },
    };
  };

  test("server-side rechecks preserve the Apple account binding", async () => {
    configureApple();
    mockedAxios.get.mockResolvedValueOnce(appleResponse());
    const result = await verifyAppleTransactionById("100000001", "month_1");
    expect(result.appAccountToken).toBe("test-account-binding");
    expect(mockedAxios.get).toHaveBeenCalledWith(
      "https://api.storekit.itunes.apple.com/inApps/v1/transactions/100000001",
      expect.objectContaining({ timeout: 10000 }),
    );
  });

  test("server-side rechecks reject revoked transactions", async () => {
    configureApple();
    mockedAxios.get.mockResolvedValueOnce(
      appleResponse({ revocationDate: Date.now() }),
    );
    await expect(
      verifyAppleTransactionById("100000001", "month_1"),
    ).rejects.toThrow("Apple transaction does not match");
  });

  test("server-side rechecks do not accept sandbox transactions in production", async () => {
    configureApple();
    mockedAxios.get.mockResolvedValueOnce(
      appleResponse({ environment: "Sandbox" }),
    );
    await expect(
      verifyAppleTransactionById("100000001", "month_1"),
    ).rejects.toThrow("Apple transaction does not match");
    expect(mockedAxios.get).toHaveBeenCalledTimes(1);
  });
});