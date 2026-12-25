import { useState } from "react";
import {
  Copy,
  Pencil,
  Plus,
  ChevronRight,
  Footprints,
  Activity,
} from "lucide-react";
import { Diary, Workout, Estimate, round } from "./data";
import {
  mass,
  estimate,
  sports,
  energy,
  included,
  speeds,
  canOverlap,
  activityTotals,
} from "./energy";
import { n, fmt, sum } from "./metrics";
import type { Open } from "./journal";
type Props = { data: Diary; date: string; save: (d: Diary) => void };
const modes = { auto: "Estimasi", manual: "Manual", watch: "Smartwatch" };
export const nowTime = () => new Date().toTimeString().slice(0, 5);
function Calories({
  value,
  change,
  kcal,
  kg,
  walking = false,
}: {
  value: Estimate;
  change: (v: Estimate) => void;
  kcal?: number;
  kg: number;
  walking?: boolean;
}) {
  const auto = value.mode === "auto";
  return (
    <>
      <label>
        {walking ? "Tempo jalan" : "Intensitas"}
        <select
          value={value.intensity ?? 1}
          onChange={(e) => change({ intensity: +e.target.value })}
        >
          {["Ringan", "Sedang", "Tinggi"].map((label, i) => (
            <option key={i} value={i}>
              {label}
              {walking ? " · " + speeds[i] + " km/jam" : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="energyResult">
        <small>Estimasi kalori aktif {kg > 0 ? "· " + kg + " kg" : ""}</small>
        <strong>{kcal == null ? "—" : n(kcal) + " kkal"}</strong>
        <small>
          {!kg
            ? "Isi berat di Profil atau masukkan kalori sendiri."
            : kcal == null
              ? "Pilih jenis olahraga di atas atau masukkan kalori sendiri."
              : "Perkiraan di luar energi istirahat. Hasil bisa berbeda dari jam tangan."}
        </small>
      </div>
      <div className="chips">
        {(Object.keys(modes) as (keyof typeof modes)[]).map((m) => (
          <button
            type="button"
            key={m}
            aria-pressed={value.mode === m}
            onClick={() =>
              change({
                mode: m,
                ...(auto && m !== "auto" ? { burned: kcal } : {}),
              })
            }
          >
            {modes[m]}
          </button>
        ))}
      </div>
      {!auto && (
        <label>
          {walking ? "Kalori langkah" : "Kalori aktif"}{" "}
          {value.mode === "watch" ? "dari jam (ketik manual)" : "(kkal)"}
          <input
            type="number"
            required
            min={0}
            step="any"
            value={value.burned ?? ""}
            onChange={(e) =>
              change({
                burned: e.target.value === "" ? undefined : +e.target.value,
              })
            }
          />
        </label>
      )}
    </>
  );
}
export function Steps({ data, date, save }: Props) {
  const { walk, workouts } = energy(data, date),
    eligible = workouts.filter(canOverlap),
    kg = mass(data, date);
  const [count, set] = useState(String(walk?.count ?? "")),
    [stride, length] = useState(
      String(
        walk?.stride || Math.round(Number(data.profile.height) * 0.414) || "",
      ),
    ),
    [v, edit] = useState<Estimate>({ intensity: 1, mode: "auto", ...walk }),
    [covered, mark] = useState(() =>
      eligible.filter((w) => w.overlap !== false).map((w) => w.id),
    );
  const distance = (+count * +stride) / 100000,
    kcal = stride
      ? estimate(
          "jalan",
          (distance / speeds[v.intensity!]) * 3600,
          kg,
          v.intensity!,
        )
      : undefined;
  const burned = v.mode === "auto" ? kcal : v.burned;
  const draft = {
    date,
    count: +count,
    intensity: v.intensity,
    mode: v.mode,
    burned: +count ? burned : 0,
    ...(stride ? { stride: +stride, distance } : {}),
  };
  const updateSession = (w: Workout) =>
    w.date === date
      ? { ...w, overlap: covered.includes(w.id) && canOverlap(w) }
      : w;
  const { exercise, active } = activityTotals(
    workouts.map(updateSession),
    draft,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (burned == null) return;
        save({
          ...data,
          walking: [
            ...(data.walking || []).filter((x) => x.date !== date),
            draft,
          ],
          workouts: data.workouts?.map(updateSession),
        });
      }}
    >
      <p>{fmt(date)} · Total sehari, menggantikan angka sebelumnya.</p>
      <div className="fields">
        <label>
          Jumlah langkah
          <input
            type="number"
            required
            min="0"
            max="500000"
            value={count}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Panjang langkah (cm)
          <input
            type="number"
            step="any"
            min="1"
            max="250"
            required={v.mode === "auto"}
            value={stride}
            onChange={(e) => length(e.target.value)}
          />
        </label>
      </div>
      <small>
        {stride
          ? distance.toFixed(2) + " km"
          : "Isi panjang langkah untuk estimasi jarak"}{" "}
        · Patokan awal 41,4% dari tinggi. Sesuaikan dengan langkahmu.
      </small>
      <Calories
        walking
        {...{ kg, kcal }}
        value={v}
        change={(patch) => edit({ ...v, ...patch })}
      />
      {v.mode !== "auto" && (
        <small>
          Masukkan kalori dari langkah saja. Olahraga lain dihitung terpisah.
        </small>
      )}
      {eligible.length > 0 && draft.burned > 0 && (
        <>
          <h3 className="sectiontitle">Sudah termasuk dalam langkah?</h3>
          <p>
            Centang sesi jalan atau lari yang sudah tercakup dalam kalori
            langkah agar tidak dihitung dua kali.
          </p>
          {eligible.map((w) => (
            <label key={w.id} className="line">
              <input
                type="checkbox"
                checked={covered.includes(w.id)}
                onChange={(e) =>
                  mark(
                    e.target.checked
                      ? [...covered, w.id]
                      : covered.filter((id) => id !== w.id),
                  )
                }
              />
              {w.activity} · {n(w.burned)} kkal
            </label>
          ))}
        </>
      )}
      {workouts.length > 0 && burned != null && count !== "" && (
        <div className="stepPreview" aria-live="polite">
          <small>
            Langkah {n(draft.burned)} kkal + olahraga terpisah {n(exercise)}{" "}
            kkal
          </small>
          <strong>{n(active)} kkal aktif</strong>
        </div>
      )}
      <button
        className="primary"
        disabled={burned == null && v.mode === "auto"}
      >
        Konfirmasi langkah · {n(+count ? burned || 0 : 0)} kkal
      </button>
      {walk && (
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (confirm("Hapus langkah tanggal ini?"))
              save({
                ...data,
                walking: data.walking?.filter((x) => x.date !== date),
              });
          }}
        >
          Hapus langkah
        </button>
      )}
    </form>
  );
}
export function newWorkout(
  date: string,
  activity = "Jalan kaki",
  minutes = 30,
): Workout {
  return {
    activity,
    seconds: minutes * 60,
    time: nowTime(),
    date,
    intensity: 1,
    mode: "auto",
    burned: 0,
    id: "",
  };
}
export function calculated(w: Workout, data: Diary) {
  return w.mode === "auto"
    ? estimate(w.activity, w.seconds, mass(data, w.date), w.intensity ?? 1)
    : w.burned;
}
export function WorkoutFields({
  w,
  data,
  edit,
}: {
  w: Workout;
  data: Diary;
  edit: (w: Workout) => void;
}) {
  const patch = (v: Partial<Workout>) => edit({ ...w, ...v }),
    kg = mass(data, w.date);
  const kcal = estimate(w.activity, w.seconds, kg, w.intensity ?? 1);
  const overlap = workoutOverlap(w, data);
  return (
    <>
      <div className="chips">
        {sports.map(([name]) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === w.activity}
            onClick={() => patch({ activity: name, overlap: undefined })}
          >
            {name}
          </button>
        ))}
      </div>
      <label>
        Jenis olahraga
        <input
          required
          pattern=".*\S.*"
          maxLength={80}
          placeholder="Atau ketik sendiri"
          value={w.activity}
          onChange={(e) =>
            patch({ activity: e.target.value, overlap: undefined })
          }
        />
      </label>
      <div className="fields">
        <label>
          Durasi (menit)
          <input
            type="number"
            required
            min="0.01"
            max="1440"
            step="any"
            value={w.seconds ? Number((w.seconds / 60).toFixed(4)) : ""}
            onChange={(e) => patch({ seconds: +e.target.value * 60 })}
          />
        </label>
        <label>
          Jam
          <input
            type="time"
            value={w.time ?? ""}
            onChange={(e) => patch({ time: e.target.value })}
          />
        </label>
      </div>
      <Calories {...{ kg, kcal }} value={w} change={patch} />
      {canOverlap(w) && (
        <label className="line">
          <input
            type="checkbox"
            checked={!!overlap}
            onChange={(e) => patch({ overlap: e.target.checked })}
          />
          Sudah termasuk di langkah harian
        </label>
      )}
      {overlap && (
        <small>
          Sesi ini dihitung lewat langkah jika kalori langkah lebih dari nol.
        </small>
      )}
    </>
  );
}
function workoutOverlap(w: Workout, data: Diary) {
  if (!canOverlap(w)) return false;
  return (
    w.overlap ??
    (data.walking?.some((x) => x.date === w.date && x.count > 0) || undefined)
  );
}
export function finalWorkout(w: Workout, data: Diary): Workout {
  return {
    ...w,
    id: w.id || crypto.randomUUID(),
    activity: w.activity.trim(),
    burned: calculated(w, data)!,
    overlap: workoutOverlap(w, data),
  };
}
export function Exercise({
  data,
  date,
  save,
  index,
}: Props & { index: number }) {
  const { workouts } = energy(data, date),
    original = workouts[index];
  const [w, edit] = useState<Workout>(() =>
    original ? { mode: "manual", intensity: 1, ...original } : newWorkout(date),
  );
  const burned = calculated(w, data);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (burned == null) return;
        const row = finalWorkout(w, data);
        save({
          ...data,
          workouts: w.id
            ? data.workouts?.map((x) => (x.id === w.id ? row : x))
            : [...(data.workouts || []), row],
        });
      }}
    >
      <p>
        {fmt(date)} ·{" "}
        {w.id ? "Edit sesi" : original ? "Salinan baru" : "Sesi baru"}
      </p>
      <WorkoutFields {...{ w, data, edit }} />
      <button
        className="primary"
        disabled={w.mode === "auto" && burned == null}
      >
        {w.id ? "Simpan perubahan" : "Simpan olahraga"} · {n(burned || 0)} kkal
      </button>
      {w.id && (
        <div className="between">
          <button
            type="button"
            className="small"
            onClick={() => edit({ ...w, id: "", time: nowTime() })}
          >
            <Copy size={16} />
            Duplikat
          </button>
          <button
            type="button"
            className="red"
            onClick={() => {
              if (confirm("Hapus olahraga ini?"))
                save({
                  ...data,
                  workouts: data.workouts?.filter((x) => x.id !== w.id),
                });
            }}
          >
            Hapus olahraga
          </button>
        </div>
      )}
    </form>
  );
}
export function ActivityPanel({
  data,
  date,
  open,
}: Omit<Props, "save"> & { open: Open }) {
  const { walk, workouts, exercise, steps } = energy(data, date);
  return (
    <>
      <button className="card pad detail" onClick={() => open("Langkah")}>
        <Footprints />
        <div className="grow">
          <h3>Langkah</h3>
          <small>
            {n(walk?.count || 0)}
            {data.profile.steps ? " / " + n(+data.profile.steps) : " langkah"}
            {walk?.distance != null ? " · " + round(walk.distance) + " km" : ""}
          </small>
          {walk && (
            <small>
              {walk.burned == null
                ? "Konfirmasi estimasi"
                : n(steps) + " kkal · " + modes[walk.mode || "manual"]}
            </small>
          )}
        </div>
        {walk ? <Pencil /> : <Plus />}
      </button>
      <section className="card pad">
        <button className="detail flush" onClick={() => open("Olahraga", -1)}>
          <Activity />
          <div className="grow">
            <h3>Aktivitas</h3>
            <small>
              {workouts.length} olahraga · {n(exercise)} kkal
            </small>
          </div>
          <Plus />
        </button>
        {workouts.map((w, i) => (
          <button
            className="detail session"
            key={w.id}
            onClick={() => open("Olahraga", i)}
          >
            <div className="grow">
              {w.activity.replaceAll("_", " ")}
              <small>
                {w.time && w.time + " · "}
                {round(w.seconds / 60)} menit · {n(w.burned)} kkal
                {included(w, walk) ? " · Dalam langkah" : ""}
              </small>
            </div>
            <Pencil size={16} />
          </button>
        ))}
      </section>
    </>
  );
}

