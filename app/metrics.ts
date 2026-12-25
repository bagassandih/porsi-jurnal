import { energy } from "./energy";
import { Diary, Food, iso, shift, round } from "./data";
export const n = (v: number) => Math.round(v).toLocaleString("id-ID");
export const fmt = (
  d: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) => new Date(d + "T12:00").toLocaleDateString("id-ID", options);
export const sum = (items: Food[], k: "kcal" | "p" | "c" | "f") =>
  round(items.reduce((a, f) => a + f[k], 0));
export const ratio = (a: number, b: number) =>
  Math.min(1, Math.max(0, a / (b || 1)));
export const statuses = [
  "Belum dicatat",
  "Dalam proses",
  "Mendekati target",
  "Target tercapai",
  "Sedikit di atas",
  "Di atas target",
];
export const colors = [
  "#94a3ac",
  "#398ed8",
  "#20a277",
  "#9566db",
  "#e89a25",
  "#ed6058",
];
export function level(v: number, target: number, has = true) {
  const amount = Math.round(v),
    goal = Math.round(target);
  return !has
    ? 0
    : amount * 10 < goal * 8
      ? 1
      : amount < goal
        ? 2
        : amount === goal
          ? 3
          : amount * 10 <= goal * 11
            ? 4
            : 5;
}
export function group(data: Diary) {
  const days = new Map<string, Food[]>();
  for (const r of data.foods) {
    if (!days.has(r.date)) days.set(r.date, []);
    days.get(r.date)!.push(r);
  }
  return days;
}
export function streak(days: Map<string, Food[]>, today = iso()) {
  let d = days.has(today) ? today : shift(today, -1),
    count = 0;
  while (days.has(d)) {
    count++;
    d = shift(d, -1);
  }
  return count;
}
export function budget(data: Diary, date: string) {
  return energy(data, date).goal;
}
export function targets(data: Diary, date: string) {
  const { plan, added } = energy(data, date);
  if (plan) return plan.macros;
  const p = data.profile,
    extra = p.balance === "ya" ? added : 0;
  return {
    p: Number(p.p) || 100,
    c: round((Number(p.c) || 250) + (extra * 0.6) / 4),
    f: round((Number(p.f) || 65) + (extra * 0.4) / 9),
  };
}
export const keys = ["p", "c", "f"] as const;
export const names = ["Protein", "Karbohidrat", "Lemak"];
export const tints = ["#a27ae4", "#eeaa44", "#48add2"];
export function insight(data: Diary, date: string, items: Food[]) {
  if (!items.length)
    return "Belum ada makanan tercatat. Mulai dari makanan atau minuman pertamamu.";
  const spent = Math.round(sum(items, "kcal")),
    goal = budget(data, date),
    g = targets(data, date);
  const macros = keys
    .map((k, i) => ({
      name: names[i],
      delta: round(g[k] - sum(items, k)),
      share: sum(items, k) / g[k],
    }))
    .sort((a, b) => a.share - b.share);
  const m = macros[0],
    over = macros[2];
  const passed =
    date < iso() || (date === iso() && new Date().getHours() >= 19);
  const status =
    spent > goal
      ? "Total tercatat " + n(spent - goal) + " kkal di atas target."
      : Math.round(spent) === goal
        ? "Total tercatat sesuai target kalori."
        : passed
          ? "Tercatat " + n(spent) + " dari " + n(goal) + " kkal."
          : "Masih tersisa " + n(goal - spent) + " kkal.";
  const { activeKcal, waterMl, waterGoalMl } = daily(data, date);
  const note =
    activeKcal && waterMl < waterGoalMl
      ? " Ada aktivitas tercatat. Cek apakah semua minuman sudah masuk jurnal."
      : passed && !waterMl
        ? " Belum ada catatan cairan."
        : "";
  return (
    status +
    " " +
    (over.delta < 0
      ? over.name + " melebihi target " + -over.delta + " g. "
      : "") +
    (m.delta > 0 ? m.name + " masih " + m.delta + " g di bawah target." : "") +
    note
  );
}
export function weekSummary(data: Diary, date: string) {
  const start = shift(date, -6),
    within = (x: { date: string }) => x.date >= start && x.date <= date;
  const foods = data.foods.filter(within),
    days = new Set(foods.map((f) => f.date)).size;
  const weights = data.weights
    .filter(within)
    .sort((a, b) => a.date.localeCompare(b.date));
  const sessions = data.workouts?.filter(within) || [];
  return {
    days,
    avgKcal: days ? Math.round(sum(foods, "kcal") / days) : null,
    avgProtein: days ? round(sum(foods, "p") / days) : null,
    sessions: sessions.length,
    minutes: Math.round(sessions.reduce((s, w) => s + w.seconds, 0) / 60),
    weightChangeKg:
      weights.length > 1 ? round(weights.at(-1)!.kg - weights[0].kg) : null,
  };
}
export function daily(data: Diary, date: string) {
  const foods = data.foods.filter((f) => f.date === date),
    { active, walk, goal, base, added } = energy(data, date);
  const ml =
    data.hydration
      ?.filter((w) => w.date === date)
      .reduce((s, w) => s + w.ml, 0) || 0;
  return {
    date,
    localTime:
      date === iso() ? new Date().toTimeString().slice(0, 5) : undefined,
    goalKcal: goal,
    baseKcal: base,
    addedKcal: added,
    loggedKcal: sum(foods, "kcal"),
    targets: targets(data, date),
    logged: { p: sum(foods, "p"), c: sum(foods, "c"), f: sum(foods, "f") },
    waterMl: ml,
    waterGoalMl: Number(data.profile.water) || 2000,
    activeKcal: active,
    steps: walk?.count,
    style: data.profile.coach,
    preferences: data.profile.diet?.slice(0, 200),
    avoid: data.profile.allergies,
  };
}
export function frequent(data: Diary, meal: string) {
  const byName = new Map<string, { food: Food; times: number }>();
  for (const food of data.foods.filter((f) => f.meal === meal)) {
    const key = food.name.toLowerCase().trim(),
      prev = byName.get(key);
    byName.set(key, {
      food: prev && prev.food.date > food.date ? prev.food : food,
      times: (prev?.times || 0) + 1,
    });
  }
  return [...byName.values()]
    .filter((f) => f.times >= 2)
    .sort((a, b) => b.times - a.times || b.food.date.localeCompare(a.food.date))
    .slice(0, 3);
}
