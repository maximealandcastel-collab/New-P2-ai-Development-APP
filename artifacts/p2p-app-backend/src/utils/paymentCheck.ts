// Payment verification is handled by Apple IAP, Google Play, or RevenueCat.
// Mobile payments are handled via Apple IAP (/api/v1/iap/verify).
// Web payments will be configured with a new processor.

export async function verifyTransaction(_transactionId: string): Promise<never> {
  throw new Error("Direct payment verification is not available. Use Apple IAP for mobile subscriptions.");
}
