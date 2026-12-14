import { Types } from "mongoose";
import { PaymentModel } from "./payment.model";
import { InvoiceModel } from "../invoice/invoice.model";
import { SubscriptionModel } from "../subscription/subscription.model";
import { autoGenerateWorkoutPlan } from "../workoutPlan/workoutPlan.generator";
import { UserModel } from "../user/user.model";
import { TrainerModel } from "../trainer/trainer.model";
import { calculateCommissionSplit } from "../commission/commission.service";
import { PromoCodeModel } from "../promoCode/promoCode.model";
import { getDefaultTrainer } from "../promoCode/promoCode.service";
import { TPaymentGateway } from "./payment.interface";

// ─────────────────────────────────────────────────────────────
// HELPER — INIT TRAINER MEMORY FOR USER
// Called after payment is verified
// ─────────────────────────────────────────────────────────────

const initTrainerMemory = async (userId: string, trainerId: string) => {
  const user = await UserModel.findById(userId);
  if (!user) return;

  const memoryExists = user.memory?.find(
    (m: any) => m.trainerId.toString() === trainerId,
  );
  if (memoryExists) return;

  const profileMemory = {
    goal: user.primaryGoal,
    experienceLevel: user.fitnessLevel,
    scheduleDaysPerWeek: user.trainingDaysPerWeek,
    equipment: user.availableEquipment,
    limitations: user.injuries?.join(", ") || "none",
    preferences: "",
    motivationStyle: "balanced",
    updatedAt: new Date(),
  };

  await UserModel.findByIdAndUpdate(userId, {
    $push: {
      memory: {
        trainerId,
        profileMemory,
        rollingMemory: {
          last3Sessions: [],
          lastKnownLoads: {},
          adherenceNotes: "",
          recoveryNotes: "",
          flags: [],
          updatedAt: new Date(),
        },
        lastUpdatedAt: new Date(),
      },
    },
  });
};

// ─────────────────────────────────────────────────────────────
// VERIFY PAYMENT
// Flutter sends transactionId after payment
// Backend records verified store transactions → stores commission split → grants access
// ─────────────────────────────────────────────────────────────

