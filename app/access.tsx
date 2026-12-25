import { PlanEditor } from "./plan-editor";
import { calculatePlan } from "./plan";
import { Progress } from "./progress";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  Flame,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Upload,
  Check,
  Drumstick,
  Leaf,
  Sprout,
  ArrowLeft,
  Cloud,
  ShieldCheck,
} from "lucide-react";
import { cloud, googleEnabled } from "./cloud";
import { Profile, Diary, Key, labels, iso } from "./data";
const authRedirect = () => window.location.origin + "/";
export function Logo() {
  return (
    <span className="logo">
      <img src="/icon.svg" alt="" />
      Porsi
    </span>
  );
}
export function Auth({
  reset,
  finish,
}: {
  reset: boolean;
  finish: () => void;
}) {
  const [mode, set] = useState(reset ? "reset" : "login"),
    [mail, email] = useState(""),
    [pass, password] = useState(""),
    [show, see] = useState(false),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [remember, keep] = useState(true),
    [google, allow] = useState(false);
  const login = mode === "login",
    signup = mode === "signup",
    forgot = mode === "forgot";
  useEffect(() => {
    googleEnabled()
      .then(allow)
      .catch(() => {});
  }, []);
  function change(v: string) {
    say("");
    set(v);
    see(false);
    password("");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    say("");
    try {
      const cred = { email: mail.trim(), password: pass };
      if (!reset)
        sessionStorage.setItem(
          "porsi-session",
          remember ? "persistent" : "tab",
        );
      const { error } = reset
        ? await cloud.auth.updateUser({ password: pass })
        : forgot
          ? await cloud.auth.resetPasswordForEmail(cred.email, {
              redirectTo: authRedirect(),
            })
          : signup
            ? await cloud.auth.signUp({
                ...cred,
                options: { emailRedirectTo: authRedirect() },
              })
            : await cloud.auth.signInWithPassword(cred);
      if (error) {
        say(
          error.message.includes("Invalid login")
            ? "Email atau kata sandi salah. Coba lagi."
            : error.message.includes("not confirmed")
              ? "Buka email konfirmasi dulu untuk mengaktifkan akunmu."
              : error.message,
        );
        return;
      }
      if (reset) {
        finish();
        return;
      }
      if (signup || forgot) {
        change("login");
        say(
          forgot
            ? "Kalau email terdaftar, buka tautan pemulihan di browser ini."
            : "Cek email untuk konfirmasi. Buka tautannya di browser yang sama.",
        );
      }
    } catch {
      say("Koneksi terputus. Coba lagi.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <section className="cover">
        <Logo />
        <div className="headline">
          <h1>
            Satu piring,
            <br />
            <em>satu langkah.</em>
          </h1>
          <p>Catat makanan, kenali kebiasaanmu.</p>
        </div>
        <div className="dish">
          <img src="/lunch.webp" alt="Nasi, ayam panggang, tempe dan sayur" />
          <span className="sample one">
            <i>
              <Flame />
            </i>
            <span>
              Energi<b>520 kkal</b>
            </span>
          </span>
          <span className="sample two">
            <i>
              <Drumstick />
            </i>
            <span>
              Protein<b>36 g</b>
            </span>
          </span>
        </div>
      </section>
      <section className="auth">
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <div className="welcome">
              <Sprout size={24} />
            </div>
            <h1>
              {reset
                ? "Kata sandi baru"
                : forgot
                  ? "Lupa kata sandi?"
                  : signup
                    ? "Buat akun Porsi"
                    : "Selamat datang"}
            </h1>
            <p>
              {reset
                ? "Pilih kata sandi baru untuk akunmu."
                : forgot
                  ? "Masukkan email akunmu untuk menerima tautan pemulihan."
                  : signup
                    ? "Mulai jurnal makanmu dan pantau progres harian."
                    : "Masuk untuk melanjutkan jurnal makanmu."}
            </p>
            {!reset && !forgot && (
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={login}
                  onClick={() => change("login")}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  aria-pressed={signup}
                  onClick={() => change("signup")}
                >
                  Daftar
                </button>
              </div>
            )}
            {!reset && (
              <label>
                Email
                <span className="control">
                  <Mail />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={mail}
                    placeholder="nama@email.com"
                    onChange={(e) => email(e.target.value)}
                  />
                </span>
              </label>
            )}
            {!forgot && (
              <label>
                Kata sandi
                <span className="control">
                  <LockKeyhole />
                  <input
                    type={show ? "text" : "password"}
                    autoComplete={login ? "current-password" : "new-password"}
                    value={pass}
                    required
                    minLength={login ? 1 : 8}
                    onChange={(e) => password(e.target.value)}
                    placeholder={
                      login ? "Masukkan kata sandi" : "Minimal 8 karakter"
                    }
                  />
                  <button
                    type="button"
                    aria-label="Tampilkan kata sandi"
                    aria-pressed={show}
                    onClick={() => see(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </button>
                </span>
              </label>
            )}
            {login && (
              <div className="between remember">
                <label className="line">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => keep(e.target.checked)}
                  />
                  Ingat saya
                </label>
                <button
                  className="link"
                  type="button"
                  onClick={() => change("forgot")}
                >
                  Lupa kata sandi?
                </button>
              </div>
            )}
            {msg && <p role="status">{msg}</p>}
            <button disabled={busy} className="primary">
              {busy ? (
                <Progress
                  variant="compact"
                  label={
                    reset
                      ? "Menyimpan kata sandi"
                      : forgot
                        ? "Mengirim tautan"
                        : signup
                          ? "Membuat akun"
                          : "Sedang masuk"
                  }
                />
              ) : reset ? (
                "Simpan kata sandi"
              ) : forgot ? (
                "Kirim tautan"
              ) : signup ? (
                "Buat akun"
              ) : (
                "Masuk"
              )}{" "}
              {!busy && <ArrowRight size={19} />}
            </button>
            {forgot && (
              <button
                type="button"
                className="wide"
                onClick={() => change("login")}
              >
                <ArrowLeft />
                Kembali masuk
              </button>
            )}
            {google && (login || signup) && (
              <button
                className="wide small"
                type="button"
                onClick={async () => {
                  const { error } = await cloud.auth.signInWithOAuth({
                    provider: "google",
                    options: { redirectTo: authRedirect() },
                  });
                  if (error) say(error.message);
                }}
              >
                Lanjut dengan Google
              </button>
            )}
          </fieldset>
          <small className="safe">
            <ShieldCheck size={16} />
            Jurnal pribadi, tersinkron di semua perangkat
          </small>
        </form>
      </section>
    </main>
  );
}
export const examples: Profile = {
  kcal: "2000",
  p: "100",
  c: "250",
  f: "65",
  water: "2000",
};
export function Setup({
  start,
  save,
  importer,
  exit,
  account,
}: {
  start: Diary;
  save: (d: Diary) => void;
  importer: () => void;
  exit: () => void;
  account: string;
}) {
  const [step, next] = useState(0),
    [profile, set] = useState<Profile>({ ...examples, ...start.profile });
  const auto = profile.targetMode === "auto";
  const invalid =
    step === 2 && auto && !calculatePlan({ ...start, profile }, iso()).plan;
  const field = (k: Key, type = "number") => (
    <label key={k}>
      {labels[k]}
      <input
        value={profile[k] || ""}
        onChange={(e) => set({ ...profile, [k]: e.target.value })}
        type={type}
        step="any"
        min={type === "number" ? 0.01 : undefined}
        required={step === 2}
      />
    </label>
  );
  return (
    <main className="setup">
      <div className="between">
        <Logo />
        <button onClick={exit}>Keluar</button>
      </div>
      <section className="card pad">
        <small>LANGKAH {step + 1} / 3</small>
        <div className="meter">
          <i style={{ width: ((step + 1) * 100) / 3 + "%" }} />
        </div>
        <h1>{["Apa tujuanmu?", "Kenalan dulu", "Target harianmu"][step]}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (invalid) return;
            if (step < 2) next(step + 1);
            else
              save({
                ...start,
                profile: {
                  ...profile,
                  startDate: iso(),
                  startWeight: profile.weight,
                },
              });
          }}
        >
          {!step && (
            <>
              <p>Pilih satu tujuan atau pindahkan jurnal lama ke {account}.</p>
              {[
                "Turun berat badan",
                "Pertahankan berat",
                "Naik berat badan",
                "Kenali pola makan",
              ].map((t) => (
                <button
                  className="choice"
                  key={t}
                  type="button"
                  aria-pressed={profile.objective === t}
                  onClick={() => set({ ...profile, objective: t })}
                >
                  <Leaf />
                  {t}
                  {profile.objective === t && <Check />}
                </button>
              ))}
              <button className="wide small" type="button" onClick={importer}>
                <Upload size={18} />
                Impor dari PlateLens atau Porsi
              </button>
            </>
          )}
          {step === 1 && (
            <>
              <p>Isi yang ingin kamu pantau. Semuanya bisa diubah nanti.</p>
              {field("name", "text")}
              <div className="fields">
                {field("height")}
                {field("weight")}
                {field("goal")}
                {field("age")}
              </div>
              <label>
                Aktivitas
                <select
                  value={profile.activity || ""}
                  onChange={(e) =>
                    set({ ...profile, activity: e.target.value })
                  }
                >
                  <option value="">Pilih aktivitas</option>
                  {["Ringan", "Sedang", "Aktif", "Sangat aktif"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {step === 2 && (
            <>
              <PlanEditor data={start} value={profile} change={set} />
              {!auto && (
                <p>
                  Angka awal hanya contoh. Sesuaikan dengan target pribadimu.
                </p>
              )}
              <div className="fields">
                {(
                  (auto ? ["water"] : ["kcal", "p", "c", "f", "water"]) as Key[]
                ).map((k) => field(k))}
              </div>
            </>
          )}
          <button
            className="primary"
            disabled={invalid || (!step && !profile.objective)}
          >
            {step === 2 ? "Buka jurnal" : "Lanjut"} <ArrowRight size={18} />
          </button>
          {!!step && (
            <button
              className="wide"
              type="button"
              onClick={() => next(step - 1)}
            >
              Kembali
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
