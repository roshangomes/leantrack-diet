import assert from "node:assert/strict";
import test from "node:test";
import { addDaysLocal, getWeekDaysLocal, toLocalDateIso } from "../date.ts";
import {
  calculateCalibrationPlan,
  calculateDayScore,
  deriveComposition,
} from "../nutrition.ts";

test("deriveComposition computes fat mass and lean body mass from weight + body fat %", () => {
  const res = deriveComposition({ weight_kg: 80, body_fat_pct: 25 });
  assert.equal(res.weightKg, 80);
  assert.equal(res.bodyFatPct, 25);
  assert.equal(res.fatMassKg, 20);
  assert.equal(res.leanBodyMassKg, 60);
});

test("calculateCalibrationPlan uses Katch-McArdle LBM and protein-sparing targets", () => {
  const plan = calculateCalibrationPlan({
    weightKg: 80,
    bodyFatPct: 25,
    sex: "male",
    activityLevel: "moderate",
    weeklyLossKg: 0.5,
    proteinPerKgLbm: 2.2,
    bmrSource: "katch_mcardle",
    goalWeightKg: 72,
  });

  // LBM = 60 -> Katch BMR = 370 + 21.6 * 60 = 1666
  assert.equal(plan.leanBodyMassKg, 60);
  assert.equal(plan.katchBmr, 1666);
  // TDEE = 1666 * 1.55 = 2582
  assert.equal(plan.tdee, 2582);
  // 0.5 kg/wk -> 550 kcal deficit -> ~2030 kcal
  assert.equal(plan.calorieTarget, 2030);
  // Protein = 60 * 2.2 = 132g
  assert.equal(plan.proteinG, 132);
  assert.equal(plan.fatToLoseKg, 8);
  assert.ok(plan.weeksToGoal !== null && plan.weeksToGoal >= 15);
  assert.equal(plan.safetyWarning, null);
});

test("calculateCalibrationPlan enforces safe calorie floor and emits warning", () => {
  const plan = calculateCalibrationPlan({
    weightKg: 58,
    bodyFatPct: 28,
    sex: "female",
    activityLevel: "sedentary",
    weeklyLossKg: 1.0,
    bmrSource: "katch_mcardle",
  });

  assert.equal(plan.calorieTarget, 1200);
  assert.ok(plan.safetyWarning !== null);
});

test("calculateDayScore rewards net deficit + protein target", () => {
  const goodDay = calculateDayScore({
    consumedCalories: 1820,
    burnedCalories: 260,
    proteinG: 122,
    calorieTarget: 1590,
    proteinTarget: 121,
  });
  assert.equal(goodDay.netCalories, 1560);
  assert.equal(goodDay.status, "On Track");
  assert.equal(goodDay.score, 100);

  const overDay = calculateDayScore({
    consumedCalories: 2400,
    burnedCalories: 0,
    proteinG: 90,
    calorieTarget: 1590,
    proteinTarget: 121,
  });
  assert.equal(overDay.status, "Over Target");
  assert.ok(overDay.score !== null && overDay.score < 60);
});

test("local calendar date helpers preserve exact day numbers without UTC drift", () => {
  const days = getWeekDaysLocal("2026-12-14");
  assert.equal(days.length, 7);
  for (const day of days) {
    assert.equal(day.iso.slice(-2), day.num);
  }
  assert.equal(addDaysLocal("2026-12-14", -1), "2026-12-13");
  assert.equal(addDaysLocal("2026-12-14", 1), "2026-12-15");
  assert.equal(toLocalDateIso(new Date(2026, 11, 14, 0, 5, 0)), "2026-12-14");
});
