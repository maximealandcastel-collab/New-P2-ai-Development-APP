/**
 * Runs the real device routes and auth guard against a throwaway mongod that this
 * file starts on its own port and data directory. Never touches another database.
 */
import { execFileSync, spawn, ChildProcess } from "child_process";
import { mkdtempSync, rmSync } from "fs";
import { createServer } from "net";
import { tmpdir } from "os";
import path from "path";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose, { Types } from "mongoose";

const SECRET = "device-test-secret";
process.env.SESSION_SECRET = SECRET;

import { DeviceRoutes } from "../modules/device/device.route";
import { DeviceModel } from "../modules/device/device.model";
import { DeviceLockModel } from "../modules/device/device.lock";
import { UserModel } from "../modules/user/user.model";
import { UserService } from "../modules/user/user.service";

jest.setTimeout(30_000);
let mongod: ChildProcess, dir: string;
const app = express().use(express.json()).use("/api/v1/devices", DeviceRoutes);

const freePort = () => new Promise<number>((resolve) => {
  const server = createServer().listen(0, "127.0.0.1", () => {
    const { port } = server.address() as any;
    server.close(() => resolve(port));
  });
});

beforeAll(async () => {
  execFileSync("mongod", ["--version"]);
  dir = mkdtempSync(path.join(tmpdir(), "devices-test-"));
  const port = await freePort();
  mongod = spawn("mongod", ["--dbpath", dir, "--port", String(port), "--bind_ip", "127.0.0.1"], { stdio: "ignore" });
  await mongoose.connect(`mongodb://127.0.0.1:${port}/devices_test`, { serverSelectionTimeoutMS: 20_000 });
  await DeviceModel.init();
});
afterAll(async () => {
  await mongoose.disconnect();
  const exited = new Promise((resolve) => mongod.once("exit", resolve));
  mongod.kill();
  await exited;
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  await Promise.all([DeviceModel.deleteMany({}), DeviceLockModel.deleteMany({})]);
  await UserModel.collection.deleteMany({});
});

async function account(role = "user") {
  const id = new Types.ObjectId();
  const email = `${id}@example.test`;
  await UserModel.collection.insertOne({ _id: id, email, role, isVerified: true, isDeleted: false });
  const auth = `Bearer ${jwt.sign({ id: String(id), role }, SECRET)}`;
  const call = (method: "get" | "post" | "patch" | "delete", url: string, body?: object) => {
    const req = request(app)[method]("/api/v1/devices" + url).set("Authorization", auth);
    return body ? req.send(body) : req;
  };
  return { id: String(id), email, call };
}
type Account = Awaited<ReturnType<typeof account>>;
const pair = async (who: Account, serialNumber: string) =>
  (await who.call("post", "/pair", { name: "Watch", serialNumber })).body.data._id as string;

const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const reading = (minutesAgo: number, extra = {}) =>
  ({ steps: 100, deviceType: "apple_watch_s3", syncedAt: at(minutesAgo), ...extra });
const connected = async (userId: string) => DeviceModel.countDocuments({ userId, isConnected: true });

describe("ownership", () => {
  it("rejects anonymous and trainer requests on every route", async () => {
    const trainer = await account("trainer");
    const id = String(new Types.ObjectId());
    for (const [method, url] of [["get", "/"], ["post", "/pair"], ["patch", `/${id}/status`], ["delete", `/${id}`],
      ["get", `/${id}/metrics`], ["post", `/${id}/metrics`]] as const) {
      expect((await request(app)[method]("/api/v1/devices" + url)).status).toBe(401);
      expect((await trainer.call(method, url)).status).toBe(403);
    }
  });

  it("hides another member's device from every operation", async () => {
    const owner = await account(), other = await account();
    const id = await pair(owner, "A");
    const mine = await pair(other, "B");
    await other.call("patch", `/${mine}/status`, { isConnected: true });
    expect((await other.call("get", "/")).body.data).toHaveLength(1);
    expect((await other.call("get", `/${id}/metrics`)).status).toBe(404);
    expect((await other.call("post", `/${id}/metrics`, reading(1))).status).toBe(404);
    expect((await other.call("delete", `/${id}`)).status).toBe(404);
    for (const target of [id, String(new Types.ObjectId()), "nope"])
      expect((await other.call("patch", `/${target}/status`, { isConnected: true })).status).toBe(404);
    expect(await connected(other.id)).toBe(1); // a bad target disconnects nothing
    expect(await DeviceModel.countDocuments({ _id: id, userId: owner.id })).toBe(1);
  });

  it("takes only allowlisted fields when pairing", async () => {
    const me = await account(), victim = await account();
    const forced = String(new Types.ObjectId());
    const res = await me.call("post", "/pair", {
      name: " Watch ", serialNumber: " S1 ", userId: victim.id, _id: forced, isConnected: true,
      isPrimary: true, steps: 9999, sessions: [{}], syncedAt: at(0),
    });
    expect(res.status).toBe(201);
    const saved: any = await DeviceModel.findById(res.body.data._id).lean();
    expect(String(saved.userId)).toBe(me.id);
    expect(String(saved._id)).not.toBe(forced);
    expect(saved).toMatchObject({ name: "Watch", serialNumber: "S1", isConnected: false, isPrimary: false, sessions: [] });
    expect(saved.steps).toBeUndefined();
    expect(saved.syncedAt).toBeUndefined();
    expect(await DeviceModel.countDocuments({ userId: victim.id })).toBe(0);
    expect((await me.call("post", "/pair", { name: "x", serialNumber: { $ne: null } })).status).toBe(400);
  });
});

