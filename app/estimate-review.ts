import type { Food } from "./data";

export function energyFromMacros(food: Pick<Food, "p" | "c" | "f">) {
  return 4 * food.p + 4 * food.c + 9 * food.f;
}

export function macroMismatch(food: Pick<Food, "p" | "c" | "f" | "kcal">) {
  const calculated = energyFromMacros(food);
  return Math.abs(calculated - food.kcal) > Math.max(30, food.kcal * 0.15);
}

// An illustrative sensitivity range for a draft, not a measured confidence interval.
export function draftRange(foods: Pick<Food, "kcal">[]) {
  const total = foods.reduce((sum, food) => sum + food.kcal, 0);
  return [Math.round(total * 0.8), Math.round(total * 1.2)];
}

export function oilPortion(tablespoons: number) {
  const grams = 13.5 * tablespoons;
  return { grams, kcal: Math.round(grams * 9), p: 0, c: 0, f: grams };
}

// Apply a user-selected total edible weight to solid items together.
// Drinks and separately added oil retain their own portions.
export function scaleBox(foods: Food[], target: number): Food[] {
  if (!Number.isFinite(target) || target <= 0) return foods;
  const solid = (f: Food) =>
    !/minyak tambahan|jeruk panas|teh|kopi|jus|air putih|susu|boba/i.test(
      f.name,
    );
  const weight = foods.reduce(
    (sum, f) => sum + (solid(f) ? f.grams || 0 : 0),
    0,
  );
  if (!weight) return foods;
  const factor = target / weight;
  const rounded = (n: number) => Math.round(n * 10) / 10;
  return foods.map((f) => {
    if (!solid(f) || !f.grams) return f;
    const nutrients =
      f.nutrients &&
      Object.fromEntries(
        Object.entries(f.nutrients).map(([k, v]) => [k, rounded(v * factor)]),
      );
    return {
      ...f,
      grams: rounded(f.grams * factor),
      kcal: rounded(f.kcal * factor),
      p: rounded(f.p * factor),
      c: rounded(f.c * factor),
      f: rounded(f.f * factor),
      ...(nutrients ? { nutrients } : {}),
    };
  });
}
