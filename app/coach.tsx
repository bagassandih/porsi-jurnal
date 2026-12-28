import {
  macroMismatch,
  energyFromMacros,
  draftRange,
  oilPortion,
  scaleBox,
} from "./estimate-review";
import { aiSource } from "./ai-source";
import { wantsDraft } from "./coach-intent";
import { Progress, Dots } from "./progress";
import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  X,
  RotateCcw,
  Soup,
  ChartNoAxesColumn,
  CalendarDays,
  ArrowRight,
  NotebookPen,
  SlidersHorizontal,
} from "lucide-react";
import { Diary, Food, Workout, meals, round } from "./data";
import { cloud } from "./cloud";
import { daily, fmt, n, sum, weekSummary } from "./metrics";
import {
  calculated,
  finalWorkout,
  newWorkout,
  nowTime,
  WorkoutFields,
} from "./activity";
import { NutrientFields, scaleNutrients } from "./nutrients";
import { groupDraftFoods } from "./meal-group";
import { MealGrouping } from "./meal-group-ui";
type Draft = { foods: Food[]; workouts: Workout[] };
type Chat = { question: string; answer: string; source: string };
export function compact(foods: Food[]) {
  return foods.map(({ name, grams, kcal, p, c, f, meal, time }) => ({
    name,
    grams,
    kcal,
    p,
    c,
    f,
    meal,
    time,
  }));
}
export function FoodDrafts({
  foods,
  change,
}: {
  foods: Food[];
  change: (f: Food[]) => void;
}) {
  const base = useRef<Food | null>(null);
  const [low, high] = draftRange(foods);
  const hasOil = foods.some((f) => f.name === "Minyak tambahan");
  return (
    <>
      {foods.map((food, i) => {
        const edit = (f: Food) =>
          change(foods.map((x, j) => (i === j ? f : x)));
        return (
          <div className="draft" key={i}>
            <div className="between">
              <b>
                Item {i + 1} · {n(food.kcal || 0)} kkal
              </b>
              <button
                type="button"
                aria-label={"Buang " + food.name}
                onClick={() => change(foods.filter((_, j) => j !== i))}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Nama makanan
              <input
                required
                pattern=".*\S.*"
                value={food.name}
                onChange={(e) => edit({ ...food, name: e.target.value })}
              />
            </label>
            {food.ingredients && <small>{food.ingredients}</small>}
            {macroMismatch(food) && (
              <small role="status">
                Cek kalori dan makro. Perhitungan 4/4/9 sekitar{" "}
                {n(energyFromMacros(food))} kkal. Serat dan pembulatan juga bisa
                memengaruhi selisih.
              </small>
            )}
            <div className="fields">
              <label>
                Waktu makan
                <select
                  value={food.meal}
                  onChange={(e) => edit({ ...food, meal: e.target.value })}
                >
                  {meals.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Jam
                <input
                  type="time"
                  value={food.time || ""}
                  onChange={(e) => edit({ ...food, time: e.target.value })}
                />
              </label>
              {(["grams", "kcal", "p", "c", "f"] as const).map((k, j) => (
                <label key={k}>
                  {
                    [
                      "Porsi (g)",
                      "Kalori (kkal)",
                      "Protein (g)",
                      "Karbo (g)",
                      "Lemak (g)",
                    ][j]
                  }
                  <input
                    type="number"
                    min={j ? 0 : 0.01}
                    step="any"
                    required={j !== 0}
                    onFocus={() => {
                      base.current = food;
                    }}
                    onBlur={() => {
                      base.current = null;
                    }}
                    value={food[k] ?? ""}
                    onChange={(e) => {
                      const v = e.target.valueAsNumber;
                      const next = {
                        ...food,
                        [k]: Number.isFinite(v) ? v : undefined,
                      };
                      const ref = base.current || food;
                      if (k === "grams" && ref.grams && v > 0) {
                        const factor = v / ref.grams;
                        for (const key of ["kcal", "p", "c", "f"] as const)
                          next[key] = round(ref[key] * factor);
                        next.nutrients = scaleNutrients(ref.nutrients, factor);
                      }
                      edit(next);
                    }}
                  />
                </label>
              ))}
            </div>
            <NutrientFields food={food} change={edit} />
          </div>
        );
      })}
      {foods.length > 0 && (
        <div className="draft">
          <small>Isi kotak makanan</small>
          <small>
            Jika nasi dan lauk memenuhi satu kotak, pilih perkiraan berat total
            makanan. Minuman dan minyak tambahan tetap terpisah.
          </small>
          <div className="chips">
            {[400, 450, 500].map((g) => (
              <button
                type="button"
                key={g}
                onClick={() => change(scaleBox(foods, g))}
              >
                {g} g
              </button>
            ))}
          </div>
          <small>
            Rentang ilustrasi ±20% sekitar {n(low)}–{n(high)} kkal.
            Ketidakpastian porsi dan minyak bisa lebih besar.
          </small>
          {!hasOil && (
            <button
              type="button"
              className="small"
              onClick={() => {
                const first = foods[0];
                change([
                  ...foods,
                  {
                    date: first.date,
                    meal: first.meal,
                    time: first.time,
                    name: "Minyak tambahan",
                    ...oilPortion(1),
                  },
                ]);
              }}
            >
              + 1 sdm minyak tambahan
            </button>
          )}
          <small>
            Tambahkan hanya jika minyak belum masuk estimasi. Satu sdm sekitar
            13,5 g.
          </small>
        </div>
      )}
    </>
  );
}
export function Coach({
  data,
  date,
  slot,
  save,
  saving,
  visit,
}: {
  data: Diary;
  date: string;
  slot: number;
  save: (d: Diary) => Promise<boolean>;
  saving: boolean;
  visit: () => void;
}) {
  const [chat, append] = useState<Chat[]>([]),
    [groupTogether, setGroupTogether] = useState(false),
    [groupName, setGroupName] = useState(""),
    [message, type] = useState(""),
    [extra, share] = useState(false),
    [questionInFlight, wait] = useState(""),
    [error, warn] = useState(""),
    [draft, set] = useState<Draft>({ foods: [], workouts: [] });
  const stats = daily(data, date),
    busy = !!questionInFlight;
  const { foods, workouts } = draft,
    count = foods.length + workouts.length;
  const last = useRef<HTMLDivElement>(null),
    sending = useRef(false),
    input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (busy || chat.length) last.current?.scrollIntoView({ block: "nearest" });
  }, [chat, busy]);
  async function ask(question: string) {
    if (sending.current || busy || saving || !question.trim()) return;
    sending.current = true;
    wait(question);
    warn("");
    try {
      const context = {
        ...daily(data, date),
        ...(extra
          ? {
              last7days: weekSummary(data, date),
              objective: data.profile.objective,
            }
          : {}),
        defaultMeal: meals[slot],
      };
      const text = JSON.stringify({
        context,
        history: chat.slice(-3).map((c) => ({
          question: c.question.slice(0, 500),
          answer: c.answer.slice(0, 500),
        })),
        draft: {
          foods: compact(foods),
          workouts: workouts.map(
            ({ activity, seconds, intensity, time, burned, mode }) => ({
              activity,
              minutes: seconds / 60,
              intensity,
              time,
              burned: mode !== "auto" ? burned : undefined,
            }),
          ),
        },
        message: question,
      });
      const res = await fetch("/api/scan", {
        method: "POST",
        signal: AbortSignal.timeout(55000),
        headers: {
          "Content-Type": "application/json",
          Authorization:
            "Bearer " +
            (await cloud.auth.getSession()).data.session?.access_token,
        },
        body: JSON.stringify({ task: "coach", text }),
      });
      const r = await res.json().catch(() => null);
      if (!res.ok) {
        if (!message) type(question);
        return warn(
          r?.error ||
            (res.status === 504 || res.status === 502
              ? "Jawaban Coach belum sampai. Draf tetap ada. Coba kirim ulang nanti."
              : "Coach gagal memproses pesan. Coba lagi nanti."),
        );
      }
      if (!Array.isArray(r?.foods) || !Array.isArray(r?.workouts)) {
        if (!message) type(question);
        return warn(
          "Jawaban Coach tidak lengkap. Draf tetap ada. Coba kirim ulang.",
        );
      }
      const applyDraft =
        wantsDraft(question, count > 0) &&
        (r.foods.length || r.workouts.length);
      if (!applyDraft && !r.advice?.trim()) {
        if (!message) type(question);
        return warn(
          "Coach belum memberikan jawaban teks. Coba perjelas pertanyaannya.",
        );
      }
      append([
        ...chat,
        {
          question,
          answer: r.advice || "Periksa draf di bawah.",
          source: aiSource(res),
        },
      ]);
      type("");
      if (applyDraft) {
        set({
          foods: r.foods.map((f: Food) => ({
            ...f,
            date,
            meal: f.meal || meals[slot],
            time: f.time || nowTime(),
          })),
          workouts: r.workouts.map(
            (w: {
              minutes: number;
              activity: string;
              time?: string;
              intensity: number;
              burned?: number;
            }) => ({
              ...newWorkout(date, w.activity, w.minutes),
              intensity: w.intensity,
              time: w.time || nowTime(),
              ...(w.burned != null ? { burned: w.burned, mode: "manual" } : {}),
            }),
          ),
        });
      }
    } catch (err) {
      if (!message) type(question);
      warn(
        err instanceof Error && err.name === "TimeoutError"
          ? "Waktu tunggu Coach habis. Draf tetap ada. Coba kirim ulang nanti."
          : "Koneksi ke Coach terputus. Draf tetap ada. Periksa koneksi lalu kirim ulang.",
      );
    } finally {
      sending.current = false;
      wait("");
    }
  }
  const reset = () => {
    append([]);
    set({ foods: [], workouts: [] });
    type("");
    warn("");
  };
  return (
    <div className="coachpage">
      <section className="chat card">
        <div className="between chattop">
          <span className="line">
            <span className="botmark">
              <Sparkles size={18} />
            </span>{" "}
            Porsi Coach
          </span>
          <button disabled={busy || saving} className="link" onClick={reset}>
            <RotateCcw size={14} />
            Mulai ulang
          </button>
        </div>
        <div className="thread">
          {!chat.length && !busy && (
            <div className="welcomeCoach">
              <h2>Mau bahas apa?</h2>
              <p>
                Tanya soal jurnal atau minta ide menu kapan saja. Untuk membuat
                draf, awali pesan dengan “Catat”, misalnya “Catat lari 30
                menit”.
              </p>
              <div className="suggestions">
                {[
                  { title: "Beri ide makan berikutnya", icon: Soup },
                  { title: "Analisis hari ini", icon: ChartNoAxesColumn },
                  { title: "Catat makan dan olahraga", icon: NotebookPen },
                  ...(extra
                    ? [
                        {
                          title: "Evaluasi 7 hari terakhir",
                          icon: CalendarDays,
                        },
                      ]
                    : []),
                ].map(({ title, icon: Icon }, i) => (
                  <button
                    key={title}
                    disabled={busy || saving}
                    onClick={() => {
                      if (i === 2) {
                        type("Catat ");
                        input.current?.focus();
                      } else ask(title);
                    }}
                  >
                    <span className={"tile t" + i}>
                      <Icon size={18} />
                    </span>
                    <span className="grow">{title}</span>
                    <ArrowRight size={16} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {chat.map((c, i) => (
            <div
              key={i}
              ref={!busy && i === chat.length - 1 ? last : null}
              className="chatturn"
            >
              <p>{c.question}</p>
              <div className="reply">
                <Sparkles size={17} /> {c.answer}
              </div>
              {c.source && <small>{c.source}</small>}
            </div>
          ))}
          {busy && (
            <div className="chatturn typing" ref={last}>
              <p>{questionInFlight}</p>
              <div className="line">
                <span className="botmark">
                  <Sparkles size={17} />
                </span>
                <Progress
                  variant="coach"
                  label="Coach sedang mengetik"
                  hint="Masih diproses. Kamu bisa pindah menu. Tetap di tanggal ini dan tak perlu muat ulang."
                />
              </div>
            </div>
          )}
          {!!count && (
            <form
              hidden={busy}
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  busy ||
                  saving ||
                  workouts.some((w) => calculated(w, data) == null)
                )
                  return;
                const saved = await save({
                  ...data,
                  foods: [
                    ...data.foods,
                    ...groupDraftFoods(
                      foods,
                      groupTogether,
                      groupName,
                      crypto.randomUUID(),
                    ),
                  ],
                  workouts: [
                    ...(data.workouts || []),
                    ...workouts.map((w) => finalWorkout(w, data)),
                  ],
                });
                if (saved) {
                  setGroupTogether(false);
                  setGroupName("");
                  set({ foods: [], workouts: [] });
                  type("");
                  warn("");
                }
              }}
            >
              <h3 className="sectiontitle">Draf · {count} entri</h3>
              <p>
                Belum tersimpan. Periksa bahan, alergi, porsi dan estimasi.
                Untuk mengubahnya lewat chat, tulis “Koreksi” di awal pesan.
                Pertanyaan biasa tidak mengubah draf.
              </p>
              <fieldset disabled={busy || saving}>
                {foods.length > 1 && (
                  <MealGrouping
                    enabled={groupTogether}
                    change={setGroupTogether}
                    name={groupName}
                    rename={setGroupName}
                  />
                )}
                <FoodDrafts
                  foods={foods}
                  change={(items) => set({ ...draft, foods: items })}
                />
                {workouts.map((w, i) => (
                  <div key={i} className="draft">
                    <div className="between">
                      <b>Olahraga {i + 1}</b>
                      <button
                        type="button"
                        aria-label="Buang olahraga"
                        onClick={() =>
                          set({
                            ...draft,
                            workouts: workouts.filter((x) => x !== w),
                          })
                        }
                      >
                        <X size={18} />
                      </button>
                    </div>
                    <WorkoutFields
                      data={data}
                      w={w}
                      edit={(row) =>
                        set({
                          ...draft,
                          workouts: workouts.map((x) => (x === w ? row : x)),
                        })
                      }
                    />
                  </div>
                ))}
                {foods.length > 0 && (
                  <b>Asupan · {n(sum(foods, "kcal") || 0)} kkal</b>
                )}
                <button
                  className="primary"
                  disabled={workouts.some(
                    (w) => w.mode === "auto" && calculated(w, data) == null,
                  )}
                >
                  Konfirmasi {count} entri
                </button>
              </fieldset>
            </form>
          )}
        </div>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            ask(message.trim());
          }}
        >
          {error && <p role="alert">{error}</p>}
          {!busy && wantsDraft(message, count > 0) && (
            <div className="draftHint" role="status">
              <NotebookPen size={15} aria-hidden="true" />
              {count ? "Perbarui draf" : "Buat draf"} · Simpan setelah
              konfirmasi
            </div>
          )}

          <div className="line">
            <textarea
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia("(pointer: fine)").matches
                ) {
                  e.preventDefault();
                  ask(message.trim());
                }
              }}
              ref={input}
              aria-label="Pesan Coach"
              rows={2}
              maxLength={800}
              disabled={busy || saving}
              placeholder={
                busy
                  ? "Menunggu jawaban Coach…"
                  : count
                    ? "Tanya atau tulis “Koreksi nasi jadi 150 g”"
                    : "Tanya Coach atau tulis “Catat nasi 150 g”"
              }
              value={busy ? "" : message}
              onChange={(e) => type(e.target.value)}
            />
            <button
              className="sendchat"
              aria-label="Kirim"
              disabled={busy || saving || !message.trim()}
            >
              {busy ? <Dots /> : <Send size={19} />}
            </button>
          </div>
          <small>
            Pesan, draf, konteks chat, total harian, target, preferensi dan
            alergi dapat dikirim ke OpenRouter dan penyedia modelnya atau NVIDIA
            NIM saat kamu bertanya.
          </small>
        </form>
      </section>
      <aside className="stack coachinfo">
        <section className="card pad">
          <div className="between">
            <h3>Jurnalmu</h3>
            <small>{fmt(date)}</small>
          </div>
          <div className="contextkcal">
            <strong>{n(stats.loggedKcal)}</strong> / {n(stats.goalKcal)} kkal
          </div>
          {[
            ["Protein", stats.logged.p + " / " + stats.targets.p + " g"],
            ["Hidrasi", n(stats.waterMl) + " ml"],
            ["Kalori aktif", n(stats.activeKcal) + " kkal"],
          ].map(([k, v]) => (
            <div className="between metricline" key={k}>
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
          <button className="link" onClick={visit}>
            Buka jurnal <ArrowRight size={15} />
          </button>
        </section>
        <section className="card pad">
          <h3 className="line">
            <SlidersHorizontal size={17} />
            Konteks Coach
          </h3>
          <label className="line">
            <input
              type="checkbox"
              checked={extra}
              disabled={busy || saving}
              onChange={(e) => {
                share(e.target.checked);
                if (!e.target.checked) append([]);
              }}
            />
            Sertakan rekap 7 hari, perubahan berat dan tujuan
          </label>
          {extra && chat.length > 0 && (
            <button
              className="small wide"
              disabled={busy || saving}
              onClick={() => ask("Evaluasi 7 hari terakhir")}
            >
              Evaluasi 7 hari terakhir
            </button>
          )}
          <p>
            Chat dan draf tetap ada saat pindah menu. Ganti tanggal, muat ulang,
            atau keluar untuk menghapus sesi.
          </p>
        </section>
      </aside>
    </div>
  );
}
