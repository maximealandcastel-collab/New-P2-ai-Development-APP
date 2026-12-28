type Entry = { status: string; requestedAmountCents: number };

export function payoutBalance(earned: number, entries: Entry[]) {
  if (!Number.isSafeInteger(earned) || earned < 0) throw new Error("Check earnings");
  let paid = 0;
  let reserved = 0;
  for (const { status, requestedAmountCents: amount } of entries) {
    if (status === "rejected") continue;
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Check withdrawal history");
    if (status === "paid") paid += amount;
    else if (status === "pending" || status === "approved") reserved += amount;
    else throw new Error("Unknown withdrawal status");
  }
  if (!Number.isSafeInteger(paid + reserved)) throw new Error("Check withdrawal totals");
  return {
    totalWithdrawnCents: paid,
    pendingWithdrawalCents: reserved,
    availableBalanceCents: Math.max(0, earned - paid - reserved),
  };
}

export function transferReference(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{5,99}$/.test(value.trim())) {
    throw new Error("Enter the completed transfer reference");
  }
  return value.trim().toUpperCase();
}
