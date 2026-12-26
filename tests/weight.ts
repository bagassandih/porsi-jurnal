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

const week = (start: number, duration: number, kcal = 2000) =>
  Array.from({ length: duration }, (_, i) => meals(start + i, kcal)).flat();
const walks = (days: number, active = 200) =>
  Array.from({ length: days }, (_, i) => ({
    date: shift(date, -i - 2),
    count: 4000,
    burned: active,
  }));
const activeDiary: Diary = { ...auto, foods: week(-7, 7), walking: walks(5) };
test("Only deviations from a recorded activity baseline affect weight; unlogged days remain neutral", () => {
  const evaluate = (burned: number, history = walks(5)) =>
    weightOutlook(
      {
        ...activeDiary,
        walking: [...history, { date: shift(date, -1), count: 4000, burned }],
      },
      date,
      date,
    );
  assert.equal(weightOutlook(activeDiary, date, date).current, 70);
  assert.equal(evaluate(200).current, 70);
  assert.equal(evaluate(400).current, 69.99);
  assert.equal(evaluate(0).current, 70.01);
  assert.equal(evaluate(1000, walks(4)).current, 70);
  assert.equal(
    evaluate(
      1000,
      walks(5).map((w) => ({ ...w, date: shift(w.date, -14) })),
    ).current,
    70,
  );
  assert.equal(evaluate(1000).energy.activity, 200 / 7);
  assert.equal(evaluate(1000).energy.expenditure, 2000 + 200 / 7);
  assert.equal(evaluate(1000).energy.activityDays, 1);
  const withToday = {
    ...activeDiary,
    walking: [...walks(5), { date, count: 9000, burned: 450 }],
  };
  const out = weightOutlook(withToday, date, date);
  assert.equal(out.energy.selectedActivity, 125);
  assert.equal(out.current, 70);
  assert.equal(out.forecast.kg, 70);
  assert.equal(daily(withToday, date).goalKcal, 1750);
  assert.equal(out.energy.tdee, 2000);
});
test("Projection counts separate lifting but skips runs already included in steps", () => {
  const yesterday = shift(date, -1);
  const workout = {
    id: "a",
    date: yesterday,
    seconds: 1800,
    burned: 200,
    overlap: true,
  };
  const testData = {
    ...activeDiary,
    walking: [...walks(5), { date: yesterday, count: 4000, burned: 200 }],
    workouts: [
      { ...workout, activity: "Lari" },
      { ...workout, id: "b", activity: "Angkat beban" },
    ],
  };
  assert.equal(weightOutlook(testData, date, date).energy.activity, 100 / 7);
});
const measuredDiary = (kcal: number): Diary => ({
  ...auto,
  foods: week(-21, 21, kcal),
  weights: [-21, -14, -7, 0].map((day) => weigh(day, 70)),
});
test("Calibration requires consistent intervals and cannot alter targets or real weigh-ins", () => {
  for (const [intake, offset] of [
    [2000, 0],
    [2400, 100],
    [1600, -100],
    [3200, 150],
    [1200, -150],
  ]) {
    const data = measuredDiary(intake);
    const before = JSON.stringify(data);
    const result = weightOutlook(data, date, date);
    assert.equal(result.current, 70);
    assert.equal(result.energy.calibration.offset, offset);
    assert.equal(result.energy.expenditure, 2000 + offset);
    assert.equal(result.energy.tdee, 2000);
    assert.equal(daily(data, date).goalKcal, 1300);
    assert.equal(JSON.stringify(data), before);
  }
});
test("Sparse, inconsistent or future measurements never trigger calibration", () => {
  const data = measuredDiary(2000);
  const outcome = (weights: typeof data.weights, foods = data.foods) =>
    weightOutlook({ ...data, weights, foods }, date, date).energy.calibration;
  assert.equal(outcome(data.weights.slice(1)).status, "waiting");
  assert.equal(outcome([...data.weights.slice(1), weigh(1, 65)]).offset, 0);
  for (let i = 0; i < 4; i++) {
    const changed = [...data.weights];
    changed[i] = { ...changed[i], kg: 75 };
    assert.equal(outcome(changed).offset, 0);
  }
  assert.equal(outcome(data.weights, week(-19, 19, 1600)).status, "sparse");
  assert.equal(outcome(data.weights, week(-20, 20, 1600)).offset, -100);
});
test("Calibration updates only from its weigh-in onward, fades when stale and never leaks to earlier dates", () => {
  const data = measuredDiary(1600);
  data.foods.push(...week(0, 30));
  const tomorrow = shift(date, 1);
  assert.equal(weightOutlook(data, tomorrow, tomorrow).current, 70.01);
  const prior = shift(date, -1);
  assert.equal(weightOutlook(data, prior, date).energy.calibration.offset, 0);
  const later = shift(date, 21);
  assert.equal(
    weightOutlook(data, later, later).energy.calibration.offset,
    -50,
  );
  const stale = shift(date, 28);
  assert.equal(
    weightOutlook(data, stale, stale).energy.calibration.status,
    "stale",
  );
  assert.equal(weightOutlook(data, stale, stale).energy.expenditure, 2000);
});
