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

function withoutGroup(food: Food): Food {
  const { mealGroup: _group, mealGroupName: _name, ...rest } = food;
  return rest;
}

export function ungroupFoods(foods: Food[], id: string): Food[] {
  return foods.map((f) => (f.mealGroup === id ? withoutGroup(f) : f));
}

export function mergeExistingFoods(
  foods: Food[],
  selected: Set<Food>,
  name: string,
  id: string,
): Food[] {
  const members = foods.filter((f) => selected.has(f));
  if (
    members.length < 2 ||
    members.some(
      (f) => f.date !== members[0].date || f.meal !== members[0].meal,
    )
  )
    return foods;
  const oldGroups = new Set(
    members.flatMap((f) => (f.mealGroup ? [f.mealGroup] : [])),
  );
  const title = name.trim().slice(0, 100) || members[0].name;
  const updated = foods.map((f) =>
    selected.has(f)
      ? { ...withoutGroup(f), mealGroup: id, mealGroupName: title }
      : f,
  );
  const remaining = new Map<string, number>();
  for (const f of updated)
    if (f.mealGroup && oldGroups.has(f.mealGroup))
      remaining.set(f.mealGroup, (remaining.get(f.mealGroup) || 0) + 1);
  return updated.map((f) =>
    f.mealGroup && remaining.get(f.mealGroup) === 1 ? withoutGroup(f) : f,
  );
}
