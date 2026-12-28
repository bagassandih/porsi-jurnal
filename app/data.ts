import Papa from "papaparse";
export const meals = ["Sarapan", "Makan siang", "Makan malam", "Camilan"];
export type Food = {
  name: string;
  date: string;
  meal: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  grams?: number;
  originId?: string;
  mealGroup?: string;
  mealGroupName?: string;
  time?: string;
  thumb?: string;
  ingredients?: string;
  favorite?: boolean;
  nutrients?: Nutrients;
  partial?: Nutrient[];
};
export const nutrientNames = {
  fiber: "Serat (g)",
  sugar: "Gula (g)",
  sodium: "Natrium (mg)",
  saturated_fat: "Lemak jenuh (g)",
  cholesterol: "Kolesterol (mg)",
  potassium: "Kalium (mg)",
  calcium: "Kalsium (mg)",
  caffeine: "Kafein (mg)",
};
export type Nutrient = keyof typeof nutrientNames;
export const nutrientKeys = Object.keys(nutrientNames) as Nutrient[];
export type Nutrients = Partial<Record<Nutrient, number>>;
function details(r: Row) {
  const nutrients: Nutrients = {},
    partial: Nutrient[] = [];
  for (const key of nutrientKeys) {
    const value = r.nutrients?.[key],
      cov = r.nutrientCoverage?.[key];
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      cov?.knownCount === 0 ||
      cov?.status === "unknown"
    )
      continue;
    nutrients[key] = value;
    if (
      (cov && (cov.status !== "complete" || cov.knownCount < cov.totalCount)) ||
      (Array.isArray(r.partial) && r.partial.includes(key))
    )
      partial.push(key);
  }
  return {
    ...(Object.keys(nutrients).length ? { nutrients } : {}),
    ...(partial.length ? { partial } : {}),
  };
}
export type Weight = { date: string; kg: number };
export const labels = {
  name: "Nama",
  height: "Tinggi (cm)",
  weight: "Berat (kg)",
  goal: "Target berat (kg)",
  birthday: "Tanggal lahir",
  age: "Usia",
  sex: "Jenis kelamin",
  activity: "Aktivitas",
  objective: "Tujuan",
  kcal: "Kalori (kkal)",
  p: "Protein (g)",
  c: "Karbohidrat (g)",
  f: "Lemak (g)",
  water: "Target cairan (ml)",
  steps: "Target langkah",
  startWeight: "Berat awal (kg)",
  startDate: "Mulai target",
  weekly: "Target perubahan (kg/minggu)",
  targetMode: "Mode target",
  bmr: "BMR (kkal)",
  tdee: "TDEE (kkal)",
  frame: "Ukuran rangka",
  zone: "Zona waktu asal",
  credit: "Kalori aktivitas",
  balance: "Sesuaikan makro",
  display: "Tampilan energi",
  diet: "Preferensi makan",
  allergies: "Alergi",
  coach: "Gaya ringkasan",
};
export type Key = keyof typeof labels;
export type Profile = Partial<Record<Key, string>>;
export type Diary = Extra & {
  profile: Profile;
  foods: Food[];
  weights: Weight[];
};
export const blank: Diary = { profile: {}, foods: [], weights: [] };
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(date: string, n: number) {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const round = (n: number) => Math.round(n * 10) / 10;
export const num = (s: unknown) =>
  Number(
    String(s ?? "")
      .trim()
      .replace(",", ".")
      .replace(/\s*(kg|cm|g|kcal|kkal|lbs?|in)$/i, "") || NaN,
  );
function parseDate(v: string, us = false) {
  const a = String(v)
    .trim()
    .match(/^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?:$|T| )/);
  if (!a) return "";
  const [x, y, z] = a.slice(1).map(Number);
  const [year, month, day] = x > 999 ? [x, y, z] : us ? [z, x, y] : [z, y, x];
  const d = new Date(year, month - 1, day);
  return year >= 1900 &&
    year <= 2200 &&
    d.getMonth() === month - 1 &&
    day === d.getDate()
    ? iso(d)
    : "";
}
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
type Row = Record<string, any>;
const fields: Record<string, string> = {
  date: "date tanggal day logdate entrydate timestamp datetime loggedat consumedat createdat",
  meal: "meal mealtype category waktu waktuMakan mealname mealperiod",
  food: "food foodname fooditem fooditemname item itemname makanan namamakanan description productname dish name",
  cal: "calories calorie energy kcal calorieskcal calorieskkal energykcal kalori kkal kalorikkal totalcalories",
  protein: "protein proteing proteins proteinsg proteingrams totalprotein p",
  carbs:
    "carbs c carbsg carbsgrams totalcarbs carbohydrate carbohydrates carbohydratesg karbo karbohidrat karbohidratg",
  fat: "fat f fatg fatgrams fats totalfat totalfatg lemak lemakg",
  grams:
    "grams servinggrams portiongrams amountgrams weightgrams weightg portiong servingg servingsizeg amountg quantityg beratg gram gramsconsumed",
  kg: "kg weightkg bodyweight bodyweightkg beratbadankg beratkg weightlbs",
};
const personal: Record<Key, string> = {
  credit: "credit",
  balance: "balance",
  display: "display",
  diet: "diet",
  allergies: "allergies",
  coach: "coach",
  water: "watertargetml",
  steps: "stepgoal",
  startWeight: "goalstartweight",
  startDate: "goalstartdate",
  weekly: "targetweeklychange perubahankgminggu",
  targetMode: "targetmode",
  bmr: "basalmetabolicrate",
  tdee: "totaldailyenergy",
  frame: "framesize",
  zone: "timezone",
  name: "displayname username fullname namalengkap",
  height:
    "height heightcm heightin heightinches tinggibadan tinggibadancm tinggicm userheightcm",
  weight:
    "weightkg currentweight currentweightkg bodyweightkg beratbadankg beratbadan weightlbs",
  goal: "goalweight goalweightkg targetweight targetweightkg targetberat targetberatkg goalweightlbs",
  birthday: "dob birthdate dateofbirth tanggallahir",
  age: "age usia ageyears",
  sex: "sex gender jeniskelamin",
  activity: "activity activitylevel aktivitas tingkataktivitas",
  objective: "objective goaltype tujuan fitnessgoal",
  kcal: "caloriegoal caloriegoalkcal caloriestarget calorietarget dailycaloriegoal dailycalories dailycalorietarget dailykcal targetcalories targetkalori targetkcal kcalgoal",
  p: "proteingoal dailyproteingoal dailyproteintarget proteingoalg proteintarget proteintargetg targetprotein proteinGoalGrams",
  c: "carbgoal dailycarbsgoal dailycarbgoal carbsgoal carbsgoalg carbtarget carbstarget carbstargetg targetcarbs carbohydrategoal",
  f: "fatgoal dailyfatgoal fatgoalg fattarget fattargetg targetfat",
};
export const captions: Row = {
  date: "Tanggal",
  meal: "Waktu makan",
  food: "Makanan",
  cal: "Kalori",
  protein: "Protein",
  carbs: "Karbohidrat",
  fat: "Lemak",
  grams: "Gram",
  kg: "Timbangan (kg)",
};
export type Water = { id: string; date: string; ml: number; type: string };
export type Workout = {
  id: string;
  date: string;
  seconds: number;
  burned: number;
  activity: string;
  time?: string;
  overlap?: boolean;
} & Estimate;
export type Estimate = {
  burned?: number;
  intensity?: number;
  mode?: "auto" | "manual" | "watch";
};
export type Walk = Estimate & {
  date: string;
  count: number;
  stride?: number;
  distance?: number;
};
type Extra = {
  walking?: Walk[];
  hydration?: Water[];
  workouts?: Workout[];
};
function readExtra(root: Row, plate: boolean): Extra {
  const water = plate ? root.hydrationHistory : root.hydration;
  const exercise = plate ? root.exercises : root.workouts;
  function common(row: Row) {
    const date = parseDate(plate ? row.dateISO : row.date);
    if (!date || typeof row.id !== "string" || !row.id)
      throw Error("Tanggal atau ID hidrasi/olahraga tidak valid.");
    return { id: row.id, date };
  }
  function quantity(n: unknown) {
    if (!Number.isFinite(n) || Number(n) < 0)
      throw Error("Angka hidrasi/olahraga tidak valid.");
    return Number(n);
  }
  function estimate(w: Row): Estimate {
    return {
      ...(["manual", "watch", "auto"].includes(w.mode) ? { mode: w.mode } : {}),
      ...([0, 1, 2].includes(w.intensity) ? { intensity: w.intensity } : {}),
      ...(w.burned != null ? { burned: quantity(w.burned) } : {}),
    };
  }
  return {
    walking: (!plate && Array.isArray(root.walking) ? root.walking : [])
      .map((w: Row) => ({
        date: parseDate(w.date),
        count: quantity(w.count),
        ...estimate(w),
        ...(w.stride != null ? { stride: quantity(w.stride) } : {}),
        ...(w.distance != null ? { distance: quantity(w.distance) } : {}),
      }))
      .filter((w: { date: string }) => w.date),
    hydration: (water ?? []).map((w: Row) => ({
      ...common(w),
      ml: quantity(plate ? w.amountMl : w.ml),
      type: String(w.type || "beverage"),
    })),
    workouts: (exercise ?? []).map((w: Row) => ({
      ...common(w),
      ...(!plate ? estimate(w) : {}),
      ...(plate &&
      typeof w.createdAt === "string" &&
      Number.isFinite(Date.parse(w.createdAt))
        ? {
            time: new Date(w.createdAt).toLocaleTimeString("en-GB", {
              timeZone:
                w.dateTimezone || root.profile?.timezone || "Asia/Jakarta",
              hour: "2-digit",
              minute: "2-digit",
            }),
          }
        : /^([01]\d|2[0-3]):[0-5]\d$/.test(w.time)
          ? { time: w.time }
          : {}),
      ...(!plate && typeof w.overlap === "boolean"
        ? { overlap: w.overlap }
        : {}),
      seconds: quantity(plate ? w.durationSeconds : w.seconds),
      burned: quantity(plate ? w.estimatedCaloriesBurned : w.burned),
      activity: String((plate ? w.activityType : w.activity) || "other"),
    })),
  };
}
function plateLens(root: Row) {
  const user = root.profile ?? {};
  if (user.unitSystem && user.unitSystem !== "metric")
    throw Error("Ekspor PlateLens perlu satuan metrik (kg dan cm).");
  const goals = user.macroTargets ?? {};
  const profile = {
    name: user.displayName,
    height: user.height,
    weight: user.weight,
    goal: user.targetWeight,
    birthday: user.birthDate,
    sex: user.sex,
    activity: user.activityLevel,
    objective: user.goals,
    kcal: user.calorieTarget,
    p: goals.protein,
    c: goals.carbs,
    f: goals.fat,
    startWeight: user.goalStartWeight,
    startDate: user.goalStartDate,
    weekly: user.targetWeeklyChange,
    water:
      user.hydrationTarget == null
        ? undefined
        : Math.round(user.hydrationTarget * 1000),
    steps: user.stepGoal,
    bmr: user.bmr,
    tdee: user.tdee,
    frame: user.frameSize,
    zone: user.timezone,
    diet: Array.isArray(user.dietaryPreferences)
      ? user.dietaryPreferences.join(", ")
      : undefined,
    allergies: Array.isArray(user.allergies)
      ? user.allergies.join(", ")
      : undefined,
    credit:
      user.addBurnedCaloriesToTarget === undefined
        ? undefined
        : user.addBurnedCaloriesToTarget
          ? "ya"
          : "tidak",
    balance:
      user.adjustCarbsAndFatForActivity === undefined
        ? undefined
        : user.adjustCarbsAndFatForActivity
          ? "ya"
          : "tidak",
    display: user.targetDisplayMode === "consumed" ? "masuk" : "sisa",
  };
  // PlateLens totals already include edited portions. Do not multiply again or sum ingredients.
  const rows = root.meals
    .map((r: Row) => ({
      date: r.dateISO,
      meal: r.mealType,
      name: r.dishTitle,
      ...details(r),
      kcal: r.totalCalories,
      p: r.macros?.p,
      c: r.macros?.c,
      f: r.macros?.f,
      originId: r.id,
      time:
        r.eatenAt && Number.isFinite(Date.parse(r.eatenAt))
          ? new Date(r.eatenAt).toLocaleTimeString("en-GB", {
              timeZone: r.dateTimezone || user.timezone || "Asia/Jakarta",
              hour: "2-digit",
              minute: "2-digit",
            })
          : undefined,
      ingredients: Array.isArray(r.ingredientsList)
        ? r.ingredientsList
            .map((a: Row) => a.name)
            .filter(Boolean)
            .join(", ")
        : undefined,
    }))
    .sort((a: Row, b: Row) => String(a.date).localeCompare(String(b.date)));
  const weights = (root.weightHistory ?? []).map((w: Row) => ({
    date: w.dateISO ?? w.date,
    kg: w.weightKg ?? w.weight ?? w.kg,
  }));
  return { rows, profile, weights };
}

