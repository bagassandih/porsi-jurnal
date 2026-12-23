import { useState } from "react";
import {
  Award,
  CalendarDays,
  Flame,
  Droplets,
  ChevronRight,
  Scale,
} from "lucide-react";
import { Diary, iso, round, shift } from "./data";
import {
  group,
  weekSummary,
  streak,
  n,
  fmt,
  tints,
  colors,
  level,
  budget,
  sum,
  keys,
  names,
  ratio,
} from "./metrics";
export function Stats({
  data,
  date,
  visit,
  log,
  coach,
}: {
  data: Diary;
  date: string;
  visit: (date: string) => void;
  log: () => void;
  coach?: () => void;
}) {
  const [range, select] = useState(7),
    [metric, show] = useState("Kalori"),
    [cursor, focus] = useState("");
  const week = weekSummary(data, date);
  const all = group(data),
    weights = [...data.weights]
      .filter((w) => w.date <= date)
      .sort((a, b) => a.date.localeCompare(b.date));
  const first = [
    ...all.keys(),
    ...weights.map((x) => x.date),
    ...(data.hydration || []).map((w) => w.date),
    date,
  ].sort()[0];
  const length =
    range ||
    Math.max(
      1,
      Math.round((Date.parse(date) - Date.parse(first)) / 86400000) + 1,
    );
  const from = shift(date, 1 - length),
    period = Array.from({ length: Math.min(length, 366) }, (_, i) =>
      shift(date, i + 1 - Math.min(length, 366)),
    );
  const start = shift(from, -length);
  const history = data.foods.filter((f) => f.date >= from && f.date <= date);
  const logged = new Set(history.map((f) => f.date)).size;
  const water = new Map<string, number>();
  for (const w of data.hydration || [])
    water.set(w.date, (water.get(w.date) || 0) + w.ml);
  const series =
    metric === "Kalori"
      ? new Map([...all].map(([d, arr]) => [d, sum(arr, "kcal")]))
      : water;
  const unit = metric === "Kalori" ? "kkal" : "ml";
  const dailyCount = [...series.keys()].filter(
    (d) => d >= from && d <= date,
  ).length;
  const avg = (a: string, b: string) => {
    const days = [...series.keys()].filter((x) => x >= a && x <= b);
    return days.length
      ? Math.round(
          days.reduce((v, d) => v + (series.get(d) || 0), 0) / days.length,
        )
      : 0;
  };
  const average = avg(from, date),
    previous = avg(start, shift(from, -1));

  const points = period.map((d) => ({
    d,
    v: metric === "Kalori" ? sum(all.get(d) || [], "kcal") : water.get(d) || 0,
    target:
      metric === "Kalori"
        ? budget(data, d)
        : Number(data.profile.water) || 2000,
  }));
  const peak = Math.max(...points.map((x) => Math.max(x.v, x.target))),
    chosen = points.find((x) => x.d === cursor) || points.at(-1)!;
  const macros = keys.map((k, i) => sum(history, k) * [4, 4, 9][i]),
    total = macros.reduce((a, b) => a + b, 0) || 1;
  const share = macros.map((x) => (x * 100) / total);
  const ws = weights.filter((x) => x.date >= from),
    min = Math.min(...ws.map((x) => x.kg)),
    max = Math.max(...ws.map((x) => x.kg));
  const p = data.profile,
    now = weights.at(-1)?.kg || Number(p.weight),
    goal = Number(p.goal),
    initial = Number(p.startWeight) || weights[0]?.kg || Number(p.weight);
  const monthStart = date.slice(0, 8) + "01";
  const calendar = Array.from(
    { length: new Date(+date.slice(0, 4), +date.slice(5, 7), 0).getDate() },
    (_, i) => shift(monthStart, i),
  );
  const streakCount = streak(all),
    hydrated = [...water.values()].filter(
      (x) => x >= (Number(p.water) || 2000),
    ).length;
  return (
    <>
      <div className="seg filters">
        {[7, 14, 30, 90, 0].map((x) => (
          <button
            aria-pressed={range === x}
            key={x}
            onClick={() => {
              select(x);
              focus("");
            }}
          >
            {x ? x + " hari" : "Semua"}
          </button>
        ))}
      </div>
      <div className="grid">
        <div className="stack">
          {range === 7 && (
            <section className="card pad ledger">
              <div className="between">
                <h2>Rekap 7 hari</h2>
                <b>{week.days}/7 hari</b>
              </div>
              <small>
                {fmt(from)} – {fmt(date)}
              </small>
              <p>
                {week.days
                  ? "Rata-rata " +
                    n(week.avgKcal!) +
                    " kkal dan " +
                    week.avgProtein +
                    " g protein per hari dengan catatan makan."
                  : "Belum ada catatan makan."}
              </p>
              <div className="between">
                <small>Olahraga</small>
                <b>
                  {week.sessions} sesi · {week.minutes} menit
                </b>
              </div>
              <div className="between">
                <small>Perubahan berat</small>
                <b>
                  {week.weightChangeKg == null
                    ? "Perlu 2 catatan"
                    : (week.weightChangeKg > 0 ? "+" : "") +
                      week.weightChangeKg +
                      " kg"}
                </b>
              </div>
              <p>
                {week.days < 7
                  ? "Catat hari yang terlewat agar rata-rata lebih mewakili minggu ini."
                  : week.avgProtein! < (Number(p.p) || 100)
                    ? "Cek porsi dan sumber protein di menu yang sering kamu catat."
                    : "Catatan makan lengkap selama 7 hari. Bandingkan pola ini dengan pekan lalu."}
              </p>
              {coach && (
                <button className="link" onClick={coach}>
                  Bahas di AI Coach <ChevronRight size={15} />
                </button>
              )}
            </section>
          )}
          <section className="card pad">
            <div className="between">
              <h2>Tren harian</h2>
              <select
                className="mini"
                value={metric}
                onChange={(e) => show(e.target.value)}
              >
                <option>Kalori</option>
                <option>Hidrasi</option>
              </select>
            </div>
            <p>
              {fmt(from)} – {fmt(date)} · {dailyCount} hari tercatat
            </p>
            <h1>
              {n(average)} <small>{unit} / hari tercatat</small>
            </h1>
            <p>
              {previous && dailyCount
                ? (average >= previous ? "+" : "") +
                  n(average - previous) +
                  " " +
                  unit +
                  " dari rata-rata periode sebelumnya"
                : "Belum cukup data untuk perbandingan."}
            </p>
            <div className="bars">
              {points.map(({ d, v, target }) => (
                <button
                  aria-label={fmt(d) + " " + v}
                  key={d}
                  onClick={() => focus(d)}
                  style={{ opacity: chosen.d === d ? 1 : 0.65 }}
                  title={fmt(d) + " · " + v}
                >
                  <i
                    style={{
                      height: Math.max(2, (v / peak) * 152),
                      background:
                        metric === "Kalori"
                          ? colors[level(v, target, all.has(d))]
                          : "#56b5e9",
                    }}
                  />
                  {length <= 14 && <small>{+d.slice(-2)}</small>}
                </button>
              ))}
            </div>
            {length > 366 && (
              <small>Grafik menampilkan 366 hari terakhir.</small>
            )}
            <button className="detail" onClick={() => visit(chosen.d)}>
              {fmt(chosen.d)} · {n(chosen.v)}{" "}
              {metric === "Kalori" ? "kkal" : "ml"}
              <ChevronRight size={16} />
            </button>
          </section>
          <section className="card pad">
            <div className="between">
              <h2>Berat badan</h2>
              <button className="small" onClick={log}>
                <Scale size={16} />
                Catat
              </button>
            </div>
            <p>
              {now ? now + " kg" : "Belum ada data"} · Target {goal || "—"} kg
            </p>
            {ws.length > 1 && (
              <svg viewBox="0 0 340 96" className="weightChart">
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  points={ws
                    .map((x, i) =>
                      [
                        8 + (324 * i) / (ws.length - 1),
                        83 - (68 * (x.kg - min)) / (max - min || 1),
                      ].join(","),
                    )
                    .join(" ")}
                />
                {ws.map((x, i) => (
                  <circle
                    key={x.date}
                    r="4"
                    cx={8 + (324 * i) / (ws.length - 1)}
                    cy={83 - (68 * (x.kg - min)) / (max - min || 1)}
                    fill="currentColor"
                  >
                    <title>
                      {fmt(x.date)} · {x.kg} kg
                    </title>
                  </circle>
                ))}
              </svg>
            )}
            {Boolean(initial && goal && now && initial !== goal) && (
              <>
                <div className="meter">
                  <i
                    style={{
                      width: ratio(now - initial, goal - initial) * 100 + "%",
                    }}
                  />
                </div>
                <small>
                  {initial} kg awal · {round(now - initial)} kg perubahan
                </small>
              </>
            )}
            <details>
              <summary>Riwayat timbang · {ws.length}</summary>
              {ws.reverse().map((w) => (
                <button
                  className="detail"
                  key={w.date}
                  onClick={() => visit(w.date)}
                >
                  {fmt(w.date)} · {w.kg} kg <ChevronRight />
                </button>
              ))}
            </details>
          </section>
        </div>
        <div className="stack">
          <section className="card pad">
            <h2>Komposisi makro</h2>
            <div
              className="pie"
              style={{
                background:
                  history.length && macros.some(Boolean)
                    ? "conic-gradient(" +
                      tints[0] +
                      " 0 " +
                      share[0] +
                      "%," +
                      tints[1] +
                      " 0 " +
                      (share[0] + share[1]) +
                      "%," +
                      tints[2] +
                      " 0)"
                    : "var(--line)",
              }}
            >
              <b>{logged} hari</b>
            </div>
            {keys.map((k, i) => (
              <p className="between" key={k}>
                <span>
                  <i className="dot" style={{ background: tints[i] }} />
                  {names[i]}
                </span>
                <b>
                  {sum(history, k)} g · {Math.round(share[i])}%
                </b>
              </p>
            ))}
            <small>Perkiraan porsi energi dari tiap makro.</small>
          </section>
          <section className="card pad">
            <h2>Konsistensi</h2>
            <p>
              {fmt(date, { month: "long", year: "numeric" })} · Pilih tanggal
              untuk membuka jurnal.
            </p>
            <div className="heat">
              {["S", "S", "R", "K", "J", "S", "M"].map((x, i) => (
                <small key={i}>{x}</small>
              ))}
              {calendar.map((d, i) => (
                <button
                  key={d}
                  title={fmt(d)}
                  aria-label={fmt(d)}
                  onClick={() => visit(d)}
                  style={{
                    gridColumn:
                      i === 0
                        ? ((new Date(d + "T12:00").getDay() + 6) % 7) + 1
                        : undefined,
                    background: all.has(d) ? "var(--accent)" : "var(--line)",
                    color: all.has(d) ? "var(--paper)" : "var(--ink)",
                    opacity: all.has(d)
                      ? 0.65 + 0.35 * ratio(all.get(d)!.length, 4)
                      : 1,
                  }}
                >
                  {+d.slice(-2)}
                </button>
              ))}
            </div>
          </section>
          <section className="card pad">
            <h2>Pencapaian</h2>
            <p className="line">
              <Flame /> {streakCount} hari berturut-turut
            </p>
            <p className="line">
              <CalendarDays /> {all.size} hari tercatat sejak mulai
            </p>
            <p className="line">
              <Droplets /> {hydrated} hari target cairan tercapai
            </p>
            <p className="line">
              <Award />{" "}
              {
                [...all.keys()].filter(
                  (d) => d >= shift(iso(), -6) && d <= iso(),
                ).length
              }{" "}
              dari 7 hari terakhir
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
