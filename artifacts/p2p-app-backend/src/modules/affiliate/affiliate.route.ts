import { Router, Request, Response, NextFunction } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import {
  affiliateDashboardController,
  affiliateReferralsController,
  affiliateWithdrawController,
  adminCreateAffiliateController,
  adminListAffiliatesController,
  adminUpdateBankInfoController,
  adminUpdateAffiliateController,
} from "./affiliate.controller";
import { AffiliateModel } from "./affiliate.model";

const router = Router();

// ── Affiliate code guard ────────────────────────────────────────────────────
// Validates x-affiliate-code header against the DB.
const affiliateGuard = async (req: Request, res: Response, next: NextFunction) => {
  const code = (req.headers["x-affiliate-code"] as string || "").toUpperCase().trim();
  if (!code) {
    res.status(401).json({ success: false, message: "Missing affiliate code" });
    return;
  }
  const exists = await AffiliateModel.exists({ promoCode: code });
  if (!exists) {
    res.status(401).json({ success: false, message: "Invalid affiliate code" });
    return;
  }
  next();
};

// ── Affiliate-facing routes (authenticated via x-affiliate-code) ────────────
// GET  /affiliate/dashboard   → earnings overview
// GET  /affiliate/referrals   → list of referred users
// POST /affiliate/withdraw    → request a payout

router.get("/dashboard", affiliateGuard, affiliateDashboardController);
router.get("/referrals", affiliateGuard, affiliateReferralsController);
router.post("/withdraw", affiliateGuard, affiliateWithdrawController);

// ── Admin routes (require admin JWT) ───────────────────────────────────────
// POST  /affiliate/admin/create          → create a new affiliate
// GET   /affiliate/admin/list            → list all affiliates with stats
// PATCH /affiliate/admin/:code/bank-info → store bank / payout account details
// PATCH /affiliate/admin/:code           → update name, email, share %, etc.

router.post("/admin/create", guardRole("admin"), adminCreateAffiliateController);
router.get("/admin/list", guardRole("admin"), adminListAffiliatesController);
router.patch("/admin/:code/bank-info", guardRole("admin"), adminUpdateBankInfoController);
router.patch("/admin/:code", guardRole("admin"), adminUpdateAffiliateController);

export const AffiliateRoutes = router;
