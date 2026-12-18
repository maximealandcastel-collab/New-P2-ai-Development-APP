import { getMyNotification } from "../../notifications/notification.controller";
jest.mock("../../notifications/pushNotification/pushNotification.controller", () => ({}));
jest.mock("../../user/user.utils", () => ({
  findUserById: (id: string) => UserModel.findById(id).lean(),
}));
import { NotificationModel as inbox } from "../../notifications/notification.model";
import { randomUUID } from "crypto";
import mongoose, { Types } from "mongoose";
import { UserModel } from "../../user/user.model";
import { TrainerModel } from "../../trainer/trainer.model";
import { SubscriptionModel } from "../../subscription/subscription.model";
import { TrainerBookingModel as bookings, TrainerOfferingModel as offerings } from "../marketplace.model";
import { bookingReceipt, changeBookingStatus, createBooking, rescheduleBooking } from "../marketplace.booking";

// Explicit opt-in, loopback only. Never read an application database URI.
const port = process.env.FITTECH_TEST_MONGO_PORT;
const suite = port ? describe : describe.skip;
suite("booking transactions on a local replica set", () => {
  const name = "fittech_test_" + new Types.ObjectId();
  const viewer = (role = "user") => ({
    user: { _id: new Types.ObjectId(), role, isVerified: true, isDeleted: false },
    tenantId: null, tenant: null,
  });
  const a = viewer(), b = viewer(), coach = viewer("trainer");
  const trainer = new Types.ObjectId();
  const request = (slotId: string) => ({
    trainerId: String(trainer), slotId, venueCategory: "my_facility", idempotencyKey: randomUUID(),
  });
  const time = (minutes: number) => new Date(Date.now() + minutes * 60000);
  const slots = [60, 180, 300, 420, 540, 570, 660, 720, 960, 1080, 1200, 1320].map(start => ({
    id: randomUUID(), mode: "gym", startsAt: time(start), endsAt: time(start + 60),
  }));
  beforeAll(async () => {
    if (!port || !/^\d{4,5}$/.test(port) || mongoose.connection.readyState !== 0) throw Error("Invalid test database");
    await mongoose.connect(`mongodb://127.0.0.1:${port}/${name}?replicaSet=fittechTest`, {serverSelectionTimeoutMS: 8000});
    await Promise.all([inbox.init(), bookings.init(), offerings.init(), UserModel.init(), TrainerModel.init(), SubscriptionModel.init()]);
    await UserModel.collection.insertMany([a, b, coach].map(v => ({ ...v.user, email: String(v.user._id) + "@example.test" })));
    await TrainerModel.collection.insertOne({ _id: trainer, userId: coach.user._id, name: "Test Coach", isActive: true, isVerified: true });
    for (const v of [a, b]) await SubscriptionModel.collection.insertOne({
      userId: v.user._id, status: "active", startDate: time(-60), endDate: time(1440),
    });
    await offerings.create({ trainerId: trainer, enabled: true, venueName: "Demo", venueAddress: "Test venue",
      services: [{ mode: "gym", durationMinutes: 60, priceCents: 0, currency: "USD" }], slots });
  }, 30000);
  afterAll(async () => {
    if (mongoose.connection.name === name && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("same-slot race commits one booking and one reservation", async () => {
    const slotId = slots[0].id;
    const results = await Promise.allSettled([createBooking(a, request(slotId)), createBooking(b, request(slotId))]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find(r => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    const rows = await bookings.find({slotId}).lean();
    expect(rows).toHaveLength(1);
    expect(await inbox.countDocuments({bookingId: String(rows[0]._id)})).toBe(1);
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[0].reservedBy)).toBe(String(rows[0]._id));
  });

  test("simultaneous retries share one record and changed requests fail", async () => {
    const input = request(slots[1].id);
    const both = await Promise.all([createBooking(a, input), createBooking(a, input)]);
    expect(both[0].id).toBe(both[1].id);
    expect(await inbox.countDocuments({bookingId: both[0].id})).toBe(1);
    expect(await bookings.countDocuments({slotId: input.slotId})).toBe(1);
    await expect(createBooking(a, {...input, shareFitnessContext: true})).rejects.toMatchObject({status: 409});
  });

  test("confirmation, reschedule, receipt access, cancellation and reuse persist", async () => {
    const {id} = await createBooking(a, request(slots[2].id));
    await changeBookingStatus(coach, id, "confirmed");
    await rescheduleBooking(a, id, slots[3].id);
    expect(await bookings.findById(id).lean()).toMatchObject({status: "pending", slotId: slots[3].id});
    await changeBookingStatus(coach, id, "confirmed");
    await rescheduleBooking(a, id, slots[3].id);
    expect((await bookings.findById(id).lean())?.status).toBe("confirmed");
    const receipt = await bookingReceipt(a, id);
    expect(receipt).toMatchObject({bookingId: id, totalCents: 0, currency: "USD", paymentStatus: "not_required"});
    expect(await bookingReceipt(coach, id)).toEqual(receipt);
    await expect(bookingReceipt(b, id)).rejects.toMatchObject({status: 404});
    await changeBookingStatus(a, id, "cancelled");
    expect((await bookings.findById(id).lean())?.status).toBe("cancelled");
    const messages = await inbox.find({bookingId: id}).sort({_id: 1}).lean();
    expect(messages.map(n => n.status)).toEqual(["requested", "confirmed", "rescheduled", "confirmed", "cancelled"]);
    expect(messages.map(n => String(n.userId))).toEqual([coach, a, coach, a, coach].map(v => String(v.user._id)));
    expect(messages.every(n => n.isUserRead === false && !n.userMsg.includes("Test venue"))).toBe(true);
    await createBooking(b, request(slots[2].id));
    await createBooking(b, request(slots[3].id));
  });

  test("overlapping times with distinct slot IDs cannot both commit", async () => {
    const results = await Promise.allSettled([createBooking(a, request(slots[4].id)), createBooking(b, request(slots[5].id))]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find(r => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
    expect(await bookings.countDocuments({slotId: {$in: slots.slice(4, 6).map(s => s.id)}})).toBe(1);
  });

  test("failed replacement preserves the confirmed time and its reservation", async () => {
    const old = request(slots[6].id);
    const {id} = await createBooking(b, old);
    await createBooking(a, request(slots[7].id));
    await changeBookingStatus(coach, id, "confirmed");
    await expect(rescheduleBooking(b, id, slots[7].id)).rejects.toMatchObject({status: 409});
    expect(await bookings.findById(id).lean()).toMatchObject({status: "confirmed", slotId: old.slotId});
    expect(String((await offerings.findOne({trainerId: trainer}).lean())?.slots[6].reservedBy)).toBe(id);
  });

  test("paid requests leave no booking or reservation while checkout is disabled", async () => {
    const slotId = randomUUID();
    await offerings.updateOne({trainerId: trainer}, {
      $push: {slots: {id: slotId, mode: "gym", startsAt: time(840), endsAt: time(870)},
        services: {mode: "gym", durationMinutes: 30, priceCents: 4500, currency: "USD"}},
    });
    await expect(createBooking(a, request(slotId))).rejects.toMatchObject({status: 409});
    expect(await bookings.countDocuments({slotId})).toBe(0);
    const updated = await offerings.findOne({trainerId: trainer}).lean();
    expect(updated?.slots.find(s => s.id === slotId)?.reservedBy).toBeNull();
  });
  test("confirmation and cancellation retries preserve a replacement booking", async () => {
    const slot = slots[8];
    const {id} = await createBooking(a, request(slot.id));
    await changeBookingStatus(coach, id, "confirmed");
    expect((await changeBookingStatus(coach, id, "confirmed")).status).toBe("confirmed");
    await expect(changeBookingStatus(a, id, "confirmed")).rejects.toMatchObject({status: 409});
    await changeBookingStatus(a, id, "cancelled");
    const next = await createBooking(b, request(slot.id));
    expect((await changeBookingStatus(a, id, "cancelled")).status).toBe("cancelled");
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[8].reservedBy)).toBe(next.id);
  });
  test("only the trainer can decline and a repeated decline cannot free the next reservation", async () => {
    const slot = slots[9];
    const {id} = await createBooking(a, request(slot.id));
    await expect(changeBookingStatus(a, id, "rejected")).rejects.toMatchObject({status: 409});
    await expect(changeBookingStatus(b, id, "rejected")).rejects.toMatchObject({status: 404});
    await changeBookingStatus(coach, id, "rejected");
    const replacement = await createBooking(b, request(slot.id));
    expect((await changeBookingStatus(coach, id, "rejected")).status).toBe("rejected");
    await expect(changeBookingStatus(coach, id, "confirmed")).rejects.toMatchObject({status: 409});
    const saved = await offerings.findOne({trainerId: trainer}).lean();
    expect(String(saved?.slots[9].reservedBy)).toBe(replacement.id);
    expect(await inbox.countDocuments({bookingId: id, userId: a.user._id, status: "rejected"})).toBe(1);
  });
  test("inbox failure rolls back both booking and reservation so retry succeeds", async () => {
    const input = request(slots[10].id);
    const failWrite = jest.spyOn(inbox, "create").mockRejectedValueOnce(new Error("Inbox unavailable"));
    try {
      await expect(createBooking(a, input)).rejects.toThrow("Inbox unavailable");
    } finally {
      failWrite.mockRestore();
    }
    expect(await bookings.countDocuments({slotId: input.slotId})).toBe(0);
    expect((await offerings.findOne({trainerId: trainer}).lean())?.slots[10].reservedBy).toBeNull();
    const {id} = await createBooking(a, input);
    expect(await inbox.countDocuments({bookingId: id, userId: coach.user._id})).toBe(1);
  });
  test("inbox API includes the booking ID for each participant and excludes outsiders", async () => {
    const {id} = await createBooking(a, request(slots[11].id));
    await changeBookingStatus(coach, id, "confirmed");
    const messages = (v: typeof a) => new Promise<any[]>((resolve, reject) => {
      const response = {
        status: () => response,
        json: (body: any) => resolve(body.data.notifications.filter((n: any) => n.bookingId === id)),
      };
      getMyNotification({ user: {id: String(v.user._id)}, query: {limit: "50"} } as any,
        response as any, reject);
    });
    expect(await messages(coach)).toEqual([expect.objectContaining({status: "requested", isRead: false})]);
    expect(await messages(a)).toEqual([expect.objectContaining({status: "confirmed", isRead: false})]);
    expect(await messages(b)).toEqual([]);
  });
});
