import { ClientSession } from "mongoose";
import { IAPSubscriptionModel } from "./iap.model";
import { UserModel } from "../user/user.model";
import { SubscriptionModel } from "../subscription/subscription.model";
import { resolveStoreProduct } from "./store-policy";

type Grant = { tier: string; start: Date; end: Date };
const priority = (tier: string) => tier === "premium" ? 2 : tier === "free" ? 0 : 1;
const sameDate = (a: unknown, b: unknown) =>
  a != null && b != null && new Date(a as any).getTime() === new Date(b as any).getTime();

/** Update the profile in the same transaction, without deleting trainer links. */
export async function syncIapAccess(userId: any, session: ClientSession, previous?: any) {
  const user = await UserModel.findById(userId).session(session);
  if (!user || user.isDeleted || !user.isVerified) return null;
  const now = new Date();
  const records = await IAPSubscriptionModel.find({ userId }).session(session);
  const grants: Grant[] = records.filter(row => row.status === "active" && row.endDate > now)
    .flatMap(row => {
      const product = resolveStoreProduct(row.productId);
      return product ? [{ tier: product.accessTier, start: row.startDate, end: row.endDate }] : [];
    });
  // Existing Clover/promo/human-trainer subscriptions are independent grants.
  const external = await SubscriptionModel.find({
    userId, status: "active", endDate: { $gt: now },
  }).session(session);
  for (const row of external) {
    grants.push({ tier: "paid", start: row.startDate, end: row.endDate });
  }
  const managed = [...records, ...(previous ? [previous] : [])].some(row =>
    sameDate(user.subscriptionStartDate, row.startDate) &&
    sameDate(user.subscriptionEndDate, row.endDate) &&
    (user.subscriptionTier === resolveStoreProduct(row.productId)?.accessTier ||
      user.subscriptionTier === row.subscriptionTier),
  );
  // Preserve a valid non-IAP grant written by a different integration. Only
  // remove profile access when it can be attributed to our own subscription.
  if (!managed && user.subscriptionEndDate && user.subscriptionEndDate > now &&
      user.subscriptionTier && user.subscriptionTier !== "free") {
    grants.push({ tier: user.subscriptionTier,
      start: user.subscriptionStartDate || now, end: user.subscriptionEndDate });
  }
  grants.sort((a, b) => priority(b.tier) - priority(a.tier) ||
    b.end.getTime() - a.end.getTime());
  const winner = grants[0];
  return UserModel.findByIdAndUpdate(userId, winner ? {
    $set: { subscriptionTier: winner.tier, subscriptionStartDate: winner.start,
      subscriptionEndDate: winner.end },
  } : {
    $set: { subscriptionTier: "free" },
    $unset: { subscriptionStartDate: 1, subscriptionEndDate: 1 },
  }, { session, new: true });
}
