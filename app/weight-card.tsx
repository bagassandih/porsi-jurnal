import {
  ChevronDown,
  Scale,
  TrendingDown,
  TrendingUp,
  MoveRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { dailyPlan } from "./plan";
import { Diary, Weight } from "./data";
import { fmt, n, ratio } from "./metrics";
import { daysBetween, kilos, weightOutlook } from "./weight";

const shortDate = (date: string) =>
  fmt(date, { day: "numeric", month: "short" });

function Chart({
  points,
  estimates,
  projection,
}: {
  points: Weight[];
  estimates: Weight[];
  projection?: Weight;
}) {
  const series = [...points, ...estimates];
  if (!series.length) return null;
  const start = series[0],
    last = series.at(-1)!,
    end = projection ?? last;
  if (end.date <= start.date) return null;
  const values = [...series.map((w) => w.kg), end.kg];
  const low = Math.min(...values),
    span = Math.max(...values) - low;
  const x = (w: Weight) =>
    8 +
    (324 * daysBetween(start.date, w.date)) /
      (daysBetween(start.date, end.date) || 1);
  const y = (w: Weight) => (span ? 82 - (68 * (w.kg - low)) / span : 48);
  return (
    <figure className="weightPlot">
      <svg
        viewBox="0 0 340 96"
        className="weightChart"
        role="img"
        aria-label="Riwayat berat badan dan tren"
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
          points={points.map((w) => [x(w), y(w)].join(",")).join(" ")}
        />
        {estimates.length > 0 && (
          <>
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray="2 4"
              strokeLinecap="round"
              points={estimates.map((w) => [x(w), y(w)].join(",")).join(" ")}
            />
            <circle
              r="4"
              cx={x(last)}
              cy={y(last)}
              stroke="currentColor"
              strokeWidth="2"
              fill="var(--paper)"
            >
              <title>
                Estimasi {fmt(last.date)} · {kilos(last.kg)}
              </title>
            </circle>
          </>
        )}
        {projection && (
          <>
            <line
              x1={x(last)}
              y1={y(last)}
              x2={x(end)}
              y2={y(end)}
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray="6 5"
            />
            <circle
              r="5"
              cx={x(end)}
              cy={y(end)}
              fill="var(--paper)"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <title>
                Perkiraan {fmt(end.date)} · {kilos(end.kg)}
              </title>
            </circle>
          </>
        )}
        {points.map((w) => (
          <circle key={w.date} r="4" cx={x(w)} cy={y(w)} fill="currentColor">
            <title>
              {fmt(w.date)} · {kilos(w.kg)}
            </title>
          </circle>
        ))}
      </svg>
      <figcaption className="between">
        <small>
          {shortDate(start.date)} · {kilos(start.kg)}
        </small>
        <small>
          {(projection || estimates.length > 0) && "Est. "}
          {shortDate(end.date)} · {kilos(end.kg)}
        </small>
      </figcaption>
    </figure>
  );
}

export function WeightCard({
  data,
  date,
  log,
  points,
  from,
  initial,
  children,
}: {
  data: Diary;
  date: string;
  log: () => void;
  points?: Weight[];
  from?: string;
  initial?: number;
  children?: ReactNode;
}) {
  const { latest, measured, current, forecast, count, energy } = weightOutlook(
    data,
    date,
  );
  const kg = current ?? latest?.kg ?? Number(data.profile.weight);
  const estimates =
    energy?.days && points
      ? energy.path.filter((w) => !from || w.date >= from)
      : [];
  const difference = energy
    ? Math.round((energy.current - energy.base) * 100) / 100
    : 0;
  const goal = Number(data.profile.goal);
  const Icon =
    forecast?.delta > 0
      ? TrendingUp
      : forecast?.delta < 0
        ? TrendingDown
        : MoveRight;
  return (
    <section className="card pad weightCard">
      <div className="between">
        <h2>Berat badan</h2>
        <button className="small" onClick={log}>
          <Scale size={16} />
          {measured ? "Koreksi" : "Catat"}
        </button>
      </div>
      <div className="weightValues">
        <div>
          <small>
            {measured
              ? "Hasil timbang"
              : current
                ? "Perkiraan"
                : latest
                  ? "Timbang terakhir"
                  : "Berat profil"}
          </small>
          <strong>{kg ? kilos(kg) : "—"}</strong>
          <small>
            {current
              ? shortDate(date)
              : latest
                ? fmt(latest.date)
                : "Titik awal"}
          </small>
        </div>
        {forecast ? (
          <div>
            <small>Perkiraan 7 hari lagi</small>
            <strong>{kilos(forecast.kg)}</strong>
            <small>{shortDate(forecast.date)}</small>
          </div>
        ) : (
          goal > 0 && (
            <div>
              <small>Target</small>
              <strong>{kilos(goal)}</strong>
            </div>
          )
        )}
      </div>
      {forecast && (
        <div className="weightDirection">
          <Icon size={19} aria-hidden="true" />
          {forecast.delta
            ? (forecast.delta > 0 ? "Naik " : "Turun ") +
              kilos(Math.abs(forecast.delta))
            : "Stabil"}{" "}
          dalam 7 hari ke depan
        </div>
      )}
      {energy ? (
        <>
          {energy.days > 0 && (
            <small>
              {difference === 0
                ? "Tetap"
                : (difference > 0 ? "Naik " : "Turun ") +
                  kilos(Math.abs(difference))}{" "}
              dari {latest ? "hasil timbang" : "berat profil"}{" "}
              {kilos(energy.base)} pada {shortDate(energy.start)} ·{" "}
              {energy.days} hari dihitung.
            </small>
          )}
          {forecast ? (
            <small>
              Proyeksi memakai rata-rata {n(energy.average)} kkal/hari dari{" "}
              {energy.recent} hari tercatat dan TDEE {n(energy.tdee)} kkal/hari.
            </small>
          ) : (
            <small>
              Belum ada cukup catatan makan dalam 7 hari terakhir untuk proyeksi
              baru.
            </small>
          )}
        </>
      ) : forecast ? (
        <small>Berdasarkan tren dari {count} hasil timbang.</small>
      ) : (
        <small>
          {!kg ||
          !(dailyPlan(data, date)?.tdee || Number(data.profile.tdee) > 0)
            ? "Lengkapi berat dan TDEE di Profil → Data pribadi untuk estimasi otomatis."
            : "Catat makan di minimal dua kategori dalam sehari. Estimasi diperbarui keesokan harinya."}
        </small>
      )}
      {points && (
        <Chart points={points} estimates={estimates} projection={forecast} />
      )}
      {forecast && goal > 0 && <small>Target {kilos(goal)}</small>}
      <details className="weightHelp">
        <summary>
          Cara menghitung <ChevronDown size={16} />
        </summary>
        <p>
          Berat profil menjadi patokan pada tanggal mulai target atau hari
          pertama yang bisa dihitung. Hasil timbang menggantikan estimasi di
          tanggal itu dan menjadi patokan baru. Makanan hari itu memengaruhi
          estimasi keesokan harinya.
        </p>
        <p>
          Porsi membandingkan asupan dengan kebutuhan energi harian (TDEE) di
          Profil. Aktivitas rutin sudah termasuk dalam TDEE. Hari kosong dan
          hari dengan satu kategori makan dilewati.
        </p>
        <p>
          Proyeksi memakai rata-rata asupan dari hari yang memenuhi syarat dalam
          7 hari sebelumnya. Catatan makan yang belum lengkap dan perubahan
          cairan tubuh bisa membuat angka timbangan berbeda.
        </p>
        {!energy && (
          <p>
            Jika data kalori belum cukup, Porsi bisa memakai tren hasil timbang
            dari 28 hari terakhir, dengan jarak minimal 7 hari antarhasil yang
            dibandingkan.
          </p>
        )}
        {points && (
          <p>
            Garis utuh menunjukkan hasil timbang. Titik-titik menunjukkan
            estimasi harian, sedangkan garis putus-putus menunjukkan proyeksi.
          </p>
        )}
      </details>
      {Boolean(initial && goal && kg && initial !== goal) && (
        <>
          <div className="meter">
            <i
              style={{ width: ratio(kg - initial, goal - initial) * 100 + "%" }}
            />
          </div>
          <small>
            Awal {kilos(initial)} ·{" "}
            {current && !measured ? "Estimasi perubahan" : "Perubahan"}{" "}
            {kilos(kg - initial)}
          </small>
        </>
      )}
      {children}
    </section>
  );
}
