import { test } from "node:test";
import assert from "node:assert/strict";
import { selectPortions, type Match } from "../app/api/scan/portion";
import foods from "../models/foods.json";
import portions from "../models/portions.json";
import { aiSource } from "../app/ai-source";

function match(name: string, score = 0.32): Match {
  const group = foods.find((row) => row[0] === name)![1];
  return { name, score, group };
}
const skip = match("-", 0.2);
test("Every supported label has an editable sample with a matching ingredient mass", () => {
  const names = foods.filter(([n]) => n !== "-").map(([n]) => n);
  assert.deepEqual(names.sort(), Object.keys(portions).sort());
  for (const [name, portion] of Object.entries(portions)) {
    assert.equal(
      Object.values(portion.fdcGrams).reduce(
        (a: number, b: number) => a + b,
        0,
      ),
      portion.grams,
      name,
    );
    const [item] = selectPortions([[match(name), skip]]);
    assert.equal(item.name, name);
    assert.ok(
      item.grams > 0 &&
        [item.kcal, item.p, item.c, item.f].every(
          (v) => Number.isFinite(v) && v >= 0,
        ),
    );
    assert.ok(!("fdcGrams" in item));
  }
  for (const row of foods)
    assert.equal(Buffer.from(row[2], "base64").length, 512);
});
test("No meal draft for an empty, weak or near non-food result", () => {
  for (const row of [
    [],
    [skip],
    [match("Tahu", 0.22), skip],
    [match("Tahu"), match("-", 0.315)],
  ]) {
    assert.deepEqual(selectPortions([row]), []);
  }
});
test("Mixed rice plates use a single estimate per group without counting the plate twice", () => {
  const whole = [match("Nasi campur"), skip];
  const rice = [match("Nasi putih"), skip];
  const a = [match("Ayam panggang"), skip];
  const b = [match("Ayam bakar", 0.3), skip];
  const weak = [match("Tahu", 0.303), match("Tempe goreng", 0.302), skip];
  const list = selectPortions([whole, rice, a, b, weak, rice, whole]);
  assert.deepEqual(
    list.map((x) => x.name),
    ["Nasi putih", "Ayam panggang"],
  );
  assert.deepEqual(
    selectPortions([whole, a, b]).map((x) => x.name),
    ["Nasi campur"],
  );
});
test("CLIP responses tell the editor to distinguish example portions", () => {
  assert.match(
    aiSource(new Response(null, { headers: { "X-Porsi-Provider": "CLIP" } })),
    /contoh porsi/,
  );
});
