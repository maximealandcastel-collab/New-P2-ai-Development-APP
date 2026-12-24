import { GeocodingError, reverseGymLocation } from "../location/mapboxGeocoding";
import { Router, Request, Response, NextFunction } from "express";
import { randomBytes } from "crypto";
import { Storage } from "@google-cloud/storage";
import { bootstrap, directory, memberships, selectContext } from "./enterprise.controller";
import {
  listGymApplicationsAdmin,
  listStaffAccessRequestsAdmin,
  prepareGymAppleSubscription,
  requestStaffAccess,
  submitGymApplication,
  verifyGymAppleSubscription,
} from "./enterprise.application.controller";
import { guardRole } from "../../middlewares/roleGuard";
import { memoryUpload } from "../../multer/multer";
import { searchUsGyms } from "./gym-search.service";

const router = Router();
const sidecar = "http://127.0.0.1:1106";
const storage = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${sidecar}/token`,
    type: "external_account",
    credential_source: {
      url: `${sidecar}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});
const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";

type GymLogoType = {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

const detectGymLogoType = (buffer: Buffer): GymLogoType | null => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }
  return null;
};

const uploadLogo = memoryUpload.single("logo");
const logoUploadMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) =>
  uploadLogo(req, res, (error) => {
    if (error) {
      res.status(400).json({
        success: false,
        message:
          error instanceof Error ? error.message : "Unable to upload gym logo.",
      });
      return;
    }
    next();
  });

router.get("/tenants", directory);
router.get("/me/bootstrap", bootstrap);
router.get("/me/context", bootstrap);
router.put("/me/context", selectContext);
router.get("/me/memberships", memberships);
router.post("/gym-applications", submitGymApplication);
router.post("/staff-access-requests", requestStaffAccess);
router.post(
  "/gym-applications/:applicationId/apple/prepare",
  guardRole(["user", "trainer", "admin"]),
  prepareGymAppleSubscription,
);
router.post(
  "/gym-applications/:applicationId/apple/verify",
  guardRole(["user", "trainer", "admin"]),
  verifyGymAppleSubscription,
);
router.get(
  "/admin/gym-applications",
  guardRole(["admin"]),
  listGymApplicationsAdmin,
);
router.get(
  "/admin/staff-access-requests",
  guardRole(["admin"]),
  listStaffAccessRequestsAdmin,
);

const gymSearchLimits = new Map<string, { start: number; count: number }>();
function limitLocationSearch(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip || "unknown";
  for (const [ip, value] of gymSearchLimits) {
    if (now - value.start > 60_000) gymSearchLimits.delete(ip);
  }
  const current = gymSearchLimits.get(key) || { start: now, count: 0 };
  if (gymSearchLimits.size >= 5000 && !gymSearchLimits.has(key)) {
    res.status(429).json({
      success: false,
      message: "Search is busy. Retry shortly.",
    });
    return;
  }
  current.count++;
  gymSearchLimits.set(key, current);
  if (current.count > 30) {
    res.status(429).json({
      success: false,
      message: "Please wait before searching again.",
    });
    return;
  }
  next();
}

router.post("/gym-location/reverse", limitLocationSearch, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const { latitude, longitude } = req.body ?? {};
  if (typeof latitude !== "number" || typeof longitude !== "number" ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    res.status(400).json({ success: false, message: "A valid location is required." });
    return;
  }
  try {
    const data = await reverseGymLocation(latitude, longitude);
    res.json({ success: true, data });
  } catch (error) {
    const status = error instanceof GeocodingError ? error.status : 503;
    res.status(status).json({
      success: false,
      message: "Could not fill in your location. Enter your city and state manually.",
    });
  }
});

router.get("/gym-search", limitLocationSearch, async (req, res) => {
  try {
    res.json({
      success: true,
      data: await searchUsGyms(
        req.query.address,
        req.query.lat,
        req.query.lng,
        req.query.kind,
      ),
    });
  } catch (error) {
    console.warn(
      "[GymSearch] Google Places request failed:",
      error instanceof Error ? error.message : "Unknown provider error",
    );
    res.status(503).json({
      success: false,
      message: process.env.GOOGLE_PLACES_API_KEY
        ? "Gym search is unavailable. Enter a US address or retry."
        : "Gym address search is not configured yet. Enter gym details manually.",
    });
  }
});

router.post(
  "/gym-assets/logo",
  guardRole(["user", "trainer"]),
  logoUploadMiddleware,
  async (req, res, next) => {
    try {
      const logoType = req.file ? detectGymLogoType(req.file.buffer) : null;
      if (!req.file || !logoType) {
        res.status(400).json({
          success: false,
          message: "Choose a JPG, PNG, or WebP gym logo.",
        });
        return;
      }
      if (!bucketId) {
        res.status(503).json({
          success: false,
          message: "Gym logo storage is unavailable.",
        });
        return;
      }
      const userId = String((req.user as { id?: string })?.id || "applicant");
      const objectPath = `gym-assets/logos/${userId}-${Date.now()}-${randomBytes(6).toString("hex")}.${logoType.extension}`;
      await storage.bucket(bucketId).file(objectPath).save(req.file.buffer, {
        resumable: false,
        metadata: {
          contentType: logoType.mimeType,
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
      const publicBase =
        process.env.BACKEND_PUBLIC_URL?.replace(/\/+$/, "") ||
        "https://p2pfitechai.com";
      res.status(201).json({
        success: true,
        data: {
          logoUrl: `${publicBase}/api/v1/content/video-stream/${objectPath}`,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

export const EnterpriseRoutes = router;