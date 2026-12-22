import type { Connection } from "mongoose";
import { quoteAmounts } from "./marketplace.policy";

type Quote = ReturnType<typeof quoteAmounts> & {
  bookingId: string;
  merchantId: string;
  tenantId: string | null;
};
export type Capture = Pick<Quote, "bookingId" | "merchantId" | "tenantId" | "currency"> & {
  paymentId: string;
  amountCents: number;
  status: string;
};

// Called with a trusted server quote and an authenticated merchant lookup.
// A webhook reference alone never authorizes a payment or reserves a slot.
export async function verifyBookingCapture(
  quote: Quote,
  paymentId: string,
  lookup: (merchantId: string, paymentId: string) => Promise<Capture | null>,
  save: Awaited<ReturnType<typeof openCaptureLedger>>,
) {
  if (!paymentId || paymentId.trim() !== paymentId) return null;
  const verified = await lookup(quote.merchantId, paymentId);
  if (!verified || verified.paymentId !== paymentId) return null;
  const result = await save(quote, verified);
  if (result !== "recorded" && result !== "replay") return null;
  return { result, bookingId: quote.bookingId, totalCents: quote.totalCents,
    currency: quote.currency, paymentStatus: "captured" as const };
}

// Input must come from a verified provider lookup, never a client payload.
// Only the database indexes below can enforce uniqueness across workers.
export function reconcileCapture(quote: Quote, capture: Capture, existing: readonly Capture[]) {
  const validId = (id: string) => typeof id === "string" && id.length > 0 && id.trim() === id;
  if (![quote.bookingId, quote.merchantId, capture.paymentId].every(validId) ||
      (quote.tenantId !== null && !validId(quote.tenantId)) ||
      capture.bookingId !== quote.bookingId || capture.merchantId !== quote.merchantId ||
      capture.tenantId !== quote.tenantId || capture.status !== "captured") return "reject";
  const expected = quoteAmounts(quote.priceCents, quote.currency);
  if (expected.totalCents <= 0 || expected.feeCents !== quote.feeCents ||
      expected.totalCents !== quote.totalCents || capture.amountCents !== expected.totalCents ||
      capture.currency !== expected.currency) return "reject";
  const matches = existing.filter(entry => entry.bookingId === quote.bookingId ||
    (entry.merchantId === quote.merchantId && entry.paymentId === capture.paymentId));
  if (!matches.length) return "match";
  const [prior] = matches;
  return matches.length === 1 && prior.paymentId === capture.paymentId &&
    prior.bookingId === capture.bookingId && prior.merchantId === capture.merchantId &&
    prior.tenantId === capture.tenantId && prior.status === capture.status &&
    prior.amountCents === capture.amountCents && prior.currency === capture.currency
    ? "replay" : "reject";
}

// Server-side reconciliation only. This records an already verified capture.
// It never initiates a payment or changes the booking's fulfillment state.
export async function openCaptureLedger(connection: Connection, sandbox = false) {
  if (!connection.db) throw new Error("Capture database unavailable");
  const rows = connection.db.collection<Capture & { recordedAt: Date }>(
    sandbox ? "trainer_sandbox_captures" : "trainer_booking_captures");
  await rows.createIndex({ bookingId: 1 }, { unique: true });
  await rows.createIndex({ merchantId: 1, paymentId: 1 }, { unique: true });

  return async (quote: Quote, capture: Capture) => {
    if (reconcileCapture(quote, capture, []) !== "match") return "reject";
    // Persist only normalized fields, never a provider payload or card data.
    const { bookingId, merchantId, tenantId, paymentId, currency, status, amountCents } = capture;
    const record = { bookingId, merchantId, tenantId, paymentId, currency, status, amountCents };
    try {
      await rows.insertOne({ ...record, recordedAt: new Date() }, { writeConcern: { w: "majority" } });
      return "recorded";
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
      const prior = await rows.find({ $or: [{ bookingId }, { merchantId, paymentId }] },
        { readPreference: "primary" }).limit(2).toArray();
      if (!prior.length) throw error;
      return reconcileCapture(quote, record, prior);
    }
  };
}
