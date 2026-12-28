import { IDeviceSession } from "./device.interface";

export class DeviceError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const bad = (message: string): never => { throw new DeviceError(400, message); };

export const SUPPORTED_DEVICE_TYPES = ["apple_watch_s3", "fittech_a6", "fit_s3_ultra"];
export const CLOCK_SKEW_MS = 5 * 60_000;
export const MAX_SESSIONS_PER_SYNC = 500;
const UTC_ISO = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d{1,9})?(Z|\+00:00)$/;

const omitted = (value: unknown) => value === undefined || value === null;
const body = (value: unknown): Record<string, any> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};

const text = (value: unknown, field: string, max: number) => {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.length > max) bad(`${field} must be a string of 1-${max} characters`);
  return trimmed;
};
const deviceType = (value: unknown) =>
  typeof value === "string" && SUPPORTED_DEVICE_TYPES.includes(value) ? value
    : bad(`Unsupported device type. Supported types are: ${SUPPORTED_DEVICE_TYPES.join(", ")}`);

function number(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
    bad(`${field} must be a number from ${min} to ${max}`);
  return value as number;
}
const steps = (value: unknown) =>
  Number.isInteger(value) ? number(value, "steps", 0, 1_000_000) : bad("steps must be a whole number");
/** 0 is what clients send when there was no reading, so it is treated as not measured. */
const heartRate = (value: unknown) =>
  omitted(value) || value === 0 ? undefined : number(value, "heartRate", 20, 300);
const optional = (value: unknown, field: string, max: number) =>
  omitted(value) ? undefined : number(value, field, 0, max);

function utcDate(value: unknown, field: string): Date {
  const match = typeof value === "string" ? UTC_ISO.exec(value) : null;
  const date = match ? new Date(value as string) : null;
  // The round trip rejects dates such as 30 February that Date would roll over.
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 19) !== match![1])
    bad(`${field} must be a UTC ISO 8601 date ending in Z`);
  if (date!.getTime() > Date.now() + CLOCK_SKEW_MS) bad(`${field} cannot be in the future`);
  return date!;
}

/** Only these fields are ever taken from a pairing request. */
export function parsePairing(input: unknown) {
  const data = body(input);
  return {
    name: text(data.name, "name", 100),
    serialNumber: text(data.serialNumber, "serialNumber", 128),
    ...(omitted(data.macAddress) || data.macAddress === "" ? {} : { macAddress: text(data.macAddress, "macAddress", 64) }),
    ...(omitted(data.deviceType) ? {} : { deviceType: deviceType(data.deviceType) }),
  };
}

export function parseConnection(input: unknown): boolean {
  const { isConnected } = body(input);
  return typeof isConnected === "boolean" ? isConnected : bad("isConnected must be true or false");
}

function session(input: unknown): IDeviceSession {
  const data = body(input);
  const startedAt = utcDate(data.startedAt, "session startedAt");
  const endedAt = utcDate(data.endedAt, "session endedAt");
  if (endedAt < startedAt) bad("session endedAt cannot be before startedAt");
  return {
    steps: steps(data.steps),
    heartRate: heartRate(data.heartRate),
    distanceMeters: optional(data.distanceMeters, "distanceMeters", 1_000_000),
    startedAt,
    endedAt,
    deviceType: deviceType(data.deviceType),
  };
}

export function parseMetrics(input: unknown) {
  const data = body(input);
  if (!omitted(data.sessions) && (!Array.isArray(data.sessions) || data.sessions.length > MAX_SESSIONS_PER_SYNC))
    bad(`sessions must be a list of at most ${MAX_SESSIONS_PER_SYNC}`);
  return {
    steps: steps(data.steps),
    deviceType: deviceType(data.deviceType),
    syncedAt: utcDate(data.syncedAt, "syncedAt"),
    heartRate: heartRate(data.heartRate),
    distanceMeters: optional(data.distanceMeters, "distanceMeters", 1_000_000),
    calories: optional(data.calories, "calories", 100_000),
    activeMinutes: optional(data.activeMinutes, "activeMinutes", 10_080),
    sessions: ((data.sessions || []) as unknown[]).map(session),
  };
}
