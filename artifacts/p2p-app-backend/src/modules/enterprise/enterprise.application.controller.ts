import { Request, Response } from "express";
import { randomBytes, randomUUID } from "crypto";
import { z, ZodError } from "zod";
import {
  GYM_APPLE_PRODUCT_IDS,
  GymAppleProductId,
  GymApplicationModel,
  StaffAccessRequestModel,
} from "./enterprise.application.model";
import { verifyAppleTransaction } from "../iap/apple-verifier.service";
import { UserModel } from "../user/user.model";

const intakeRateLimits = new Map<string, { start: number; count: number }>();

function checkIntakeRateLimit(req: Request, res: Response): boolean {
  const now = Date.now();
  const key = req.ip || "unknown";
  for (const [ip, entry] of intakeRateLimits) {
    if (now - entry.start > 60_000) intakeRateLimits.delete(ip);
  }
  const current = intakeRateLimits.get(key) || { start: now, count: 0 };
  if (intakeRateLimits.size >= 5000 && !intakeRateLimits.has(key)) {
    res.status(429).json({
      success: false,
      message: "Too many requests. Please wait a moment and retry.",
    });
    return false;
  }
  current.count += 1;
  intakeRateLimits.set(key, current);
  if (current.count > 20) {
    res.status(429).json({
      success: false,
      message: "Please wait before submitting another request.",
    });
    return false;
  }
  return true;
}

