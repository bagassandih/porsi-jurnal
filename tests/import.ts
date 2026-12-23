import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, decode, preview, Diary } from "../app/data";
const csv =
  "Date,Meal,Food,Calories,Protein (g),Carbs (g),Fat (g),Height (cm),Calorie Goal\n21/12/2026,Breakfast,Nasi goreng,480,15,65,18,178,2100";
test("migrate foods and profile; skip on repeat", () => {
  const d = preview(decode(csv), blank);
  assert.deepEqual(d.profile, { height: "178", kcal: "2100" });
  assert.equal(d.foods[0].date, "2026-12-21");
  assert.equal(d.foods[0].meal, "Sarapan");
  assert.equal(preview(decode(csv), d).duplicates, 1);
});
test("roundtrip backup with weight and macros", () => {
  const saved: Diary = {
    profile: {
      name: "Test",
      goal: "64",
      weight: "65",
      height: "166",
      p: "80",
      c: "201",
      f: "68",
      kcal: "2110",
      activity: "Jalan",
      birthday: "1990-01-20",
    },
    foods: [
      {
        name: "Kue",
        kcal: 135,
        p: 3.2,
        c: 22,
        f: 3.6,
        date: "2026-06-07",
        grams: 100,
        meal: "Makan malam",
      },
    ],
    weights: [{ kg: 70.1, date: "2025-03-15" }],
  };
  const { profile, foods, weights } = preview(
    decode(JSON.stringify(saved)),
    blank,
  );
  assert.deepEqual({ profile, foods, weights }, saved);
});
test("settings file", () => {
  const r = preview(
    decode("key,value\nheight_cm,171\ntarget_weight_kg,60\ncalorie_goal,1950"),
    blank,
  );
  assert.deepEqual(r.profile, { height: "171", goal: "60", kcal: "1950" });
});
test("bad date and invalid energy", () => {
  const r = preview(
    decode(
      "Tanggal;Makanan;Kalori;Protein\n31/02/2026;A;100;3\n28/02/2026;B;abc;4\n28/02/2026;C;123;2,4",
    ),
    blank,
  );
  assert.equal(r.issues.length, 2);
  assert.equal(r.foods[0].p, 2.4);
});
test("repeated identical servings in one source retained", () => {
  const s = decode(csv + "\n" + csv.split("\n")[1]);
  const a = preview(s, blank);
  assert.equal(a.foods.length, 2);
  assert.equal(preview(s, a).duplicates, 2);
});
test("nested JSON meals, goals and weights", () => {
  const src = {
    data: {
      userProfile: { heightCm: 170, gender: "M", targetWeightKg: 69 },
      goals: { calories: 2100, macros: { protein: 120 } },
      diary: {
        "2026-12-20": {
          breakfast: [
            {
              name: "Roti",
              nutrition: { calories: 205, protein: 7, carbs: 32, fat: 5 },
            },
          ],
        },
      },
      weightHistory: [{ date: "2026-12-19", weightKg: 72 }],
    },
  };
  const d = preview(decode(JSON.stringify(src)), blank);
  assert.deepEqual(d.profile, {
    height: "170",
    sex: "M",
    goal: "69",
    kcal: "2100",
    p: "120",
  });
  assert.deepEqual(d.weights, [{ date: "2026-12-19", kg: 72 }]);
  assert.equal(d.foods[0].p, 7);
  assert.equal(d.foods[0].meal, "Sarapan");
});
test("PlateLens respects day, final totals, profile and auxiliary records", () => {
  const file = {
    profile: {
      email: "private@example.invalid",
      height: 169,
      unitSystem: "metric",
      displayName: "Sample",
      goals: "cut",
      macroTargets: { protein: 101, carbs: 200, fat: 50 },
      calorieTarget: 1900,
      hydrationTarget: 2.25,
    },
    meals: [
      {
        id: "a",
        dateISO: "2026-06-03",
        createdAt: "2026-06-02T20:00:00Z",
        dishTitle: "Test",
        mealType: "breakfast",
        macros: { p: 8, c: 17, f: 2 },
        totalCalories: 121,
        portionMultiplier: 0.25,
        ingredientsList: [{ calories: 484 }],
      },
    ],
    hydrationHistory: [
      { id: "w", dateISO: "2026-06-03", amountMl: 200, type: "beverage" },
    ],
    exercises: [
      {
        id: "e",
        dateISO: "2026-06-03",
        durationSeconds: 90,
        activityType: "walking",
        estimatedCaloriesBurned: 4,
      },
    ],
    chatHistory: [{ text: "private message" }],
  };
  const source = decode(JSON.stringify(file));
  const { profile, foods, weights, hydration, workouts } = preview(
    source,
    blank,
  );
  assert.equal(profile.p, "101");
  assert.equal(profile.water, "2250");
  assert.equal(foods[0].date, "2026-06-03");
  assert.equal(foods[0].kcal, 121);
  const saved = { profile, foods, weights, hydration, workouts };
  assert.doesNotMatch(JSON.stringify(saved), /private/);
  assert.equal(preview(source, saved).duplicates, 3);
  assert.equal(
    preview(decode(JSON.stringify(saved)), blank).workouts[0].burned,
    4,
  );
});
