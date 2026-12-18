import { buildFallbackSplits, buildFallbackProgram, validateSplitOptions, splitSignature, callStructuredWorkoutAI } from "../workoutProgram.service";
import { callAI, callOpenAIWorkoutPlan } from "../../../services/ai.service";
import { Types } from "mongoose";

jest.mock("../../../services/ai.service", () => ({
  callAI: jest.fn(), callOpenAIWorkoutPlan: jest.fn(),
  parseAIJsonResponse: JSON.parse, summarizeAIProviderFailure: () => "invalid",
  WORKOUT_PROVIDER_TIMEOUTS_MS: { splits: { claude: 50, openai: 50 } },
}));
const mode = process.env.WORKOUT_GENERATION_MODE;
afterEach(() => {
  if (mode === undefined) delete process.env.WORKOUT_GENERATION_MODE;
  else process.env.WORKOUT_GENERATION_MODE = mode;
  jest.restoreAllMocks();
});
const prefs: Parameters<typeof buildFallbackSplits>[0] = {
  daysPerWeek: 3, goal: ["strength"], trainingStyles: ["boxing"], duration: 40,
  workout_environment: [], equipment_availablity: [], workout_intensity: [],
  focusArea: [], experienceLevel: "beginner",
};
const splits = buildFallbackSplits(prefs);
const duplicate = splits.map(s => ({...s, weeklySchedule: splits[0].weeklySchedule}));
const run = () => callStructuredWorkoutAI({
  workoutId: "synthetic", stage: "splits", systemPrompt: "", userMessage: "", maxTokens: 100,
  validate: raw => validateSplitOptions(raw, prefs), fallback: () => buildFallbackSplits(prefs),
});
test("library mode skips external calls", async () => {
  delete process.env.WORKOUT_GENERATION_MODE;
  expect((await run()).provider).toBe("library");
  expect(callAI).not.toHaveBeenCalled();
  expect(callOpenAIWorkoutPlan).not.toHaveBeenCalled();
});
test.each(["claude","openai","library"])("AI mode resolves via %s", async expected => {
  process.env.WORKOUT_GENERATION_MODE = "ai";
  const response = (name: string) => JSON.stringify({splitOptions: expected === name ? splits : duplicate});
  jest.mocked(callAI).mockResolvedValue(response("claude"));
  jest.mocked(callOpenAIWorkoutPlan).mockResolvedValue(response("openai"));
  expect((await run()).provider).toBe(expected);
  expect(callAI).toHaveBeenCalledTimes(1);
  expect(callOpenAIWorkoutPlan).toHaveBeenCalledTimes(expected === "claude" ? 0 : 1);
});
for (const trainingStyles of [[], ["boxing"], ["boxing","yoga"]]) {
  test.each([2,3,4,5,6])("avoid repeating prior set for "+trainingStyles+" over %i days", daysPerWeek => {
    const p = {...prefs, daysPerWeek, trainingStyles};
    const first = buildFallbackSplits(p);
    const blocked = [splitSignature(first)];
    const next = buildFallbackSplits(p, blocked);
    expect(validateSplitOptions({splitOptions:next},p,blocked)).toHaveLength(3);
    expect(() => validateSplitOptions({splitOptions:first.reverse()},p,blocked)).toThrow(/repeat/);
  });
}
test("different labels cannot conceal identical schedules", () => {
  expect(() => validateSplitOptions({splitOptions:duplicate},prefs)).toThrow(/materially different/);
});
test("approved exercise selection varies across options and repeat requests", () => {
  const library = Array.from({length:7}, (_,i) => ({
    _id: new Types.ObjectId(), blockId:new Types.ObjectId(), blockName:"Test",
    name:"Boxing "+i, muscleGroup:"arms", sets:3, reps:"10", restTime:"60s", steps:["Example"],
  })) as unknown as Parameters<typeof buildFallbackProgram>[2];
  const ids = (s: typeof splits[number]) => buildFallbackProgram(prefs,s,library)
    .workouts[0].exercises.map(e=>e.exerciseName).sort().join(",");
  expect(new Set(splits.map(ids)).size).toBe(3);
  expect(ids(buildFallbackSplits(prefs,[splitSignature(splits)])[0])).not.toEqual(ids(splits[0]));
  expect(() => buildFallbackProgram({...prefs,injuries:["test"]},splits[0],library)).toThrow(/review/);
});