function resolveGymProductId(tier?: string): GymAppleProductId {
  const normalized = (tier || "").trim().toLowerCase();
  if (
    normalized === "pro" ||
    normalized === "elite" ||
    normalized === "enterprise" ||
    normalized === "p2p_gym_pro_monthly"
  ) {
    return "p2p_gym_pro_monthly";
  }
  return "p2p_gym_starter_monthly";
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

const gymApplicationInputSchema = z
  .object({
    schemaVersion: z.number().int().min(1).max(10).optional(),
    authorizedRepresentative: z.boolean().optional(),
    reviewConsent: z.boolean().optional(),
    locationCount: z.coerce.number().int().min(1).max(10000).optional(),
    activeMembers: z.coerce.number().int().min(0).max(5000000).optional(),
    tier: z.string().trim().max(64).optional(),
    gymType: z.string().trim().max(120).optional(),
    shortCode: z.string().trim().max(32).optional(),
    primaryColor: z.string().trim().max(32).optional(),
    secondaryColor: z.string().trim().max(32).optional(),
    tenantId: z.string().trim().max(120).optional(),
    franchiseId: z.string().trim().max(120).optional(),
    franchiseName: z.string().trim().max(160).optional(),
    locationId: z.string().trim().max(120).optional(),
    locationAddress: z.string().trim().max(300).optional(),
  })
  .passthrough();

const staffAccessInputSchema = z
  .object({
    tenantId: z.string().trim().max(120).optional(),
    gymName: z.string().trim().max(160).optional(),
    requestedRole: z.string().trim().max(64).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .passthrough();

const appleVerifySchema = z.object({
  purchaseId: z.string().trim().min(1, "purchaseId is required"),
  verificationData: z.string().trim().min(1, "verificationData is required"),
});

async function assertApplicationOwnership(
  req: Request,
  application: InstanceType<typeof GymApplicationModel>,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const reqUser = req.user as { id?: string; role?: string; email?: string } | undefined;
  const userId = reqUser?.id;
  if (!userId) {
    return { ok: false, status: 401, message: "Please sign in to continue." };
  }
  if (reqUser?.role === "admin") {
    return { ok: true };
  }

  if (application.applicantUserId) {
    if (String(application.applicantUserId) !== String(userId)) {
      return {
        ok: false,
        status: 403,
        message: "You do not have permission to manage this gym application.",
      };
    }
    return { ok: true };
  }

  // Application was submitted anonymously before sign-in: bind to caller only if
  // their verified account email matches the application's contactEmail (when set).
  const user = await UserModel.findById(userId).select("email").lean();
  const userEmail = typeof user?.email === "string" ? user.email.trim().toLowerCase() : "";
  if (application.contactEmail && userEmail && application.contactEmail !== userEmail) {
    return {
      ok: false,
      status: 403,
      message: "Sign in with the contact email used on this gym application.",
    };
  }

  application.applicantUserId = user?._id as any;
  await application.save();
  return { ok: true };
}

export const submitGymApplication = async (req: Request, res: Response): Promise<void> => {
  if (!checkIntakeRateLimit(req, res)) return;
  try {
    const parsed = gymApplicationInputSchema.parse(req.body || {}) as Record<string, unknown>;
    const gymName = pickString(parsed, [
      "gymName",
      "name",
      "businessName",
      "facilityName",
      "franchiseName",
    ]);
    if (!gymName || gymName.length < 2) {
      res.status(400).json({
        success: false,
        message: "A gym or facility name is required.",
      });
      return;
    }

    const contactEmail = pickString(parsed, [
      "contactEmail",
      "email",
      "ownerEmail",
      "adminEmail",
    ])?.toLowerCase();
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid contact email address.",
      });
      return;
    }

    const applicationId = `gym_app_${randomBytes(8).toString("hex")}`;
    const appAccountToken = randomUUID();
    const productId = resolveGymProductId(parsed.tier as string | undefined);

    const created = await GymApplicationModel.create({
      applicationId,
      schemaVersion: typeof parsed.schemaVersion === "number" ? parsed.schemaVersion : 2,
      gymName,
      shortCode: pickString(parsed, ["shortCode"])?.toUpperCase(),
      gymType: pickString(parsed, ["gymType"]),
      address: pickString(parsed, ["address", "streetAddress", "locationAddress"]),
      city: pickString(parsed, ["city"]),
      state: pickString(parsed, ["state"]),
      zip: pickString(parsed, ["zip", "zipCode", "postalCode"]),
      website: pickString(parsed, ["website", "websiteUrl"]),
      logoUrl: pickString(parsed, ["logoUrl"]),
      primaryColor: pickString(parsed, ["primaryColor"]),
      secondaryColor: pickString(parsed, ["secondaryColor"]),
      contactName: pickString(parsed, ["contactName", "ownerName", "fullName", "applicantName"]),
      contactEmail,
      contactPhone: pickString(parsed, ["contactPhone", "phone", "ownerPhone"]),
      contactRole: pickString(parsed, ["contactRole", "role", "title"]),
      locationCount: typeof parsed.locationCount === "number" ? parsed.locationCount : 1,
      activeMembers: typeof parsed.activeMembers === "number" ? parsed.activeMembers : 0,
      tier: pickString(parsed, ["tier"]) || "starter",
      authorizedRepresentative: parsed.authorizedRepresentative === true,
      reviewConsent: parsed.reviewConsent === true,
      tenantId: pickString(parsed, ["tenantId"]),
      franchiseId: pickString(parsed, ["franchiseId"]),
      franchiseName: pickString(parsed, ["franchiseName"]),
      locationId: pickString(parsed, ["locationId"]),
      locationAddress: pickString(parsed, ["locationAddress"]),
      rawPayload: parsed,
      status: "pending_review",
      productId,
      appAccountToken,
      appleBillingStatus: "not_started",
    });

    res.status(201).json({
      success: true,
      data: {
        applicationId: created.applicationId,
        status: created.status,
        productId: created.productId,
        createdAt: created.createdAt,
      },
    });
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: "Unable to submit gym application. Please retry.",
    });
  }
};

export const requestStaffAccess = async (req: Request, res: Response): Promise<void> => {
  if (!checkIntakeRateLimit(req, res)) return;
  try {
    const parsed = staffAccessInputSchema.parse(req.body || {}) as Record<string, unknown>;
    const applicantEmail = pickString(parsed, ["email", "applicantEmail", "contactEmail"])?.toLowerCase();
    if (applicantEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
      return;
    }

    const requestId = `staff_req_${randomBytes(8).toString("hex")}`;
    const created = await StaffAccessRequestModel.create({
      requestId,
      tenantId: pickString(parsed, ["tenantId"]),
      gymName: pickString(parsed, ["gymName", "facilityName"]),
      applicantName: pickString(parsed, ["applicantName", "fullName", "name"]),
      applicantEmail,
      applicantPhone: pickString(parsed, ["applicantPhone", "phone"]),
      requestedRole: pickString(parsed, ["requestedRole", "role", "tenantRole"]),
      notes: pickString(parsed, ["notes", "message"]),
      rawPayload: parsed,
      status: "pending_review",
    });

    res.status(201).json({
      success: true,
      data: {
        requestId: created.requestId,
        status: created.status,
        createdAt: created.createdAt,
      },
    });
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: "Unable to submit staff access request. Please retry.",
    });
  }
};

