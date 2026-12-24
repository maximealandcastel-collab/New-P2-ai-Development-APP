jest.mock("../modules/payment/mockWallet.model", () => ({
  MockWalletModel: {
    updateOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findById: jest.fn(),
  },
}));

import { MockWalletModel } from "../modules/payment/mockWallet.model";
import { creditMockWallet, mockWalletEnabled, validMockRefill } from "../modules/payment/mockWallet.service";

const key = "mock-refill-request-1";
const update = MockWalletModel.findOneAndUpdate as jest.Mock;
const find = MockWalletModel.findById as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
});

test("the mock wallet is explicitly enabled and unavailable in production", () => {
  const snapshot = process.env;
  try {
    process.env = { ...snapshot, NODE_ENV: "production", ENABLE_MOCK_WALLET: "true" };
    expect(mockWalletEnabled()).toBe(false);
    process.env.NODE_ENV = "test";
    expect(mockWalletEnabled()).toBe(true);
    delete process.env.ENABLE_MOCK_WALLET;
    expect(mockWalletEnabled()).toBe(false);
  } finally {
    process.env = snapshot;
  }
});

test("refill validation accepts integer cents and a stable request key", () => {
  expect(validMockRefill(1999, key)).toBe(true);
  expect(validMockRefill(19.99, key)).toBe(false);
  expect(validMockRefill(20001, key)).toBe(false);
  expect(validMockRefill(1999, "short")).toBe(false);
});

test("a repeat key returns the committed balance without a second credit", async () => {
  update.mockReturnValueOnce({ lean: async () => null });
  find.mockReturnValueOnce({
    lean: async () => ({ balanceCents: 1999, refills: [{ key, amountCents: 1999 }] }),
  });
  await expect(creditMockWallet("member", 1999, key)).resolves.toEqual({
    kind: "replayed",
    balanceCents: 1999,
  });
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ _id: "member", "refills.key": { $ne: key } }),
    expect.objectContaining({ $inc: { balanceCents: 1999 } }),
    { new: true },
  );
});

test("the same key cannot be replayed with a different amount", async () => {
  update.mockReturnValueOnce({ lean: async () => null });
  find.mockReturnValueOnce({
    lean: async () => ({ balanceCents: 1999, refills: [{ key, amountCents: 1999 }] }),
  });
  await expect(creditMockWallet("member", 2000, key)).resolves.toEqual({ kind: "conflict" });
});
