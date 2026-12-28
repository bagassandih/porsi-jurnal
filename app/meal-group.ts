import type { Food } from "./data";

export function groupDraftFoods(
  foods: Food[],
  enabled: boolean,
  name: string,
  id: string,
): Food[] {
  const buckets = new Map<string, number[]>();
  foods.forEach((f, i) => {
    const key = JSON.stringify([f.date, f.meal]);
    buckets.set(key, [...(buckets.get(key) || []), i]);
  });
  return foods.map((food, i) => {
    const { mealGroup: _group, mealGroupName: _name, ...clean } = food;
    const key = JSON.stringify([food.date, food.meal]);
    const members = buckets.get(key)!;
    if (!enabled || members.length < 2) return clean;
    const title =
      name.trim().slice(0, 100) ||
      foods[members[0]].name.trim().slice(0, 100) ||
      "Satu hidangan";
    return { ...clean, mealGroup: id + ":" + members[0], mealGroupName: title };
  });
}

export function emptyComponent(food: Food): Food {
  return {
    date: food.date,
    meal: food.meal,
    time: food.time,
    name: "",
    kcal: 0,
    p: 0,
    c: 0,
    f: 0,
  };
}
