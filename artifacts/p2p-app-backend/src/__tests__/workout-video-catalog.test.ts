import type { IWorkoutProgram } from "../modules/workoutGoal/workoutGoal.interface";
import { attachWorkoutVideos, parseWorkoutVideoCatalog } from "../modules/workoutGoal/workoutVideoCatalog";

const demoUrl = "https://media.example.com/goblet-squat.mp4";
const sessionUrl = "https://media.example.com/session.mp4";
const catalog = parseWorkoutVideoCatalog(JSON.stringify([
  { exerciseNames: ["Goblet Squat"], url: demoUrl },
  { exerciseNames: ["Goblet Squat", "Standing Calf Raise"], url: sessionUrl },
]));

function program(...exerciseNames: string[]) {
  return {
    workouts: [{
      day: 1,
      exercises: exerciseNames.map((exerciseName) => ({ exerciseName })),
    }],
  } as IWorkoutProgram;
}

test("matches exercise demos and an exact ordered workout video", () => {
  const [day] = attachWorkoutVideos(
    program("goblet  squat", "Standing Calf Raise"), catalog,
  ).workouts;
  expect(day.suggestedVideo).toBe(sessionUrl);
  expect(day.exercises.map((exercise) => exercise.suggestedVideo)).toEqual([
    demoUrl, undefined,
  ]);
});

test("keeps exercise demos but skips full video when exercises are in another order", () => {
  const [day] = attachWorkoutVideos(
    program("Standing Calf Raise", "Goblet Squat"), catalog,
  ).workouts;
  expect(day.suggestedVideo).toBeUndefined();
  expect(day.exercises[1].suggestedVideo).toBe(demoUrl);
});

test("rejects duplicate and insecure catalog entries", () => {
  expect(() => parseWorkoutVideoCatalog(JSON.stringify([
    { exerciseNames: ["Goblet Squat"], url: demoUrl },
    { exerciseNames: ["goblet squat"], url: sessionUrl },
  ]))).toThrow("Duplicate workout video mapping");
  expect(() => parseWorkoutVideoCatalog(JSON.stringify([
    { exerciseNames: ["Goblet Squat"], url: "http://media.example.com/demo.mp4" },
  ]))).toThrow();
});
