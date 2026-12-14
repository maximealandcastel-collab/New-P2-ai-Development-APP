import mongoose from "mongoose";
import { Status } from "@apple/app-store-server-library";
import { appleServer } from "./apple-server";
import { IAPSubscriptionModel } from "./iap.model";
import { AppleNotificationModel } from "./apple-notification.model";
import { resolveStoreProduct } from "./store-policy";
import { syncIapAccess } from "./iap-access.service";
import { logger } from "../../utils/logger";

export interface AppleSubscriptionSnapshot {
  originalTransactionId: string;
  purchaseId: string;
  productId: string;
  startDate: Date;
  endDate: Date;
  status: "active" | "expired" | "refunded";
  signedDate: number;
  billingState: string;
  autoRenewEnabled: boolean;
}

/** Pure policy: stopping renewal never removes already-paid access. */
export function appleSnapshot(transaction: any, renewal: any, storeStatus: number,
  expectedChain: string, now = Date.now()): AppleSubscriptionSnapshot {
  if (!transaction || transaction.originalTransactionId !== expectedChain ||
      !/^\d+$/.test(transaction.transactionId || "") ||
      !resolveStoreProduct(transaction.productId) ||
      !Number.isFinite(transaction.purchaseDate) ||
      !Number.isFinite(transaction.expiresDate) ||
      !Number.isFinite(transaction.signedDate) ||
      transaction.expiresDate <= transaction.purchaseDate ||
      (renewal && renewal.originalTransactionId !== expectedChain)) {
    throw new Error("Apple subscription identity or dates do not match");
  }
  if (![1, 2, 3, 4, 5].includes(storeStatus)) {
    throw new Error("Unknown Apple subscription status");
  }
  const revoked = storeStatus === Status.REVOKED || transaction.revocationDate != null;
  const grace = storeStatus === Status.BILLING_GRACE_PERIOD &&
    Number.isFinite(renewal?.gracePeriodExpiresDate) &&
    renewal.gracePeriodExpiresDate > now;
  const end = grace ? renewal.gracePeriodExpiresDate : transaction.expiresDate;
  return {
    originalTransactionId: expectedChain,
    purchaseId: transaction.transactionId,
    productId: transaction.productId,
    startDate: new Date(transaction.purchaseDate),
    endDate: new Date(end),
    status: revoked ? "refunded" :
      ((storeStatus === Status.ACTIVE || grace) && end > now ? "active" : "expired"),
    signedDate: Math.max(transaction.signedDate, renewal?.signedDate || 0),
    billingState: revoked ? "revoked" : grace ? "grace_period" :
      storeStatus === Status.BILLING_RETRY ? "billing_retry" :
      storeStatus === Status.EXPIRED ? "expired" : "active",
    autoRenewEnabled: renewal?.autoRenewStatus === 1,
  };
}

export async function fetchAppleSubscription(chain: string): Promise<AppleSubscriptionSnapshot> {
  const { client, verifier } = appleServer();
  // A notification is only a signal. Fetch CURRENT store state, so delayed
  // cancellation/refund events cannot roll back a newer renewal.
  const response = await client.getAllSubscriptionStatuses(chain);
  for (const group of response.data || []) {
    for (const item of group.lastTransactions || []) {
      if (item.originalTransactionId !== chain || !item.signedTransactionInfo) continue;
      const tx = await verifier.verifyAndDecodeTransaction(item.signedTransactionInfo);
      const renewal = item.signedRenewalInfo
        ? await verifier.verifyAndDecodeRenewalInfo(item.signedRenewalInfo) : undefined;
      return appleSnapshot(tx, renewal, Number(item.status), chain);
    }
  }
  throw new Error("Apple returned no current subscription for this chain");
}

