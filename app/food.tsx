import { aiSource } from "./ai-source";
import { Progress, Dots } from "./progress";
import { FoodDrafts, compact } from "./coach";
import { NutrientFields, scaleNutrients } from "./nutrients";
import { sum, n, fmt } from "./metrics";
import { useState, useRef, useEffect } from "react";
import { Food, meals, round } from "./data";
import { Camera, Search, Mic } from "lucide-react";
import { cloud } from "./cloud";

export function Editor({
  ai,
  signedIn,
  seed,
  mode,
  save,
  remove,
  recent,
  multi,
}: {
  ai: boolean;
  signedIn: boolean;
  seed: Food;
  mode: string;
  save: (f: Food) => void;
  remove?: () => void;
  recent: Food[];
  multi: (items: Food[]) => void;
}) {
  const photo = ["Foto", "Galeri"].includes(mode);
  const [batch, split] = useState<Food[]>([]),
    [correction, correct] = useState(""),
    [estimated, mark] = useState(false);
  const [raw, read] = useState(""),
    [fallback, switchText] = useState(false);
  const voice = mode === "Suara",
    text = voice || mode === "Teks" || fallback;
  const [portion, slide] = useState(100),
    [listening, listen] = useState(false),
    [retain, remember] = useState(false);
  const recorder = useRef<any>(null),
    thumb = useRef("");
  useEffect(() => () => recorder.current?.abort(), []);
  function dictate() {
    if (listening) {
      recorder.current?.stop();
      return;
    }
    const Speech =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Speech) {
      say(
        "Browser ini belum mendukung pengenalan suara. Gunakan dikte keyboard atau ketik deskripsi.",
      );
      return;
    }
    const speech = new Speech();
    speech.lang = "id-ID";
    recorder.current = speech;
    speech.onresult = (e: any) =>
      describe(e.results[0][0].transcript.slice(0, 800));
    speech.onend = () => listen(false);
    speech.onerror = () =>
      say("Suara belum terbaca. Periksa izin mikrofon atau ketik langsung.");
    try {
      speech.start();
      listen(true);
      say("");
    } catch {
      speech.onerror();
    }
  }
  const [r, set] = useState(seed),
    [base, scale] = useState(seed),
    [msg, say] = useState(""),
    [source, setSource] = useState(""),
    [code, barcode] = useState(""),
    [busy, wait] = useState(false);
  function fill(row: Food) {
    const x = {
      ...row,
      originId: seed.originId,
      time: r.time,
      favorite: seed.favorite,
      date: r.date,
      meal: r.meal,
    };
    slide(100);
    set(x);
    scale(x);
  }
  async function lookup(value: string) {
    wait(true);
    say("Mencari produk");
    try {
      if (!/^\d{8,14}$/.test(value)) throw Error();
      const x = await (
        await fetch(
          "https://world.openfoodfacts.org/api/v2/product/" +
            value +
            ".json?fields=product_name,nutriments",
          { signal: AbortSignal.timeout(20000) },
        )
      ).json();
      const n = x.product.nutriments;
      if (!x.product.product_name || n["energy-kcal_100g"] == null)
        throw Error();
      fill({
        ...r,
        name: x.product.product_name,
        grams: 100,
        kcal: +n["energy-kcal_100g"],
        p: +n.proteins_100g || 0,
        c: +n.carbohydrates_100g || 0,
        f: +n.fat_100g || 0,
      });
      say(
        "Open Food Facts · per 100 g atau 100 ml. Sesuaikan jumlah, cek makro kosong yang tercatat 0.",
      );
    } catch {
      say(
        "Produk tidak ditemukan atau layanan tidak tersedia. Isi manual di bawah.",
      );
    } finally {
      wait(false);
    }
  }
  const [description, describe] = useState("");
  async function estimate(payload: { image: string } | { text: string }) {
    wait(true);
    setSource("");
    say(
      "image" in payload
        ? "Menganalisis foto makanan"
        : correction.trim()
          ? "Memperbarui estimasi"
          : "Menghitung estimasi nutrisi",
    );
    try {
      const token = (await cloud.auth.getSession()).data.session?.access_token;
      if (!token) return say("Masuk dulu lewat Profil dengan akun pemilik.");
      const res = await fetch("/api/scan", {
        method: "POST",
        signal: AbortSignal.timeout(55000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ ...payload, task: "items" }),
      });
      const result = await res.json();
      const item = result.foods?.[0] || result;
      if (!res.ok || item.error) {
        if (photo) switchText(true);
        return say(item.error || "Analisis gagal. Coba lagi.");
      }
      setSource(aiSource(res));
      mark(true);
      correct("");
      if (result.foods?.length > 1) {
        split(
          result.foods.map((f: Food) => ({
            ...f,
            meal: r.meal,
            date: r.date,
            time: r.time,
          })),
        );
        say("");
        return;
      }
      split([]);
      fill({
        ...r,
        nutrients: item.nutrients,
        name: item.name,
        ingredients: item.ingredients,
        grams: item.grams || undefined,
        kcal: item.kcal,
        p: item.p,
        c: item.c,
        f: item.f,
      });
      say(
        "Estimasi untuk seluruh hidangan. Cek porsi, minyak dan saus sebelum menyimpan.",
      );
    } catch {
      if (photo) switchText(true);
      say("Tidak bisa terhubung. Coba lagi atau isi manual.");
    } finally {
      wait(false);
    }
  }
  async function scan(file: File) {
    wait(true);
    say("Memproses foto");
    try {
      const img = await createImageBitmap(file);
      const ratio = Math.min(1, 1200 / Math.max(img.width, img.height)),
        canvas = document.createElement("canvas");
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      if (mode === "Label") {
        say("Membaca label di perangkat ini");
        const { readLabel } = await import("./label");
        const { text, kcal, grams, p, c, f } = await readLabel(canvas);
        read(text);
        fill({ ...r, grams, kcal: kcal ?? 0, p: p ?? 0, c: c ?? 0, f: f ?? 0 });
        say(
          kcal === undefined
            ? "Energi belum terbaca. Cek label dan isi nilai yang kosong."
            : "Cocokkan angka dengan takaran saji. Nilai yang tidak terbaca ditampilkan sebagai 0.",
        );
      } else if (mode === "Barcode") {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const value = new BrowserMultiFormatReader()
          .decodeFromCanvas(canvas)
          .getText();
        barcode(value);
        await lookup(value);
      } else {
        const tiny = document.createElement("canvas");
        tiny.width = tiny.height = 112;
        const side = Math.min(canvas.width, canvas.height);
        tiny
          .getContext("2d")!
          .drawImage(
            canvas,
            (canvas.width - side) / 2,
            (canvas.height - side) / 2,
            side,
            side,
            0,
            0,
            112,
            112,
          );
        thumb.current = tiny.toDataURL("image/webp", 0.52);
        await estimate({ image: canvas.toDataURL("image/jpeg", 0.78) });
      }
    } catch {
      say("Foto belum terbaca. Coba foto lebih jelas atau isi manual.");
    } finally {
      wait(false);
    }
  }
  const working = busy && (
    <Progress
      variant="pinned"
      label={msg}
      hint={
        mode === "Label"
          ? "Pembaca label berjalan di perangkatmu. Proses pertama bisa lebih lama."
          : "Masih diproses. Biarkan formulir ini terbuka sampai hasilnya muncul."
      }
    />
  );
  const revise = estimated && (
    <>
      <label>
        Koreksi dengan AI
        <input
          maxLength={500}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          value={correction}
          onChange={(e) => correct(e.target.value)}
          placeholder="Misalnya telur hanya satu"
        />
      </label>
      <small>
        Koreksi dan draf porsi bisa dikirim ke OpenRouter atau NVIDIA NIM.
        Terapkan atau kosongkan koreksi sebelum menyimpan.
      </small>
      <button
        type="button"
        className="small wide"
        disabled={busy || !correction.trim()}
        onClick={() =>
          estimate({
            text: JSON.stringify({
              draft: compact(batch.length ? batch : [r]),
              correction,
            }),
          })
        }
      >
        Perbarui estimasi
      </button>
    </>
  );
  if (batch.length)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !correction.trim())
            multi(
              batch.map((f, i) => ({
                ...f,
                ...(i === 0 && retain && thumb.current
                  ? { thumb: thumb.current }
                  : {}),
              })),
            );
        }}
      >
        {working}
        <p>
          {fmt(r.date)} · Estimasi {batch.length} item. Ubah gram untuk
          menyesuaikan nutrisi atau buang item yang tidak sesuai.
        </p>
        <fieldset disabled={busy}>
          <FoodDrafts foods={batch} change={split} />
          {revise}
        </fieldset>
        {!busy && source && <small>Estimasi dari {source}</small>}
        {!busy && msg && <p role="status">{msg}</p>}
        <button className="primary" disabled={busy || !!correction.trim()}>
          Simpan {batch.length} item · {n(sum(batch, "kcal") || 0)} kkal
        </button>
      </form>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !correction.trim() && r.name.trim())
          save({
            ...r,
            ...(retain && thumb.current ? { thumb: thumb.current } : {}),
            p: r.p || 0,
            c: r.c || 0,
            f: r.f || 0,
            name: r.name.trim(),
          });
      }}
    >
      {working}
      <fieldset disabled={busy} aria-busy={busy}>
        {mode === "Barcode" && (
          <div className="line">
            <input
              placeholder="Nomor barcode"
              inputMode="numeric"
              value={code}
              onChange={(e) => barcode(e.target.value)}
            />
            <button
              type="button"
              className="small"
              onClick={() => lookup(code)}
            >
              <Search size={18} />
              Cari
            </button>
          </div>
        )}
        {(photo || text) && (!ai || !signedIn) && (
          <p>
            {!ai
              ? "AI belum aktif. Pemilik perlu memasang kunci API di server."
              : "Masuk lewat Profil dengan akun pemilik untuk menggunakan AI."}{" "}
            Input manual tetap tersedia.
          </p>
        )}
        {text && ai && signedIn && (
          <>
            {voice && (
              <>
                <button type="button" className="wide small" onClick={dictate}>
                  {listening ? <Dots /> : <Mic />}
                  {listening ? "Selesai mendengarkan" : "Mulai dikte"}
                </button>
                <small>Suara diproses oleh layanan dikte browser.</small>
              </>
            )}
            <label>
              Deskripsi dan porsi
              <textarea
                rows={3}
                maxLength={800}
                placeholder="Nasi 1 centong, 2 telur ceplok, dan teh manis satu gelas"
                value={description}
                onChange={(e) => describe(e.target.value)}
              />
            </label>
            <p>
              Deskripsi bisa dikirim ke OpenRouter atau NVIDIA NIM. Hasilnya
              bisa kamu edit.
            </p>
            <button
              className="primary"
              type="button"
              disabled={busy || !description.trim()}
              onClick={() => estimate({ text: description.trim() })}
            >
              {busy ? "Sedang diproses…" : "Hitung estimasi"}
            </button>
          </>
        )}
        {(mode === "Barcode" ||
          mode === "Label" ||
          (photo && ai && signedIn)) && (
          <>
            <p>
              {photo
                ? "Foto bisa dikirim ke OpenRouter atau NVIDIA NIM untuk estimasi nutrisi."
                : mode === "Label"
                  ? "Foto label diproses di browser. Model pembaca diunduh saat pertama dipakai."
                  : "Foto kode batang atau ketik nomornya untuk mencari di Open Food Facts."}
            </p>
            {photo && (
              <label className="line">
                <input
                  type="checkbox"
                  checked={retain}
                  onChange={(e) => remember(e.target.checked)}
                />
                Simpan thumbnail di jurnal
              </label>
            )}
            {mode === "Label" && (
              <p>Pastikan takaran saji dan nilai gizi terlihat utuh.</p>
            )}
            <label className="upload">
              <Camera />
              Ambil atau pilih foto
              <input
                hidden
                type="file"
                accept="image/*"
                capture={mode === "Foto" ? "environment" : undefined}
                disabled={busy}
                onChange={(e) => {
                  if (e.target.files?.[0]) scan(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </>
        )}
        {revise}
        {!busy && source && <small>Estimasi dari {source}</small>}
        {!busy && msg && <p role="status">{msg}</p>}
        {photo && thumb.current && (
          <img
            width="86"
            height="86"
            style={{ borderRadius: 15 }}
            src={thumb.current}
            alt="Foto yang dipilih"
          />
        )}
        {raw && (
          <details>
            <summary>Hasil baca label</summary>
            <p className="reply">{raw}</p>
          </details>
        )}
        {mode === "Tambah" && recent.length > 0 && (
          <>
            <p>Pakai lagi</p>
            <div className="chips">
              {recent.map((food, i) => (
                <button type="button" key={i} onClick={() => fill(food)}>
                  {food.name}
                </button>
              ))}
            </div>
          </>
        )}
        <label>
          Nama makanan
          <input
            required
            value={r.name}
            placeholder="Misalnya nasi ayam"
            onChange={(e) => set({ ...r, name: e.target.value })}
          />
        </label>
        <label>
          Bahan makanan
          <input
            value={r.ingredients || ""}
            placeholder="Opsional, pisahkan dengan koma"
            onChange={(e) => set({ ...r, ingredients: e.target.value })}
          />
        </label>
        <label>
          Jam makan
          <input
            type="time"
            value={r.time || ""}
            onChange={(e) => set({ ...r, time: e.target.value })}
          />
        </label>
        {Boolean(base.kcal || base.grams) && (
          <label>
            Sesuaikan porsi · {portion}%
            <input
              type="range"
              min={5}
              max={300}
              step={5}
              value={portion}
              onChange={(e) => {
                const v = Number(e.target.value);
                slide(v);
                const next = {
                  ...r,
                  nutrients: scaleNutrients(base.nutrients, v / 100),
                };
                for (const k of ["grams", "kcal", "p", "c", "f"] as const)
                  if (base[k] != null) next[k] = round((base[k]! * v) / 100);
                set(next);
              }}
            />
          </label>
        )}
        <div className="fields">
          <label>
            Tanggal
            <input
              type="date"
              required
              value={r.date}
              onChange={(e) => set({ ...r, date: e.target.value })}
            />
          </label>
          <label>
            Waktu makan
            <select
              value={r.meal}
              onChange={(e) => set({ ...r, meal: e.target.value })}
            >
              {meals.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          {(["grams", "kcal", "p", "c", "f"] as const).map((k, i) => (
            <label key={k}>
              {
                [
                  "Porsi (g)",
                  "Energi (kkal)",
                  "Protein (g)",
                  "Karbohidrat (g)",
                  "Lemak (g)",
                ][i]
              }
              <input
                type="number"
                required={k === "kcal"}
                placeholder={k === "grams" ? "Opsional" : "0"}
                min={k === "grams" ? 0.01 : 0}
                step="any"
                value={r[k] ?? ""}
                onChange={(e) => {
                  const value = e.target.valueAsNumber;
                  const next = {
                    ...r,
                    [k]: Number.isFinite(value) ? value : undefined,
                  };
                  if (k === "grams" && base.grams && value > 0)
                    for (const prop of ["kcal", "p", "c", "f"] as const)
                      next[prop] = round(
                        ((base[prop] || 0) * value) / base.grams,
                      );
                  if (k === "grams" && base.grams && value > 0)
                    next.nutrients = scaleNutrients(
                      base.nutrients,
                      value / base.grams,
                    );
                  if (k !== "grams" || !base.grams) {
                    scale(next);
                    slide(100);
                  } else slide(Math.round((value / base.grams) * 100) || 100);
                  set(next);
                }}
              />
            </label>
          ))}
        </div>
        <NutrientFields
          food={r}
          change={(v) => {
            set(v);
            scale(v);
            slide(100);
          }}
        />
        {base.grams && (
          <p>
            Ubah gram untuk menyesuaikan kalori dan makro secara proporsional.
          </p>
        )}
        <button disabled={busy || !!correction.trim()} className="primary">
          Simpan makanan
        </button>
        {remove && (
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm("Hapus makanan ini?")) remove();
            }}
          >
            Hapus makanan
          </button>
        )}
      </fieldset>
    </form>
  );
}
