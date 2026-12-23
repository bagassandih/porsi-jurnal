import { test } from "node:test";
import assert from "node:assert/strict";
import { level, streak, targets, budget, group } from "../app/metrics";
import { blank, decode, preview } from "../app/data";
test("Six energy levels including over-target boundaries", () => {
  assert.equal(level(0, 2000, false), 0);
  assert.deepEqual(
    [0, 1599, 1600, 1999, 2000, 2001, 2200, 2201].map((x) => level(x, 2000)),
    [1, 1, 2, 2, 3, 4, 4, 5],
  );
});
test("PlateLens workout credit is opt-in and applies only on the day", () => {
  const date = "2026-01-02",
    data = {
      ...blank,
      workouts: [
        { id: "a", date, seconds: 3600, activity: "test", burned: 300 },
      ],
    };
  assert.equal(budget(data, date), 2000);
  const on = { ...data, profile: { credit: "ya", balance: "ya" } };
  assert.equal(budget(on, date), 2300);
  assert.equal(budget(on, "2026-01-03"), 2000);
  assert.equal(targets(on, date).c, 295);
});
test("V2 restores favorites, ingredients, time, settings and deduplicates steps", () => {
  const date = "2026-01-02",
    f = {
      name: "Test",
      time: "12:01",
      favorite: true,
      ingredients: "ayam",
      meal: "Sarapan",
      date,
      kcal: 400,
      p: 5,
      c: 10,
      f: 20,
    };
  const sample = {
    ...blank,
    profile: { diet: "test", credit: "ya", water: "2222" },
    foods: [f, { ...f, date: "2026-01-01" }],
    walking: [{ date, count: 287 }],
  };
  const file = decode(JSON.stringify(sample)),
    parsed = preview(file, blank);
  assert.equal(parsed.foods[0].favorite, true);
  assert.equal(parsed.foods[0].time, f.time);
  assert.equal(parsed.foods[0].ingredients, f.ingredients);
  assert.deepEqual(parsed.walking, sample.walking);
  assert.deepEqual(parsed.profile, sample.profile);
  assert.equal(preview(file, parsed).duplicates, 3);
  assert.equal(streak(group(parsed), "2026-01-03"), 2);
  assert.equal(streak(group(parsed), "2026-01-04"), 0);
});
import { labelNumbers } from "../app/label";
test("Indonesian nutrition label and decimal commas", () => {
  assert.deepEqual(
    labelNumbers(
      "Takaran saji 40 g\nEnergi Total 200 kkal\nLemak Total 8,5 g\nProtein 5 g\nKarbohidrat Total 28 g",
    ),
    { grams: 40, kcal: 200, f: 8.5, p: 5, c: 28 },
  );
});
