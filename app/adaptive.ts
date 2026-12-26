import { shift, type Diary, type Weight, type Workout } from "./data";
import { activityTotals } from "./energy";
import { advance, dailyPlan } from "./plan";

// Product heuristics for a projection, never an adjustment to the food budget.
const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));
const mean = (numbers: number[]) =>
  numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

export function activityHistory(data: Diary, before: string) {
  const walks = new Map(
    (data.walking ?? [])
      .filter((w) => w.date < before && w.burned != null)
      .map((w) => [w.date, w]),
  );
  const sessions = new Map<string, Workout[]>();
  for (const w of data.workouts ?? []) {
    if (w.date >= before) continue;
    const rows = sessions.get(w.date) ?? [];
    rows.push(w);
    sessions.set(w.date, rows);
  }
  const history = new Map<string, number>();
  for (const date of new Set([...walks.keys(), ...sessions.keys()])) {
    const { active } = activityTotals(
      sessions.get(date) ?? [],
      walks.get(date),
    );
    if (Number.isFinite(active) && active >= 0) history.set(date, active);
  }
  return history;
}

export function activityDelta(
  history: Map<string, number>,
  date: string,
  tdee: number,
) {
  const active = history.get(date);
  if (active == null) return;
  const prior: number[] = [];
  for (let i = 1; i <= 14; i++) {
    const value = history.get(shift(date, -i));
    if (value != null) prior.push(value);
  }
  if (prior.length < 5) return;
  return Math.round(
    clamp((active - mean(prior)) / 2, Math.min(250, tdee * 0.1)),
  );
}

type Day = { date: string; kcal: number; adjustment?: number };
export type Calibration = {
  status: "waiting" | "sparse" | "inconsistent" | "aligned" | "adjusted";
  offset: number;
};

// Compare three non-overlapping spans, never estimates against other estimates.
// A single unusual weigh-in cannot move all three residuals the same way.
export function calibrate(
  data: Diary,
  days: Day[],
  latest: Weight | undefined,
  tdee: number,
): Calibration {
  const waiting = { status: "waiting", offset: 0 } as const;
  if (!latest) return waiting;
  const from = shift(latest.date, -42);
  const candidates = data.weights
    .filter(
      (w) =>
        w.date >= from &&
        w.date < latest.date &&
        Number.isFinite(w.kg) &&
        w.kg > 0,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  let end = latest;
  const residuals: number[] = [];
  for (const start of candidates) {
    const length = (Date.parse(end.date) - Date.parse(start.date)) / 86400000;
    if (length < 7) continue;
    if (length > 14) return waiting;
    const interval = days.filter(
      (d) => d.date >= start.date && d.date < end.date,
    );
    if (interval.length < length * 0.8) return { status: "sparse", offset: 0 };
    const base = dailyPlan(data, start.date)?.tdee ?? Number(data.profile.tdee);
    if (!(base > 0 && Number.isFinite(base))) return waiting;
    // Invert the same linear model used for the forward scenario.
    const balance = mean(
      interval.map((d) => d.kcal - base - (d.adjustment ?? 0)),
    );
    const implied = (end.kg - start.kg) / advance(0, 1, length);
    residuals.push(balance - implied);
    end = start;
    if (residuals.length === 3) break;
  }
  if (residuals.length < 3) return waiting;
  if (residuals.every((v) => Math.abs(v) < 50))
    return { status: "aligned", offset: 0 };
  if (!(residuals.every((v) => v >= 50) || residuals.every((v) => v <= -50)))
    return { status: "inconsistent", offset: 0 };
  const median = residuals.sort((a, b) => a - b)[1];
  return {
    status: "adjusted",
    offset: Math.round(clamp(median / 4, Math.min(150, tdee * 0.1))),
  };
}
