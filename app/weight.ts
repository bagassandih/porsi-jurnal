import { Diary, Weight, round, shift } from "./data";

export const daysBetween = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / 86400000;

export function kilos(kg: number) {
  return kg.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " kg";
}

// Use calendar days, not the position in the array. Estimates never feed back
// into weigh-ins, exercise calories, or the next trend calculation.
export function weightTrend(weights: Weight[], date: string) {
  const history = weights
    .filter((w) => w.date <= date && Number.isFinite(w.kg) && w.kg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const latest = history.at(-1);
  const measured = latest?.date === date ? latest.kg : undefined;
  const from = shift(date, -27);
  const recent = history.filter((w) => w.date >= from);
  const rates: number[] = [];
  if (latest && daysBetween(latest.date, date) <= 7) {
    for (const [i, a] of recent.entries()) {
      for (const b of recent.slice(i + 1)) {
        const days = daysBetween(a.date, b.date);
        if (days >= 7) rates.push((b.kg - a.kg) / days);
      }
    }
  }
  // Median slope limits the influence of a single unusual weigh-in.
  const result = {
    latest,
    measured,
    count: recent.length,
    nextWeighIn: recent.length ? shift(recent[0].date, 7) : undefined,
  };
  if (!latest || !rates.length) return { ...result, forecast: undefined };
  rates.sort((a, b) => a - b);
  const mid = Math.floor(rates.length / 2);
  const slope =
    rates.length % 2 ? rates[mid] : (rates[mid - 1] + rates[mid]) / 2;
  const elapsed = daysBetween(latest.date, date);
  const current = measured ?? round(latest.kg + elapsed * slope);
  const kg = round(latest.kg + (elapsed + 7) * slope);
  if (!(kg > 0 && kg <= 999 && current > 0 && current <= 999))
    return { ...result, forecast: undefined };
  return {
    ...result,
    forecast: { current, kg, delta: round(kg - current), date: shift(date, 7) },
  };
}

// A separate, directional fallback. TDEE already includes typical activity.
export function intakeSignal(data: Diary, date: string) {
  const tdee = Number(data.profile.tdee);
  if (!(tdee > 0 && Number.isFinite(tdee))) return;
  const from = shift(date, -7);
  const logs = new Map<string, { meals: Set<string>; kcal: number }>();
  for (const f of data.foods) {
    if (f.date < from || f.date >= date || !(f.kcal > 0)) continue;
    const day = logs.get(f.date) ?? { meals: new Set<string>(), kcal: 0 };
    day.meals.add(f.meal);
    day.kcal += f.kcal;
    logs.set(f.date, day);
  }
  const days = [...logs.values()].filter((d) => d.meals.size >= 2);
  if (days.length < 3) return;
  const average = Math.round(
    days.reduce((s, d) => s + d.kcal, 0) / days.length,
  );
  const direction =
    Math.abs(average - tdee) <= tdee * 0.05
      ? "stabil"
      : average < tdee
        ? "turun"
        : "naik";
  return { average, tdee, direction, count: days.length };
}
