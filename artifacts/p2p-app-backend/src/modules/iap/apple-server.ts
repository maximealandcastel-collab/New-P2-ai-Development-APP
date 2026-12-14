import {
  AppStoreServerAPIClient, Environment, SignedDataVerifier,
} from "@apple/app-store-server-library";
import { appleBillingEnvironment } from "./apple-environment";

// Public trust anchor from https://www.apple.com/certificateauthority/
// Apple Root CA G3, expires 2039-04-30. This is NOT a signing private key.
const APPLE_ROOT_G3 = `-----BEGIN CERTIFICATE-----
MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwS
QXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9u
IEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcN
MTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBS
b290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9y
aXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49
AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtf
TjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517
IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySr
MA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gA
MGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4
at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM
6BgD56KyKA==
-----END CERTIFICATE-----`;

export function appleServer(env: Record<string, string | undefined> = process.env) {
  const environment = appleBillingEnvironment(env) === "sandbox"
    ? Environment.SANDBOX : Environment.PRODUCTION;
  const bundleId = env.APPLE_IAP_BUNDLE_ID || "com.p2pfittech.ai";
  const appId = Number(env.APPLE_IAP_APP_ID);
  const issuer = env.APPLE_IAP_ISSUER_ID;
  const keyId = env.APPLE_IAP_KEY_ID;
  const key = env.APPLE_IAP_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!issuer || !keyId || !key) {
    throw new Error("Apple subscription server credentials are not configured");
  }
  if (environment === Environment.PRODUCTION && (!Number.isSafeInteger(appId) || appId <= 0)) {
    throw new Error("APPLE_IAP_APP_ID is required for live Apple notifications");
  }
  return {
    client: new AppStoreServerAPIClient(key, keyId, issuer, bundleId, environment),
    verifier: new SignedDataVerifier(
      [Buffer.from(APPLE_ROOT_G3)], true, environment, bundleId,
      environment === Environment.PRODUCTION ? appId : undefined,
    ),
    environment,
    bundleId,
  };
}
