import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import ApiError from "../../errors/ApiError";
import httpStatus from "http-status";
import { verifyIAPSubscription } from "./iap.service";
import { processAppleNotification } from "./apple-lifecycle.service";
import { appleBillingEnvironment } from "./apple-environment";
import { appleServer } from "./apple-server";
import { logger } from "../../utils/logger";

export const appleEnvironmentController = (_req: Request, res: Response) => {
  const sandbox = appleBillingEnvironment() === "sandbox";
  let lifecycleReady = false;
  try { appleServer(); lifecycleReady = true; } catch { /* Safe public status only. */ }
  res.setHeader("Cache-Control", "no-store");
  res.json({ appleEnvironment: sandbox ? "Sandbox" : "Production",
    billingIsolation: sandbox ? "dedicated-sandbox" : "live",
    bundleId: process.env.APPLE_IAP_BUNDLE_ID || "com.p2pfittech.ai",
    lifecycleReady });
};

export const appleNotificationController = catchAsync(async (req: Request, res: Response) => {
  const signedPayload = req.body?.signedPayload;
  if (typeof signedPayload !== "string" || signedPayload.length > 100_000 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(signedPayload)) {
    res.status(400).json({ message: "A signed Apple notification is required" });
    return;
  }
  try {
    const outcome = await processAppleNotification(signedPayload);
    res.status(200).json({ received: true, outcome });
  } catch {
    // Apple retries unsuccessful deliveries. Never acknowledge a notification
    // before its verified state and receipt are durably committed.
    logger.warn("[iap] Apple notification was not applied; delivery may be retried");
    res.status(503).json({ message: "Notification could not be verified or applied" });
  }
});

export const verifyIAPController = catchAsync(async (req: Request, res: Response) => {
  const { platform, productId, purchaseId, verificationData } = req.body;
  const user = req.user as any;

  if (!user || !user.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized");
  }

  // 1. Request Validation
  if (![productId, purchaseId, verificationData].every(
    value => typeof value === "string" && value.trim().length > 0,
  )) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Purchase fields must be non-empty strings");
  }

  if (platform !== "ios" && platform !== "android") {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid platform");
  }

  // 2. Call service to verify and activate subscription
  const result = await verifyIAPSubscription(
    user.id,
    platform,
    productId,
    purchaseId,
    verificationData
  );

  // 3. Send successful HTTP 200 response
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Subscription activated",
    data: result,
  });
});
