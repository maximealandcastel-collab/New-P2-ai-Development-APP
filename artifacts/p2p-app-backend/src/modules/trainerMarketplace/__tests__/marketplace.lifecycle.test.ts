import { NotificationModel as inbox } from "../../notifications/notification.model";
import mongoose from "mongoose";
import { bookingReceipt, buildQuote, changeBookingStatus, createBooking, rescheduleBooking } from "../marketplace.booking";
import * as catalog from "../marketplace.catalog";
import { TrainerBookingModel as bookings, TrainerOfferingModel as offerings } from "../marketplace.model";
import { UserModel } from "../../user/user.model";
import { TrainerModel } from "../../trainer/trainer.model";
import { SubscriptionModel } from "../../subscription/subscription.model";
import { quoteAmounts } from "../marketplace.policy";

const id = "a".repeat(24), trainerId = "b".repeat(24);
const member = { _id: "member", isVerified: true, role: "user" };
const coach = { _id: "coach", isVerified: true, role: "trainer" };
const viewer: any = { user: member, tenantId: null };
const slotId = "c087e011-043d-4bf2-be52-f6e405a484d3";
const input = { trainerId, slotId, venueCategory: "my_facility", idempotencyKey: "retry-key-abcdef" };
const time = (min: number) => new Date(Date.now() + min * 60000);
const slot = { id: slotId, mode: "gym", startsAt: time(60), endsAt: time(120) };
let row: any, offer: any;
const query = (value: any): any => ({
  select() { return this; }, session() { return this; }, lean() { return value; },
  then(resolve: any) { resolve(value); },
});
beforeEach(() => {
  jest.spyOn(inbox, "create").mockResolvedValue([] as any);
  row = null;
  offer = { enabled: true, venueAddress: "Main", venueName: "Club", slots: [{ ...slot }],
    services: [{ mode: "gym", durationMinutes: 60, priceCents: 0, currency: "USD" }] };
  jest.spyOn(mongoose, "startSession").mockResolvedValue({
    withTransaction: (work: any) => work(), endSession: jest.fn(),
  } as any);
  jest.spyOn(catalog, "trainerFor").mockResolvedValue({ _id: trainerId, userId: coach._id, isVerified: true } as any);
  jest.spyOn(UserModel, "findById").mockImplementation(((key: string) => query(key === coach._id ? coach : member)) as any);
  jest.spyOn(UserModel, "updateOne").mockReturnValue(query({ matchedCount: 1 }));
  jest.spyOn(TrainerModel, "updateOne").mockReturnValue(query({ matchedCount: 1 }));
  jest.spyOn(SubscriptionModel, "exists").mockReturnValue(query(true));
  jest.spyOn(bookings, "findOne").mockImplementation(() => query(row));
  jest.spyOn(bookings, "exists").mockReturnValue(query(null));
  jest.spyOn(offerings, "findOne").mockReturnValue(query(offer));
  jest.spyOn(offerings, "updateOne").mockReturnValue(query({ modifiedCount: 1 }));
  jest.spyOn(bookings, "create").mockImplementation(((rows: any[]) => {
    row = rows[0]; return Promise.resolve(rows);
  }) as any);
});
afterEach(() => jest.restoreAllMocks());

test("overlapping alternatives close for customers, adjacent and owner slots remain editable", () => {
  offer.slots.push({ ...slot, id: "reserved", endsAt: slot.endsAt, reservedBy: id },
    { ...slot, id: "next", startsAt: slot.endsAt, endsAt: time(180) });
  expect(catalog.offeringView(offer)?.slots.map((s: any) => s.available)).toEqual([false, false, true]);
  expect(catalog.offeringView(offer, true)?.slots[0].available).toBe(true);
});

test("a competing slot blocks the quote before any write", async () => {
  offer.slots.push({ ...slot, id: "other", startsAt: time(90), reservedBy: id });
  await expect(createBooking(viewer, input)).rejects.toMatchObject({ status: 409 });
  expect(bookings.create).not.toHaveBeenCalled();
});

