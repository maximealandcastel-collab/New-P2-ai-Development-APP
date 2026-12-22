import type { Connection } from "mongoose";
import { openCaptureLedger, verifyBookingCapture } from "./marketplace.reconciliation";

// Only accept an attempt previously bound by the server's checkout flow.
// Never construct this object from an incoming callback or mobile request.
type StoredAttempt = {
  quote: Parameters<typeof verifyBookingCapture>[0];
  provider: "clover";
  environment: "sandbox";
  chargeId: string;
};

// Private integration boundary. Only a server-created sandbox checkout may bind
// an ID. A callback supplies the reference alone, never the quote or tenant.
export async function openSandboxPayments(
  db: Connection, merchant: { id: string; sandboxKey: string }, request: typeof fetch = fetch,
) {
  if (!db.db || process.env.NODE_ENV === "production" || !merchant.id.trim() ||
      !merchant.sandboxKey.trim()) throw Error("Sandbox unavailable");
  const attempts = db.db.collection<StoredAttempt>("trainer_sandbox_attempts");
  await attempts.createIndex({chargeId:1, "quote.merchantId":1}, {unique:true});
  const verify = sandboxVerifier(merchant, await openCaptureLedger(db, true), request);
  return {
    async bind(quote: StoredAttempt["quote"], chargeId: string) {
      if (quote.merchantId !== merchant.id || !/^[a-zA-Z0-9_-]{1,128}$/.test(chargeId) ||
          !quote.bookingId || !Number.isSafeInteger(quote.totalCents) || quote.totalCents <= 0 ||
          quote.totalCents !== quote.priceCents || quote.feeCents !== 0 || quote.currency !== "USD")
        throw Error("Invalid sandbox attempt");
      const {bookingId, merchantId, tenantId, priceCents, feeCents, totalCents, currency} = quote;
      const fields = {bookingId, merchantId, tenantId, priceCents, feeCents, totalCents, currency};
      await attempts.updateOne({chargeId, quote:fields}, {$setOnInsert:{
        chargeId, quote:fields, environment:"sandbox", provider:"clover",
      }}, {upsert:true});
    },
    async reconcile(chargeId: string) {
      if (typeof chargeId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(chargeId)) return null;
      const attempt = await attempts.findOne({chargeId, "quote.merchantId":merchant.id});
      return attempt ? verify(attempt,chargeId) : null;
    },
  };
}

export function sandboxVerifier(
  merchant: { id: string; sandboxKey: string },
  save: Awaited<ReturnType<typeof openCaptureLedger>>,
  request: typeof fetch = fetch,
) {
  return async (attempt: StoredAttempt, callbackId: string) => {
    const { quote, chargeId } = attempt;
    if (process.env.NODE_ENV === "production" || attempt.environment !== "sandbox" ||
        attempt.provider !== "clover" || !merchant.sandboxKey.trim() ||
        quote.merchantId !== merchant.id || callbackId !== chargeId ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(chargeId)) return null;
    return verifyBookingCapture(quote, chargeId, async () => {
      const response = await request("https://scl-sandbox.dev.clover.com/v1/charges/" + chargeId, {
        method: "GET", redirect: "error", signal: AbortSignal.timeout(8000),
        headers: { Authorization: "Bearer " + merchant.sandboxKey, Accept: "application/json" },
      });
      if (!response.ok) throw Error("Sandbox charge verification unavailable");
      const c = await response.json();
      if (!c || c.id !== chargeId || c.livemode !== false || c.paid !== true ||
          c.captured !== true || c.status !== "succeeded" || c.refunded !== false ||
          c.amount_refunded !== 0 || c.amount !== quote.totalCents ||
          typeof c.currency !== "string" || c.currency.toUpperCase() !== "USD") return null;
      return { merchantId: merchant.id, tenantId: quote.tenantId, bookingId: quote.bookingId,
        paymentId: chargeId, amountCents: c.amount, currency: "USD", status: "captured" };
    }, save);
  };
}
