import { Diary, Weight, iso, round, shift } from "./data";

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

// Linearized adult energy balance around the latest known weight.
// Mean parameters from Hall & Chow, https://pmc.ncbi.nlm.nih.gov/articles/PMC3127505/
// d(change)/dt = (intake - baseline TDEE - 22 * change) / 9100.
// Integrate at constant intake over each logged day, keeping full precision.
function advance(change: number, balance: number, days = 1) {
  return change + (balance / 22 - change) * -Math.expm1((-22 * days) / 9100);
}

function loggedDays(data: Diary, before: string) {
  const logs = new Map<string, { meals: Set<string>; kcal: number }>();
  for (const f of data.foods) {
    if (f.date >= before || !Number.isFinite(f.kcal) || f.kcal <= 0) continue;
    const day = logs.get(f.date) ?? { meals: new Set<string>(), kcal: 0 };
    day.meals.add(f.meal);
    day.kcal += f.kcal;
    logs.set(f.date, day);
  }
  return [...logs]
    .filter(([, d]) => d.meals.size >= 2)
    .map(([date, d]) => ({ date, kcal: d.kcal }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const hundredths = (v: number) => Math.round(v * 100) / 100;

function energyEstimate(
  data: Diary,
  date: string,
  latest: Weight | undefined,
  today: string,
) {
  const tdee = Number(data.profile.tdee);
  const base = latest?.kg ?? Number(data.profile.weight);
  if (
    !(base > 0 && base <= 999 && tdee > 0 && Number.isFinite(tdee)) ||
    date > today
  )
    return;
  const days = loggedDays(data, date);
  const start = latest?.date || data.profile.startDate || days[0]?.date;
  if (!start || start > date) return;
  let change = 0;
  const path: Weight[] = [{ date: start, kg: base }];
  for (const d of days) {
    // Weigh-ins are morning anchors. Food on that date affects the next day.
    if (d.date < start) continue;
    change = advance(change, d.kcal - tdee);
    const kg = hundredths(base + change);
    if (!(kg > 0 && kg <= 999)) return;
    path.push({ date: shift(d.date, 1), kg });
  }
  const from = shift(date, -7);
  // A correction resets accumulated change. Prior meals can still inform the
  // forward scenario, never the measured weight or the new running balance.
  const recent = days.filter(
    (d) => d.date >= from && (latest || d.date >= start),
  );
  if (path.length === 1 && !recent.length) return;
  const current = path.at(-1)!.kg;
  const average = recent.length
    ? recent.reduce((sum, d) => sum + d.kcal, 0) / recent.length
    : undefined;
  const kg =
    average == null
      ? undefined
      : round(base + advance(change, average - tdee, 7));
  const forecast =
    kg > 0 && kg <= 999
      ? { current, kg, delta: round(kg - current), date: shift(date, 7) }
      : undefined;
  return {
    base,
    start,
    tdee,
    days: path.length - 1,
    current,
    path,
    average,
    recent: recent.length,
    forecast,
  };
}

export function weightOutlook(data: Diary, date: string, today = iso()) {
  const trend = weightTrend(data.weights, date);
  const energy = energyEstimate(data, date, trend.latest, today);
  const forecast = energy ? energy.forecast : trend.forecast;
  const current = trend.measured ?? energy?.current ?? forecast?.current;
  return { ...trend, energy, current, forecast };
}