describe("concurrency", () => {
  it("never exceeds three devices or duplicates a serial", async () => {
    const me = await account();
    const results = await Promise.all(["1", "2", "3", "4", "5", "6"].map((s) => me.call("post", "/pair", { name: "w", serialNumber: s })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 400)).toHaveLength(3);
    const other = await account();
    await Promise.all([1, 2, 3].map(() => other.call("post", "/pair", { name: "w", serialNumber: "same" })));
    expect(await DeviceModel.countDocuments({ userId: other.id })).toBe(1);
  });

  it("leaves exactly one device connected", async () => {
    const me = await account();
    const ids = [await pair(me, "1"), await pair(me, "2"), await pair(me, "3")];
    const results = await Promise.all(ids.map((id) => me.call("patch", `/${id}/status`, { isConnected: true })));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await connected(me.id)).toBe(1);
    expect((await me.call("patch", `/${ids[0]}/status`, { isConnected: "false" })).status).toBe(400);
    expect(await connected(me.id)).toBe(1);
    expect(await DeviceLockModel.countDocuments()).toBe(0);
  });
});

describe("metrics", () => {
  it("accepts the Flutter payload and does not invent optional values", async () => {
    const me = await account();
    const id = await pair(me, "1");
    const empty = (await me.call("get", `/${id}/metrics`)).body.data;
    expect(empty).toMatchObject({ steps: null, heartRate: null, distanceMeters: null, deviceType: null, syncedAt: null });
    expect((await me.call("post", `/${id}/metrics`, reading(10, { heartRate: 71.5, distanceMeters: 80.25, calories: 12 }))).status).toBe(201);
    expect((await me.call("post", `/${id}/metrics`, reading(5, { steps: 150, heartRate: 0 }))).status).toBe(201);
    const data = (await me.call("get", `/${id}/metrics`)).body.data;
    expect(data).toMatchObject({ steps: 150, heartRate: null, distanceMeters: null, calories: null });
  });

  it("rejects invalid input without changing the record", async () => {
    const me = await account();
    const id = await pair(me, "1");
    const session = { steps: 1, deviceType: "apple_watch_s3", startedAt: at(20), endedAt: at(30) };
    for (const bad of [{ steps: -1 }, { steps: 1.5 }, { steps: "5" }, { steps: null }, { heartRate: 500 }, { heartRate: "70" },
      { distanceMeters: -1 }, { calories: -5 }, { deviceType: "toaster" }, { syncedAt: "2026-01-01T10:00:00.000" },
      { syncedAt: "2026-02-30T10:00:00Z" }, { syncedAt: at(-60) }, { syncedAt: 1700000000000 }, { sessions: {} },
      { sessions: [session] }]) {
      expect((await me.call("post", `/${id}/metrics`, { ...reading(1), ...bad })).status).toBe(400);
    }
    expect((await DeviceModel.findById(id).lean() as any).syncedAt).toBeUndefined();
  });

  it("rejects stale or conflicting syncs and accepts an identical retry", async () => {
    const me = await account();
    const id = await pair(me, "1");
    const latest = reading(5, { heartRate: 80 });
    await me.call("post", `/${id}/metrics`, latest);
    expect((await me.call("post", `/${id}/metrics`, reading(30, { steps: 1 }))).status).toBe(409);
    expect((await me.call("post", `/${id}/metrics`, { ...latest, steps: 7 })).status).toBe(409);
    expect((await me.call("post", `/${id}/metrics`, latest)).status).toBe(201);
    expect((await me.call("get", `/${id}/metrics`)).body.data.steps).toBe(100);
  });

  it("preserves history and deduplicates sessions", async () => {
    const me = await account();
    const id = await pair(me, "1");
    const one = { steps: 10, heartRate: 90, deviceType: "apple_watch_s3", startedAt: at(60), endedAt: at(50) };
    const two = { steps: 20, deviceType: "apple_watch_s3", startedAt: at(40), endedAt: at(35) };
    await me.call("post", `/${id}/metrics`, reading(30, { sessions: [one, one] }));
    await me.call("post", `/${id}/metrics`, reading(20, { sessions: [] }));
    await me.call("post", `/${id}/metrics`, reading(10, { sessions: [two, { ...one, steps: 11, heartRate: undefined }] }));
    const { sessions } = (await me.call("get", `/${id}/metrics`)).body.data;
    expect(sessions.map((s: any) => s.steps)).toEqual([11, 20]);
    expect(sessions[0].heartRate).toBe(90);
    expect(sessions[1]).not.toHaveProperty("heartRate");
  });

  it("does not expose database errors", async () => {
    const me = await account();
    const spy = jest.spyOn(DeviceModel, "find").mockImplementationOnce(() => { throw new Error("secret mongo detail"); });
    jest.spyOn(console, "error").mockImplementationOnce(() => undefined);
    const res = await me.call("get", "/");
    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Request failed");
    spy.mockRestore();
  });
});

describe("account deletion", () => {
  it("removes only that account's devices and blocks re-pairing", async () => {
    const me = await account(), other = await account();
    await pair(me, "1");
    await pair(other, "2");
    await UserService.userDelete(me.id, me.email);
    expect(await DeviceModel.countDocuments({ userId: me.id })).toBe(0);
    expect(await DeviceModel.countDocuments({ userId: other.id })).toBe(1);
    expect((await me.call("post", "/pair", { name: "w", serialNumber: "3" })).status).toBe(403);
  });
});
