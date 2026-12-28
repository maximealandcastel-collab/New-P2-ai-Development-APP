# Trainer payouts · review branch

The withdrawal endpoint registers a request against verified USD trainer earnings. It does not charge members, use mock balances, collect bank credentials or send funds. All new requests require owner review. Pending and approved amounts remain reserved. Legacy approved requests, including those previously auto-approved, require manual review against existing payment records before any transfer.

## Before rollout

1. Confirm the business wants approval at every amount and one open request per trainer. Reconcile historical non-USD balances, disputed payments, sandbox receipts, refunds, prior approvals and duplicate requests. Verify earnings against actual settled funds.
2. Build and verify the sparse unique indexes on reservationKey and transferRef before enabling writes. Test simultaneous requests, retries, conflicting status changes and duplicate references against a disposable MongoDB database. Run the backend type check, Jest suite and Flutter tests and verify both screens in staging. Deploy backend before the matching Flutter build. Older clients cannot record a payment without a reference.
3. In Admin → Payouts, approve only after verifying identity and destination independently. A contact email is not a linked bank account. Transfer outside the app only once. Confirm the recipient received the money, then record the external reference. A ledger entry is a manual attestation. It is not provider proof. For ambiguous transfers, reconcile before retrying.
4. For automation, confirm third-party disbursement enrollment, sandbox and production credentials, recipient onboarding, payout status and callback verification with Clover/Fiserv. Keep credentials server-side. Use the withdrawal ID as a stable idempotency key, persist provider IDs, require verified settlement for paid status and separate manual and automated paths. Do not use refunds to pay trainers.
