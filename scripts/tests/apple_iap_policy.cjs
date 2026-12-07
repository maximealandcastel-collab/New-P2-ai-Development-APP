const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { generateKeyPairSync } = require('node:crypto');
const base = path.resolve(__dirname, '../../artifacts/p2p-app-backend/dist/modules/iap');
const { appleBillingEnvironment } = require(path.join(base, 'apple-environment'));
const { appleServer } = require(path.join(base, 'apple-server'));
const { appleSnapshot } = require(path.join(base, 'apple-lifecycle.service'));

test('billing defaults to Production and never silently falls back to Sandbox', () => {
  assert.equal(appleBillingEnvironment({}), 'production');
  assert.throws(() => appleBillingEnvironment({ APPLE_IAP_ENVIRONMENT: 'sandobx' }));
});
test('Sandbox requires a dedicated deployment, explicit URI and isolated database name', () => {
  const valid = { APPLE_IAP_ENVIRONMENT: 'sandbox',
    APPLE_IAP_DEPLOYMENT_ROLE: 'isolated-sandbox',
    APPLE_IAP_SANDBOX_MONGO_URI: 'mongodb://localhost:27017/p2p_iap_sandbox' };
  assert.equal(appleBillingEnvironment(valid), 'sandbox');
  for (const patch of [
    { APPLE_IAP_DEPLOYMENT_ROLE: undefined },
    { APPLE_IAP_SANDBOX_MONGO_URI: undefined },
    { APPLE_IAP_SANDBOX_MONGO_URI: 'mongodb://localhost:27017/live' },
    { MONGO_URI: 'mongodb://REDACTED:REDACTED@localhost:27017/p2p_iap_sandbox' },
    { APPLE_IAP_ENVIRONMENT: 'production' },
  ]) assert.throws(() => appleBillingEnvironment({ ...valid, ...patch }));
});
const now = Date.now();
const tx = { transactionId: '1000002', originalTransactionId: '1000001',
  productId: 'p2p_standard_3m', purchaseDate: now - 10000,
  expiresDate: now + 86400000, signedDate: now };
const renewal = { originalTransactionId: '1000001', autoRenewStatus: 1, signedDate: now };
test('turning off automatic renewal preserves the paid-through date', () => {
  const snapshot = appleSnapshot(tx, { ...renewal, autoRenewStatus: 0 }, 1, '1000001', now);
  assert.equal(snapshot.status, 'active');
  assert.equal(snapshot.autoRenewEnabled, false);
  assert.equal(+snapshot.endDate, tx.expiresDate);
});
test('expiration, billing retry and revocation do not grant access', () => {
  for (const state of [2, 3, 5]) {
    const snapshot = appleSnapshot(tx, renewal, state, '1000001', now);
    assert.notEqual(snapshot.status, 'active');
  }
  assert.equal(appleSnapshot({ ...tx, revocationDate: now }, renewal, 1,
    '1000001', now).status, 'refunded');
});
test('grace requires a verified future grace-period date', () => {
  assert.equal(appleSnapshot(tx, renewal, 4, '1000001', now).status, 'expired');
  const snapshot = appleSnapshot({ ...tx, expiresDate: now - 1 },
    { ...renewal, gracePeriodExpiresDate: now + 1000 }, 4, '1000001', now);
  assert.equal(snapshot.status, 'active');
  assert.equal(+snapshot.endDate, now + 1000);
});
test('wrong chains, unknown products and malformed dates fail closed', () => {
  for (const patch of [
    { originalTransactionId: 'another-chain' }, { productId: 'unknown' },
    { purchaseDate: undefined }, { expiresDate: 0 }, { signedDate: undefined },
  ]) assert.throws(() => appleSnapshot({ ...tx, ...patch }, renewal, 1, '1000001', now));
  assert.throws(() => appleSnapshot(tx, { ...renewal, originalTransactionId: 'other' },
    1, '1000001', now));
  assert.throws(() => appleSnapshot(tx, renewal, 999, '1000001', now));
});
test('official Apple verifier rejects an unsigned or forged notification', async () => {
  // Ephemeral local test key; never reads or uses deployment credentials.
  const key = generateKeyPairSync('ec', { namedCurve: 'prime256v1',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey;
  const { verifier } = appleServer({
    APPLE_IAP_ISSUER_ID: 'test-issuer', APPLE_IAP_KEY_ID: 'TESTKEY',
    APPLE_IAP_PRIVATE_KEY: key, APPLE_IAP_APP_ID: '123456',
  });
  await assert.rejects(verifier.verifyAndDecodeNotification('eyJhbGciOiJub25lIn0.e30.fake'));
});
