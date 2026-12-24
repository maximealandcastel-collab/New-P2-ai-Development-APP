jest.mock("../modules/workoutGoal/workoutTrainerResolver", () => ({ resolveWorkoutTrainer: jest.fn() }));

import { Types } from "mongoose";
import {
  filterLibraryForPreferences,
  loadPlatformApprovedLibrary,
  buildFallbackSplits,
  buildFallbackProgram,
} from "../modules/workoutGoal/workoutProgram.service";
import { generatePlan, generateProgram, generateSplits } from "../modules/workoutGoal/workoutGoal.controller";
import { equipmentAvailable } from "../modules/workoutGoal/workoutEligibility";
import { resolveWorkoutTrainer } from "../modules/workoutGoal/workoutTrainerResolver";
import { WorkoutModel } from "../modules/workoutGoal/workoutGoal.model";
import { UserModel } from "../modules/user/user.model";
import { ExerciseModel } from "../modules/exercise/exercise.model";
import { ExerciseBlockModel } from "../modules/exerciseBlock/exerciseBlock.model";

const prefs = (equipment: string[], styles: string[], extra: Record<string, unknown> = {}): any => ({
  goal: ["strength"], focusArea: ["full_body"], workout_environment: ["full_gym"],
  equipment_availablity: equipment, workout_intensity: ["moderate"], duration: 30, daysPerWeek: 3,
  experienceLevel: "intermediate", trainingStyles: styles, excludedExercises: [], limitations: [], injuries: [],
  ...extra,
});
const eligible = (p: any) => filterLibraryForPreferences(loadPlatformApprovedLibrary(), p);
const gear = (list: any[]) => [...new Set(list.map((e) => e.equipment))].sort();

describe("equipment eligibility", () => {
  it.each([[["boxing_bag", "jump_rope"]], [["dumbbells"]], [["no_equipment"]]])(
    "offers boxing with %j", (equipment) => {
      expect(eligible(prefs(equipment, ["boxing"]))).toHaveLength(3);
    });

  it("keeps dumbbells when bodyweight is also selected, without granting other gear", () => {
    const list = eligible(prefs(["bodyweight_only", "dumbbells"], ["weight_lifting"]));
    expect(list.length).toBeGreaterThan(1);
    expect(gear(list)).toEqual(["dumbbells"]);
  });

  it("limits no-equipment requests to bodyweight moves", () => {
    const list = eligible(prefs(["no_equipment"], []));
    expect(gear(list)).toEqual(["bodyweight_only"]);
    expect(list.map((e) => e.name)).not.toEqual(expect.arrayContaining(["Bodyweight Inverted Row"]));
  });

  it("never grants unselected gear", () => {
    expect(equipmentAvailable("dumbbells + bench", ["dumbbells"])).toBe(false);
    expect(equipmentAvailable("dumbbells + bench", ["dumbbells", "bench"])).toBe(true);
    expect(equipmentAvailable("Machine", ["cable_machine"])).toBe(false);
    expect(equipmentAvailable("Machine", ["machines"])).toBe(true);
    expect(equipmentAvailable("Resistance Band", ["resistance_bands"])).toBe(true);
    expect(equipmentAvailable("dumbbell or kettlebell", ["kettlebells"])).toBe(true);
    expect(equipmentAvailable("Barbell", ["no_equipment"])).toBe(false);
  });

  it("keeps injury, limitation, rehabilitation and exclusion protections", () => {
    expect(() => eligible(prefs([], ["boxing"], { injuries: ["knee"] }))).toThrow("trainer review");
    expect(() => eligible(prefs([], ["boxing"], { limitations: ["something unusual"] }))).toThrow("trainer review");
    expect(() => eligible(prefs([], ["rehabilitation"]))).toThrow("Rehabilitation");
    const list = eligible(prefs([], ["boxing"], { excludedExercises: ["Shadowboxing straight punches"] }));
    expect(list.map((e) => e.name)).not.toContain("Shadowboxing straight punches");
    expect(list).toHaveLength(2);
  });

  it("builds a 3-day 30-minute intermediate boxing fallback program", () => {
    const p = prefs(["boxing_bag", "jump_rope"], ["boxing"]);
    const library = eligible(p);
    for (const split of buildFallbackSplits(p)) {
      const program = buildFallbackProgram(p, split, library);
      expect(program.workouts).toHaveLength(3);
      for (const day of program.workouts) {
        expect(day.exercises).toHaveLength(3);
        expect(day.warmUp.length).toBeGreaterThanOrEqual(2);
        expect(day.coolDown.length).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe("insufficient matches", () => {
  let fetchSpy: jest.SpyInstance;
  let lease: jest.SpyInstance;
  const lean = (value: unknown) => ({ lean: async () => value }) as any;

  const arrange = (stored: Record<string, unknown> = {}) => {
    const workout = {
      goal: ["strength"], focusArea: ["full_body"], workout_environment: ["full_gym"],
      equipment_availablity: ["boxing_bag"], workout_intensity: ["moderate"], duration: 30,
      workoutPreferences: { daysPerWeek: 3, trainingStyles: ["weight_lifting"] },
      ...stored,
    };
    jest.spyOn(WorkoutModel, "findOne").mockResolvedValue(workout as any);
    jest.spyOn(UserModel, "findById").mockResolvedValue({ role: "user", getMemoryForTrainer: () => null } as any);
    (resolveWorkoutTrainer as jest.Mock).mockResolvedValue({ _id: new Types.ObjectId() });
  };

  beforeEach(() => {
    jest.spyOn(console, "info").mockImplementation(() => {});
    fetchSpy = jest.spyOn(global, "fetch").mockRejectedValue(new Error("network blocked"));
    lease = jest.spyOn(WorkoutModel, "findOneAndUpdate");
    jest.spyOn(ExerciseBlockModel, "find").mockReturnValue(lean([]));
    jest.spyOn(ExerciseModel, "find").mockReturnValue(lean([]));
  });
  afterEach(() => jest.restoreAllMocks());

  const call = async (handler: any, body = {}) => {
    const res: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
    await handler({ header: () => "", params: { id: new Types.ObjectId().toString() }, user: { id: "u" }, body }, res);
    return res;
  };
  const expectRefusal = (res: any, message: string) => {
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: expect.stringContaining(message) });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(lease).not.toHaveBeenCalled();
  };

  it.each([["splits", generateSplits], ["legacy", generatePlan]])(
    "returns an actionable 400 for %s before any provider or lease", async (_name, handler) => {
      arrange();
      expectRefusal(await call(handler), "No approved weight lifting exercises");
    });

  it("returns an actionable 400 for program", async () => {
    arrange({ splitOptions: [{ id: "split_1", weeklySchedule: ["a", "b", "c"] }] });
    expectRefusal(await call(generateProgram, { selectedSplitId: "split_1" }), "No approved weight lifting exercises");
  });

  it("refuses splits when only one matching exercise is left", async () => {
    arrange({ workoutPreferences: { daysPerWeek: 3, trainingStyles: ["boxing"],
      excludedExercises: ["Shadowboxing straight punches", "Boxing stance and guard practice"] } });
    expectRefusal(await call(generateSplits), "does not contain enough approved exercises");
  });
});
