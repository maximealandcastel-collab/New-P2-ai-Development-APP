import { AffiliateModel, IAffiliateBankInfo } from "./affiliate.model";
import { UserModel } from "../user/user.model";

// ─── Prices (cents) matched to IAP product IDs ─────────────────────────────
const PRODUCT_PRICE_CENTS: Record<string, number> = {
  month_1: 1999,  // $19.99
  year_1: 9999,   // $99.99
};

// ─── Seed ───────────────────────────────────────────────────────────────────
// Called at server startup — upserts Samir's record so it always exists.
export const seedAffiliates = async () => {
  await AffiliateModel.updateOne(
    { promoCode: "67" },
    {
      $setOnInsert: {
        name: "Samir",
        promoCode: "67",
        revenueSharePercent: 60,
        balanceCents: 0,
        totalEarnedCents: 0,
        totalWithdrawnCents: 0,
        withdrawals: [],
      },
    },
    { upsert: true },
  );
};

// ─── Credit affiliate after IAP ─────────────────────────────────────────────
// Called from iap.service after a successful subscription verification.
export const creditAffiliateForPurchase = async (
  userId: string,
  productId: string,
): Promise<void> => {
  try {
    const user = await UserModel.findById(userId).select("referredByCode").lean();
    if (!user || !user.referredByCode) return;

    const affiliate = await AffiliateModel.findOne({ promoCode: user.referredByCode });
    if (!affiliate) return;

    const priceCents = PRODUCT_PRICE_CENTS[productId] ?? 0;
    if (priceCents === 0) return;

    const earnCents = Math.round(priceCents * (affiliate.revenueSharePercent / 100));

    await AffiliateModel.updateOne(
      { promoCode: user.referredByCode },
      {
        $inc: {
          balanceCents: earnCents,
          totalEarnedCents: earnCents,
        },
      },
    );
  } catch (err) {
    // Non-blocking — IAP success is not gated on affiliate credit
    console.error("[affiliate] creditAffiliateForPurchase error:", err);
  }
};

// ─── Dashboard ──────────────────────────────────────────────────────────────
export const getAffiliateDashboard = async (promoCode: string) => {
  const affiliate = await AffiliateModel.findOne({ promoCode: promoCode.toUpperCase() }).lean();
  if (!affiliate) throw new Error("Affiliate not found");

  const totalReferrals = await UserModel.countDocuments({ referredByCode: promoCode.toUpperCase() });
  const paidReferrals = await UserModel.countDocuments({
    referredByCode: promoCode.toUpperCase(),
    subscriptionTier: { $in: ["monthly", "annual", "paid", "premium"] },
  });

  const pendingWithdrawals = affiliate.withdrawals.filter((w) => w.status === "pending");
  const pendingAmountCents = pendingWithdrawals.reduce((s, w) => s + w.amountCents, 0);

  return {
    name: affiliate.name,
    promoCode: affiliate.promoCode,
    revenueSharePercent: affiliate.revenueSharePercent,
    totalReferrals,
    paidReferrals,
    balanceCents: affiliate.balanceCents,
    totalEarnedCents: affiliate.totalEarnedCents,
    totalWithdrawnCents: affiliate.totalWithdrawnCents,
    pendingWithdrawalsCents: pendingAmountCents,
    availableToWithdrawCents: Math.max(0, affiliate.balanceCents - pendingAmountCents),
    recentWithdrawals: affiliate.withdrawals.slice(-10).reverse(),
  };
};

// ─── Referrals list ─────────────────────────────────────────────────────────
export const getAffiliateReferrals = async (
  promoCode: string,
  page: number,
  limit: number,
) => {
  const skip = (page - 1) * limit;
  const query = { referredByCode: promoCode.toUpperCase() };

  const [users, total] = await Promise.all([
    UserModel.find(query)
      .select("firstName lastName email subscriptionTier subscriptionStartDate createdAt isVerified")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserModel.countDocuments(query),
  ]);

  return { users, total, page, limit };
};

// ─── Request withdrawal ──────────────────────────────────────────────────────
export const requestAffiliateWithdrawal = async (
  promoCode: string,
  amountCents: number,
  paymentMethod: string,
  paymentEmail: string,
) => {
  const affiliate = await AffiliateModel.findOne({ promoCode: promoCode.toUpperCase() });
  if (!affiliate) throw new Error("Affiliate not found");

  const pendingCents = affiliate.withdrawals
    .filter((w) => w.status === "pending")
    .reduce((s, w) => s + w.amountCents, 0);
  const available = affiliate.balanceCents - pendingCents;

  if (amountCents > available) {
    throw new Error(`Insufficient balance. Available: $${(available / 100).toFixed(2)}`);
  }
  if (amountCents < 500) {
    throw new Error("Minimum withdrawal is $5.00");
  }

  affiliate.withdrawals.push({
    requestedAt: new Date(),
    amountCents,
    paymentMethod: paymentMethod as any,
    paymentEmail,
    status: "pending",
  });

  await affiliate.save();
  return { message: "Withdrawal request submitted", amountCents };
};

