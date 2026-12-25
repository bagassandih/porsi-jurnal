import { Calculator, PenLine, ChevronDown } from "lucide-react";
import { Diary, Profile, iso } from "./data";
import {
  activityLevels,
  objectives,
  sexes,
  choices,
  calculatePlan,
} from "./plan";
import { n, fmt } from "./metrics";
import { kilos } from "./weight";
import { Fields } from "./migrate";

export function PlanEditor({
  data,
  value: p,
  change: set,
}: {
  data: Diary;
  value: Profile;
  change: (p: Profile) => void;
}) {
  const auto = p.targetMode === "auto";
  const today = iso();
  const selected = choices(p);
  const { plan, issue } = calculatePlan({ ...data, profile: p }, today);
  const latest = data.weights
    .filter((w) => w.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const select = (
    field: "activity" | "objective" | "sex",
    title: string,
    opts: readonly (readonly [string, string, ...unknown[]])[],
  ) => (
    <label>
      {title}
      <select
        aria-label={title}
        value={selected[field] || ""}
        onChange={(e) => set({ ...p, [field]: e.target.value })}
      >
        <option value="">Pilih</option>
        {opts.map(([key, label]) => (
          <option key={key} value={key}>
            {field === "objective" ? label.split(" ")[0] : label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="planEditor">
      <div className="seg" role="group" aria-label="Mode target">
        <button
          type="button"
          aria-pressed={!auto}
          onClick={() => set({ ...p, targetMode: "manual" })}
        >
          <PenLine size={16} />
          Manual
        </button>
        <button
          type="button"
          aria-pressed={auto}
          onClick={() => {
            if (!auto)
              set({
                ...p,
                targetMode: "auto",
                weekly: Number(p.weekly)
                  ? String(Math.round(Math.abs(Number(p.weekly)) * 100) / 100)
                  : "0.25",
              });
          }}
        >
          <Calculator size={16} />
          Otomatis
        </button>
      </div>
      {!auto ? (
        <p>
          Atur kalori dan makro sendiri. Pilih Otomatis untuk melihat saran
          berdasarkan profil dan hasil timbang. Angka manual tetap tersimpan.
        </p>
      ) : (
        <>
          <div className="fields">
            {select("objective", "Tujuan", objectives)}
            <label>
              Target perubahan (kg/minggu)
              <input
                type="number"
                min="0.01"
                step="0.01"
                disabled={selected.objective === "maintain"}
                value={
                  selected.objective === "maintain" ? "0" : (p.weekly ?? "")
                }
                onChange={(e) => set({ ...p, weekly: e.target.value })}
              />
            </label>
            {select("sex", "Jenis kelamin", sexes)}
            {select("activity", "Aktivitas", activityLevels)}
          </div>
          <Fields
            only={["height", "weight", "goal", p.birthday ? "birthday" : "age"]}
            value={p}
            change={set}
          />
          {latest && (
            <small className="planSource">
              Berat yang dipakai {kilos(latest.kg)} dari timbangan{" "}
              {fmt(latest.date)}. Koreksi lewat Beranda → Berat badan.
            </small>
          )}
          <div aria-live="polite" className="planPreview">
            {issue ? (
              <b>{issue}</b>
            ) : (
              <>
                <small>
                  Target harian · {kilos(plan.kg)} · {plan.age} tahun
                </small>
                <div className="between">
                  <strong>{n(plan.kcal)} kkal</strong>
                  <b>
                    {plan.adjustment === 0
                      ? "Pemeliharaan"
                      : (plan.adjustment > 0 ? "Surplus " : "Defisit ") +
                        n(Math.abs(plan.adjustment)) +
                        " kkal"}
                  </b>
                </div>
                <div className="planMacros">
                  {["Protein", "Karbo", "Lemak"].map((k, i) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>
                        {[plan.macros.p, plan.macros.c, plan.macros.f][i]} g
                      </b>
                    </div>
                  ))}
                </div>
                <div className="between">
                  <span>BMR {n(plan.bmr)} kkal</span>
                  <span>TDEE {n(plan.tdee)} kkal</span>
                </div>
                <div className="between">
                  <span>Laju sesuai target kalori</span>
                  <b>
                    {plan.pace === 0
                      ? "Stabil"
                      : (plan.pace < 0 ? "Turun " : "Naik ") +
                        kilos(Math.abs(plan.pace)) +
                        "/minggu"}
                  </b>
                </div>
                {plan.note && <p>{plan.note}</p>}
              </>
            )}
          </div>
          <small>
            Target berlaku setelah disimpan. Untuk dewasa yang tidak sedang
            hamil atau menyusui. Gunakan mode manual jika punya target dari
            tenaga kesehatan.
          </small>
          <details className="planHelp">
            <summary>
              Cara menghitung
              <ChevronDown size={16} />
            </summary>
            <p>
              Porsi memperkirakan energi istirahat (BMR) dengan rumus Mifflin–St
              Jeor. TDEE memakai pengali aktivitas
              {plan ? " × " + plan.factor.toLocaleString("id-ID") : ""}. Kalori
              langkah dan olahraga sudah tercakup dalam perkiraan ini.
            </p>
            <p>
              Tujuan menentukan arah perubahan. Porsi membatasi defisit atau
              surplus hingga 500 kkal/hari. Batas bawah memakai angka terbesar
              antara BMR dan 1.500 kkal untuk laki-laki atau 1.200 kkal untuk
              perempuan. Defisit berhenti di target berat atau IMT 18,5.
            </p>
            <p>
              Energi dibagi menjadi 25% protein, 50% karbohidrat dan 25% lemak.
              Hasil timbang baru memperbarui target mulai tanggal timbang.
              Perkiraan berat harian tidak mengubah target.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
