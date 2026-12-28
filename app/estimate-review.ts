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
