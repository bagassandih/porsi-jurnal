import { Progress } from "./progress";
import { useState, useMemo } from "react";
import {
  labels,
  round,
  Profile,
  Key,
  decode,
  Source,
  captions,
  preview,
  Diary,
} from "./data";
import { FileUp } from "lucide-react";

export function Fields({
  value,
  change,
  only,
}: {
  value: Profile;
  only?: Key[];
  change: (p: Profile) => void;
}) {
  return (
    <div className="fields">
      {(only || (Object.keys(labels) as Key[])).map((k) => (
        <label key={k}>
          {labels[k]}
          {k === "targetMode" ? (
            <select
              value={value[k] || "manual"}
              onChange={(e) => change({ ...value, targetMode: e.target.value })}
            >
              <option value="manual">Manual</option>
              <option value="auto">Otomatis</option>
            </select>
          ) : ["credit", "balance", "display", "coach"].includes(k) ? (
            <select
              value={value[k] || ""}
              onChange={(e) => change({ ...value, [k]: e.target.value })}
            >
              <option value="">Default</option>
              {(k === "display"
                ? [
                    ["sisa", "Sisa"],
                    ["masuk", "Dikonsumsi"],
                  ]
                : k === "credit"
                  ? [
                      ["tidak", "Tetap"],
                      ["25", "+25% aktivitas"],
                      ["50", "+50% aktivitas"],
                      ["75", "+75% aktivitas"],
                      ["ya", "+100% aktivitas"],
                    ]
                  : k === "coach"
                    ? [
                        ["singkat", "Ringkas"],
                        ["rinci", "Terperinci"],
                      ]
                    : [
                        ["tidak", "Tidak"],
                        ["ya", "Ya"],
                      ]
              ).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={
                [
                  "name",
                  "sex",
                  "activity",
                  "objective",
                  "frame",
                  "zone",
                  "diet",
                  "allergies",
                ].includes(k)
                  ? "text"
                  : k === "birthday" || k === "startDate"
                    ? "date"
                    : "number"
              }
              step="any"
              min={k === "weekly" ? undefined : "0.01"}
              value={value[k] || ""}
              onChange={(e) => change({ ...value, [k]: e.target.value })}
            />
          )}
        </label>
      ))}
    </div>
  );
}
export function Import({
  data,
  save,
}: {
  data: Diary;
  save: (d: Diary) => void;
}) {
  const [reading, read] = useState(false),
    [source, set] = useState<Source>(),
    [us, american] = useState(false),
    [error, warn] = useState(""),
    [edited, edit] = useState<Profile>({}),
    [include, toggle] = useState(!Object.keys(data.profile).length);
  const result = useMemo(
    () => (source ? preview(source, data, us) : null),
    [source, data, us],
  );
  const profile = { ...data.profile, ...result?.profile, ...edited };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (result)
          save({
            ...data,
            foods: [
              ...data.foods.map((f) => result.enriched.get(f) ?? f),
              ...result.foods,
            ],
            weights: [...data.weights, ...result.weights],
            walking: [...(data.walking || []), ...result.walking],
            hydration: [...(data.hydration || []), ...result.hydration],
            workouts: [...(data.workouts || []), ...result.workouts],
            profile: include ? profile : data.profile,
          });
      }}
    >
      <p>
        Pilih ekspor PlateLens (.json), CSV, atau cadangan JSON Porsi. File
        dibaca di perangkat ini. Cek satuan dan tanggal sebelum menyimpan.
      </p>
      <label className="upload">
        <FileUp /> Pilih JSON atau CSV
        <input
          hidden
          type="file"
          disabled={reading}
          accept=".csv,.json,.tsv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            read(true);
            set(undefined);
            edit({});
            warn("");
            try {
              const raw = await file.text();
              await new Promise<void>((done) =>
                requestAnimationFrame(() => setTimeout(done, 0)),
              );
              set(decode(raw));
            } catch (err) {
              warn("Gagal membaca file. " + (err as Error).message);
            } finally {
              read(false);
            }
          }}
        />
      </label>
      {reading && (
        <Progress
          label="Memeriksa isi file"
          hint="Menyiapkan pratinjau impor di perangkat ini."
        />
      )}
      {error && <p role="alert">{error}</p>}
      {source && result && (
        <>
          {!result.foods.length &&
            !result.weights.length &&
            !result.hydration.length &&
            !result.workouts.length &&
            !result.walking.length &&
            !result.duplicates &&
            !Object.keys(result.profile).length && (
              <p role="alert">
                Belum ada data yang dikenali. Periksa struktur file dan pemetaan
                kolom.
              </p>
            )}
          {source.plate && (
            <p>
              <strong>PlateLens terdeteksi</strong> · {source.rows[0]?.date} –{" "}
              {source.rows.at(-1)?.date}. Data akun, obrolan, foto dan lokasi
              GPS tidak disalin.
            </p>
          )}
          {!source.plate && source.headers.length > 0 && (
            <details open={result.issues.length > 0}>
              <summary>Cocokkan kolom data</summary>
              <div className="fields">
                {Object.entries(captions).map(([key, label]) => (
                  <label key={key}>
                    {String(label)}
                    <select
                      value={source.mapping[key]}
                      onChange={(e) =>
                        set({
                          ...source,
                          mapping: { ...source.mapping, [key]: e.target.value },
                        })
                      }
                    >
                      <option value="">Abaikan</option>
                      {source.headers.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </details>
          )}
          {!source.plate && (
            <label className="line">
              <input
                type="checkbox"
                checked={us}
                onChange={(e) => american(e.target.checked)}
              />
              Bulan dulu (MM/DD/YYYY). Default DD/MM/YYYY atau ISO.
            </label>
          )}
          <h3>
            {result.foods.length} makanan · {result.weights.length} catatan
            berat
          </h3>
          {(source.plate ||
            result.hydration.length + result.workouts.length > 0) && (
            <p>
              {result.hydration.length} catatan hidrasi ·{" "}
              {result.workouts.length} olahraga
            </p>
          )}
          <p>
            {result.duplicates} duplikat dilewati · {result.issues.length}{" "}
            masalah
          </p>
          {!!result.enriched.size && (
            <div className="energyResult">
              <p>
                Impor juga melengkapi nutrisi {result.enriched.size} makanan
                yang cocok. Untuk melewati entri baru dan mempertahankan profil,
                pilih opsi ini.
              </p>
              <button
                className="small wide"
                type="button"
                onClick={() =>
                  save({
                    ...data,
                    foods: data.foods.map((f) => result.enriched.get(f) ?? f),
                  })
                }
              >
                Lengkapi nutrisi saja
              </button>
            </div>
          )}
          {!!result.walking.length && (
            <p>{result.walking.length} hari dengan jumlah langkah</p>
          )}
          {result.issues.length > 0 && (
            <details>
              <summary>Data yang dilewati</summary>
              {result.issues.map((x, i) => (
                <p key={i}>{x}</p>
              ))}
            </details>
          )}
          {result.unknown > 0 && (
            <p>{result.unknown} waktu makan tidak dikenali, masuk Camilan.</p>
          )}
          {result.missing > 0 && (
            <p>
              {result.missing} entri punya makro kosong. Nilai kosong dihitung
              0.
            </p>
          )}
          <div className="preview">
            {result.foods.map((r, i) => (
              <p key={i}>
                {r.date} · {r.meal} · {r.name} · {Math.round(r.kcal)} kkal · P{" "}
                {round(r.p)} / K {round(r.c)} / L {round(r.f)} g
              </p>
            ))}
            {result.weights.map((w) => (
              <p key={w.date}>
                {w.date} · {w.kg} kg
              </p>
            ))}
          </div>
          <label className="line">
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => toggle(e.target.checked)}
            />
            Simpan profil & target di bawah
          </label>
          {include && (
            <>
              <p>
                {Object.keys(result.profile).length
                  ? "Dari file: " +
                    (Object.keys(result.profile) as Key[])
                      .map(
                        (k) =>
                          labels[k] +
                          (data.profile[k]
                            ? " (sebelumnya " + data.profile[k] + ")"
                            : ""),
                      )
                      .join(", ")
                  : "Profil tidak ditemukan. Isi manual jika perlu. Data lama tetap ditampilkan."}
              </p>
              <Fields value={profile} change={(v) => edit(v)} />
            </>
          )}
          <button
            className="primary"
            disabled={
              !result.enriched.size &&
              !result.foods.length &&
              !result.weights.length &&
              !result.hydration.length &&
              !result.workouts.length &&
              !result.walking.length &&
              (!include ||
                JSON.stringify(profile) === JSON.stringify(data.profile))
            }
          >
            Impor data terpilih
          </button>
        </>
      )}
    </form>
  );
}