export async function applyAppleSubscription(snapshot: AppleSubscriptionSnapshot,
  receipt?: { notificationUUID: string; environment: string; notificationType: string }) {
  const session = await mongoose.startSession();
  let outcome = "unlinked";
  try {
    await session.withTransaction(async () => {
      outcome = "unlinked";
      if (receipt && await AppleNotificationModel.findOne({
        notificationUUID: receipt.notificationUUID, environment: receipt.environment,
      }).session(session)) {
        outcome = "duplicate";
        return;
      }
      const row = await IAPSubscriptionModel.findOne({
        platform: "ios", originalTransactionId: snapshot.originalTransactionId,
      }).session(session);
      if (row) {
        const rank = (status: string) => status === "refunded" ? 2 : status === "expired" ? 1 : 0;
        if (snapshot.signedDate < (row.appleSignedDate || 0) ||
            (snapshot.signedDate === row.appleSignedDate &&
              rank(snapshot.status) < rank(row.status))) {
          outcome = "stale";
          row.appleNextReconcileAt = new Date(Date.now() + 15 * 60_000);
          await row.save({ session });
        } else {
          const previous = row.toObject();
          const product = resolveStoreProduct(snapshot.productId);
          if (!product) throw new Error("Unsupported Apple subscription product");
          row.set({
            productId: snapshot.productId, purchaseId: snapshot.purchaseId,
            subscriptionTier: product.tier,
            status: snapshot.status, startDate: snapshot.startDate, endDate: snapshot.endDate,
            appleSignedDate: snapshot.signedDate, appleBillingState: snapshot.billingState,
            appleAutoRenewEnabled: snapshot.autoRenewEnabled,
            appleNextReconcileAt: new Date(Date.now() + 15 * 60_000),
          });
          await row.save({ session });
          await syncIapAccess(row.userId, session, previous);
          outcome = "updated";
        }
      }
      if (receipt) await AppleNotificationModel.create([{ ...receipt, outcome }], { session });
    });
    return outcome;
  } catch (error: any) {
    if (error?.code === 11000 && receipt &&
        await AppleNotificationModel.exists({
          notificationUUID: receipt.notificationUUID, environment: receipt.environment,
        })) return "duplicate";
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function processAppleNotification(signedPayload: string) {
  const { verifier, environment } = appleServer();
  // Verify Apple's certificate chain, signature, bundle, app ID, environment
  // and online certificate revocation status before reading notification data.
  const notification = await verifier.verifyAndDecodeNotification(signedPayload);
  if (!notification.notificationUUID || !notification.notificationType) {
    throw new Error("Incomplete Apple notification");
  }
  const receipt = { notificationUUID: notification.notificationUUID,
    environment, notificationType: notification.notificationType };
  if (await AppleNotificationModel.exists({
    notificationUUID: receipt.notificationUUID, environment,
  })) return "duplicate";
  if (notification.notificationType === "TEST") {
    await AppleNotificationModel.updateOne(receipt, {
      $setOnInsert: { ...receipt, outcome: "test", receivedAt: new Date() },
    }, { upsert: true });
    return "test";
  }
  const signedTransaction = notification.data?.signedTransactionInfo;
  if (!signedTransaction) throw new Error("Apple notification has no transaction");
  const transaction = await verifier.verifyAndDecodeTransaction(signedTransaction);
  if (!transaction.originalTransactionId) throw new Error("Apple transaction has no chain");
  const snapshot = await fetchAppleSubscription(transaction.originalTransactionId);
  return applyAppleSubscription(snapshot, receipt);
}

let running = false;
export async function reconcileAppleSubscriptions() {
  if (running) return;
  running = true;
  try {
    const rows = await IAPSubscriptionModel.find({
      platform: "ios", originalTransactionId: { $exists: true },
      $or: [{ appleNextReconcileAt: { $exists: false } },
        { appleNextReconcileAt: { $lte: new Date() } }],
    }).sort({ appleNextReconcileAt: 1 }).limit(25);
    for (const row of rows) {
      try {
        await applyAppleSubscription(await fetchAppleSubscription(row.originalTransactionId!));
      } catch {
        // A store/network outage must not revoke or fabricate access.
        await IAPSubscriptionModel.updateOne({ _id: row._id }, {
          $set: { appleNextReconcileAt: new Date(Date.now() + 5 * 60_000) },
        });
        logger.warn("[iap] Apple reconciliation deferred after verification failure");
      }
    }
  } finally {
    running = false;
  }
}

export function startAppleSubscriptionReconciliation() {
  try { appleServer(); } catch {
    logger.warn("[iap] Apple lifecycle reconciliation is unavailable until billing configuration is complete");
    return;
  }
  const run = () => reconcileAppleSubscriptions().catch(() =>
    logger.warn("[iap] Apple reconciliation batch failed; will retry"));
  void run();
  setInterval(run, 60_000).unref();
}
