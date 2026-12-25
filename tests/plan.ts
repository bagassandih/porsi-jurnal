import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, decode, preview, Diary, Profile } from "../app/data";
import { ageAt, calculatePlan, dailyPlan } from "../app/plan";
import { energy } from "../app/energy";
import { budget, daily, targets } from "../app/metrics";
import { weightOutlook } from "../app/weight";

const date = "2026-02-18";
const p: Profile = {
  targetMode: "auto",
  objective: "cut",
  weekly: "0.25",
  sex: "male",
  weight: "70",
  height: "170",
  age: "30",
  activity: "lightly_active",
  kcal: "1850",
  p: "107",
  c: "204",
  f: "65",
  credit: "ya",
  balance: "ya",
  bmr: "1610",
  tdee: "2190",
};
const diary: Diary = {
  ...blank,
  profile: p,
  walking: [{ date, count: 3000, burned: 100 }],
  workouts: [
    {
      date,
      id: "training",
      seconds: 1800,
      activity: "Angkat beban",
      burned: 180,
    },
  ],
};
const plan = (profile: Profile = {}) =>
  calculatePlan({ ...diary, profile: { ...p, ...profile } }, date);
test("PlateLens aliases yield automatic targets without adding exercise twice", () => {
  const { plan: result } = plan();
  assert.equal(result.bmr, 1618);
  assert.equal(result.tdee, 2224);
  assert.equal(result.adjustment, -328);
  assert.equal(result.pace, -0.25);
  assert.equal(result.kcal, 1896);
  assert.deepEqual(targets(diary, date), { p: 119, c: 237, f: 53 });
  assert.equal(energy(diary, date).active, 280);
  assert.equal(energy(diary, date).added, 0);
  assert.equal(budget(diary, date), 1896);
  assert.equal(daily(diary, date).goalKcal, 1896);
  assert.deepEqual(daily(diary, date).targets, result.macros);
  assert.equal(
    plan({
      sex: "Perempuan",
      objective: "Pertahankan berat",
      activity: "Ringan",
    }).plan.bmr,
    1452,
  );
  assert.equal(
    plan({ activity: "Sedang", objective: "Naik berat badan" }).plan.adjustment,
    328,
  );
  assert.equal(
    plan({
      activity: "Sangat aktif",
      objective: "Turun berat badan",
      weekly: "-0.25",
    }).plan.factor,
    1.9,
  );
});
test("Manual targets remain intact on opt-out and backup roundtrip", () => {
  const copy = preview(decode(JSON.stringify(diary)), blank);
  assert.equal(copy.profile.targetMode, "auto");
  assert.equal(budget(copy, date), 1896);
  for (const targetMode of ["manual", undefined]) {
    const original = { ...diary, profile: { ...p, targetMode } };
    assert.equal(dailyPlan(original, date), undefined);
    assert.equal(budget(original, date), 2130);
    assert.deepEqual(targets(original, date), { p: 107, c: 246, f: 77.4 });
  }
});
test("Actual weight and birthdays recalculate from the selected day, estimates never feed back", () => {
  const d = {
    ...diary,
    weights: [
      { date: "2026-02-19", kg: 71 },
      { date, kg: 69 },
    ],
    foods: ["Sarapan", "Makan malam"].map((meal) => ({
      date,
      meal,
      name: "Contoh",
      kcal: 850,
      p: 1,
      c: 1,
      f: 1,
    })),
  };
  assert.equal(dailyPlan(d, "2026-02-17").tdee, 2224);
  assert.equal(dailyPlan(d, date).tdee, 2210);
  assert.equal(dailyPlan(d, "2026-02-20").tdee, 2238);
  const result = weightOutlook(d, "2026-02-20", "2026-02-20");
  assert.equal(result.energy.tdee, 2238);
  assert.equal(result.energy.current, 71);
  const birth = { birthday: "1996-02-18", age: "60" };
  assert.equal(ageAt(birth, "2026-02-17"), 29);
  assert.equal(ageAt(birth, date), 30);
  assert.equal(plan(birth).plan.bmr, 1618);
});
test("Maintenance, reaching goal, capped adjustments and invalid profiles", () => {
  assert.equal(plan({ objective: "maintain", weekly: "" }).plan.kcal, 2224);
  assert.equal(plan({ goal: "70" }).plan.kcal, 2224);
  assert.equal(plan({ goal: "69.9" }).plan.pace, -0.1);
  assert.equal(plan({ weekly: "0.9736842105263158" }).plan.adjustment, -500);
  assert.equal(plan({ objective: "bulk", weekly: "1" }).plan.adjustment, 500);
  assert.equal(plan({ activity: "sedentary", weekly: "1" }).plan.kcal, 1618);
  assert.equal(
    plan({ weight: "52" }).plan.kcal,
    plan({ weight: "52" }).plan.tdee,
  );
  for (const patch of [
    { weekly: "" },
    { age: "16" },
    { sex: "" },
    { weight: "0" },
    { activity: "unknown" },
    { objective: "other" },
    { height: "-1" },
  ]) {
    assert.ok(plan(patch).issue);
    assert.equal(plan(patch).plan, undefined);
  }
});
