import { weightOutlook, kilos } from "./weight";
import { energy, included } from "./energy";
import { ActivityPanel } from "./activity";
import { useState, useRef, useEffect } from "react";
import { mergeExistingFoods, ungroupFoods } from "./meal-group";
import { Food, Diary, meals, round, iso, shift } from "./data";
import {
  n,
  fmt,
  level,
  colors,
  statuses,
  sum,
  budget,
  targets,
  names,
  tints,
  keys,
  ratio,
  insight,
  group,
} from "./metrics";
import {
  Plus,
  Heart,
  ChevronDown,
  Copy,
  PenLine,
  Trash2,
  Sunrise,
  Sun,
  Moon,
  Apple,
  Droplets,
  Sparkles,
  ChevronRight,
  Footprints,
  Scale,
  Activity,
  Utensils,
  Search,
  X,
  CalendarDays,
  Check,
  Layers,
} from "lucide-react";
export type Open = (mode: string, slot?: number, food?: Food) => void;
type Props = {
  data: Diary;
  date: string;
  open: Open;
  save: (v: Diary) => void;
};
export function Week({
  data,
  date,
  day,
}: {
  data: Diary;
  date: string;
  day: (v: string) => void;
}) {
  const all = group(data);
  const start = shift(date, -((new Date(date + "T12:00").getDay() + 6) % 7));
  return (
    <div className="week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = shift(start, i),
          list = all.get(d) || [],
          v = sum(list, "kcal"),
          g = budget(data, d),
          l = level(v, g, !!list.length);
        return (
          <button
            key={d}
            aria-pressed={date === d}
            aria-label={fmt(d) + ", " + statuses[l]}
            onClick={() => day(d)}
          >
            <small>{fmt(d, { weekday: "short" })}</small>
            <span
              style={{
                background:
                  "conic-gradient(" +
                  colors[l] +
                  " " +
                  ratio(v, g) * 100 +
                  "%,var(--track) 0)",
              }}
            >
              <b>{+d.slice(-2)}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Count({ value }: { value: number }) {
  const [num, set] = useState(value),
    old = useRef(value);
  useEffect(() => {
    const start = performance.now(),
      from = old.current;
    let frame = 0;
    function step(t: number) {
      const x = Math.min(1, (t - start) / 440);
      old.current = value + (from - value) * Math.pow(1 - x, 3);
      set(old.current);
      if (x < 1) frame = requestAnimationFrame(step);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(value);
      old.current = value;
    } else frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{n(num)}</>;
}
export function Summary({
  data,
  date,
  open,
}: {
  data: Diary;
  date: string;
  open: Open;
}) {
  const items = data.foods.filter((x) => x.date === date),
    g = budget(data, date),
    v = Math.round(sum(items, "kcal")),
    l = level(v, g, !!items.length),
    ms = targets(data, date);
  const [flip, switchView] = useState(false),
    consumed = (data.profile.display === "masuk") !== flip;
  return (
    <section
      className={"summary phase" + l}
      style={{ "--tone": colors[l] } as React.CSSProperties}
    >
      <button
        className="ring"
        aria-label="Ganti tampilan kalori"
        title="Ketuk untuk berganti antara sisa dan konsumsi"
        onClick={() => switchView(!flip)}
      >
        <svg viewBox="0 0 200 200">
          <circle
            cx="100"
            cy="100"
            r="88"
            fill="none"
            strokeWidth="13"
            stroke="var(--track)"
          />
          <circle
            cx="100"
            cy="100"
            r="88"
            fill="none"
            strokeWidth="13"
            stroke="var(--tone)"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - 100 * ratio(v, g)}
            strokeLinecap="round"
          />
        </svg>
        <small>
          {consumed ? "Dikonsumsi" : v > g ? "Kelebihan" : "Sisa kalori"}
        </small>
        <strong>
          <Count value={consumed ? v : Math.abs(g - v)} />
        </strong>
        <small>kkal</small>
      </button>
      <div className="macroarea">
        <div className="between">
          <button className="status" onClick={() => open("Status")}>
            <i className="dot" />
            {l === 1 && date < iso() ? "Di bawah target" : statuses[l]}
          </button>
          <b>{Math.round((v / g) * 100)}%</b>
        </div>
        <h2>
          {n(v)} <small>/ {n(g)} kkal</small>
        </h2>
        {keys.map((k, i) => {
          const a = sum(items, k),
            t = ms[k],
            over = a > t;
          return (
            <button key={k} className="macro" onClick={() => open("Analisis")}>
              <div className="between">
                <b>
                  <i className="dot" style={{ background: tints[i] }} />
                  {names[i]}
                </b>
                <span>
                  {a} / {t} g{" "}
                  {over && <b className="excess">+{round(a - t)}</b>}
                </span>
              </div>
              <div className="meter">
                <i
                  style={{
                    background: over ? colors[level(a, t)] : tints[i],
                    width: ratio(a, t) * 100 + "%",
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function ActivityCards({ data, date, open, save }: Props) {
  const water = (data.hydration || []).filter((w) => w.date === date),
    fluid = water.reduce((a, b) => a + b.ml, 0),
    target = Number(data.profile.water) || 2000;
  const items = data.foods.filter((f) => f.date === date);
  return (
    <div className="stack">
      <button className="hint pad" onClick={() => open("Analisis")}>
        <span className="line">
          <Sparkles size={19} />
          Ringkasan harian
          <ChevronRight size={17} />
        </span>
        <p>
          {data.profile.coach === "singkat"
            ? insight(data, date, items).split(". ")[0]
            : insight(data, date, items)}
        </p>
      </button>
      <section className="card pad water">
        <div className="between">
          <button onClick={() => open("Minum")}>
            <Droplets size={22} />
            Hidrasi
          </button>
          <button
            className="small"
            onClick={() =>
              save({
                ...data,
                hydration: [
                  ...(data.hydration || []),
                  { id: crypto.randomUUID(), date, ml: 250, type: "beverage" },
                ],
              })
            }
          >
            <Plus size={16} />
            250 ml
          </button>
        </div>
        <button className="waterbar" onClick={() => open("Minum")}>
          <i style={{ width: ratio(fluid, target) * 100 + "%" }} />
        </button>
        <button onClick={() => open("Minum")}>
          {n(fluid)} / {n(target)} ml <ChevronRight size={15} />
        </button>
      </section>
      <ActivityPanel {...{ data, date, open }} />
    </div>
  );
}
function Row({ r, open, save, data }: Props & { r: Food }) {
  const [expanded, expand] = useState(false),
    start = useRef(0);
  const act = (name: string) => open(name, meals.indexOf(r.meal), r);
  return (
    <div
      className="entry"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (Math.abs(e.changedTouches[0].clientX - start.current) > 55)
          expand(true);
      }}
    >
      <div className="line">
        <button
          className="grow"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {r.thumb ? (
            <img className="thumb" src={r.thumb} alt="" />
          ) : (
            <span className="thumb">
              <Utensils size={17} />
            </span>
          )}
          <span className="grow">
            {r.name}
            <small>
              {[r.time, r.grams && round(r.grams) + " g", n(r.kcal) + " kkal"]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </span>
          <ChevronDown size={17} />
        </button>
        <button
          className="heart"
          aria-label="Favorit"
          aria-pressed={!!r.favorite}
          onClick={() =>
            save({
              ...data,
              foods: data.foods.map((x) =>
                x === r ? { ...r, favorite: !r.favorite } : x,
              ),
            })
          }
        >
          <Heart size={18} fill={r.favorite ? "currentColor" : "none"} />
        </button>
      </div>
      {expanded && (
        <div className="expand">
          <p>
            Protein {round(r.p)} g · Karbo {round(r.c)} g · Lemak {round(r.f)} g
          </p>
          {r.ingredients && <p>{r.ingredients}</p>}
          <div className="line">
            <button onClick={() => act("Edit")}>
              <PenLine />
              Edit
            </button>
            <button onClick={() => act("Salin")}>
              <Copy />
              Salin
            </button>
            <button
              className="red"
              onClick={() => {
                if (confirm("Hapus " + r.name + "?"))
                  save({ ...data, foods: data.foods.filter((x) => x !== r) });
              }}
            >
              <Trash2 />
              Hapus
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function MealGroup({ children, ...props }: Props & { children: Food[] }) {
  const first = children[0];
  const storedName = first.mealGroupName?.trim();
  const title =
    storedName && storedName !== "Satu hidangan"
      ? storedName
      : first.name + " + " + (children.length - 1) + " lainnya";
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(title);
  return (
    <details className="mealGroup">
      <summary>
        <span className="tile">
          <Utensils size={18} />
        </span>
        <span className="grow">
          <b>{title}</b>
          <small>
            {first.time ? first.time + " · " : ""}
            {children.length} komponen
          </small>
        </span>
        <b>{n(sum(children, "kcal"))} kkal</b>
        <ChevronDown size={17} />
      </summary>
      {children.map((child, i) => (
        <Row key={i} r={child} {...props} />
      ))}
      {renaming ? (
        <form
          className="line"
          onSubmit={(e) => {
            e.preventDefault();
            const value = name.trim().slice(0, 100);
            if (!value) return;
            props.save({
              ...props.data,
              foods: props.data.foods.map((f) =>
                f.mealGroup === first.mealGroup
                  ? { ...f, mealGroupName: value }
                  : f,
              ),
            });
            setRenaming(false);
          }}
        >
          <input
            aria-label="Nama hidangan"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit">Simpan nama</button>
        </form>
      ) : (
        <button
          className="small"
          type="button"
          onClick={() => {
            setName(title);
            setRenaming(true);
          }}
        >
          <PenLine size={15} /> Ubah nama hidangan
        </button>
      )}
      <button
        className="small"
        type="button"
        onClick={() =>
          props.save({
            ...props.data,
            foods: ungroupFoods(props.data.foods, first.mealGroup!),
          })
        }
      >
        Pisahkan grup
      </button>
    </details>
  );
}
// Group only entries explicitly saved together. Totals still use the flat list.
function groupedRows(list: Food[], props: Props) {
  const seen = new Set<string>();
  return list.flatMap((r, j) => {
    if (!r.mealGroup) return [<Row key={"row-" + j} r={r} {...props} />];
    if (seen.has(r.mealGroup)) return [];
    seen.add(r.mealGroup);
    const children = list.filter((f) => f.mealGroup === r.mealGroup);
    if (children.length === 1)
      return [<Row key={r.mealGroup} r={r} {...props} />];
    return [<MealGroup key={r.mealGroup} children={children} {...props} />];
  });
}
function GroupExisting({
  list,
  close,
  ...props
}: Props & { list: Food[]; close: () => void }) {
  const [selected, setSelected] = useState<Set<Food>>(new Set());
  const [name, setName] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const valid = list.filter((f) => selected.has(f));
  const total = valid.reduce((sum, f) => sum + f.kcal, 0);
  return (
    <form
      className="groupPicker"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid.length < 2) return;
        props.save({
          ...props.data,
          foods: mergeExistingFoods(
            props.data.foods,
            new Set(valid),
            name,
            crypto.randomUUID(),
          ),
        });
        close();
      }}
    >
      <div className="groupPickerHead">
        <span className="groupPickerIcon">
          <Layers size={19} />
        </span>
        <div>
          <h3 ref={heading} tabIndex={-1}>
            Kelompokkan makanan
          </h3>
          <p>Ketuk makanan yang ingin dijadikan satu hidangan.</p>
        </div>
      </div>
      <div className="groupPickerList">
        {list.map((f, i) => (
          <label
            className={"groupChoice" + (selected.has(f) ? " selected" : "")}
            key={i}
          >
            <input
              type="checkbox"
              checked={selected.has(f)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(f);
                else next.delete(f);
                setSelected(next);
              }}
            />
            <span className="groupChoiceMark" aria-hidden="true">
              {selected.has(f) && <Check size={16} />}
            </span>
            <span className="grow">
              <b>{f.name}</b>
              <small>
                {[
                  f.time,
                  n(f.kcal) + " kkal",
                  f.mealGroupName && "Dalam " + f.mealGroupName,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
          </label>
        ))}
      </div>
      <div className="groupPickerTotal" role="status" aria-live="polite">
        <span>{valid.length} dipilih</span>
        <strong>{n(total)} kkal</strong>
      </div>
      {valid.length >= 2 && (
        <label className="groupPickerName">
          Nama hidangan <small>Opsional</small>
          <input
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={valid[0]?.name || "Nama hidangan"}
          />
        </label>
      )}
      <small className="groupPickerHelp">
        {valid.length < 2
          ? "Pilih minimal 2 makanan untuk melanjutkan."
          : "Kalori dan rincian setiap makanan tetap tersimpan."}
      </small>
      <div className="groupPickerActions">
        <button className="primary" disabled={valid.length < 2}>
          Gabungkan
        </button>
        <button type="button" onClick={close}>
          Batal
        </button>
      </div>
    </form>
  );
}
export function Meals(props: Props) {
  const { data, date, open } = props;
  const [groupingMeal, setGroupingMeal] = useState<string | null>(null);
  const items = data.foods.filter((r) => r.date === date);
  return (
    <div>
      <div className="between sectiontitle">
        <h2>Waktu makan</h2>
        <small>{items.length} entri</small>
      </div>
      <section className="card meals">
        {meals.map((m, i) => {
          const Icon = [Sunrise, Sun, Moon, Apple][i],
            list = items.filter((r) => r.meal === m);
          return (
            <div className="meal" key={m}>
              <button className="mealhead" onClick={() => open("Quick", i)}>
                <span className={"tile t" + i}>
                  <Icon />
                </span>
                <span className="grow">
                  {m}
                  <small>
                    {list.length ? list.length + " entri" : "Belum ada makanan"}
                  </small>
                </span>
                <span>
                  {n(sum(list, "kcal"))} <small>kkal</small>
                </span>
                <span className="plus">
                  <Plus size={17} />
                </span>
              </button>
              {groupingMeal === date + m ? (
                <GroupExisting
                  key={date + m}
                  list={list}
                  {...props}
                  close={() => {
                    setGroupingMeal(null);
                    requestAnimationFrame(() =>
                      document
                        .getElementById("group-trigger-" + i)
                        ?.focus({ preventScroll: true }),
                    );
                  }}
                />
              ) : (
                <>
                  {groupedRows(list, props)}
                  {list.length >= 2 && (
                    <button
                      className="small"
                      id={"group-trigger-" + i}
                      type="button"
                      onClick={() => setGroupingMeal(date + m)}
                    >
                      <Layers size={16} /> Kelompokkan entri
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function MealOverview({
  data,
  date,
  visit,
  open,
}: Props & { visit: () => void }) {
  const foods = data.foods.filter((f) => f.date === date);
  const total = sum(foods, "kcal");
  const totals = meals.map((m) =>
    sum(
      foods.filter((f) => f.meal === m),
      "kcal",
    ),
  );
  return (
    <section className="card pad mealoverview">
      <div className="between">
        <h2>Kalori per waktu makan</h2>
        <button className="link" onClick={visit}>
          Buka jurnal <ChevronRight size={15} />
        </button>
      </div>
      <div className="mixbar" aria-hidden>
        {totals.map((v, i) => (
          <span
            key={i}
            className={"mix" + i}
            style={{ width: ratio(v, total) * 100 + "%" }}
          />
        ))}
      </div>
      <div className="mealgrid">
        {meals.map((m, i) => {
          const Icon = [Sunrise, Sun, Moon, Apple][i],
            has = foods.some((f) => f.meal === m);
          return (
            <button key={m} onClick={() => (has ? visit() : open("Quick", i))}>
              <span className={"tile t" + i}>
                <Icon />
              </span>
              <div className="grow">
                <small>{m}</small>
                <b>{has ? n(totals[i]) + " kkal" : "Tambah"}</b>
              </div>
              {!has && <Plus size={16} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function Journal({
  day,
  ...props
}: Props & { day: (date: string) => void }) {
  const { date, data, open } = props;
  const [query, search] = useState(""),
    [onlyFav, favorites] = useState(false),
    [limit, more] = useState(20);
  const term = query.trim().toLocaleLowerCase("id-ID"),
    filtering = !!term || onlyFav;
  const items = data.foods.filter((f) => f.date === date);
  const results = filtering
    ? data.foods
        .filter(
          (f) =>
            (!onlyFav || f.favorite) &&
            [f.name, f.ingredients, f.meal].some((t) =>
              t?.toLocaleLowerCase("id-ID").includes(term),
            ),
        )
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            (b.time || "").localeCompare(a.time || ""),
        )
    : [];
  function clear() {
    search("");
    favorites(false);
    more(20);
  }
  return (
    <div className="grid journalgrid">
      <div>
        <div className="line findbar">
          <div className="control">
            <Search />
            <input
              type="search"
              placeholder="Cari di semua tanggal"
              aria-label="Cari makanan di semua tanggal"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                more(20);
              }}
            />
          </div>
          <button
            className="small"
            aria-pressed={onlyFav}
            onClick={() => {
              favorites(!onlyFav);
              more(20);
            }}
          >
            <Heart size={17} fill={onlyFav ? "currentColor" : "none"} />
            Favorit
          </button>
        </div>
        {filtering ? (
          <>
            <div className="between sectiontitle">
              <h2>{results.length} hasil</h2>
              <button className="link" onClick={clear}>
                Tutup pencarian <X size={16} />
              </button>
            </div>
            <section className="card meals">
              {!results.length && (
                <p className="noresult">
                  {onlyFav && !term
                    ? "Tekan ikon hati pada makanan untuk menyimpannya di sini."
                    : "Tidak ada entri yang cocok. Coba nama atau bahan lain."}
                </p>
              )}
              {results.slice(0, limit).map((r, i) => (
                <div
                  className="historyrow"
                  key={r.originId || [r.name, r.date, i].join("-")}
                >
                  <button
                    className="link"
                    onClick={() => {
                      day(r.date);
                      clear();
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    <CalendarDays size={15} />
                    {fmt(r.date)} · {r.meal} <ChevronRight size={14} />
                  </button>
                  <Row {...props} r={r} />
                </div>
              ))}
              {limit < results.length && (
                <button className="small wide" onClick={() => more(limit + 20)}>
                  Tampilkan lagi
                </button>
              )}
            </section>
          </>
        ) : (
          <Meals key={date} {...props} />
        )}
      </div>
      <aside className="stack side">
        <button
          className="card pad journalday"
          onClick={() => open("Analisis")}
        >
          <div className="between">
            <h3>
              {fmt(date, { weekday: "long", day: "numeric", month: "long" })}
            </h3>
            <ChevronRight size={19} />
          </div>
          <div>
            <strong>{n(sum(items, "kcal"))}</strong>{" "}
            <small>/ {n(budget(data, date))} kkal</small>
          </div>
          <div className="between">
            {keys.map((k, i) => (
              <span key={k}>
                <small>{names[i]}</small>
                <b>{sum(items, k)} g</b>
              </span>
            ))}
          </div>
        </button>
        <OtherRecords {...props} />
      </aside>
    </div>
  );
}

function OtherRecords({ data, date, open }: Props) {
  const { walk, workouts } = energy(data, date);
  const { measured, current } = weightOutlook(data, date);
  const fluid = data.hydration
    ?.filter((w) => w.date === date)
    .reduce((a, w) => a + w.ml, 0);
  return (
    <section className="card pad otherrecords">
      <h3>Catatan lain</h3>
      {(
        [
          {
            label: "Hidrasi",
            action: "Minum",
            value: fluid ? n(fluid) + " ml" : "",
            icon: Droplets,
          },
          {
            label: "Langkah",
            action: "Langkah",
            value: walk ? n(walk.count) : "",
            icon: Footprints,
          },
          {
            label: "Berat badan",
            action: "Berat",
            value: measured
              ? kilos(measured)
              : current
                ? "Est. " + kilos(current)
                : "",
            icon: Scale,
          },
        ] as const
      ).map(({ label, action, value, icon: Icon }) => (
        <button key={label} className="detail" onClick={() => open(action)}>
          <Icon />
          <span className="grow">{label}</span>
          <small>{value || "Tambah"}</small>
          {value ? <ChevronRight /> : <Plus />}
        </button>
      ))}
      <button className="detail" onClick={() => open("Olahraga", -1)}>
        <Activity />
        <span className="grow">Olahraga</span>
        <small>Tambah</small>
        <Plus />
      </button>
      {workouts.map((w, i) => (
        <button
          className="workrow"
          key={w.id}
          onClick={() => open("Olahraga", i)}
        >
          <span className="grow">
            {w.activity.replaceAll("_", " ")}
            <small>
              {w.time && w.time + " · "}
              {round(w.seconds / 60)} menit · {n(w.burned)} kkal
              {included(w, walk) ? " · Dalam langkah" : ""}
            </small>
          </span>
          <PenLine size={16} />
        </button>
      ))}
    </section>
  );
}