export type Source = Extra & {
  plate?: boolean;
  rows: Row[];
  profile: Row;
  weights: Row[];
  headers: string[];
  mapping: Record<string, string>;
};
function find(row: Row, list: string) {
  return (
    list
      .split(" ")
      .map((k) => Object.keys(row).find((h) => norm(h) === norm(k)))
      .find(Boolean) || ""
  );
}
function decodeJson(j: Row) {
  const rows: Row[] = [],
    weights: Row[] = [];
  const record = (v: any) => v && typeof v === "object" && !Array.isArray(v);
  const read = (obj: Row, aliases: string) => obj[find(obj, aliases)];
  const dateOf = (obj: Row) => {
    const raw = read(obj, fields.date);
    return /^\d{10}(\d{3})?$/.test(String(raw))
      ? iso(new Date(Number(raw) * (String(raw).length === 10 ? 1000 : 1)))
      : raw;
  };
  const flatten = (obj: Row) => {
    const out = { ...obj };
    for (const name of [
      "nutrition",
      "nutrients",
      "macros",
      "nutritionFacts",
      "totals",
    ]) {
      const value = read(obj, name);
      if (record(value)) Object.assign(out, value);
    }
    return out;
  };
  function visit(v: any, date?: string, meal?: string, depth = 0) {
    if (depth > 10) throw Error("Struktur JSON terlalu dalam.");
    if (Array.isArray(v)) {
      for (const item of v) visit(item, date, meal, depth + 1);
      return;
    }
    if (!record(v)) throw Error("Daftar makanan tidak dikenali.");
    const day = dateOf(v) ?? date;
    const period = read(v, fields.meal) ?? meal;
    const children = read(
      v,
      "entries foodentries fooditems items foods meals logs days",
    );
    if (
      children &&
      typeof children === "object" &&
      Object.keys(children).length
    ) {
      visit(children, day, period ?? v.name, depth + 1);
      return;
    }
    let nested = false;
    for (const [k, child] of Object.entries(v)) {
      if (parseDate(k)) {
        visit(child, k, period, depth + 1);
        nested = true;
      } else if (
        /^(breakfast|lunch|dinner|snacks?|sarapan|makan siang|makan malam|camilan)$/i.test(
          k,
        ) &&
        typeof child === "object"
      ) {
        visit(child, day, k, depth + 1);
        nested = true;
      }
    }
    if (nested) return;
    const row = flatten(v);
    if (record(row.food)) {
      const food = flatten(row.food);
      row.food = read(food, fields.food);
      for (const k of ["cal", "protein", "carbs", "fat", "grams"])
        if (!find(row, fields[k]) && find(food, fields[k]))
          row[find(food, fields[k])] = read(food, fields[k]);
    }
    if (day) row.date = day;
    if (typeof period === "string") row.meal = period;
    rows.push(row);
  }
  if (!j || typeof j !== "object") throw Error("JSON tidak dikenali.");
  const root = record(j.data) ? { ...j, ...j.data } : j;
  const entries = Array.isArray(root)
    ? root
    : Array.isArray(root.data)
      ? root.data
      : read(
          root,
          "foodentries diaryentries foodlogs meallogs entries diary logs meals days foods",
        );
  if (entries) visit(entries);
  const user = read(root, "user account") || {};
  const settings = read(root, "settings preferences") || {};
  const base =
    read(root, "profile userprofile personalinfo") ??
    user.profile ??
    settings.profile ??
    {};
  const profile: Row = {
    ...(!entries ? root : {}),
    ...user,
    ...settings,
    ...base,
  };
  for (const obj of [settings, user, base, root]) {
    const goals = read(obj, "targets goals dailytargets nutritiongoals");
    if (record(goals)) Object.assign(profile, flatten(goals));
  }
  const history =
    read(
      root,
      "weights weighthistory weightlogs weighins weightentries bodyweights",
    ) ?? [];
  if (Array.isArray(history)) {
    for (const w of history)
      weights.push({
        date: dateOf(w),
        kg: read(w, fields.kg + " weight value"),
      });
  } else if (record(history)) {
    for (const [date, kg] of Object.entries(history))
      weights.push({
        date,
        kg: record(kg) ? read(kg, fields.kg + " weight value") : kg,
      });
  } else throw Error("Riwayat berat tidak dikenali.");
  return { rows, profile, weights };
}