// ─── Admin: list all pending withdrawals across affiliates ───────────────────
export const getAllAffiliateWithdrawals = async () => {
  const affiliates = await AffiliateModel.find(
    { "withdrawals.status": "pending" },
    { name: 1, promoCode: 1, withdrawals: 1 },
  ).lean();

  const pending: any[] = [];
  for (const aff of affiliates) {
    for (const w of aff.withdrawals) {
      if (w.status === "pending") {
        pending.push({ ...w, affiliateName: aff.name, promoCode: aff.promoCode });
      }
    }
  }
  return pending;
};

// ─────────────────────────────────────────────────────────────
// ADMIN: CREATE AFFILIATE
// Generates a promo code from the person's name automatically.
// Code = first word of name UPPERCASED (e.g. "Marcus Johnson" → "MARCUS").
// If taken, appends 2, 3, etc. until unique.
// ─────────────────────────────────────────────────────────────

const generatePromoCode = async (name: string): Promise<string> => {
  // Take the first word, strip non-alpha, uppercase, max 10 chars
  const base = name
    .trim()
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 10);

  if (!base) throw new Error("Cannot derive a promo code from that name — please provide a first name");

  // Try base first, then base2, base3 …
  let candidate = base;
  let suffix = 2;
  while (await AffiliateModel.exists({ promoCode: candidate })) {
    candidate = `${base}${suffix}`;
    suffix++;
    if (suffix > 99) throw new Error("Too many affiliates with that name — provide a custom code");
  }
  return candidate;
};

export const createAffiliate = async (opts: {
  name: string;
  email?: string;
  phone?: string;
  revenueSharePercent?: number;
  customCode?: string;      // optional override; auto-generated if omitted
  notes?: string;
}) => {
  const { name, email, phone, revenueSharePercent = 60, customCode, notes } = opts;

  if (!name?.trim()) throw new Error("name is required");

  const promoCode = customCode
    ? customCode.trim().toUpperCase().replace(/\s+/g, "")
    : await generatePromoCode(name);

  // Guard against duplicate custom codes
  const existing = await AffiliateModel.findOne({ promoCode });
  if (existing) throw new Error(`Promo code "${promoCode}" is already taken — choose a different code`);

  const affiliate = await AffiliateModel.create({
    name: name.trim(),
    email: email?.trim(),
    phone: phone?.trim(),
    promoCode,
    revenueSharePercent,
    balanceCents: 0,
    totalEarnedCents: 0,
    totalWithdrawnCents: 0,
    withdrawals: [],
    isActive: true,
    notes: notes?.trim(),
  });

  return affiliate;
};

// ─────────────────────────────────────────────────────────────
// ADMIN: LIST ALL AFFILIATES
// ─────────────────────────────────────────────────────────────

export const listAffiliates = async (opts: {
  includeInactive?: boolean;
  page?: number;
  limit?: number;
}) => {
  const { includeInactive = false, page = 1, limit = 50 } = opts;
  const query: any = {};
  if (!includeInactive) query.isActive = true;

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    AffiliateModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AffiliateModel.countDocuments(query),
  ]);

  // Attach referral count for each affiliate
  const enriched = await Promise.all(
    items.map(async (aff) => {
      const totalReferrals = await UserModel.countDocuments({
        referredByCode: aff.promoCode,
      });
      return { ...aff, totalReferrals };
    }),
  );

  return { items: enriched, total, page, limit, totalPages: Math.ceil(total / limit) };
};

// ─────────────────────────────────────────────────────────────
// ADMIN: UPDATE BANK INFO
// Stores payout account details. Ready for Clover or any
// processor — no schema change needed when you switch.
// ─────────────────────────────────────────────────────────────

export const updateAffiliateBankInfo = async (
  promoCode: string,
  bankInfo: IAffiliateBankInfo,
) => {
  const aff = await AffiliateModel.findOneAndUpdate(
    { promoCode: promoCode.toUpperCase() },
    {
      $set: {
        bankInfo: {
          ...bankInfo,
          updatedAt: new Date(),
        },
      },
    },
    { new: true },
  );
  if (!aff) throw new Error(`Affiliate "${promoCode}" not found`);
  return aff;
};

// ─────────────────────────────────────────────────────────────
// ADMIN: UPDATE AFFILIATE (name, email, phone, share %, notes)
// ─────────────────────────────────────────────────────────────

export const updateAffiliate = async (
  promoCode: string,
  updates: {
    name?: string;
    email?: string;
    phone?: string;
    revenueSharePercent?: number;
    isActive?: boolean;
    notes?: string;
  },
) => {
  const set: any = {};
  if (updates.name !== undefined) set.name = updates.name.trim();
  if (updates.email !== undefined) set.email = updates.email.trim();
  if (updates.phone !== undefined) set.phone = updates.phone.trim();
  if (updates.revenueSharePercent !== undefined) set.revenueSharePercent = updates.revenueSharePercent;
  if (updates.isActive !== undefined) set.isActive = updates.isActive;
  if (updates.notes !== undefined) set.notes = updates.notes.trim();

  const aff = await AffiliateModel.findOneAndUpdate(
    { promoCode: promoCode.toUpperCase() },
    { $set: set },
    { new: true },
  );
  if (!aff) throw new Error(`Affiliate "${promoCode}" not found`);
  return aff;
};
