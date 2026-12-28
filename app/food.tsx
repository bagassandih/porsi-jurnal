import { recordFeedback, feedbackFile, clearFeedback } from "./review-feedback";
import { groupDraftFoods, emptyComponent } from "./meal-group";
import { MealGrouping } from "./meal-group-ui";
import {
  adjustedRange,
  checkCookedNoodles,
  cleanReviewInfo,
  type MealReview,
} from "./meal-review";
import { aiSource } from "./ai-source";
import { Progress, Dots } from "./progress";
import { FoodDrafts, compact } from "./coach";
import { NutrientFields, scaleNutrients } from "./nutrients";
import { sum, n, fmt } from "./metrics";
import { useState, useRef, useEffect } from "react";
import { Food, meals, round } from "./data";
import {
  Camera,
  Search,
  Mic,
  ImagePlus,
  ScanLine,
  Square,
  X,
} from "lucide-react";
import { photoCanvas, mealImage } from "./photo";
import { speechEngine, startDictation, type MicState } from "./dictation";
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
    [groupTogether, setGroupTogether] = useState(true),
    [groupName, setGroupName] = useState(""),
    [correction, correct] = useState(""),
    [estimated, mark] = useState(false);
  const [raw, read] = useState(""),
    [fallback, switchText] = useState(false);
  const voice = mode === "Suara",
    text = voice || mode === "Teks" || (fallback && !photo);
  const [portion, slide] = useState(100),
    [micState, setMic] = useState<MicState>("idle"),
    [selectedPhoto, preview] = useState(""),
    [photoHint, setPhotoHint] = useState(""),
    [contextPhoto, setContextPhoto] = useState(""),
    [originalPhoto, setOriginalPhoto] = useState(""),
    [crop, setCrop] = useState(100),
    [review, setReview] = useState<MealReview | null>(null),
    [feedback, setFeedback] = useState(false),
    [reason, setReason] = useState(""),
    [retain, remember] = useState(false);
  const originalDraft = useRef<Food[]>([]);
  const listening = micState !== "idle";
  const recorder = useRef<ReturnType<typeof startDictation>>(null),
    camera = useRef<HTMLInputElement>(null),
    gallery = useRef<HTMLInputElement>(null),
    contextPicker = useRef<HTMLInputElement>(null),
    thumb = useRef("");
  useEffect(() => {
    if (!voice) return;
    const stop = () => recorder.current?.cancel();
    const visibility = () => {
      if (document.hidden) stop();
    };
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", visibility);
      recorder.current?.cancel(true);
    };
  }, [voice]);
  function dictate() {
    if (listening) return recorder.current?.stop();
    const Speech = speechEngine();
    if (!Speech)
      return say(
        "Browser ini belum mendukung dikte. Ketuk kolom deskripsi lalu gunakan mikrofon keyboard.",
      );
    if (description.length >= 800)
      return say("Deskripsi sudah mencapai 800 karakter.");
    recorder.current = startDictation(
      Speech,
      description,
      describe,
      (status, info) => {
        setMic(status);
        say(info);
      },
    );
  }
  const [r, set] = useState(seed),
    [base, scale] = useState(seed),
    [msg, say] = useState(""),
    [source, setSource] = useState(""),
    [examplePortion, setExamplePortion] = useState(false),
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
  async function estimate(payload: {
    image?: string;
    text?: string;
    contextImage?: string;
    review?: boolean;
  }) {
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
        signal: AbortSignal.timeout(59000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          ...payload,
          task: "items",
          ...("image" in payload && fallback ? { retryPhoto: true } : {}),
        }),
      });
      const result = await res.json().catch(() => null);
      if (!result) {
        if (photo) switchText(true);
        return say(
          res.status === 413
            ? "Ukuran foto terlalu besar. Pilih foto yang lebih kecil."
            : "Jawaban pemindai belum diterima. Coba lagi.",
        );
      }
      const item = result.foods?.[0] || result;
      if (!res.ok || item.error) {
        if (photo) {
          switchText(true);
          if (photoHint.trim()) describe(photoHint.trim());
        }
        return say(item.error || "Analisis gagal. Coba lagi.");
      }
      if ("image" in payload) switchText(false);
      setReview(result.review ? cleanReviewInfo(result.review) : null);
      if (!correction.trim()) {
        setGroupName(result.review?.mealName || result.mealName || "");
        setGroupTogether(Boolean(result.review || result.mealName));
      }
      setExamplePortion(
        ["CLIP", "Contoh kotak"].includes(
          res.headers.get("X-Porsi-Provider") || "",
        ),
      );
      setSource(aiSource(res));
      mark(true);
      correct("");
      if (result.foods?.length >= 1) {
        originalDraft.current = result.foods.map((f: Food) => ({
          ...f,
          date: r.date,
          meal: r.meal,
        }));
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
    } catch (err) {
      if (photo) switchText(true);
      say(
        err instanceof Error && err.name === "TimeoutError"
          ? "Waktu tunggu AI habis. Coba lagi atau isi manual."
          : "Tidak bisa terhubung. Coba lagi atau isi manual.",
      );
    } finally {
      wait(false);
    }
  }
  async function scan(file: File) {
    wait(true);
    say("Memproses foto");
    try {
      const canvas = await photoCanvas(file);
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
        const jpeg = mealImage(canvas);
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
        if (estimated) fill(seed);
        preview(jpeg);
        setOriginalPhoto(jpeg);
        setCrop(100);
        setReview(null);
        setSource("");
        setExamplePortion(false);
        mark(false);
        switchText(false);
        correct("");
        say("");
        if (photo && ai && signedIn) {
          await estimate({ image: jpeg, review: true });
        }
      }
    } catch {
      say(
        photo
          ? "Foto tidak bisa dibuka. Pilih ulang dari galeri atau coba gambar JPG atau PNG."
          : "Foto belum terbaca. Coba foto lebih jelas atau isi manual.",
      );
    } finally {
      wait(false);
    }
  }
  function chooseFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (file && !busy) void scan(file);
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
  const portionNote = examplePortion && estimated && (
    <p className="reply" role="status">
      Pemindai cadangan memakai contoh porsi. Berat tidak diukur dari foto. Cek
      jenis makanan dan gramnya sebelum menyimpan.
    </p>
  );
  if (batch.length)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !correction.trim()) {
            const group = crypto.randomUUID();
            if (feedback && selectedPhoto)
              void recordFeedback(
                selectedPhoto,
                originalDraft.current,
                batch,
                reason,
              );
            multi(
              groupDraftFoods(batch, groupTogether, groupName, group).map(
                (f, i) => ({
                  ...f,
                  ...(i === 0 && retain && thumb.current
                    ? { thumb: thumb.current }
                    : {}),
                }),
              ),
            );
          }
        }}
      >
        {working}
        <p>
          {fmt(r.date)} · Estimasi {batch.length} item. Ubah gram untuk
          menyesuaikan nutrisi atau buang item yang tidak sesuai.
        </p>
        {photo && selectedPhoto && (
          <div className="photoPreview">
            <img src={selectedPhoto} alt="Foto makanan untuk dibandingkan" />
          </div>
        )}
        {review && (
          <div className="draft">
            <b>Hasil pengamatan foto</b>
            <small>
              Wadah {review.container} · Isi {review.fill} · Minyak {review.oil}
            </small>
            {review.visible.length > 0 && (
              <small>Terlihat {review.visible.join(", ")}</small>
            )}
            {review.uncertain.length > 0 && (
              <small>
                Belum pasti {review.uncertain.join(", ")}. Cek lapisan bawah.
              </small>
            )}
            {review.assumptions.map((a, i) => (
              <small key={i}>{a}</small>
            ))}
            {review.range &&
              (() => {
                const range = adjustedRange(
                  review,
                  batch,
                  originalDraft.current,
                );
                return (
                  range && (
                    <small>
                      Rentang perkiraan {n(range.low)}–{n(range.high)} kkal
                    </small>
                  )
                );
              })()}
            {photo && selectedPhoto && (
              <details>
                <summary>Koreksi pengamatan (opsional)</summary>
                <div className="chips">
                  {[
                    "Ada makanan tertutup",
                    "Berminyak / warung",
                    "Porsi penuh",
                  ].map((h) => (
                    <button
                      type="button"
                      disabled={busy}
                      key={h}
                      onClick={() => {
                        const hint = [photoHint, h].filter(Boolean).join("; ");
                        setPhotoHint(hint);
                        estimate({
                          image: selectedPhoto,
                          text: hint,
                          review: true,
                          ...(contextPhoto
                            ? { contextImage: contextPhoto }
                            : {}),
                        });
                      }}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
        {portionNote}
        {photo && checkCookedNoodles(batch).length > 0 && (
          <p role="status">
            Cek {checkCookedNoodles(batch).join(", ")}. Kalorinya cukup tinggi
            untuk bihun polos matang. Periksa apakah estimasi memakai berat
            kering.
          </p>
        )}
        <fieldset disabled={busy}>
          {batch.length > 1 && (
            <MealGrouping
              enabled={groupTogether}
              change={setGroupTogether}
              name={groupName}
              rename={setGroupName}
            />
          )}
          <FoodDrafts foods={batch} change={split} />
          {batch.length < 8 && (
            <button
              type="button"
              className="small wide"
              onClick={() => split([...batch, emptyComponent(batch[0])])}
            >
              + Tambah komponen
            </button>
          )}
          {revise}
        </fieldset>
        {!busy && source && <small>Estimasi dari {source}</small>}
        {!busy && msg && <p role="status">{msg}</p>}
        {photo && (
          <details className="draft">
            <summary>Catatan evaluasi opsional</summary>
            <label className="line">
              <input
                type="checkbox"
                checked={feedback}
                onChange={(e) => setFeedback(e.target.checked)}
              />
              Simpan perbandingan estimasi dan edit di perangkat ini
            </label>
            <small>
              Termasuk hash foto dan angka makanan. Maksimal 20 catatan, tanpa
              berkas foto. Ekspor hanya jika ingin membagikannya.
            </small>
            {feedback && (
              <input
                maxLength={160}
                placeholder="Alasan koreksi (opsional)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
            <button
              type="button"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([feedbackFile()], { type: "application/json" }),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = "porsi-evaluasi.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Ekspor catatan lokal
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm("Hapus catatan evaluasi lokal?")) clearFeedback();
              }}
            >
              Hapus catatan lokal
            </button>
          </details>
        )}
        <button className="primary" disabled={busy || !!correction.trim()}>
          Simpan {batch.length} item · {n(sum(batch, "kcal") || 0)} kkal
        </button>
      </form>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !listening && !correction.trim() && r.name.trim())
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
        {!photo && !busy && voice && msg && <p role="status">{msg}</p>}
        {(mode === "Barcode" ||
          mode === "Label" ||
          (photo && ai && signedIn)) && (
          <>
            <p>
              {photo
                ? "Cek foto sebelum memindai. Saat dipindai, foto dapat dikirim ke OpenRouter atau NVIDIA NIM."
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
            <div className="photoChoices">
              <input
                ref={camera}
                hidden
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => chooseFile(e.currentTarget)}
              />
              <input
                ref={gallery}
                hidden
                type="file"
                accept="image/*,.heic,.heif"
                onChange={(e) => chooseFile(e.currentTarget)}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => camera.current?.click()}
              >
                <Camera size={21} />
                Kamera
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => gallery.current?.click()}
              >
                <ImagePlus size={21} />
                Pilih dari galeri
              </button>
            </div>
            {photo && selectedPhoto && (
              <>
                <div className="photoPreview">
                  <img src={selectedPhoto} alt="Pratinjau foto makanan" />
                  <button
                    className="close"
                    type="button"
                    aria-label="Lepas foto"
                    onClick={() => {
                      preview("");
                      setPhotoHint("");
                      setContextPhoto("");
                      setOriginalPhoto("");
                      setReview(null);
                      thumb.current = "";
                      remember(false);
                      if (!estimated) say("");
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
                {!estimated && !busy && (
                  <details className="draft">
                    <summary>Opsi foto (opsional)</summary>
                    <label>
                      Potong area foto · {crop}%
                      <input
                        type="range"
                        min={40}
                        max={100}
                        step={5}
                        value={crop}
                        onChange={async (e) => {
                          const value = +e.target.value;
                          setCrop(value);
                          if (!originalPhoto) return;
                          const img = new Image();
                          img.src = originalPhoto;
                          await img.decode().catch(() => {});
                          if (!img.naturalWidth) return;
                          const canvas = document.createElement("canvas");
                          const w = Math.round(
                              (img.naturalWidth * value) / 100,
                            ),
                            h = Math.round((img.naturalHeight * value) / 100);
                          canvas.width = w;
                          canvas.height = h;
                          canvas
                            .getContext("2d")
                            ?.drawImage(
                              img,
                              (img.naturalWidth - w) / 2,
                              (img.naturalHeight - h) / 2,
                              w,
                              h,
                              0,
                              0,
                              w,
                              h,
                            );
                          preview(mealImage(canvas));
                        }}
                      />
                    </label>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif"
                      hidden
                      ref={contextPicker}
                      onChange={async (e) => {
                        const file = e.currentTarget.files?.[0];
                        e.currentTarget.value = "";
                        if (!file) return;
                        try {
                          setContextPhoto(mealImage(await photoCanvas(file)));
                        } catch {
                          say("Screenshot menu tidak bisa dibuka.");
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="small"
                      onClick={() => contextPicker.current?.click()}
                    >
                      Lampirkan screenshot menu
                    </button>
                    <small>
                      Saat dipindai, foto dan screenshot dikirim ke layanan AI.
                      Screenshot dipakai sebagai konteks pesanan.
                    </small>
                    {contextPhoto && (
                      <div className="photoPreview">
                        <img src={contextPhoto} alt="Konteks menu" />
                        <button
                          type="button"
                          className="close"
                          onClick={() => setContextPhoto("")}
                          aria-label="Lepas screenshot"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    )}
                    <div className="chips">
                      {[
                        "Ada lapisan tersembunyi",
                        "Berminyak / warung",
                        "Porsi penuh",
                      ].map((h) => (
                        <button
                          type="button"
                          key={h}
                          aria-pressed={photoHint.includes(h)}
                          onClick={() =>
                            setPhotoHint((old) =>
                              old.includes(h)
                                ? old
                                    .replace(h, "")
                                    .replace(/;\s*;/g, ";")
                                    .trim()
                                : [old, h].filter(Boolean).join("; "),
                            )
                          }
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                    <label>
                      Isi foto (opsional)
                      <textarea
                        maxLength={800}
                        rows={2}
                        value={photoHint}
                        onChange={(e) => setPhotoHint(e.target.value)}
                        placeholder="Tambahkan detail jika ada makanan yang tertutup"
                      />
                      <small>
                        Sebutkan lapisan atau lauk yang tertutup. Tambahkan
                        berat jika diketahui.
                      </small>
                    </label>
                  </details>
                )}
                {!estimated && (
                  <button
                    className="primary"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      estimate({
                        image: selectedPhoto,
                        review: true,
                        ...(contextPhoto ? { contextImage: contextPhoto } : {}),
                        ...(photoHint.trim() ? { text: photoHint.trim() } : {}),
                      })
                    }
                  >
                    <ScanLine size={18} />
                    {busy
                      ? "Memindai…"
                      : fallback
                        ? "Coba pindai lagi"
                        : "Pindai foto"}
                  </button>
                )}
              </>
            )}
          </>
        )}
        {portionNote}
        {revise}
        {!busy && source && <small>Estimasi dari {source}</small>}
        {!busy && !voice && msg && <p role="status">{msg}</p>}
        {text && ai && signedIn && (
          <>
            {voice && (
              <>
                <button
                  type="button"
                  className={listening ? "wide small micActive" : "wide small"}
                  onClick={dictate}
                  disabled={micState === "stopping"}
                  aria-pressed={listening}
                >
                  {listening ? (
                    <Square size={16} fill="currentColor" />
                  ) : (
                    <Mic size={18} />
                  )}
                  {listening
                    ? "Selesai"
                    : description
                      ? "Lanjutkan dikte"
                      : "Mulai dikte"}
                </button>
                <div className="micStatus" role="status">
                  {listening && <Dots />}
                  {
                    {
                      idle: "Suara diproses oleh layanan dikte browser.",
                      starting: "Mengaktifkan mikrofon…",
                      listening: "Mendengarkan… Tekan Selesai untuk mengedit.",
                      resuming: "Menyambung kembali…",
                      stopping: "Menyelesaikan dikte…",
                    }[micState]
                  }
                </div>
              </>
            )}
            <label>
              Deskripsi dan porsi
              <textarea
                rows={3}
                maxLength={800}
                placeholder="Nasi 1 centong, 2 telur ceplok, dan teh manis satu gelas"
                readOnly={listening}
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
              disabled={busy || listening || !description.trim()}
              onClick={() => estimate({ text: description.trim() })}
            >
              {busy ? "Sedang diproses…" : "Hitung estimasi"}
            </button>
          </>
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
        <button
          disabled={busy || listening || !!correction.trim()}
          className="primary"
        >
          Simpan makanan
        </button>
        {mode !== "Edit" && (
          <button
            type="button"
            className="small wide"
            disabled={busy || listening}
            onClick={() => {
              if (!r.name.trim() || !Number.isFinite(r.kcal) || r.kcal < 0) {
                say("Isi nama dan kalori komponen pertama dulu.");
                return;
              }
              setGroupName(r.name.trim());
              setGroupTogether(true);
              split([{ ...r, name: r.name.trim() }, emptyComponent(r)]);
              say("");
            }}
          >
            + Tambah komponen ke hidangan
          </button>
        )}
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
