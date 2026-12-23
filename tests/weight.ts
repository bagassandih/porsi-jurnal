import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, Diary, shift } from "../app/data";
import { mass } from "../app/energy";
import { daily } from "../app/metrics";
import { weightTrend, intakeSignal } from "../app/weight";

const date = "2026-01-02";
const weigh = (days: number, kg: number) => ({ date: shift(date, days), kg });

test("Weekly projection uses elapsed days, ignores future records, and leaves real measurements intact", () => {
  const weights = [weigh(-2, 70), weigh(1, 76), weigh(-16, 71.4)];
  const diary = { ...blank, weights };
  const before = JSON.stringify(diary);
  const trend = weightTrend(weights, date);
  assert.equal(trend.measured, undefined);
  assert.deepEqual(trend.forecast, {
    current: 69.8,
    kg: 69.1,
    delta: -0.7,
    date: "2026-01-09",
  });
  assert.equal(trend.count, 2);
  assert.equal(mass(diary, date), 70);
  assert.equal(JSON.stringify(diary), before);
});
test("A manual correction replaces the estimate and anchors all later forecasts", () => {
  const prior = [weigh(-7, 70)];
  for (const [kg, delta] of [
    [70.4, 0.4],
    [69.8, -0.2],
    [70, 0],
  ]) {
    const weights = [...prior, weigh(0, kg)];
    const trend = weightTrend(weights, date);
    assert.equal(trend.measured, kg);
    assert.equal(trend.forecast?.current, kg);
    assert.equal(trend.forecast?.delta, delta);
    assert.equal(
      weightTrend(weights, shift(date, 7)).forecast?.current,
      trend.forecast?.kg,
    );
  }
});
test("A single outlier does not drive the median of weekly slopes", () => {
  const w = [weigh(-21, 70), weigh(-14, 70), weigh(-7, 76), weigh(0, 70)];
  assert.equal(weightTrend(w, date).forecast?.kg, 70);
});
test("No extrapolation with stale, sparse, invalid or overly close weigh-ins", () => {
  assert.equal(
    weightTrend([weigh(-3, 70), weigh(0, 70)], date).nextWeighIn,
    shift(date, 4),
  );
  for (const w of [
    [],
    [weigh(0, 70)],
    [weigh(-6, 68), weigh(0, 70)],
    [weigh(-28, 68), weigh(0, 70)],
    [weigh(-15, 68), weigh(-8, 70)],
    [weigh(-7, 0), weigh(0, 70)],
    [weigh(-7, 90), weigh(0, 9)],
  ]) {
    assert.equal(weightTrend(w, date).forecast, undefined);
  }
  assert.equal(
    weightTrend([weigh(-27, 70), weigh(-7, 70)], date).forecast?.kg,
    70,
  );
});
const meals = (days: number, kcal: number) =>
  ["Sarapan", "Makan malam"].map((meal) => ({
    date: shift(date, days),
    kcal: kcal / 2,
    name: "Demo",
    meal,
    p: 0,
    c: 0,
    f: 0,
  }));
const diary: Diary = {
  ...blank,
  profile: { tdee: "2000", kcal: "1300", credit: "ya" },
  foods: [
    ...meals(-7, 1800),
    ...meals(-4, 1800),
    ...meals(-1, 1800),
    meals(-2, 100)[0],
    ...meals(-8, 4000),
    ...meals(0, 200),
    ...meals(1, 5000),
  ],
  walking: [{ date: shift(date, -4), burned: 300, count: 5000 }],
};
test("Fallback compares food to TDEE once, skipping today, missing days and single-category days", () => {
  assert.deepEqual(intakeSignal(diary, date), {
    average: 1800,
    count: 3,
    direction: "turun",
    tdee: 2000,
  });
  assert.equal(
    intakeSignal({ ...diary, profile: { tdee: "1800" } }, date)?.direction,
    "stabil",
  );
  assert.equal(
    intakeSignal({ ...diary, profile: { tdee: "1600" } }, date)?.direction,
    "naik",
  );
  assert.equal(
    intakeSignal({ ...diary, profile: { kcal: "1700" } }, date),
    undefined,
  );
  assert.equal(
    intakeSignal({ ...diary, foods: diary.foods.slice(2) }, date),
    undefined,
  );
  assert.equal("forecast" in daily(diary, date), false);
});
