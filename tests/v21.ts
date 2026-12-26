import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, decode, preview, Diary } from "../app/data";
import { energy, estimate, mass } from "../app/energy";
import { budget, targets, weekSummary, daily, frequent } from "../app/metrics";
import { cleanReply } from "../app/api/scan/response";
const date = "2026-01-09";
const data: Diary = {
  ...blank,
  profile: {
    weight: "67",
    kcal: "2100",
    credit: "50",
    balance: "ya",
    name: "private",
  },
  weights: [
    { date: "2026-01-08", kg: 70 },
    { date: "2026-01-10", kg: 68 },
  ],
  walking: [
    {
      date,
      count: 8000,
      stride: 70,
      intensity: 1,
      burned: 220,
      mode: "watch",
      distance: 5.6,
    },
  ],
  workouts: [
    {
      date,
      id: "w",
      activity: "walking",
      intensity: 1,
      mode: "auto",
      time: "10:45",
      burned: 98,
      seconds: 1800,
      overlap: true,
    },
    {
      date,
      id: "b",
      activity: "Tinju",
      mode: "manual",
      burned: 300,
      seconds: 1800,
    },
  ],
};
test("Active kcal use dated weight, no implicit resting calories or guessed weight", () => {
  assert.equal(mass(data, date), 70);
  assert.equal(mass(data, "2026-01-01"), 67);
  assert.equal(estimate("walking", 1800, 70, 1), 98);
  assert.equal(estimate("custom", 1800, 70, 1), undefined);
  assert.equal(estimate("lari", 1800, 0, 1), undefined);
  assert.equal(estimate("lari", 1800, 70, 1), 263);
});
test("Overlap only with confirmed steps and daily credit applied once", () => {
  assert.equal(energy(data, date).active, 520);
  assert.equal(budget(data, date), 2360);
  assert.equal(targets(data, date).c, 289);
  assert.equal(budget(data, "2026-01-08"), 2100);
  assert.equal(
    energy({ ...data, walking: [{ date, count: 8000 }] }, date).active,
    398,
  );
  assert.equal(energy({ ...data, walking: [] }, date).exercise, 398);
  assert.equal(
    budget({ ...data, profile: { ...data.profile, credit: "tidak" } }, date),
    2100,
  );
  assert.equal(
    budget({ ...data, profile: { ...data.profile, credit: "ya" } }, date),
    2620,
  );
  const restored = preview(decode(JSON.stringify(data)), blank);
  assert.deepEqual(restored.workouts, data.workouts);
  assert.deepEqual(restored.walking, data.walking);
  assert.equal(budget(restored, date), 2360);
});
test("Legacy overlap cannot hide strength training from the ledger, budget or Coach", () => {
  const lifting = {
    ...data.workouts[1],
    activity: "Angkat beban",
    overlap: true,
  };
  const diary = { ...data, workouts: [lifting] };
  const restored = preview(decode(JSON.stringify(diary)), blank);
  for (const entry of [diary, restored]) {
    assert.equal(energy(entry, date).exercise, 300);
    assert.equal(energy(entry, date).active, 520);
    assert.equal(budget(entry, date), 2360);
    assert.equal(daily(entry, date).activeKcal, 520);
  }
  assert.equal(lifting.overlap, true);
});
test("Only marked walking and running sessions can be covered by positive step calories", () => {
  const run = { ...data.workouts[0], id: "run", activity: "Lari", burned: 80 };
  const lifting = {
    ...data.workouts[1],
    activity: "weight_training",
    overlap: true,
  };
  const mixed = { ...data, workouts: [data.workouts[0], run, lifting] };
  for (const mode of ["auto", "manual", "watch"] as const) {
    const walking = [{ ...data.walking[0], mode }];
    assert.equal(energy({ ...mixed, walking }, date).active, 520);
  }
  assert.equal(
    energy({ ...mixed, walking: [{ date, count: 5, burned: 0 }] }, date)
      .exercise,
    478,
  );
  assert.equal(
    energy({ ...mixed, workouts: [lifting, { ...run, overlap: false }] }, date)
      .active,
    600,
  );
  for (const activity of [
    "Sepeda",
    "Tinju",
    "Renang",
    "Jalan + angkat beban",
    "Turun tangga",
  ]) {
    assert.equal(
      energy({ ...data, workouts: [{ ...lifting, activity }] }, date).exercise,
      300,
    );
  }
  for (const activity of [
    "Jalan kaki",
    "brisk_walking",
    "Jogging",
    "outdoor_running",
  ]) {
    assert.equal(
      energy({ ...data, workouts: [{ ...run, activity }] }, date).exercise,
      0,
    );
  }
});
test("PlateLens reimport enriches exact matches, skips unknowns, protects user edits", () => {
  const source = decode(
    JSON.stringify({
      meals: [
        {
          dateISO: date,
          dishTitle: "Oat",
          mealType: "breakfast",
          macros: { p: 3, c: 10, f: 1 },
          totalCalories: 65,
          id: "a",
          nutrients: { fiber: 2, sodium: 20, sugar: 0, potassium: 0 },
          nutrientCoverage: {
            sodium: { knownCount: 1, totalCount: 2, status: "partial" },
            potassium: { knownCount: 0, totalCount: 2, status: "missing" },
          },
        },
      ],
    }),
  );
  const first = preview(source, blank).foods[0];
  assert.deepEqual(first.nutrients, { fiber: 2, sodium: 20, sugar: 0 });
  assert.deepEqual(first.partial, ["sodium"]);
  const old = {
      ...first,
      nutrients: undefined,
      partial: undefined,
      favorite: true,
    },
    enriched = preview(source, { ...blank, foods: [old] });
  assert.equal(enriched.foods.length, 0);
  assert.equal(enriched.enriched.get(old)?.favorite, true);
  assert.equal(
    preview(source, { ...blank, foods: [{ ...old, kcal: 80 }] }).enriched.size,
    0,
  );
  assert.equal(preview(source, { ...blank, foods: [first] }).enriched.size, 0);
  const restored = preview(
    decode(JSON.stringify({ ...blank, foods: [first] })),
    blank,
  );
  assert.deepEqual(restored.foods[0].nutrients, first.nutrients);
  assert.deepEqual(restored.foods[0].partial, first.partial);
});
test("Weekly averages use logged days. No identifying profile fields in daily AI context", () => {
  const food = {
    name: "Telur",
    meal: "Sarapan",
    date,
    kcal: 77,
    p: 6,
    c: 1,
    f: 5,
  };
  const d = { ...data, foods: [food, food, { ...food, date: "2026-01-02" }] };
  assert.deepEqual(weekSummary(d, date), {
    days: 1,
    avgKcal: 154,
    avgProtein: 12,
    sessions: 2,
    minutes: 60,
    weightChangeKg: null,
  });
  assert.equal(frequent(d, "Sarapan")[0].times, 3);
  assert.doesNotMatch(
    JSON.stringify(daily(d, date)),
    /private|weightChange|objective/,
  );
});
test("Coach only returns sanitized fields. Food scanner cannot submit exercise", () => {
  const reply = {
    advice: "Tinjau",
    foods: [
      {
        name: "Nasi",
        kcal: 130,
        p: 2,
        c: 28,
        f: 0,
        date: "2020",
        originId: "junk",
        nutrients: { fiber: -3 },
      },
      { name: "invalid", kcal: -1 },
    ],
    workouts: [
      { activity: "Jalan", minutes: 50, intensity: 9, id: "junk" },
      { activity: "Lari", minutes: 0 },
    ],
  };
  assert.deepEqual(cleanReply(reply, "draft"), {
    advice: "Tinjau",
    foods: [{ name: "Nasi", kcal: 130, p: 2, c: 28, f: 0 }],
    workouts: [{ activity: "Jalan", minutes: 50, intensity: 1 }],
  });
  assert.deepEqual(cleanReply(reply, "items").workouts, []);
});