export const verifyPayment = async (
  userId: string,
  invoiceId: string,
  transactionId: string,
  gateway: TPaymentGateway,
) => {
  // Mobile-store entitlements must originate from the provider-verifying
  // /iap/verify flow. A caller-supplied transaction ID is not proof of payment.
  if (["apple_iap", "google_play", "revenuecat"].includes(gateway)) {
    throw new Error(
      "Direct mobile payment verification is disabled. Use /iap/verify.",
    );
  }

  // 1. Atomically claim the invoice (sent → processing) so concurrent
  // duplicate requests cannot both grant a subscription.
  const invoice = await InvoiceModel.findOneAndUpdate(
    { _id: invoiceId, userId, status: "sent" },
    { $set: { status: "processing" } },
    { new: true },
  );
  if (!invoice) throw new Error("Invoice not found or not in sent status");

  // Helper: release the claim if verification fails so the user can retry
  const releaseInvoice = async () => {
    await InvoiceModel.updateOne(
      { _id: invoiceId, status: "processing" },
      { $set: { status: "sent" } },
    ).catch(() => {});
  };

  // 2. Check payment not already processed
  const existingPayment = await PaymentModel.findOne({ transactionId });
  if (existingPayment) {
    await releaseInvoice();
    throw new Error("This transaction has already been processed");
  }

  // 3. Calculate commission split BEFORE verifying
  // Snapshot the current commission rate so historical records stay accurate
  const commissionSplit = await calculateCommissionSplit(invoice.amount);

  // 4. Verify gateway — Apple IAP and Google Play handled by /iap/verify.
  // Direct payment verification via this route is reserved for future gateways.
  let gatewayResponse: any = null;
  let verificationPassed = false;

  const supportedGateways = ["apple_iap", "google_play", "revenuecat"];
  if (supportedGateways.includes(gateway)) {
    // Mobile IAP receipts are pre-verified by /iap/verify before reaching here.
    // Treat the transactionId as a trusted receipt reference.
    verificationPassed = true;
    gatewayResponse = { gateway, transactionId, verifiedAt: new Date().toISOString() };
  } else {
    await releaseInvoice();
    throw new Error(
      `Unsupported payment gateway "${gateway}". Use apple_iap or google_play.`,
    );
  }

  // 5. Save failed payment if verification failed
  if (!verificationPassed) {
    await PaymentModel.create({
      userId,
      trainerId: invoice.trainerId,
      invoiceId,
      subscriptionId: new Types.ObjectId(),
      transactionId,
      amount: invoice.amount,
      currency: invoice.currency,
      gateway,
      status: "failed",
      commissionPercent: commissionSplit.platformPercent,
      platformAmountCents: commissionSplit.platformAmountCents,
      trainerAmountCents: commissionSplit.trainerAmountCents,
      gatewayResponse,
    });
    await releaseInvoice();
    throw new Error("Payment verification failed");
  }

  // 6. Create subscription (dynamically calculate duration from invoice period bounds)
  const startDate = new Date();
  const endDate = new Date();

  if (invoice.periodStart && invoice.periodEnd) {
    const diffTime = Math.abs(
      new Date(invoice.periodEnd).getTime() -
        new Date(invoice.periodStart).getTime(),
    );
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    endDate.setDate(endDate.getDate() + diffDays);
  } else {
    // Fallback default is 30 days
    endDate.setDate(endDate.getDate() + 30);
  }

  const subscription = await SubscriptionModel.create({
    userId,
    trainerId: invoice.trainerId,
    invoiceId: invoice._id,
    paymentId: new Types.ObjectId(),
    status: "active",
    startDate,
    endDate,
    reminderSent7Days: false,
    reminderSent3Days: false,
    reminderSent1Day: false,
  });

  // Auto-generate 7-day workout split for the new subscriber (fire-and-forget)
  autoGenerateWorkoutPlan(
    String(invoice.trainerId),
    String(userId),
  );

  // 7. Save verified payment WITH commission split
  const payment = await PaymentModel.create({
    userId,
    trainerId: invoice.trainerId,
    invoiceId: invoice._id,
    subscriptionId: subscription._id,
    transactionId,
    amount: invoice.amount,
    currency: invoice.currency,
    gateway,
    status: "verified",
    verifiedAt: new Date(),
    gatewayResponse,
    // ── Commission split snapshot ──────────────────────────
    commissionPercent: commissionSplit.platformPercent,
    platformAmountCents: commissionSplit.platformAmountCents,
    trainerAmountCents: commissionSplit.trainerAmountCents,
  });

  // 8. Update subscription with real paymentId
  subscription.paymentId = payment._id as Types.ObjectId;
  await subscription.save();

  // 9. Mark invoice as paid
  invoice.status = "paid";
  invoice.paidAt = new Date();
  await invoice.save();

  // 10. Grant user access
  await UserModel.findByIdAndUpdate(userId, {
    $set: {
      subscribedTrainer: invoice.trainerId,
      subscriptionTier: "paid",
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate,
    },
  });

  // 11. Initialize trainer memory for this user
  await initTrainerMemory(userId, invoice.trainerId.toString());

  // 12. Load trainer name for response
  const trainer = await TrainerModel.findById(invoice.trainerId)
    .select("name specialty")
    .lean();

  return {
    payment,
    subscription,
    invoice,
    commissionBreakdown: {
      totalAmountCents: invoice.amount,
      commissionPercent: commissionSplit.platformPercent,
      platformAmountCents: commissionSplit.platformAmountCents,
      trainerAmountCents: commissionSplit.trainerAmountCents,
    },
    access: {
      granted: true,
      startDate,
      endDate,
      trainerId: invoice.trainerId,
      trainerName: (trainer as any)?.name,
    },
  };
};

// ─────────────────────────────────────────────────────────────
// GET MY PAYMENTS (user payment history)
// ─────────────────────────────────────────────────────────────

export const getMyPayments = async (userId: string) => {
  return await PaymentModel.find({ userId, status: "verified" })
    .populate("trainerId", "name specialty profileImage")
    .populate("invoiceId", "description amount periodStart periodEnd pdfUrl")
    .sort({ createdAt: -1 })
    .lean();
};

// Mobile subscriptions are handled via Apple IAP and Google Play (RevenueCat).

