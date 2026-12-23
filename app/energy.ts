import type { Diary, Workout, Walk } from "./data";
// Representative intensity bands from https://pacompendium.com/ (2024 adult).
const separateSports = [
  ["Sepeda", /sepeda|cycl|bike/i, [4, 6.8, 10]],
  ["Angkat beban", /beban|gym|strength|weight|resistance/i, [3.5, 5, 6]],
  ["Tinju", /box|tinju/i, [5.8, 7.8, 9.3]],
  ["Renang", /swim|renang/i, [5.3, 5.8, 9.8]],
  ["Kardio", /kardio|cardio|aerob/i, [4, 7.3, 9]],
  ["Bulu tangkis", /bulu\s*tangkis|badminton/i, [5.5, 7, 9]],
] as const;
export const sports = [
  ["Jalan kaki", /jalan|walk/i, [2.8, 3.8, 4.8]],
  ["Lari", /jog|run|lari/i, [6.5, 8.5, 10.5]],
  ...separateSports,
] as const;
export const speeds = [3.5, 5, 6];
export function mass(d: Diary, date: string) {
  return (
    d.weights
      .filter((w) => w.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.kg ||
    Number(d.profile.weight) ||
    0
  );
}
export function estimate(
  activity: string,
  seconds: number,
  kg: number,
  intensity: number,
) {
  const met = sports.find((s) => s[1].test(activity))?.[2][intensity];
  return met && kg > 0 && seconds >= 0
    ? Math.round(((met - 1) * kg * seconds) / 3600)
    : undefined;
}
// Older journals allowed every sport to be marked as covered by steps.
export function canOverlap(w: Workout) {
  const name = w.activity.replaceAll("_", " ");
  return (
    /\b(jalan|berjalan|lari|berlari|jog(?:ging|ing)?|walk(?:ing)?|run(?:ning)?|treadmill)\b/i.test(
      name,
    ) && !separateSports.some(([, pattern]) => pattern.test(name))
  );
}
export const included = (w: Workout, walk?: Walk) =>
  !!(w.overlap && walk?.count && walk.burned > 0 && canOverlap(w));

export function activityTotals(workouts: Workout[], walk?: Walk) {
  const exercise = workouts.reduce(
      (s, w) => s + (included(w, walk) ? 0 : w.burned),
      0,
    ),
    steps = walk?.burned ?? 0,
    active = exercise + steps;
  return { exercise, steps, active };
}
export function energy(data: Diary, date: string) {
  const walk = data.walking?.find((w) => w.date === date),
    workouts = (data.workouts || []).filter((w) => w.date === date);
  const { exercise, steps, active } = activityTotals(workouts, walk);
  const base = Number(data.profile.kcal) || 2000,
    credit = data.profile.credit,
    percent =
      credit === "ya"
        ? 100
        : ["25", "50", "75"].includes(credit || "")
          ? Number(credit)
          : 0;
  const added = Math.round((active * percent) / 100);
  return {
    walk,
    workouts,
    exercise,
    steps,
    active,
    base,
    percent,
    added,
    goal: Math.max(1, Math.round(base + added)),
  };
}
