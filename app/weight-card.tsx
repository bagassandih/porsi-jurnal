import {
  ChevronDown,
  Scale,
  TrendingDown,
  TrendingUp,
  MoveRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { Diary, Weight } from "./data";
import { fmt, n } from "./metrics";
import { daysBetween, intakeSignal, kilos, weightTrend } from "./weight";

const shortDate = (date: string) =>
  fmt(date, { day: "numeric", month: "short" });

function Chart({
  points,
  projection,
}: {
  points: Weight[];
  projection?: Weight;
}) {
  if (!points.length || (!projection && points.length < 2)) return null;
  const start = points[0],
    last = points.at(-1)!,
    end = projection ?? last;
  const values = [...points.map((w) => w.kg), end.kg];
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
          {projection && "Perkiraan · "}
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
  children,
}: {
  data: Diary;
  date: string;
  log: () => void;
  points?: Weight[];
  children?: ReactNode;
}) {
  const { latest, measured, forecast, count, nextWeighIn } = weightTrend(
    data.weights,
    date,
  );
  const signal = !forecast ? intakeSignal(data, date) : undefined;
  const kg =
    measured ?? forecast?.current ?? latest?.kg ?? Number(data.profile.weight);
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
              : forecast
                ? "Perkiraan"
                : latest
                  ? "Timbang terakhir"
                  : "Berat profil"}
          </small>
          <strong>{kg ? kilos(kg) : "—"}</strong>
          <small>
            {measured || forecast
              ? shortDate(date)
              : latest
                ? fmt(latest.date)
                : "Belum ditimbang"}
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
      {forecast ? (
        <>
          <div className="weightDirection">
            <Icon size={19} aria-hidden="true" />
            {forecast.delta
              ? (forecast.delta > 0 ? "Naik " : "Turun ") +
                kilos(Math.abs(forecast.delta))
              : "Stabil"}{" "}
            dalam 7 hari
          </div>
          <small>
            Berdasarkan tren dari {count} hasil timbang.
            {!measured &&
              latest &&
              " Terakhir " +
                kilos(latest.kg) +
                " pada " +
                shortDate(latest.date) +
                "."}
          </small>
        </>
      ) : (
        <>
          {signal && (
            <p>
              Kalau catatan makan lengkap dan pola ini berlanjut, beratmu{" "}
              <b>cenderung {signal.direction}</b>. Rata-rata {n(signal.average)}{" "}
              kkal/hari dari {signal.count} hari tercatat, dengan TDEE{" "}
              {n(signal.tdee)} kkal/hari.
            </p>
          )}
          <small>
            {nextWeighIn && nextWeighIn > date
              ? "Timbang lagi mulai " +
                fmt(nextWeighIn) +
                " untuk melihat perkiraan dalam kg."
              : latest && daysBetween(latest.date, date) >= 7
                ? "Perbarui hasil timbang untuk mengecek tren."
                : latest
                  ? "Cek kembali hasil timbang sebelum melihat tren."
                  : "Catat dua hasil timbang dengan jarak minimal 7 hari dalam 28 hari terakhir untuk melihat perkiraan dalam kg."}
          </small>
        </>
      )}
      {points && <Chart points={points} projection={forecast} />}
      {forecast && goal > 0 && <small>Target {kilos(goal)}</small>}
      <details className="weightHelp">
        <summary>
          Cara menghitung <ChevronDown size={16} />
        </summary>
        <p>
          Hasil timbang menggantikan perkiraan pada tanggal yang sama. Porsi
          memperbarui proyeksi dari hasil timbang terbaru dalam 7 hari terakhir.
        </p>
        <p>
          Porsi mengambil nilai tengah laju perubahan dari pasangan hasil
          timbang yang berjarak minimal 7 hari dalam 28 hari terakhir. Perkiraan
          bisa berbeda dari hasil timbangan.
        </p>
        {!forecast && (
          <p>
            Jika riwayat timbang belum cukup, Porsi membandingkan asupan dengan
            perkiraan kebutuhan energi harian (TDEE) di Profil. Dari 7 hari
            sebelumnya, perlu minimal 3 hari dengan dua kategori makan atau
            lebih. Selisih hingga 5% dianggap stabil. Catatan yang belum lengkap
            bisa membuat perkiraan meleset.
          </p>
        )}
      </details>
      {children}
    </section>
  );
}
