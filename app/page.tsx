"use client";
import { Progress, WelcomeLoader } from "./progress";
import { useState, useRef, useEffect } from "react";
import {
  House,
  MessagesSquare,
  BookOpen,
  ChartNoAxesColumn,
  UserRound,
  Plus,
  ChevronRight,
  ChevronLeft,
  Moon,
  Sun,
  Upload,
  Download,
  LogOut,
  Flame,
  X,
  CalendarDays,
  Check,
  Camera,
  Mic,
  PenLine,
  Heart,
  ArrowRight,
  Cloud,
  Settings2,
  ChevronDown,
} from "lucide-react";
import { cloud } from "./cloud";
import { Diary, blank, iso, shift, Food, meals, Profile, Key } from "./data";
import { Fields, Import } from "./migrate";
import { Auth, Setup, Logo } from "./access";
import { Coach } from "./coach";
import { PlanEditor } from "./plan-editor";
import { calculatePlan, dailyPlan } from "./plan";
import { Glossary } from "./glossary";
import { WeightCard } from "./weight-card";
import { Ledger, Steps, Exercise } from "./activity";
import { Editor } from "./food";
import { fmt, group, streak, n, colors, statuses } from "./metrics";
import {
  Journal,
  MealOverview,
  Summary,
  ActivityCards,
  Week,
  Open,
} from "./journal";
import { Stats } from "./stats";
import { Quick, Analysis, Log, actions, labels } from "./tools";
const localKey = "porsi-v1";
function download(raw: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exit() {
  return cloud.auth.signOut({ scope: "local" }).then(({ error }) => {
    if (error) alert(error.message);
  });
}
function Settings({
  data,
  mail,
  save,
  open,
  theme,
  toggle,
}: {
  data: Diary;
  mail: string;
  save: (v: Diary) => void;
  open: Open;
  theme: boolean;
  toggle: () => void;
}) {
  const [p, set] = useState<Profile>(() => ({
    ...data.profile,
    ...(data.profile.weekly
      ? { weekly: String(Math.round(Number(data.profile.weekly) * 100) / 100) }
      : {}),
  }));
  const auto = p.targetMode === "auto";
  const invalid = auto && !calculatePlan({ ...data, profile: p }, iso()).plan;
  const groups: [string, Key[]][] = [
    [
      "Target harian",
      auto ? ["water", "steps"] : ["kcal", "p", "c", "f", "water", "steps"],
    ],
    [
      "Data pribadi",
      auto
        ? ["name", "frame", "startWeight", "startDate", "zone"]
        : [
            "name",
            "height",
            "weight",
            "goal",
            "birthday",
            "age",
            "sex",
            "activity",
            "objective",
            "frame",
            "startWeight",
            "startDate",
            "weekly",
            "bmr",
            "tdee",
            "zone",
          ],
    ],
    [
      "Preferensi",
      auto
        ? ["display", "diet", "allergies", "coach"]
        : ["display", "credit", "balance", "diet", "allergies", "coach"],
    ],
  ];
  return (
    <div className="grid">
      <form
        className="card pad"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) save({ ...data, profile: p });
        }}
      >
        {groups.map(([title, only], i) => (
          <details key={title} open={i === 0}>
            <summary>
              {title}
              <ChevronDown />
            </summary>
            {i === 0 && <PlanEditor data={data} value={p} change={set} />}
            <Fields only={only} value={p} change={set} />
            {i === 2 && !auto && (
              <p>
                Pilih target tetap atau persentase kalori aktif dari langkah dan
                olahraga. Jika diaktifkan, penyesuaian makro membagi energi
                ekstra ke karbohidrat (60%) dan lemak (40%).
              </p>
            )}
          </details>
        ))}
        {!auto && (
          <p>
            Target yang kosong memakai contoh 2.000 kkal, 100 g protein, 250 g
            karbohidrat, 65 g lemak dan 2.000 ml cairan.
          </p>
        )}
        <button className="primary" disabled={invalid}>
          Simpan profil
        </button>
      </form>
      <section className="card pad">
        <h2>Akun & data</h2>
        <p className="line">
          <Cloud size={16} />
          {mail}
        </p>
        <button className="detail" onClick={() => open("Glosarium")}>
          <BookOpen />
          Glosarium
          <ChevronRight />
        </button>
        <button className="detail" onClick={toggle}>
          {theme ? <Sun /> : <Moon />}Mode {theme ? "terang" : "gelap"}
          <ChevronRight />
        </button>
        <button className="detail" onClick={() => open("Impor")}>
          <Upload />
          Impor dari PlateLens
          <ChevronRight />
        </button>
        <button
          className="detail"
          onClick={() => download(JSON.stringify(data), "porsi-" + iso())}
        >
          <Download />
          Ekspor cadangan JSON
          <ChevronRight />
        </button>
        {localStorage.getItem(localKey) && (
          <button className="detail" onClick={() => open("Lokal")}>
            <Download />
            Pulihkan jurnal lokal
            <ChevronRight />
          </button>
        )}
        <button className="detail" onClick={() => open("Favorit")}>
          <Heart />
          Makanan favorit
          <ChevronRight />
        </button>
        <button className="detail red" onClick={exit}>
          <LogOut />
          Keluar
          <ChevronRight />
        </button>
      </section>
    </div>
  );
}
export default function Home() {
  const [data, update] = useState(blank),
    [tab, go] = useState(0),
    [date, day] = useState(iso()),
    [ready, loaded] = useState(false),
    [reading, readJournal] = useState(false),
    [account, login] = useState(""),
    [busy, wait] = useState(false),
    [modal, show] = useState(""),
    [error, warn] = useState(""),
    [message, tell] = useState(""),
    [previous, remember] = useState<Diary>(),
    [theme, dark] = useState(false),
    [reset, recover] = useState(false),
    [ai, enable] = useState<boolean | null>(null),
    [slot, pick] = useState(0),
    [coachSlot, prefer] = useState<number>(),
    [selected, choose] = useState<Food>(),
    [local, old] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    owner = useRef(""),
    revision = useRef(0),
    pending = useRef(false);
  const titles: Record<string, string> = {
    ...Object.fromEntries(actions.map((a, i) => [a, labels[i]])),
    Quick: "Tambah catatan",
    Edit: "Edit makanan",
    Salin: "Salin makanan",
    Impor: "Impor jurnal",
    Lokal: "Jurnal di perangkat ini",
    Analisis: "Ringkasan harian",
    Status: "Status energi",
    Glosarium: "Glosarium",
  };
  const open: Open = (mode, i, r) => {
    if (pending.current) return;
    warn("");
    if (mode === "Coach") {
      show("");
      prefer(i);
      move(4);
      return;
    }
    pick(
      mode === "Olahraga" ? (i ?? -1) : (i ?? (date === iso() ? getSlot() : 0)),
    );
    choose(r);
    show(mode);
  };
  function getSlot() {
    const h = new Date().getHours();
    return h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2;
  }
  function toggle() {
    localStorage.setItem("porsi-theme", theme ? "light" : "dark");
    dark(!theme);
  }
  useEffect(() => {
    prefer(undefined);
  }, [date]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme ? "dark" : "light";
  }, [theme]);
  useEffect(() => {
    let today = iso();
    function midnight() {
      const now = iso();
      if (today !== now && !modal) {
        day((d) => (d === today ? now : d));
        today = now;
      }
    }
    const interval = setInterval(midnight, 30000);
    return () => clearInterval(interval);
  }, [modal]);
  useEffect(() => {
    let active = true,
      last = "?",
      sequence = 0;
    dark(localStorage.getItem("porsi-theme") === "dark");
    day(iso());
    fetch("/api/scan", {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
      .then((r) => r.json())
      .then((x) => {
        if (active) enable(!!x.enabled);
      })
      .catch(() => {
        if (active) enable(false);
      });
    async function load(id: string, mail: string) {
      if (!active || last === id) return;
      last = id;
      const seq = ++sequence;
      readJournal(!!id);
      loaded(false);
      show("");
      warn("");
      tell("");
      remember(undefined);
      go(0);
      prefer(undefined);
      day(iso());
      owner.current = "";
      update(blank);
      choose(undefined);
      login("");
      old(false);
      if (!id) {
        recover(false);
        loaded(true);
        return;
      }
      try {
        const { data: record, error } = await cloud
          .from("diaries")
          .select("payload,revision")
          .eq("user_id", id)
          .abortSignal(AbortSignal.timeout(30000))
          .maybeSingle();
        if (error) throw error;
        if (!active || sequence !== seq) return;
        revision.current = record?.revision || 0;
        owner.current = id;
        login(mail);
        update(record?.payload || blank);
        old(
          !!localStorage.getItem(localKey) &&
            !localStorage.getItem("porsi-dismiss-" + id),
        );
        loaded(true);
      } catch {
        if (active && sequence === seq)
          warn("Jurnal gagal dibaca. Periksa koneksi dan coba lagi.");
      }
    }
    const {
      data: { subscription },
    } = cloud.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") recover(true);
      setTimeout(() => load(s?.user.id || "", s?.user.email || ""), 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => {
        tell("");
        remember(undefined);
      }, 6000);
      return () => clearTimeout(t);
    }
  }, [message, previous]);
  async function save(next: Diary, undo = false) {
    const id = owner.current,
      rev = revision.current;
    if (!id || pending.current || !ready) return false;
    pending.current = true;
    wait(true);
    tell("");
    remember(undefined);
    warn("");
    try {
      const row = { user_id: id, payload: next, revision: rev + 1 },
        table = cloud.from("diaries");
      const res = await (
        rev
          ? table.update(row).eq("user_id", id).eq("revision", rev)
          : table.insert(row)
      )
        .select("revision")
        .single();
      if (res.error) throw res.error;
      if (id !== owner.current) return false;
      revision.current = res.data.revision;
      remember(undo ? undefined : data);
      update(next);
      show("");
      tell(
        undo
          ? "Perubahan dibatalkan"
          : modal === "Impor"
            ? "Jurnal berhasil diimpor"
            : "Perubahan tersimpan",
      );
      return true;
    } catch {
      if (owner.current === id)
        warn(
          "Belum tersimpan. Cek koneksi atau muat ulang bila jurnal diubah dari perangkat lain.",
        );
      return false;
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  if (!ready && !error) return <WelcomeLoader journal={reading} />;
  if (!ready)
    return (
      <div className="splash">
        <Logo />

        <p role="alert">{error}</p>
        <button onClick={() => location.reload()}>Muat ulang</button>
        <button onClick={exit}>Keluar</button>
      </div>
    );
  if (!account || reset)
    return <Auth reset={reset} finish={() => recover(false)} />;
  const { profile, foods } = data;
  const name = profile.name?.trim().split(/\s/)[0] || account.split("@")[0];
  const today = iso(),
    hour = new Date().getHours();
  const plan = dailyPlan(data, date);
  const props = { date, data, open, save },
    greeting =
      hour < 11 ? "pagi" : hour < 15 ? "siang" : hour < 18 ? "sore" : "malam";
  function move(i: number) {
    if (pending.current) return;
    go(i);
    window.scrollTo({ top: 0 });
  }
  const tabs = (
    [
      ["Beranda", House, 0],
      ["Jurnal", BookOpen, 1],
      ["Coach", MessagesSquare, 4],
      ["Statistik", ChartNoAxesColumn, 2],
      ["Profil", UserRound, 3],
    ] as const
  ).map(([title, Icon, id]) => (
    <button
      key={title}
      className={id === 4 ? "coachTab" : undefined}
      aria-pressed={tab === id}
      aria-current={tab === id ? "page" : undefined}
      onClick={() => {
        if (id === 4) prefer(undefined);
        move(id);
      }}
    >
      <Icon />
      {title}
    </button>
  ));
  const favorite = foods.filter((f) => f.favorite);
  const recent = Array.from(
    new Map([...foods, ...favorite].map((x) => [x.name, x])).values(),
  )
    .reverse()
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))
    .slice(0, 8);
  function dismiss() {
    old(false);
    localStorage.setItem("porsi-dismiss-" + owner.current, "1");
  }
  const ask = local && (
    <div className="legacy line">
      <button onClick={() => open("Lokal")}>
        Jurnal lokal ditemukan · Pulihkan
      </button>
      <button onClick={dismiss} aria-label="Abaikan">
        <X size={17} />
      </button>
    </div>
  );
  const newUser = !revision.current;
  return (
    <>
      {ask}
      {newUser ? (
        <Setup
          start={data}
          account={account}
          save={save}
          importer={() => open("Impor")}
          exit={exit}
        />
      ) : (
        <>
          <header>
            <div className="wrap">
              <button
                onClick={() => {
                  move(0);
                  day(today);
                }}
              >
                <Logo />
              </button>
              <nav>{tabs}</nav>
              <div className="line">
                <button className="streak" onClick={() => move(2)}>
                  <Flame size={19} />
                  {streak(group(data))} hari
                </button>
                <button aria-label="Ubah tema" onClick={toggle}>
                  {theme ? <Sun /> : <Moon />}
                </button>
                <button
                  className="avatar"
                  aria-label="Akun"
                  onClick={() => move(3)}
                >
                  {name[0]?.toUpperCase()}
                </button>
              </div>
            </div>
          </header>
          <main className={"workspace view" + tab}>
            <div className="between head">
              <div>
                <small>
                  {tab === 0
                    ? fmt(date, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : "Porsi"}
                </small>
                <h1>
                  {
                    [
                      date === today
                        ? "Selamat " + greeting + ", " + name
                        : "Ringkasan harian",
                      "Jurnal",
                      "Statistik",
                      "Profil & target",
                      "AI Coach",
                    ][tab]
                  }
                </h1>
              </div>
              <div className="line">
                {tab !== 3 && (
                  <div className="date">
                    <button
                      aria-label="Sebelumnya"
                      onClick={() => day(shift(date, tab === 1 ? -7 : -1))}
                    >
                      <ChevronLeft />
                    </button>
                    <label>
                      <CalendarDays />
                      {fmt(date, {
                        month: "short",
                        year: "numeric",
                        ...(tab !== 1 ? { day: "numeric" } : {}),
                      })}
                      <input
                        aria-label="Pilih tanggal"
                        type="date"
                        value={date}
                        onClick={(e) => {
                          try {
                            e.currentTarget.showPicker();
                          } catch {}
                        }}
                        onChange={(e) => {
                          if (e.target.value) day(e.target.value);
                        }}
                      />
                    </label>
                    <button
                      aria-label="Berikutnya"
                      onClick={() => day(shift(date, tab === 1 ? 7 : 1))}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                )}
                {tab !== 3 && tab !== 4 && (
                  <button
                    aria-label="Tambah catatan"
                    className="new"
                    onClick={() => open("Quick")}
                  >
                    <Plus />
                    <span>Tambah</span>
                  </button>
                )}
              </div>
            </div>
            {tab !== 3 && date !== today && (
              <button className="link back" onClick={() => day(today)}>
                Kembali ke hari ini <ArrowRight size={14} />
              </button>
            )}
            {tab === 1 && (
              <>
                <Week date={date} data={data} day={day} />
                <Journal {...props} day={day} />
              </>
            )}
            {tab === 0 && (
              <div className="grid homegrid">
                <div className="stack overview">
                  <Summary {...props} />
                  <MealOverview {...props} visit={() => move(1)} />
                  <Ledger {...props} />
                  <WeightCard
                    date={date}
                    data={data}
                    glossary={() => open("Glosarium")}
                    log={() => open("Berat")}
                  />
                </div>
                <div className="stack side">
                  <section className="card pad shortcut">
                    <div className="between">
                      <h2>Catat cepat</h2>
                      <button className="link" onClick={() => open("Quick")}>
                        Semua <ChevronRight size={15} />
                      </button>
                    </div>
                    <div className="short">
                      {[Camera, Mic, PenLine, Heart].map((I, i) => (
                        <button
                          key={i}
                          onClick={() =>
                            open(["Foto", "Suara", "Tambah", "Favorit"][i])
                          }
                        >
                          <span className={"tile t" + i}>
                            <I />
                          </span>
                          {["Foto", "Suara", "Manual", "Favorit"][i]}
                        </button>
                      ))}
                    </div>
                  </section>
                  <ActivityCards {...props} />
                </div>
              </div>
            )}
            {tab === 2 && (
              <Stats
                date={date}
                data={data}
                visit={(d) => {
                  day(d);
                  move(1);
                }}
                glossary={() => open("Glosarium")}
                coach={ai ? () => open("Coach") : undefined}
                log={() => open("Berat")}
              />
            )}
            {tab === 3 && (
              <Settings
                key={revision.current}
                data={data}
                mail={account}
                save={save}
                open={open}
                theme={theme}
                toggle={toggle}
              />
            )}
            <div hidden={tab !== 4}>
              {ai === null ? (
                <Progress label="Menghubungkan Coach" />
              ) : ai ? (
                <Coach
                  key={date}
                  data={data}
                  date={date}
                  slot={coachSlot ?? (date === today ? getSlot() : 0)}
                  save={save}
                  saving={busy}
                  visit={() => move(1)}
                />
              ) : (
                tab === 4 && (
                  <section className="card pad">
                    <h2>Coach belum tersedia</h2>
                    <p>
                      Fitur AI belum terhubung. Kamu tetap bisa mencatat di
                      jurnal.
                    </p>
                    <button className="small" onClick={() => move(1)}>
                      Buka jurnal
                    </button>
                  </section>
                )
              )}
            </div>
          </main>
          <nav className="bottom">{tabs}</nav>
        </>
      )}
      {error && !modal && (
        <button role="alert" className="toast" onClick={() => warn("")}>
          {error}
        </button>
      )}
      {busy && !modal && (
        <div className="toast savingToast">
          <Progress
            label="Menyimpan perubahan"
            variant="compact"
            hint="Menunggu konfirmasi server. Jangan tutup atau muat ulang dulu."
          />
        </div>
      )}
      {!busy && message && !modal && (
        <div className="toast" role="status">
          <Check size={16} />
          {message}
          {previous && (
            <button className="undo" onClick={() => save(previous, true)}>
              Urungkan
            </button>
          )}
        </div>
      )}
      <dialog
        aria-labelledby="modaltitle"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else open("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current) open("");
        }}
      >
        <div className="sheet">
          <div className="between">
            <h2 id="modaltitle">{titles[modal]}</h2>
            <button
              disabled={busy}
              aria-label="Tutup"
              className="close"
              onClick={() => open("")}
            >
              <X size={19} />
            </button>
          </div>
          {busy && (
            <Progress
              variant="pinned"
              label={
                modal === "Impor"
                  ? "Menyimpan hasil impor"
                  : "Menyimpan perubahan"
              }
              hint="Menunggu konfirmasi server. Jangan tutup atau muat ulang dulu."
            />
          )}
          <fieldset key={modal} disabled={busy} aria-busy={busy}>
            {modal === "Glosarium" && <Glossary />}
            {modal === "Quick" && <Quick {...props} ai={!!ai} slot={slot} />}
            {modal === "Impor" && <Import data={data} save={save} />}
            {modal === "Lokal" && (
              <>
                <p>
                  Kalau ini perangkatmu, unduh jurnal versi lama lalu pilih file
                  itu di menu Impor untuk meninjau isinya. Salinan lama tetap
                  ada di browser ini.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    download(localStorage.getItem(localKey)!, "porsi-lokal");
                    dismiss();
                    open("Impor");
                  }}
                >
                  Unduh & buka impor
                </button>
              </>
            )}
            {modal === "Status" && (
              <>
                {plan ? (
                  <p>
                    Target otomatis memakai TDEE {n(plan.tdee)} kkal dan
                    penyesuaian {n(plan.adjustment)} kkal. Aktivitas rutin sudah
                    termasuk. Catatan langkah dan olahraga tidak menambah target
                    lagi.
                  </p>
                ) : (
                  <p>
                    Kalori bersih dihitung dari asupan dikurangi aktivitas. Sisa
                    target mengikuti persentase di Profil → Preferensi → Kalori
                    aktivitas. Hari yang belum selesai bisa berubah.
                  </p>
                )}
                {statuses.map((s, i) => (
                  <p className="between" key={s}>
                    <b>
                      <i className="dot" style={{ background: colors[i] }} />
                      {s}
                    </b>
                    {
                      [
                        "Tanpa entri",
                        "Di bawah 80%",
                        "80–<100%",
                        "100%",
                        ">100–110%",
                        "Lebih dari 110%",
                      ][i]
                    }
                  </p>
                ))}
                <button
                  className="primary"
                  onClick={() => {
                    open("");
                    move(3);
                  }}
                >
                  <Settings2 size={18} />
                  Ubah target
                </button>
              </>
            )}

            {modal === "Analisis" && (
              <Analysis data={data} date={date} open={open} ai={!!ai} />
            )}
            {modal === "Favorit" && (
              <>
                {!favorite.length && (
                  <p>
                    Tekan ikon hati di sebelah makanan pada jurnal untuk
                    menyimpannya di sini.
                  </p>
                )}
                {favorite.map((r, i) => (
                  <button
                    className="detail"
                    key={i}
                    onClick={() => open("Salin", slot, r)}
                  >
                    {r.name} · {n(r.kcal)} kkal <Plus />
                  </button>
                ))}
              </>
            )}
            {modal === "Langkah" && <Steps {...props} />}
            {modal === "Olahraga" && <Exercise {...props} index={slot} />}
            {["Minum", "Berat"].includes(modal) && (
              <Log {...props} mode={modal} />
            )}
            {[
              "Foto",
              "Galeri",
              "Label",
              "Barcode",
              "Teks",
              "Suara",
              "Tambah",
              "Salin",
              "Edit",
            ].includes(modal) && (
              <Editor
                mode={modal}
                ai={!!ai}
                signedIn
                seed={
                  modal === "Edit" && selected
                    ? selected
                    : {
                        ...selected,
                        originId: undefined,
                        favorite: false,
                        date,
                        meal: meals[slot],
                        time: new Date().toTimeString().slice(0, 5),
                        name: selected?.name || "",
                        kcal: selected?.kcal || 0,
                        p: selected?.p || 0,
                        c: selected?.c || 0,
                        f: selected?.f || 0,
                      }
                }
                multi={(items) =>
                  save({ ...data, foods: [...foods, ...items] })
                }
                recent={recent}
                save={(r) => {
                  day(r.date);
                  save({
                    ...data,
                    foods:
                      modal === "Edit"
                        ? foods.map((x) => (x === selected ? r : x))
                        : [...foods, r],
                  });
                }}
                remove={
                  modal === "Edit"
                    ? () =>
                        save({
                          ...data,
                          foods: foods.filter((x) => x !== selected),
                        })
                    : undefined
                }
              />
            )}
          </fieldset>

          {error && (
            <p className="saveProblem" role="alert">
              {error}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