export function Ledger({
  data,
  date,
  open,
}: Omit<Props, "save"> & { open: Open }) {
  const {
    plan,
    exercise,
    active,
    base,
    steps,
    goal,
    added,
    percent,
    workouts,
    walk,
  } = energy(data, date);
  const covered = workouts.filter((w) => included(w, walk)).length;
  const eaten = sum(
      data.foods.filter((f) => f.date === date),
      "kcal",
    ),
    left = goal - Math.round(eaten);
  return (
    <section className="card pad ledger balancecard">
      <div className="between">
        <h3>Neraca energi</h3>
        <small>kkal</small>
      </div>
      <div className="energyrows">
        {[
          plan ? ["TDEE", plan.tdee] : ["Target dasar", base],
          ["Langkah", steps],
          ["Olahraga terpisah", exercise],
          ["Total aktif", active],
          plan
            ? [
                "Penyesuaian",
                (plan.adjustment > 0 ? "+" : "") + n(plan.adjustment),
              ]
            : ["Tambahan (" + percent + "%)", "+" + n(added)],
          ["Target akhir", goal],
          ["Dikonsumsi", eaten],
          ["Kalori bersih", Math.round(eaten - active)],
        ].map(([label, value]) => (
          <div key={label} className="between">
            <small>{label}</small>
            <b>{typeof value === "number" ? n(value) : value}</b>
          </div>
        ))}
      </div>
      {plan ? (
        <small>Aktivitas sudah termasuk dalam TDEE. {plan.note}</small>
      ) : (
        data.profile.targetMode === "auto" && (
          <small>Target manual dipakai sementara. Cek data di Profil.</small>
        )
      )}
      {covered > 0 && (
        <small>
          {covered} sesi jalan atau lari sudah dihitung dalam langkah.
        </small>
      )}
      <div className="between">
        <strong>{left < 0 ? "Di atas target" : "Sisa target"}</strong>
        <strong>{n(Math.abs(left))} kkal</strong>
      </div>
      <button className="link" onClick={() => open("Status")}>
        {plan ? "Target otomatis" : percent ? "Target adaptif" : "Target tetap"}
        <ChevronRight size={15} />
      </button>
    </section>
  );
}