export const prepareGymAppleSubscription = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const applicationId = String(req.params.applicationId || "").trim();
    if (!applicationId) {
      res.status(400).json({ success: false, message: "Application ID is required." });
      return;
    }

    const application = await GymApplicationModel.findOne({ applicationId });
    if (!application) {
      res.status(404).json({ success: false, message: "Gym application not found." });
      return;
    }

    const ownership = await assertApplicationOwnership(req, application);
    if (!ownership.ok) {
      res.status(ownership.status).json({ success: false, message: ownership.message });
      return;
    }

    if (!GYM_APPLE_PRODUCT_IDS.includes(application.productId)) {
      application.productId = resolveGymProductId(application.tier);
    }
    if (!application.appAccountToken) {
      application.appAccountToken = randomUUID();
    }
    if (application.appleBillingStatus === "not_started") {
      application.appleBillingStatus = "prepared";
    }
    await application.save();

    res.status(200).json({
      success: true,
      data: {
        applicationId: application.applicationId,
        productId: application.productId,
        appAccountToken: application.appAccountToken,
        status: application.status,
        appleBillingStatus: application.appleBillingStatus,
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      message: "Unable to prepare Apple gym subscription. Please retry.",
    });
  }
};

export const verifyGymAppleSubscription = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const applicationId = String(req.params.applicationId || "").trim();
    if (!applicationId) {
      res.status(400).json({ success: false, message: "Application ID is required." });
      return;
    }

    const { purchaseId, verificationData } = appleVerifySchema.parse(req.body || {});
    const application = await GymApplicationModel.findOne({ applicationId });
    if (!application) {
      res.status(404).json({ success: false, message: "Gym application not found." });
      return;
    }

    const ownership = await assertApplicationOwnership(req, application);
    if (!ownership.ok) {
      res.status(ownership.status).json({ success: false, message: ownership.message });
      return;
    }

    const verified = await verifyAppleTransaction(
      verificationData,
      purchaseId,
      application.productId,
    );

    if (
      verified.appAccountToken &&
      verified.appAccountToken.toLowerCase() !== application.appAccountToken.toLowerCase()
    ) {
      res.status(403).json({
        success: false,
        message: "Apple purchase does not belong to this gym application.",
      });
      return;
    }

    const duplicate = await GymApplicationModel.findOne({
      appleOriginalTransactionId: verified.originalTransactionId,
      applicationId: { $ne: application.applicationId },
    })
      .select("applicationId")
      .lean();
    if (duplicate) {
      res.status(409).json({
        success: false,
        message: "This Apple subscription is already linked to another gym application.",
      });
      return;
    }

    application.appleBillingStatus = "verified";
    application.appleTransactionId = verified.transactionId;
    application.appleOriginalTransactionId = verified.originalTransactionId;
    application.appleExpiresDate = verified.expiresDate;
    application.appleVerifiedAt = new Date();
    // Activation still requires explicit admin ownership review & approval.
    await application.save();

    res.status(200).json({
      success: true,
      data: {
        verified: true,
        applicationId: application.applicationId,
        productId: verified.productId,
        transactionId: verified.transactionId,
        expiresDate: verified.expiresDate,
        status: application.status,
      },
    });
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      return;
    }
    res.status(400).json({
      success: false,
      message: error?.message || "Unable to verify Apple gym subscription.",
    });
  }
};

export const listGymApplicationsAdmin = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.trim() : undefined;
    const filter: Record<string, unknown> = {};
    if (status && ["pending_review", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }
    const items = await GymApplicationModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.status(200).json({ success: true, data: { items } });
  } catch {
    res.status(500).json({ success: false, message: "Unable to load gym applications." });
  }
};

export const listStaffAccessRequestsAdmin = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.trim() : undefined;
    const filter: Record<string, unknown> = {};
    if (status && ["pending_review", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }
    const items = await StaffAccessRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.status(200).json({ success: true, data: { items } });
  } catch {
    res.status(500).json({ success: false, message: "Unable to load staff access requests." });
  }
};
