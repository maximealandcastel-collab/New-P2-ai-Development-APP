import { payoutBalance, transferReference } from "./payoutLedger";
import { WithdrawalModel } from "./withdrawal.model";
import { PaymentModel } from "../payment/payment.model";
import { getPlatformCommission } from "../commission/commission.service";
import { TrainerModel } from "../trainer/trainer.model";
import { sendAdminNotification } from "../notifications/notification.helper";

// ─────────────────────────────────────────────────────────────
// HELPER — GET TRAINER EARNINGS SUMMARY
// Calculates from PaymentModel — all verified payments for trainer
// ─────────────────────────────────────────────────────────────

export const getTrainerEarningsSummary = async (trainerId: string) => {
  // 1. All verified payments for this trainer
  const payments = await PaymentModel.find({
    trainerId,
    status: "verified",
    currency: { $in: ["usd", "USD"] },
  }).lean();

  // 2. Total revenue (full invoice amounts)
  const totalRevenueCents = payments.reduce((sum, p) => sum + p.amount, 0);

  // 3. Total platform commission taken
  const totalPlatformCents = payments.reduce(
    (sum, p) => sum + (p.platformAmountCents || 0),
    0,
  );

  // 4. Total trainer earnings (after commission)
  const totalEarnedCents = payments.reduce(
    (sum, p) => sum + (p.trainerAmountCents || 0),
    0,
  );

  const withdrawals = await WithdrawalModel.find({ trainerId }).lean();
  const { totalWithdrawnCents, pendingWithdrawalCents, availableBalanceCents } =
    payoutBalance(totalEarnedCents, withdrawals);

  const commission = await getPlatformCommission();

  return {
    // Revenue breakdown
    totalRevenueCents, // full invoice amounts collected
    totalPlatformCents, // what platform took (commission)
    totalEarnedCents, // trainer's share after commission

    // Withdrawal summary
    totalWithdrawnCents, // already paid out to trainer
    pendingWithdrawalCents, // requested but not yet processed
    availableBalanceCents, // can request withdrawal up to this

    // Commission info
    commissionPercent: commission.platformCommissionPercent,
    trainerReceivesPercent: 100 - commission.platformCommissionPercent,

    // Payment count
    totalPayments: payments.length,

    // Formatted (dollars) for easy reading
    formatted: {
      totalRevenue: `$${(totalRevenueCents / 100).toFixed(2)}`,
      platformEarned: `$${(totalPlatformCents / 100).toFixed(2)}`,
      trainerEarned: `$${(totalEarnedCents / 100).toFixed(2)}`,
      totalWithdrawn: `$${(totalWithdrawnCents / 100).toFixed(2)}`,
      pendingWithdrawal: `$${(pendingWithdrawalCents / 100).toFixed(2)}`,
      availableBalance: `$${(availableBalanceCents / 100).toFixed(2)}`,
    },
  };
};

// ─────────────────────────────────────────────────────────────
// REQUEST WITHDRAWAL (trainer)
// ─────────────────────────────────────────────────────────────

export const requestWithdrawal = async (
  trainerId: string,
  requestedAmountCents: number,
  withdrawalMethod: "paypal" | "bank_transfer",
  paymentEmail: string,
  additionalNote?: string,
) => {
  // 1. Validate amount
  if (!Number.isSafeInteger(requestedAmountCents) || requestedAmountCents <= 0) {
    throw new Error("Withdrawal amount must be greater than 0");
  }

  // 2. Check no pending withdrawal already exists
  const existingPending = await WithdrawalModel.findOne({
    trainerId,
    status: { $in: ["pending", "approved"] },
  });
  if (existingPending) {
    throw new Error(
      "You already have a pending withdrawal request. Wait for it to be processed before submitting another.",
    );
  }

  // 3. Get earnings summary to validate available balance
  const earnings = await getTrainerEarningsSummary(trainerId);

  if (earnings.pendingWithdrawalCents > 0) throw new Error("A withdrawal is already open");
  if (requestedAmountCents > earnings.availableBalanceCents) {
    throw new Error(
      `Insufficient balance. Available: ${earnings.formatted.availableBalance}. ` +
        `Requested: $${(requestedAmountCents / 100).toFixed(2)}`,
    );
  }

  const withdrawal = await WithdrawalModel.create({
    trainerId, requestedAmountCents, withdrawalMethod, paymentEmail, additionalNote,
    totalEarnedCents: earnings.totalEarnedCents,
    totalWithdrawnCents: earnings.totalWithdrawnCents,
    availableBalanceCents: earnings.availableBalanceCents,
    commissionPercent: earnings.commissionPercent,
    reservationKey: trainerId,
    status: "pending",
  });
  try {
    const trainer = await TrainerModel.findById(trainerId).select("name userId");
    if (trainer) await sendAdminNotification({
      userId: trainer.userId,
      title: "Trainer withdrawal request",
      message: `${trainer.name} requested ${(requestedAmountCents / 100).toFixed(2)}. Review in Payouts.`,
    });
  } catch {
    // The request is durable even if notification delivery fails.
    console.warn("Withdrawal notification unavailable");
  }
  return {
    withdrawal,
    earningsSnapshot: earnings,
  };
};

