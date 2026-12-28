import { test } from "node:test";
import assert from "node:assert/strict";
import {
  energyFromMacros,
  macroMismatch,
  draftRange,
  oilPortion,
} from "../app/estimate-review";

test("Example meal totals agree with the macro estimate within rounding", () => {
  const foods = [
    { kcal: 660, p: 24, c: 72, f: 30 },
    { kcal: 120, p: 3, c: 25, f: 1 },
    { kcal: 80, p: 1, c: 20, f: 0 },
  ];
  assert.equal(
    foods.reduce((s, f) => s + f.kcal, 0),
    860,
  );
  assert.equal(
    foods.reduce((s, f) => s + energyFromMacros(f), 0),
    859,
  );
  assert.ok(foods.every((f) => !macroMismatch(f)));
});
test("Large discrepancies are flagged without rewriting values", () => {
  const food = { kcal: 350, p: 10, c: 30, f: 5 };
  assert.equal(macroMismatch(food), true);
  assert.equal(food.kcal, 350);
});
test("Illustrative range and optional oil are calculated independently", () => {
  assert.deepEqual(draftRange([{ kcal: 860 }]), [688, 1032]);
  assert.deepEqual(oilPortion(1), {
    grams: 13.5,
    kcal: 122,
    p: 0,
    c: 0,
    f: 13.5,
  });
});

import { scaleBox } from "../app/estimate-review";
import { describedBox } from "../app/api/scan/described-box";
import type { Food } from "../app/data";

test("A described full mixed box uses separate layers and editable portions", () => {
  const items = describedBox("Nasi bihun dan ayam orak arik satu kotak penuh");
  assert.ok(items);
  assert.equal(
    items.reduce((sum, f) => sum + f.grams, 0),
    450,
  );
  assert.equal(
    items.reduce((sum, f) => sum + f.kcal, 0),
    689,
  );
  assert.equal(describedBox("Nasi bihun ayam 200 gram"), null);
  assert.equal(describedBox("Nasi ayam"), null);
});

test("Box scaling preserves drinks and added oil", () => {
  const foods = [
    { name: "Nasi", grams: 200, kcal: 260, p: 5, c: 56, f: 1 },
    { name: "Bihun", grams: 100, kcal: 109, p: 1, c: 25, f: 0 },
    { name: "Jeruk panas", grams: 200, kcal: 80, p: 1, c: 20, f: 0 },
    { name: "Minyak tambahan", grams: 13.5, kcal: 122, p: 0, c: 0, f: 13.5 },
  ] as Food[];
  const result = scaleBox(foods, 450);
  assert.equal(result[0].grams, 300);
  assert.equal(result[1].grams, 150);
  assert.deepEqual(result.slice(2), foods.slice(2));
});
