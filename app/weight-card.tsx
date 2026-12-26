import {
  BookOpen,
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

const sign = (v: number) =>
  (Math.round(v) > 0 ? "+" : "") + n(Math.round(v) || 0);
const calibrationLabel = {
  waiting: "Menunggu tren timbang",
  inconsistent: "Tren belum konsisten",
  sparse: "Data makan masih terbatas",
  aligned: "Sesuai tren timbang",
  adjusted: "Kalibrasi aktif",
  stale: "Patokan kembali ke TDEE",
};

export function WeightCard({
  data,
  date,
  log,
  glossary,
  points,
  from,
  initial,
  children,
}: {
  data: Diary;
  date: string;
  log: () => void;
  glossary: () => void;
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
  const balance =
    energy?.average == null
      ? 0
      : Math.round(energy.expenditure) - Math.round(energy.average);
  const calibrated = ["aligned", "adjusted"].includes(
    energy?.calibration.status,
  );
  const support =
    !energy || energy.recent < 4
      ? "Terbatas"
      : energy.recent >= 6 &&
          calibrated &&
          latest &&
          daysBetween(latest.date, date) <= 7
        ? "Kuat"
        : "Sedang";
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
          {measured ? "Koreksi" : "Catat berat"}
        </button>
      </div>
      <div className="weightValues">
        <div>
          <small>
            {measured
              ? "Hasil timbang"
              : current
                ? "Estimasi"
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
            <small>Proyeksi 7 hari</small>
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
              {kilos(energy.base)} pada {shortDate(energy.start)}.
            </small>
          )}
          {forecast ? (
            <>
              <div className="weightBalance">
                <div>
                  <span>Rata-rata asupan</span>
                  <b>{n(energy.average)} kkal/hari</b>
                </div>
                <div>
                  <span>Estimasi pengeluaran</span>
                  <b>{n(energy.expenditure)} kkal/hari</b>
                </div>
                <div>
                  <span>
                    {balance > 0
                      ? "Defisit"
                      : balance < 0
                        ? "Surplus"
                        : "Seimbang"}
                  </span>
                  <b>{n(Math.abs(balance))} kkal/hari</b>
                </div>
              </div>
              <div className="supportLine" data-level={support}>
                <i aria-hidden="true" /> Dukungan data {support.toLowerCase()}
              </div>
              <small>
                {energy.recent} dari 7 hari dihitung ·{" "}
                {latest
                  ? "Timbang terakhir " + shortDate(latest.date)
                  : "Belum ada hasil timbang"}
              </small>
              <small>
                {calibrationLabel[energy.calibration.status]}
                {energy.calibration.offset !== 0 &&
                  " · " + sign(energy.calibration.offset) + " kkal/hari"}
              </small>
            </>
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
        {energy && (
          <>
            {forecast && (
              <>
                <h3>Dasar proyeksi per hari</h3>
                <div className="weightBalance">
                  <div>
                    <span>TDEE dasar</span>
                    <b>{n(energy.tdee)} kkal</b>
                  </div>
                  <div>
                    <span>Selisih aktivitas</span>
                    <b>{sign(energy.activity)} kkal</b>
                  </div>
                  <div>
                    <span>Kalibrasi timbang</span>
                    <b>{sign(energy.calibration.offset)} kkal</b>
                  </div>
                </div>
                <p>
                  Proyeksi mengandaikan pola 7 hari terakhir berlanjut. Dari{" "}
                  {energy.recent} hari yang dihitung, {energy.activityDays} hari
                  punya pembanding aktivitas.
                </p>
              </>
            )}
            <h3>Aktivitas · {shortDate(date)}</h3>
            <p>
              {energy.selectedActive == null
                ? "Belum ada data aktivitas. Pengeluaran mengikuti patokan harian."
                : energy.selectedActivity == null
                  ? "Tercatat " +
                    n(energy.selectedActive) +
                    " kkal aktif. Penyesuaian mulai berlaku setelah ada 5 hari pembanding dalam 14 hari sebelumnya."
                  : n(energy.selectedActive) +
                    " kkal aktif memberi penyesuaian " +
                    sign(energy.selectedActivity) +
                    " kkal. Estimasi pengeluaran sementara " +
                    n(
                      energy.tdee +
                        energy.calibration.offset +
                        energy.selectedActivity,
                    ) +
                    " kkal."}
            </p>
            <p>
              Aktivitas rutin sudah masuk TDEE. Porsi hanya memakai sebagian
              selisih dari kebiasaanmu. Hari tanpa data aktivitas dianggap
              netral.
            </p>
          </>
        )}
        <h3>Kalibrasi otomatis</h3>
        <p>
          Hasil timbang langsung menjadi patokan baru. Untuk menyesuaikan
          pengeluaran, Porsi perlu empat hasil timbang berjarak 7–14 hari dengan
          pola selisih yang konsisten dan catatan makan yang cukup. Target
          harian tetap mengikuti profil.
        </p>
        <p>
          Berat awal berasal dari profil. Asupan dan aktivitas memengaruhi
          estimasi besok. Hari dengan kurang dari dua kategori makan dilewati.
          Catatan yang kurang lengkap atau perubahan cairan tubuh bisa membuat
          hasil timbang berbeda.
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
      <button type="button" className="link glossaryLink" onClick={glossary}>
        <BookOpen size={15} />
        Glosarium
      </button>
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
