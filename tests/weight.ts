import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, Diary, shift } from "../app/data";
import { mass } from "../app/energy";
import { daily } from "../app/metrics";
import { weightTrend, weightOutlook } from "../app/weight";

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
const profile = { ...diary.profile, weight: "70", startDate: shift(date, -7) };
const auto = { ...diary, profile };
test("Profile-only estimate uses elapsed logged days and TDEE, ignoring activity credit, empty days, today, future and partial logs", () => {
  const original = JSON.stringify(auto);
  const { energy, current, forecast, measured } = weightOutlook(
    auto,
    date,
    date,
  );
  assert.equal(measured, undefined);
  assert.equal(current, 69.93);
  assert.equal(energy.days, 3);
  assert.equal(energy.average, 1800);
  assert.equal(energy.recent, 3);
  assert.equal(forecast.kg, 69.8);
  assert.equal(forecast.delta, -0.1);
  assert.equal(
    weightOutlook(
      {
        ...auto,
        walking: [],
        profile: { ...profile, credit: "tidak", kcal: "2700" },
      },
      date,
      date,
    ).current,
    current,
  );
  assert.deepEqual(
    weightOutlook({ ...auto, foods: [...auto.foods].reverse() }, date, date)
      .energy,
    energy,
  );
  assert.equal(mass(auto, date), 70);
  assert.equal("forecast" in daily(auto, date), false);
  assert.equal(JSON.stringify(auto), original);
});
test("A single logged day can move weight up, down or stay level without a weigh-in", () => {
  for (const [intake, kg] of [
    [2455, 70.05],
    [1545, 69.95],
    [2000, 70],
  ]) {
    const day = { ...auto, foods: meals(-1, intake) };
    assert.equal(weightOutlook(day, date, date).current, kg);
    assert.equal(weightOutlook(day, shift(date, -1), date).current, undefined);
  }
  assert.equal(
    weightOutlook({ ...auto, foods: meals(0, 1000) }, date, date).current,
    undefined,
  );
  assert.equal(
    weightOutlook({ ...auto, foods: meals(-1, 2000).slice(0, 1) }, date, date)
      .current,
    undefined,
  );
  assert.equal(weightOutlook(auto, shift(date, 1), date).energy, undefined);
});
test("A manual entry resets accumulated change. Correcting it recalculates days after the entry only", () => {
  const corrected = {
    ...auto,
    weights: [weigh(1, 65), weigh(-5, 72), weigh(-1, 69)],
  };
  const at = weightOutlook(corrected, shift(date, -1), date);
  assert.equal(at.current, 69);
  assert.equal(at.measured, 69);
  assert.equal(at.energy.days, 0);
  assert.equal(weightOutlook(corrected, date, date).current, 68.98);
  const earlier = weightOutlook(corrected, shift(date, -2), date).current;
  corrected.weights[2].kg = 70;
  assert.equal(weightOutlook(corrected, date, date).current, 69.98);
  assert.equal(
    weightOutlook(corrected, shift(date, -2), date).current,
    earlier,
  );
  assert.equal(
    weightOutlook({ ...corrected, foods: meals(-1, 1800) }, date, date).current,
    69.98,
  );
  assert.equal(
    weightOutlook({ ...corrected, foods: meals(-1, 2400) }, date, date).current,
    70.04,
  );
});
test("Missing profile fields never substitute a calorie target. Latest weight can replace missing profile weight", () => {
  assert.equal(weightOutlook(diary, date, date).current, undefined);
  assert.equal(
    weightOutlook(
      { ...auto, profile: { weight: "70", kcal: "2100" } },
      date,
      date,
    ).current,
    undefined,
  );
  assert.equal(
    weightOutlook({ ...diary, weights: [weigh(-1, 70)] }, date, date).current,
    69.98,
  );
  const trend = weightOutlook(
    { ...diary, profile: {}, weights: [weigh(-8, 71), weigh(-1, 70)] },
    date,
    date,
  );
  assert.equal(trend.forecast.kg, 68.9);
});
test("Older logs inform the running estimate only, and skipped dates are never zero-intake days", () => {
  const old = {
    ...auto,
    profile: { ...profile, startDate: "" },
    foods: meals(-20, 1545),
  };
  const result = weightOutlook(old, date, date);
  assert.equal(result.energy.start, shift(date, -20));
  assert.equal(result.current, 69.95);
  assert.equal(result.forecast, undefined);
  assert.equal(
    weightOutlook({ ...old, profile }, date, date).current,
    undefined,
  );
});
