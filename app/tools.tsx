import { aiSource } from "./ai-source";
import { weightOutlook, kilos } from "./weight";
import { Progress } from "./progress";
import { NutrientSummary } from "./nutrients";
import { daily, frequent } from "./metrics";
import { nowTime } from "./activity";
import { useState, useRef, useEffect } from "react";
import {
  Footprints,
  Camera,
  ImagePlus,
  Mic,
  ScanLine,
  Barcode,
  PenLine,
  Droplets,
  Activity,
  Scale,
  MessageSquareText,
  X,
  Heart,
  Sparkles,
} from "lucide-react";
import { Diary, Food, meals, round, iso } from "./data";
import { Open } from "./journal";
import { budget, targets, names, keys, insight, sum, n, fmt } from "./metrics";
import { cloud } from "./cloud";
export const actions = [
  "Foto",
  "Galeri",
  "Teks",
  "Suara",
  "Label",
  "Barcode",
  "Tambah",
  "Minum",
  "Olahraga",
  "Berat",
  "Favorit",
  "Langkah",
];
export const labels = [
  "Pindai foto",
  "Galeri",
  "Deskripsi",
  "Suara",
  "Label gizi",
  "Barcode",
  "Input manual",
  "Minum",
  "Olahraga",
  "Berat badan",
  "Favorit",
  "Langkah",
];
export function Quick({
  open,
  slot,
  data,
  date,
  save,
  ai,
}: Sheet & { open: Open; slot: number; ai: boolean }) {
  const often = frequent(data, meals[slot]);
  return (
    <>
      <div className="quick">
        {[
          Camera,
          ImagePlus,
          MessageSquareText,
          Mic,
          ScanLine,
          Barcode,
          PenLine,
          Droplets,
          Activity,
          Scale,
          Heart,
          Footprints,
        ].map((Icon, i) => (
          <button
            key={i}
            onClick={() =>
              open(actions[i], actions[i] === "Olahraga" ? -1 : slot)
            }
          >
            <span className={"tile t" + (i % 4)}>
              <Icon />
            </span>
            {labels[i]}
          </button>
        ))}
      </div>
      {ai && (
        <button className="coachlink wide" onClick={() => open("Coach", slot)}>
          <Sparkles size={20} /> Catat lewat AI Coach
        </button>
      )}
      {!!often.length && (
        <>
          <h3 className="sectiontitle">
            Sering untuk {meals[slot].toLowerCase()}
          </h3>
          <small>Ketuk untuk mencatat porsi yang sama.</small>
          {often.map(({ food, times }) => (
            <button
              className="detail"
              key={food.name}
              onClick={() =>
                save({
                  ...data,
                  foods: [
                    ...data.foods,
                    {
                      ...food,
                      date,
                      originId: undefined,
                      favorite: false,
                      time: nowTime(),
                    },
                  ],
                })
              }
            >
              <div className="grow">
                {food.name}
                <small>
                  {times} kali · {n(food.kcal)} kkal
                </small>
              </div>
              + Catat
            </button>
          ))}
        </>
      )}
    </>
  );
}
type Sheet = { date: string; data: Diary; save: (d: Diary) => void };
export function Log({ date, data, save, mode }: Sheet & { mode: string }) {
  const water = mode === "Minum",
    weight = mode === "Berat";
  const trend = weight ? weightOutlook(data, date) : undefined;
  const records = (data.hydration || []).filter((x) => x.date === date);
  const [amount, set] = useState(
    water ? "250" : weight ? String(trend.measured ?? "") : "30",
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const id = crypto.randomUUID();
        if (weight)
          save({
            ...data,
            weights: [
              ...data.weights.filter((x) => x.date !== date),
              { date, kg: +amount },
            ],
          });
        else if (water)
          save({
            ...data,
            hydration: [
              ...(data.hydration || []),
              { id, date, ml: +amount, type: "beverage" },
            ],
          });
      }}
    >
      <p>{fmt(date)}</p>
      {weight && (
        <p className="weighNote">
          {trend.measured
            ? "Hasil sebelumnya " +
              kilos(trend.measured) +
              ". Simpan untuk mengoreksi catatan ini."
            : (trend.current
                ? "Perkiraan " + kilos(trend.current) + ". "
                : "") + "Masukkan hasil timbangan untuk memperbarui tren."}
        </p>
      )}
      {water && (
        <div className="chips">
          {[150, 250, 350, 500].map((v) => (
            <button
              type="button"
              aria-pressed={+amount === v}
              onClick={() => set(String(v))}
              key={v}
            >
              {v} ml
            </button>
          ))}
        </div>
      )}

      <label>
        {weight ? "Berat badan (kg)" : water ? "Jumlah (ml)" : "Durasi (menit)"}
        <input
          type="number"
          value={amount}
          onChange={(e) => set(e.target.value)}
          min={weight ? 0.01 : 1}
          max={weight ? 999 : 100000}
          step="any"
          required
        />
      </label>

      <button className="primary">Simpan</button>
      {water &&
        records.map((r) => (
          <div className="detail" key={r.id}>
            {r.type === "food_water" ? "Makanan" : "Minuman"} · {n(r.ml)} ml
            <button
              type="button"
              aria-label="Hapus catatan"
              onClick={() => {
                if (confirm("Hapus catatan cairan ini?"))
                  save({
                    ...data,
                    hydration: data.hydration?.filter((x) => x !== r),
                  });
              }}
            >
              <X />
            </button>
          </div>
        ))}
    </form>
  );
}
export function Analysis({
  data,
  date,
  open,
  ai,
}: {
  data: Diary;
  date: string;
  open: Open;
  ai: boolean;
}) {
  const items = data.foods.filter((f) => f.date === date),
    g = budget(data, date),
    eaten = sum(items, "kcal"),
    goals = targets(data, date),
    context = daily(data, date);
  const [reply, answer] = useState(""),
    [source, setSource] = useState(""),
    [taskInFlight, wait] = useState("");
  const busy = !!taskInFlight;
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (busy || reply) result.current?.scrollIntoView({ block: "nearest" });
  }, [busy, reply]);
  const candidates = [
    ...new Map(
      data.foods
        .filter((x) => x.date <= date)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((x) => [x.name, x]),
    ).values(),
  ]
    .filter((f) => f.kcal <= g - eaten && f.kcal > 0)
    .sort((a, b) => b.p - a.p)
    .slice(0, 4);
  async function ask(task: string) {
    wait(task);
    setSource("");
    answer("");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        signal: AbortSignal.timeout(55000),
        headers: {
          "Content-Type": "application/json",
          Authorization:
            "Bearer " +
            (await cloud.auth.getSession()).data.session?.access_token,
        },
        body: JSON.stringify({
          task,
          text: JSON.stringify(context),
        }),
      });
      const body = await res.json();
      setSource(aiSource(res));
      answer(body.error || body.advice || "Coba lagi nanti.");
    } catch {
      answer("Tidak bisa terhubung. Coba lagi nanti.");
    } finally {
      wait("");
    }
  }
  return (
    <>
      {ai && (
        <button className="primary" onClick={() => open("Coach")}>
          <Sparkles size={18} /> Buka AI Coach
        </button>
      )}
      <p>{insight(data, date, items)}</p>
      <p>
        Cairan {n(context.waterMl)} / {n(context.waterGoalMl)} ml · Aktivitas{" "}
        {n(context.activeKcal)} kkal
      </p>
      {keys.map((k, i) => (
        <div className="detail" key={k}>
          {names[i]}
          <b>
            {sum(items, k)} / {goals[k]} g
          </b>
        </div>
      ))}
      <NutrientSummary foods={items} />
      {candidates.length > 0 && (
        <>
          <h3 className="sectiontitle">Dari riwayat, sesuai sisa kalori</h3>
          {candidates.map((r) => (
            <button
              className="detail"
              key={r.name}
              onClick={() => open("Salin", undefined, r)}
            >
              {r.name}
              <small>{n(r.kcal)} kkal</small>
            </button>
          ))}
        </>
      )}
      {ai && (
        <>
          <h3 className="sectiontitle line">
            <Sparkles />
            Asisten Porsi
          </h3>
          <p>
            Saat dipilih, total harian termasuk aktivitas dan hidrasi, waktu,
            target, preferensi makan dan alergi bisa dikirim ke OpenRouter atau
            NVIDIA NIM. Periksa bahan sebelum mengikuti saran.
          </p>
          <div className="chips">
            {[
              "Analisis hari ini",
              "Ide makanan",
              "Rencana makan berikutnya",
            ].map((t) => (
              <button disabled={busy} key={t} onClick={() => ask(t)}>
                {t}
              </button>
            ))}
          </div>
          <div ref={result} className="analysisResult">
            {busy ? (
              <Progress
                label={
                  taskInFlight === "Analisis hari ini"
                    ? "Menyusun ringkasan"
                    : taskInFlight === "Ide makanan"
                      ? "Mencari ide makanan"
                      : "Menyiapkan rencana makan"
                }
                hint="Masih menunggu jawaban AI. Biarkan ringkasan ini terbuka."
              />
            ) : (
              <p className="reply" role="status">
                {reply}
                {source && (
                  <>
                    <br />
                    <small>{source}</small>
                  </>
                )}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}
