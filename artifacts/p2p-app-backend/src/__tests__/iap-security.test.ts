import axios from "axios";
import { verifyAppleTransaction } from "../modules/iap/apple-verifier.service";

jest.mock("axios");

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe("Apple IAP verification boundary", () => {
  const originalEnvironment = { ...process.env };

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
});