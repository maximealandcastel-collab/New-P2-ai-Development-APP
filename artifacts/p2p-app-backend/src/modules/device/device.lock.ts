import { randomUUID } from "crypto";
import mongoose, { Schema } from "mongoose";
import { DeviceError } from "./device.validation";

/**
 * One short lease per user, stored in the database so it holds across server
 * instances and without replica-set transactions. Relies only on the _id index.
 */
const lockSchema = new Schema(
  { _id: { type: String, required: true }, token: String, expiresAt: Date },
  { versionKey: false },
);
export const DeviceLockModel =
  (mongoose.models.DeviceLock as mongoose.Model<any>) || mongoose.model<any>("DeviceLock", lockSchema);

const LEASE_MS = 15_000;
const WAIT_MS = 5_000;

export async function withDeviceLock<T>(userId: string, work: () => Promise<T>): Promise<T> {
  const token = randomUUID();
  const giveUp = Date.now() + WAIT_MS;
  for (;;) {
    try {
      // Matches only a free (expired) lease; a held one makes the upsert collide on _id.
      await DeviceLockModel.updateOne(
        { _id: userId, expiresAt: { $lte: new Date() } },
        { $set: { token, expiresAt: new Date(Date.now() + LEASE_MS) } },
        { upsert: true },
      );
      break;
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      if (Date.now() > giveUp) throw new DeviceError(503, "Devices are busy, please try again");
      await new Promise((resolve) => setTimeout(resolve, 20 + Math.random() * 30));
    }
  }
  try {
    return await work();
  } finally {
    await DeviceLockModel.deleteOne({ _id: userId, token }).catch(() => undefined);
  }
}
