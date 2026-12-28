import { test } from "node:test";
import assert from "node:assert/strict";
import { groupDraftFoods, emptyComponent } from "../app/meal-group";
import type { Food } from "../app/data";

const food = (name: string, meal = "Makan malam"): Food => ({
  name,
  meal,
  date: "2026-12-28",
  kcal: 100,
  p: 2,
  c: 20,
  f: 1,
});
test("Grouping keeps components and totals and separates meal times", () => {
  const input = [food("Nasi"), food("Ayam"), food("Teh", "Camilan")];
  const result = groupDraftFoods(input, true, "Nasi ayam", "id");
  assert.equal(result[0].mealGroup, result[1].mealGroup);
  assert.equal(result[0].mealGroupName, "Nasi ayam");
  assert.equal(result[2].mealGroup, undefined);
  assert.equal(
    result.reduce((n, f) => n + f.kcal, 0),
    300,
  );
  assert.equal(input[0].mealGroup, undefined);
});
test("Ungrouping clears old group metadata and new components start empty", () => {
  const input = [
    { ...food("Nasi"), mealGroup: "old", mealGroupName: "Old" },
    food("Ayam"),
  ];
  assert.equal(
    groupDraftFoods(input, false, "", "new")[0].mealGroup,
    undefined,
  );
  assert.deepEqual(emptyComponent(input[0]), {
    name: "",
    date: input[0].date,
    meal: input[0].meal,
    time: undefined,
    kcal: 0,
    p: 0,
    c: 0,
    f: 0,
  });
});
