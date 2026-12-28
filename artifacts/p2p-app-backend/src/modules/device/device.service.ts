import { Types } from "mongoose";
import { DeviceModel } from "./device.model";
import { IDeviceSession } from "./device.interface";
import { withDeviceLock } from "./device.lock";
import { UserModel } from "../user/user.model";
import { CLOCK_SKEW_MS, DeviceError, parseConnection, parseMetrics, parsePairing } from "./device.validation";

const MAX_DEVICES = 3;
const MAX_STORED_SESSIONS = 5000;

const notFound = () => new DeviceError(404, "Device not found");

async function ownedDevice(userId: string, deviceId: string) {
  const device = Types.ObjectId.isValid(deviceId) && /^[a-f0-9]{24}$/i.test(deviceId)
    ? await DeviceModel.findOne({ _id: deviceId, userId }) : null;
  if (!device) throw notFound();
  return device;
}

/** A request already past the auth guard must not write after the account was deleted. */
async function activeAccount(userId: string) {
  if (!(await UserModel.exists({ _id: userId, isDeleted: { $ne: true } })))
    throw new DeviceError(403, "Account is unavailable");
}

export const getUserDevicesService = async (userId: string) => {
  return await DeviceModel.find({ userId }).sort({ createdAt: -1 }).lean();
};

export const pairDeviceService = async (userId: string, input: unknown) => {
  const data = parsePairing(input);
  return withDeviceLock(userId, async () => {
    await activeAccount(userId);
    if (await DeviceModel.exists({ userId, serialNumber: data.serialNumber }))
      throw new DeviceError(400, "Device already paired");
    if ((await DeviceModel.countDocuments({ userId })) >= MAX_DEVICES)
      throw new DeviceError(400, `Maximum of ${MAX_DEVICES} devices can be paired`);
    try {
      return await DeviceModel.create({ ...data, userId, isConnected: false, isPrimary: false });
    } catch (error: any) {
      if (error?.code === 11000) throw new DeviceError(400, "Device already paired");
      throw error;
    }
  });
};

export const updateDeviceStatusService = async (userId: string, deviceId: string, input: unknown) => {
  const isConnected = parseConnection(input);
  return withDeviceLock(userId, async () => {
    await activeAccount(userId);
    const device = await ownedDevice(userId, deviceId); // checked before touching other devices
    if (isConnected) {
      await DeviceModel.updateMany({ userId, _id: { $ne: device._id } }, { $set: { isConnected: false } });
    }
    device.isConnected = isConnected;
    await device.save();
    return device;
  });
};

export const unpairDeviceService = async (userId: string, deviceId: string) =>
  withDeviceLock(userId, async () => {
    const device = await ownedDevice(userId, deviceId);
    await DeviceModel.deleteOne({ _id: device._id, userId });
  });

/** Used by account deletion. `finish` runs under the same lock so nothing can be re-paired between. */
export const removeUserDevices = async (userId: string, finish: () => Promise<unknown>) =>
  withDeviceLock(userId, async () => {
    await DeviceModel.deleteMany({ userId });
    await finish();
  });

export const getDeviceMetricsService = async (userId: string, deviceId: string) => {
  const device = await ownedDevice(userId, deviceId);
  const syncedAt = device.syncedAt || device.lastSyncedAt || null;
  // Before a first sync, any stored number is an old schema default, not a reading.
  const reading = (value: number | undefined | null) => (syncedAt ? value ?? null : null);
  return {
    steps: reading(device.steps),
    heartRate: reading(device.heartRate) || null,
    distanceMeters: reading(device.distanceMeters),
    calories: reading(device.calories),
    activeMinutes: reading(device.activeMinutes),
    deviceType: device.deviceType || null,
    syncedAt,
    sessions: device.sessions || [],
  };
};

const sessionKey = (s: IDeviceSession) =>
  `${new Date(s.startedAt).getTime()}|${new Date(s.endedAt).getTime()}|${s.deviceType}`;

/** Keeps every stored session; the same start, end and type is one session, updated in place. */
function mergeSessions(stored: any[], incoming: IDeviceSession[]) {
  const merged = new Map<string, any>();
  for (const session of [...stored, ...incoming]) {
    const known = Object.fromEntries(Object.entries(session).filter(([, value]) => value !== undefined && value !== null));
    const key = sessionKey(session);
    const previous = merged.get(key);
    merged.set(key, { ...previous, ...known, ...(previous?._id ? { _id: previous._id } : {}) });
  }
  if (merged.size > MAX_STORED_SESSIONS && merged.size > stored.length)
    throw new DeviceError(400, "Session history is full for this device");
  return [...merged.values()].sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
}

const SCALARS = ["steps", "heartRate", "distanceMeters", "calories", "activeMinutes", "deviceType"] as const;

export const saveDeviceMetricsService = async (userId: string, deviceId: string, input: unknown) => {
  const metrics = parseMetrics(input);
  return withDeviceLock(userId, async () => {
    await activeAccount(userId);
    const device = await ownedDevice(userId, deviceId);
    const last = device.syncedAt || device.lastSyncedAt;
    // A stored future date (accepted before validation existed) must not block real syncs.
    if (last && last.getTime() <= Date.now() + CLOCK_SKEW_MS) {
      const age = metrics.syncedAt.getTime() - last.getTime();
      const conflicting = age === 0 && SCALARS.some((key) => (device[key] ?? null) !== (metrics[key] ?? null));
      if (age < 0 || conflicting) throw new DeviceError(409, "A newer or different sync is already saved");
    }
    const stored = (device.toObject().sessions || []) as any[];
    // Optional values absent from this sync are cleared, never carried into the new timestamp.
    for (const key of SCALARS) device.set(key, metrics[key]);
    device.syncedAt = metrics.syncedAt;
    device.lastSyncedAt = metrics.syncedAt; // update deprecated field too
    device.set("sessions", mergeSessions(stored, metrics.sessions));
    await device.save();
    return device;
  });
};
