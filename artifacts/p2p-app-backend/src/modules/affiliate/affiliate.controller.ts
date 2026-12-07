import { Request, Response } from "express";
import {
  getAffiliateDashboard,
  getAffiliateReferrals,
  requestAffiliateWithdrawal,
  createAffiliate,
  listAffiliates,
  updateAffiliateBankInfo,
  updateAffiliate,
} from "./affiliate.service";

// ─────────────────────────────────────────────────────────────
// AFFILIATE-FACING ROUTES  (authenticated via x-affiliate-code header)
// ─────────────────────────────────────────────────────────────

export const affiliateDashboardController = async (req: Request, res: Response) => {
  try {
    const code = (req.headers["x-affiliate-code"] as string) || "";
    const data = await getAffiliateDashboard(code);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export const affiliateReferralsController = async (req: Request, res: Response) => {
  try {
    const code = (req.headers["x-affiliate-code"] as string) || "";
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
    const data = await getAffiliateReferrals(code, page, limit);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export const affiliateWithdrawController = async (req: Request, res: Response) => {
  try {
    const code = (req.headers["x-affiliate-code"] as string) || "";
    const { amountCents, paymentMethod, paymentEmail } = req.body;
    if (!amountCents || !paymentMethod || !paymentEmail) {
      res.status(400).json({ success: false, message: "amountCents, paymentMethod and paymentEmail are required" });
      return;
    }
    const data = await requestAffiliateWithdrawal(code, amountCents, paymentMethod, paymentEmail);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// ADMIN ROUTES  (require admin JWT via guardRole("admin"))
// ─────────────────────────────────────────────────────────────

// POST /affiliate/admin/create
// Body: { name, email?, phone?, revenueSharePercent?, customCode?, notes? }
export const adminCreateAffiliateController = async (req: Request, res: Response) => {
  try {
    const { name, email, phone, revenueSharePercent, customCode, notes } = req.body;
    if (!name) {
      res.status(400).json({ success: false, message: "name is required" });
      return;
    }
    const affiliate = await createAffiliate({
      name, email, phone, revenueSharePercent, customCode, notes,
    });
    res.status(201).json({
      success: true,
      message: `Affiliate "${affiliate.name}" created with code ${affiliate.promoCode}`,
      data: affiliate,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /affiliate/admin/list?includeInactive=true&page=1&limit=50
export const adminListAffiliatesController = async (req: Request, res: Response) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(200, parseInt(req.query.limit as string) || 50);
    const data = await listAffiliates({ includeInactive, page, limit });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /affiliate/admin/:code/bank-info
// Body: { accountHolderName?, bankName?, accountNumber?, routingNumber?,
//         accountType?, notes? }
export const adminUpdateBankInfoController = async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const {
      accountHolderName,
      bankName,
      accountNumber,
      routingNumber,
      accountType,
      notes,
    } = req.body;

    const affiliate = await updateAffiliateBankInfo(code, {
      accountHolderName,
      bankName,
      accountNumber,
      routingNumber,
      accountType,
      notes,
    });

    res.json({
      success: true,
      message: `Bank info updated for ${affiliate.name}`,
      data: {
        name: affiliate.name,
        promoCode: affiliate.promoCode,
        bankInfo: affiliate.bankInfo,
      },
    });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// PATCH /affiliate/admin/:code
// Body: { name?, email?, phone?, revenueSharePercent?, isActive?, notes? }
export const adminUpdateAffiliateController = async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const { name, email, phone, revenueSharePercent, isActive, notes } = req.body;
    const affiliate = await updateAffiliate(code, {
      name, email, phone, revenueSharePercent, isActive, notes,
    });
    res.json({ success: true, message: `Affiliate "${affiliate.name}" updated`, data: affiliate });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};