test("free request retries return the same pending booking, changed payload conflicts", async () => {
  const first = await createBooking(viewer, input);
  expect(first).toMatchObject({ status: "pending", paymentStatus: "not_required", totalCents: 0 });
  expect((await createBooking(viewer, input)).id).toBe(first.id);
  await expect(createBooking(viewer, { ...input, shareFitnessContext: true })).rejects.toMatchObject({ status: 409 });
  expect(bookings.create).toHaveBeenCalledTimes(1);
});

test("losing the conditional reservation creates no booking", async () => {
  jest.mocked(offerings.updateOne).mockReturnValueOnce(query({ modifiedCount: 0 }));
  await expect(createBooking(viewer, input)).rejects.toMatchObject({ status: 409 });
  expect(bookings.create).not.toHaveBeenCalled();
});

test("trainer confirms then member cancels and releases the reservation", async () => {
  row = { _id: id, status: "pending", trainerUserId: coach._id, customerId: member._id, slotId, trainerId };
  jest.spyOn(bookings, "findOneAndUpdate").mockImplementation(((_filter: any, update: any) =>
    query(Object.assign(row, update.$set))) as any);
  await expect(changeBookingStatus(viewer, id, "confirmed")).rejects.toMatchObject({ status: 409 });
  expect((await changeBookingStatus({ ...viewer, user: coach }, id, "confirmed")).status).toBe("confirmed");
  expect((await changeBookingStatus(viewer, id, "cancelled")).status).toBe("cancelled");
  expect(offerings.updateOne).toHaveBeenCalledTimes(1);
});

test("moving slots releases the old one and a retry preserves later approval", async () => {
  row = { _id: id, status: "confirmed", trainerUserId: coach._id, customerId: member._id, slotId: "old",
    trainerId, venueCategory: input.venueCategory, save: jest.fn() };
  offer.slots.push({ ...slot, id: "old", reservedBy: id });
  offer.save = jest.fn();
  expect((await rescheduleBooking(viewer, id, slotId)).status).toBe("pending");
  expect(offer.slots.map((s: any) => s.reservedBy)).toEqual([id, null]);
  row.status = "confirmed";
  expect((await rescheduleBooking(viewer, id, slotId)).status).toBe("confirmed");
  expect(row.save).toHaveBeenCalledTimes(1);
});

test("paid quote preserves cents and blocks booking until checkout exists", async () => {
  offer.services[0].priceCents = 1234;
  const quote = await buildQuote(viewer, { trainerId, slotId, venueCategory: input.venueCategory });
  expect(quote).toMatchObject({ totalCents: 1234, currency: "USD", canBook: false });
  await expect(createBooking(viewer, input)).rejects.toMatchObject({ status: 409 });
  expect(bookings.create).not.toHaveBeenCalled();
});

test("bad prices never turn into free appointments", () => {
  for (const cents of [-1, NaN, 1.5, 1000001]) expect(() => quoteAmounts(cents, "USD")).toThrow();
  expect(() => quoteAmounts(0, "EUR")).toThrow();
});

test("a replay found inside the transaction cannot cross gym boundaries", async () => {
  jest.mocked(bookings.findOne).mockReturnValueOnce(query(null))
    .mockReturnValueOnce(query({ tenantId: "different-gym" }));
  await expect(createBooking(viewer, input)).rejects.toMatchObject({ status: 404 });
  expect(bookings.create).not.toHaveBeenCalled();
});

test("missing or inconsistent receipt amounts are never displayed as free", async () => {
  const free = { _id: id, paymentStatus: "not_required", currency: "USD", priceCents: 0, feeCents: 0, totalCents: 0 };
  for (const bad of [{ priceCents: undefined }, { totalCents: 1 }, { currency: "EUR" },
    { priceCents: 500, totalCents: 500 }, { priceCents: -1, feeCents: 1 }]) {
    row = { ...free, ...bad };
    await expect(bookingReceipt(viewer, id)).rejects.toMatchObject({ status: 409 });
  }
});