// ─────────────────────────────────────────────────────────────
// GET MY WITHDRAWALS (trainer sees their requests)
// ─────────────────────────────────────────────────────────────

export const getMyWithdrawals = async (trainerId: string) => {
  return await WithdrawalModel.find({ trainerId })
    .sort({ createdAt: -1 })
    .lean();
};

// ─────────────────────────────────────────────────────────────
// GET ALL WITHDRAWALS (admin sees all requests)
// ─────────────────────────────────────────────────────────────

export const getAllWithdrawals = async (status?: string, limit = 20) => {
  const query: any = {};
  if (status) query.status = status === "open" ? { $in: ["pending", "approved"] } : status;

  return await WithdrawalModel.find(query)
    .populate("trainerId", "name specialty profileImage")
    .sort({ createdAt: -1 })
    .limit(status === "open" ? 0 : limit)
    .lean();
};

// ─────────────────────────────────────────────────────────────
// APPROVE WITHDRAWAL (admin)
// Admin authorizes an external transfer. Approval does not move money.
// ─────────────────────────────────────────────────────────────

export const approveWithdrawal = async (adminId: string, withdrawalId: string, adminNote?: string) => {
  const request = await WithdrawalModel.findOne({ _id: withdrawalId, status: "pending" });
  if (!request) throw new Error("Refresh the withdrawal queue");
  const balance = await getTrainerEarningsSummary(String(request.trainerId));
  if (balance.totalEarnedCents < balance.totalWithdrawnCents + balance.pendingWithdrawalCents) {
    throw new Error("Check available earnings before approval");
  }
  const now = new Date();
  const updated = await WithdrawalModel.findOneAndUpdate(
    { _id: withdrawalId, status: "pending" },
    { $set: { status: "approved", adminNote, approvedBy: adminId, approvedAt: now,
      processedByAdminId: adminId, processedAt: now } }, { new: true },
  );
  if (!updated) throw new Error("Refresh the withdrawal queue");
  return updated;
};

// Manual reconciliation only. Never initiate a transfer from this endpoint.
export const markWithdrawalPaid = async (adminId: string, withdrawalId: string, reference: unknown) => {
  const transferRef = transferReference(reference);
  const updated = await WithdrawalModel.findOneAndUpdate(
    { _id: withdrawalId, status: "approved" },
    { $set: { status: "paid", processedByAdminId: adminId, processedAt: new Date(), transferRef },
      $unset: { reservationKey: 1 } }, { new: true },
  );
  if (!updated) throw new Error("Only approved withdrawals can be reconciled");
  return updated;
};

export const rejectWithdrawal = async (adminId: string, withdrawalId: string, adminNote: string) => {
  if (!adminNote?.trim()) throw new Error("Rejection reason is required");
  const updated = await WithdrawalModel.findOneAndUpdate(
    { _id: withdrawalId, status: "pending" },
    { $set: { status: "rejected", adminNote, processedByAdminId: adminId, processedAt: new Date() },
      $unset: { reservationKey: 1 } }, { new: true },
  );
  if (!updated) throw new Error("Refresh the withdrawal queue");
  return updated;
};

export const getTrainerPaymentHistory = async (
  trainerId: string,
  limit = 20,
) => {
  return await PaymentModel.find({
    trainerId,
    status: "verified",
  })
    .populate("userId", "firstName lastName email profilePicture")
    .populate("invoiceId", "description amount periodStart periodEnd")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
};
