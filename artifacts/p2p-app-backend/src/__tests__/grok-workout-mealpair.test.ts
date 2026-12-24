import express from "express";
import type { AddressInfo } from "net";
import { callStructuredWorkoutAI, buildFallbackSplits, splitSignature, validateSplitOptions } from "../modules/workoutGoal/workoutProgram.service";
import { createMealPair } from "../routes/mealPair";
import router from "../routes";

// All provider traffic is mocked; no real keys or network calls.
jest.mock("../routes/routesConfig", () => ({ routesConfig: [] }));
const env = { ...process.env };
const realFetch = global.fetch;
let fetchMock: jest.Mock;

const grok = (text: string, status = "completed") => new Response(JSON.stringify({
  status, output: [{ type: "message", content: [{ type: "output_text", text }] }],
}));
const claude = (text: string) => new Response(JSON.stringify({ content: [{ type: "text", text }] }));
const openai = (text: string) => new Response(JSON.stringify({ choices: [{ message: { content: text }, finish_reason: "stop" }] }));
const hosts = () => fetchMock.mock.calls.map(([url]) => new URL(url).hostname);

beforeEach(() => {
  delete process.env.GROK_PROVIDER;
  process.env.XAI_API_KEY = "test-xai";
  process.env.ANTHROPIC_API_KEY = "test-anthropic";
  process.env.OPENAI_API_KEY = "test-openai";
  process.env.WORKOUT_GENERATION_MODE = "ai";
  fetchMock = jest.fn();
  global.fetch = fetchMock;
  jest.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => { process.env = env; global.fetch = realFetch; });

const run = () => callStructuredWorkoutAI({
  workoutId: "test", stage: "splits", systemPrompt: "s", userMessage: "u", maxTokens: 100,
  validate: (raw: any) => { if (!raw.ok) throw new Error("invalid"); return "ai"; },
  fallback: () => "library",
});

describe("workout providers", () => {
  it("uses Grok first", async () => {
    fetchMock.mockResolvedValueOnce(grok('{"ok":true}'));
    await expect(run()).resolves.toEqual({ value: "ai", provider: "grok" });
    expect(hosts()).toEqual(["api.x.ai"]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ model: "grok-4.7", store: false });
  });

  it.each([
    ["HTTP error", () => new Response("no", { status: 500 })],
    ["non-JSON body", () => new Response("<html>")],
    ["incomplete", () => grok('{"ok":true}', "incomplete")],
    ["invalid plan", () => grok('{"ok":false}')],
  ])("falls back to Claude on Grok %s", async (_name, bad) => {
    fetchMock.mockResolvedValueOnce(bad()).mockResolvedValueOnce(claude('{"ok":true}'));
    await expect(run()).resolves.toEqual({ value: "ai", provider: "claude" });
  });

  it("falls back to OpenAI, then the library", async () => {
    fetchMock.mockResolvedValueOnce(grok("bad")).mockResolvedValueOnce(claude("bad"))
      .mockResolvedValueOnce(openai('{"ok":true}'));
    await expect(run()).resolves.toEqual({ value: "ai", provider: "openai" });

    fetchMock.mockReset().mockRejectedValue(new Error("down"));
    await expect(run()).resolves.toEqual({ value: "library", provider: "library" });
    expect(hosts()).toEqual(["api.x.ai", "api.anthropic.com", "api.openai.com"]);
  });

  it("skips Grok without a key", async () => {
    delete process.env.XAI_API_KEY;
    fetchMock.mockResolvedValueOnce(claude('{"ok":true}'));
    await expect(run()).resolves.toMatchObject({ provider: "claude" });
    expect(hosts()).toEqual(["api.anthropic.com"]);
  });

  it("stays on the library unless mode is ai", async () => {
    delete process.env.WORKOUT_GENERATION_MODE;
    await expect(run()).resolves.toMatchObject({ provider: "library" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("changes the fallback split when the previous one is blocked", () => {
    const prefs: any = { goal: ["strength"], focusArea: [], workout_intensity: [], duration: 45, daysPerWeek: 3, trainingStyles: [] };
    const first = buildFallbackSplits(prefs);
    const second = buildFallbackSplits(prefs, [splitSignature(first)]);
    expect(splitSignature(second)).not.toBe(splitSignature(first));
    const same = { name: "x", reason: "r", weeklySchedule: ["a", "b", "c"] };
    expect(() => validateSplitOptions({ splitOptions: [same, { ...same, name: "y" }, { ...same, name: "z" }] }, prefs))
      .toThrow("not materially different");
  });
});

const body = {
  Breakfast: ["Protein Oats", "Egg White Omelet", "Greek Yogurt Bowl", "Protein Smoothie"],
  Dinner: ["Salmon & Sweet Potato", "Steak & Rice", "Chicken Pasta"],
};
const meal = async (id: string | undefined, payload: unknown = body) => {
  const res: any = { sendStatus: jest.fn(), json: jest.fn() };
  await createMealPair({ user: id ? { id } : undefined, body: payload } as any, res);
  return res;
};

describe("meal pair", () => {
  const good = JSON.stringify({ Breakfast: "Protein Oats", Dinner: "Steak & Rice" });

  it("returns a validated pair", async () => {
    fetchMock.mockResolvedValueOnce(grok(good));
    expect((await meal("a")).json).toHaveBeenCalledWith(JSON.parse(good));
  });
  it("rejects no user, no key and unknown names without calling upstream", async () => {
    expect((await meal(undefined)).sendStatus).toHaveBeenCalledWith(401);
    expect((await meal("b", { ...body, Dinner: ["x", "y", "z"] })).sendStatus).toHaveBeenCalledWith(400);
    delete process.env.XAI_API_KEY;
    expect((await meal("b")).sendStatus).toHaveBeenCalledWith(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    ["HTTP error", () => new Response("", { status: 500 })],
    ["unknown meal", () => grok('{"Breakfast":"Cake","Dinner":"Steak & Rice"}')],
    ["not JSON", () => grok("nope")],
    ["incomplete", () => grok(good, "incomplete")],
  ])("returns 502 on %s", async (name, bad) => {
    fetchMock.mockResolvedValueOnce(bad());
    expect((await meal(`c-${name}`)).sendStatus).toHaveBeenCalledWith(502);
  });
  it("limits one user to 4 calls a minute", async () => {
    jest.spyOn(Date, "now").mockReturnValue(9e12);
    fetchMock.mockImplementation(async () => grok(good));
    for (let i = 0; i < 4; i++) await meal("d");
    expect((await meal("d")).sendStatus).toHaveBeenCalledWith(429);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
  it("requires auth on the mounted route", async () => {
    const app = express().use(express.json()).use(router);
    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    const res = await realFetch(`http://127.0.0.1:${port}/api/v1/meal-prep/generate`, { method: "POST" });
    server.close();
    expect(res.status).toBe(401);
  });
});

describe("managed Grok", () => {
  const completion = (content: string, finish = "stop") =>
    new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }));
  const good = JSON.stringify({ Breakfast: "Protein Oats", Dinner: "Steak & Rice" });

  beforeEach(() => {
    delete process.env.XAI_API_KEY;
    process.env.GROK_PROVIDER = "replit-openrouter";
    process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL = "https://proxy.test/v1/";
    process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY = "test-proxy";
  });

  it("serves workouts and meals through chat completions", async () => {
    fetchMock.mockResolvedValueOnce(completion('{"ok":true}')).mockResolvedValueOnce(completion(good));
    await expect(run()).resolves.toEqual({ value: "ai", provider: "grok" });
    expect((await meal("m1")).json).toHaveBeenCalledWith(JSON.parse(good));
    for (const [url, init] of fetchMock.mock.calls) {
      expect(url).toBe("https://proxy.test/v1/chat/completions");
      expect(JSON.parse(init.body)).toMatchObject({ model: "x-ai/grok-4.7", provider: { data_collection: "deny" }, reasoning: { effort: "low" } });
    }
  });
  it("falls back to Claude on a truncated response", async () => {
    fetchMock.mockResolvedValueOnce(completion('{"ok":true}', "length")).mockResolvedValueOnce(claude('{"ok":true}'));
    await expect(run()).resolves.toMatchObject({ provider: "claude" });
  });
  it("returns 502 for a meal on proxy failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response("", { status: 402 }));
    expect((await meal("m2")).sendStatus).toHaveBeenCalledWith(502);
  });
});
