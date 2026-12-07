import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeTrainingStyles,
  exerciseMatchesStyle,
  requireStyleCoverage,
} from "../../artifacts/p2p-app-backend/src/modules/workoutGoal/workoutStyles.ts";

test("all supported styles normalize and multi-select is preserved", () => {
  const values = [
    "Boxing / Combat",
    "Calisthenics",
    "Weight Lifting",
    "Wrestling",
    "HIIT",
    "Yoga",
    "Pilates",
    "Mobility",
    "Functional Training",
    "Cardio",
    "Sports Performance",
    "Rehabilitation",
  ];
  assert.equal(normalizeTrainingStyles(values).length, 12);
  assert.deepEqual(
    normalizeTrainingStyles(["boxing", "Boxing / Combat", "yoga"]),
    ["boxing", "yoga"],
  );
  assert.throws(() => normalizeTrainingStyles(["fake"]));
});

test("boxing cannot silently receive a generic lifting exercise", () => {
  assert.equal(
    exerciseMatchesStyle({ name: "Barbell bench press" }, "boxing"),
    false,
  );
  assert.equal(
    exerciseMatchesStyle({ name: "Shadowboxing rounds" }, "boxing"),
    true,
  );
  assert.throws(() =>
    requireStyleCoverage([{ name: "Barbell squat" }], ["boxing"]),
  );
});

test("mixed styles require coverage for each style", () => {
  assert.throws(() =>
    requireStyleCoverage([{ name: "Shadowboxing" }], ["boxing", "yoga"]),
  );
  assert.doesNotThrow(() =>
    requireStyleCoverage(
      [{ name: "Shadowboxing" }, { name: "Downward dog" }],
      ["boxing", "yoga"],
    ),
  );
  assert.deepEqual(normalizeTrainingStyles(undefined), []);
});