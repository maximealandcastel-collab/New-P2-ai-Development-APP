import { MockWalletModel } from "./mockWallet.model";

export const mockWalletEnabled = () =>
  (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
  process.env.ENABLE_MOCK_WALLET === "true";

const MAX_BALANCE_CENTS = 100_000;
const MAX_REFILLS = 100;

export const validMockRefill = (amountCents: unknown, key: unknown) =>
  typeof amountCents === "number" && Number.isSafeInteger(amountCents) &&
  amountCents >= 100 && amountCents <= 20_000 &&
  typeof key === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(key);

export async function mockWalletBalance(userId: string) {
  const wallet = await MockWalletModel.findById(userId).lean();
  return wallet?.balanceCents ?? 0;
}

export async function creditMockWallet(userId: string, amountCents: number, key: string) {
  // The document ID is unique. A concurrent first refill can race this upsert.
  try {
    await MockWalletModel.updateOne(
      { _id: userId },
      { $setOnInsert: { balanceCents: 0, refills: [] } },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
  }

  // The balance and refill record change in one conditional database write.
  const updated = await MockWalletModel.findOneAndUpdate(
    {
      _id: userId,
      "refills.key": { $ne: key },
      [`refills.${MAX_REFILLS - 1}`]: { $exists: false },
      balanceCents: { $lte: MAX_BALANCE_CENTS - amountCents },
    },
    {
      $inc: { balanceCents: amountCents },
      $push: { refills: { key, amountCents, createdAt: new Date() } },
    },
    { new: true },
  ).lean();
  if (updated) return { kind: "credited" as const, balanceCents: updated.balanceCents };

  const wallet = await MockWalletModel.findById(userId).lean();
  const refill = wallet?.refills.find((entry) => entry.key === key);
  if (refill?.amountCents === amountCents) {
    return { kind: "replayed" as const, balanceCents: wallet!.balanceCents };
  }
  return { kind: refill ? "conflict" as const : "limit" as const };
}