export function decode(raw: string): Source {
  let plate = false,
    extra: Extra = {};
  raw = raw.replace(/^\uFEFF/, "").trim();
  let rows: Row[] = [],
    profile: Row = {},
    weights: Row[] = [];
  if (/^[\[{]/.test(raw)) {
    const root = JSON.parse(raw);
    plate =
      Array.isArray(root?.meals) &&
      (root.exportInfo != null ||
        root.meals.some((m: Row) => m?.dishTitle && m.dateISO));
    ({ rows, profile, weights } = plate ? plateLens(root) : decodeJson(root));
    if (plate || Array.isArray(root?.foods)) extra = readExtra(root, plate);
  } else {
    const parsed = Papa.parse<Row>(raw, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (s) => s.trim(),
    });
    if (parsed.errors.some((e) => e.code !== "UndetectableDelimiter"))
      throw Error(
        "Struktur CSV bermasalah. Cek baris " +
          ((parsed.errors[0].row ?? 0) + 2) +
          ".",
      );
    rows = parsed.data;
    if (
      rows.length &&
      find(rows[0], "key field setting") &&
      find(rows[0], "value nilai")
    ) {
      for (const r of rows)
        profile[r[find(r, "key field setting")]] = r[find(r, "value nilai")];
      rows = [];
    }
  }
  if (
    !Array.isArray(rows) ||
    !Array.isArray(weights) ||
    [...rows, ...weights].some(
      (r) => !r || typeof r !== "object" || Array.isArray(r),
    )
  )
    throw Error("Format daftar belum didukung.");
  const headers = Array.from(new Set(rows.flatMap(Object.keys)));
  const sample = Object.fromEntries(headers.map((k) => [k, 1]));
  const mapping = Object.fromEntries(
    Object.entries(fields).map(([k, l]) => [k, find(sample, l)]),
  );
  if (!mapping.food && !mapping.kg && mapping.date)
    mapping.kg = find(sample, "weight berat");
  if (
    rows.length === 1 &&
    !mapping.date &&
    (!mapping.cal ||
      find(rows[0], "height heightcm weightkg age birthday goalweight"))
  ) {
    profile = rows[0];
    rows = [];
  }
  return { rows, profile, weights, headers, mapping, plate, ...extra };
}
export function preview(src: Source, old: Diary, us = false) {
  const foods: Food[] = [],
    weights: Weight[] = [],
    profile: Profile = {},
    issues: string[] = [];
  let duplicates = 0,
    unknown = 0,
    missing = 0;
  const sig = (r: Food) =>
    JSON.stringify([
      r.date,
      r.meal,
      r.name.toLowerCase().trim(),
      r.kcal,
      r.p,
      r.c,
      r.f,
      r.grams,
    ]);
  const counts = new Map<string, number>();
  for (const r of old.foods) counts.set(sig(r), (counts.get(sig(r)) || 0) + 1);
  const dates = new Map(old.weights.map((w) => [w.date, w.kg]));
  function weigh(date: string, kg: number, index: number) {
    if (!date || !(kg > 0 && kg < 1000))
      issues.push("Berat atau tanggal tidak valid #" + index);
    else if (dates.has(date)) {
      if (dates.get(date) !== kg) issues.push("Berat berbeda pada " + date);
      else duplicates++;
    } else {
      dates.set(date, kg);
      weights.push({ date, kg });
    }
  }
  src.weights.forEach((w, i) =>
    weigh(parseDate(w.date, us), num(w.kg ?? w.weight), i + 1),
  );
  const enriched = new Map<Food, Food>();
  const origins = new Map(old.foods.map((f) => [f.originId, f]));
  const prior = new Set(old.foods.map((x) => x.originId).filter(Boolean));
  const m = src.mapping;
  src.rows.forEach((r, i) => {
    const get = (k: string) => String(r[m[k]] ?? "").trim();
    const date = parseDate(get("date"), us),
      name = get("food"),
      kcal = num(get("cal"));
    if (get("kg"))
      weigh(
        date,
        round(num(get("kg")) * (/lbs?$/i.test(norm(m.kg)) ? 0.45359237 : 1)),
        i + 1,
      );
    if (!get("cal") && !name && get("kg")) return;
    const [p, c, f] = ["protein", "carbs", "fat"].map((k) =>
      get(k) ? num(get(k)) : 0,
    );
    const grams = get("grams") ? num(get("grams")) : undefined;
    if (
      !date ||
      !name ||
      ![p, c, f, kcal].every((n) => Number.isFinite(n) && n >= 0) ||
      (grams !== undefined && !(grams > 0 && Number.isFinite(grams)))
    ) {
      issues.push(
        "Entri #" + (i + 1) + " perlu tanggal, nama, kalori dan angka valid",
      );
      return;
    }
    const type = norm(get("meal"));
    const idx = [
      "breakfast|sarapan|pagi",
      "lunch|siang",
      "dinner|malam",
      "snack|camilan|cemilan",
    ].findIndex((x) => new RegExp(x).test(type));
    const originId =
      typeof r.originId === "string" && r.originId ? r.originId : undefined;
    const food = {
      ...details(r),
      ...(originId ? { originId } : {}),
      ...(typeof r.mealGroup === "string" && r.mealGroup.length <= 100
        ? {
            mealGroup: r.mealGroup,
            mealGroupName:
              typeof r.mealGroupName === "string"
                ? r.mealGroupName.slice(0, 100)
                : "Satu hidangan",
          }
        : {}),
      ...(typeof r.time === "string" && /^\d\d:\d\d$/.test(r.time)
        ? { time: r.time }
        : {}),
      ...(r.favorite === true ? { favorite: true } : {}),
      ...(typeof r.ingredients === "string" && r.ingredients
        ? { ingredients: r.ingredients.slice(0, 600) }
        : {}),
      ...(typeof r.thumb === "string" &&
      r.thumb.length < 26000 &&
      /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(r.thumb)
        ? { thumb: r.thumb }
        : {}),
      date,
      name,
      kcal,
      p,
      c,
      f,
      grams,
      meal: meals[idx < 0 ? 3 : idx],
    };
    const id = sig(food),
      left = counts.get(id) || 0;
    if (left || (originId && prior.has(originId))) {
      duplicates++;
      const match = originId && origins.get(originId);
      if (match && !match.nutrients && food.nutrients && sig(match) === id)
        enriched.set(match, { ...match, ...details(r) });
      if (left) counts.set(id, left - 1);
      return;
    }
    if (idx < 0) unknown++;
    if (["protein", "carbs", "fat"].some((k) => !get(k))) missing++;
    if (originId) prior.add(originId);
    foods.push(food);
  });
  for (const k of Object.keys(personal) as Key[]) {
    const row = src.rows.at(-1) || {};
    const key = find(
      src.profile,
      k +
        " " +
        labels[k].replace(/\s/g, "") +
        " " +
        personal[k] +
        ({ kcal: " calories", p: " protein", c: " carbs", f: " fat" }[
          k as "p"
        ] || ""),
    );
    const from = find(
      row,
      personal[k] + (k === "name" ? "" : " " + labels[k].replace(/\s/g, "")),
    );
    if (
      !key &&
      (!from || [m.cal, m.protein, m.carbs, m.fat, m.kg, m.food].includes(from))
    )
      continue;
    let v = String(key ? (src.profile[key] ?? "") : (row[from] ?? "")).trim();
    if (!v) continue;
    if (typeof (key ? src.profile[key] : row[from]) === "object") continue;
    if (k === "birthday" || k === "startDate") v = parseDate(v, us);
    if (
      [
        "weight",
        "height",
        "goal",
        "age",
        "p",
        "c",
        "f",
        "kcal",
        "water",
        "steps",
        "startWeight",
        "weekly",
        "bmr",
        "tdee",
      ].includes(k)
    ) {
      const unit = norm(key || from);
      const n = round(
        num(v) *
          (/lbs?$/.test(unit)
            ? 0.45359237
            : unit.startsWith("heightin")
              ? 2.54
              : 1),
      );
      v =
        k === "weekly" && Number.isFinite(num(v))
          ? String(num(v))
          : n > 0 && Number.isFinite(n)
            ? String(n)
            : "";
    }
    if (k === "targetMode" && !["auto", "manual"].includes(v)) continue;
    if (v) profile[k] = v;
    else issues.push("Cek " + labels[k]);
  }
  function fresh<T extends { id: string }>(
    items: T[] = [],
    previous: T[] = [],
  ) {
    const ids = new Set(previous.map((x) => x.id));
    return items.filter((x) => {
      if (ids.has(x.id)) {
        duplicates++;
        return false;
      }
      ids.add(x.id);
      return true;
    });
  }
  const walking = (src.walking || []).filter((x) => {
    if (old.walking?.some((w) => w.date === x.date)) {
      duplicates++;
      return false;
    }
    return true;
  });
  const hydration = fresh(src.hydration, old.hydration),
    workouts = fresh(src.workouts, old.workouts);
  return {
    foods,
    enriched,
    weights,
    hydration,
    walking,
    workouts,
    duplicates,
    issues,
    unknown,
    missing,
    profile,
  };
}
