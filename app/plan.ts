import type { Diary, Profile } from "./data";

export const activityLevels = [
  ["sedentary", "Minim gerak", 1.2],
  ["lightly_active", "Ringan", 1.375],
  ["moderately_active", "Sedang", 1.55],
  ["active", "Aktif", 1.725],
  ["very_active", "Sangat aktif", 1.9],
] as const;
export const objectives = [
  ["cut", "Turun berat badan"],
  ["maintain", "Pertahankan berat"],
  ["bulk", "Naik berat badan"],
] as const;
export const sexes = [
  ["male", "Laki-laki"],
  ["female", "Perempuan"],
] as const;

const key = (value?: string) =>
  value
    ?.trim()
    .toLowerCase()
    .replace(/[ _-]+/g, "");
export function choices(p: Profile) {
  const match = (
    v: string,
    items: readonly (readonly [string, string, ...unknown[]])[],
  ) => items.find((row) => [key(row[0]), key(row[1])].includes(key(v)))?.[0];
  const sex = match(p.sex, [...sexes, ["male", "pria"], ["female", "wanita"]]);
  const objective = match(p.objective, [
    ...objectives,
    ["cut", "lose"],
    ["cut", "weightloss"],
    ["bulk", "gain"],
    ["bulk", "weightgain"],
    ["maintain", "maintenance"],
  ]);
  return { sex, objective, activity: match(p.activity, activityLevels) };
}
export function mass(d: Diary, date: string) {
  let latest: Diary["weights"][number] | undefined;
  for (const w of d.weights)
    if (w.date <= date && w.kg > 0 && (!latest || w.date > latest.date))
      latest = w;
  return latest?.kg || Number(d.profile.weight) || 0;
}

export function ageAt(p: Profile, date: string) {
  if (!p.birthday) return Number(p.age);
  return (
    Number(date.slice(0, 4)) -
    Number(p.birthday.slice(0, 4)) -
    Number(date.slice(5) < p.birthday.slice(5))
  );
}

// Linearized energy balance around the latest known weight (Hall & Chow).
// https://pmc.ncbi.nlm.nih.gov/articles/PMC3127505/
export function advance(change: number, balance: number, days = 1) {
  return change + (balance / 22 - change) * -Math.expm1((-22 * days) / 9100);
}
export function calculatePlan(data: Diary, date: string) {
  const p = data.profile;
  const { sex, objective, activity } = choices(p);
  const age = ageAt(p, date),
    kg = mass(data, date),
    height = Number(p.height);
  const factor = activityLevels.find(([v]) => v === activity)?.[2];
  const weekly = objective === "maintain" ? 0 : Math.abs(Number(p.weekly));
  const goal = Number(p.goal);
  if (!sex || !factor || !objective || !age || !height || !kg)
    return {
      issue:
        "Lengkapi tujuan, jenis kelamin, aktivitas, tinggi, berat, dan usia atau tanggal lahir.",
    };
  if (!Number.isInteger(age) || age < 18 || age > 120)
    return {
      issue:
        "Estimasi otomatis hanya untuk orang dewasa. Periksa usia atau gunakan mode manual.",
    };
  if (!(kg >= 25 && kg <= 400 && height >= 100 && height <= 250))
    return {
      issue:
        "Cek berat dalam kg dan tinggi dalam cm. Gunakan mode manual jika datanya sudah benar.",
    };
  if (objective !== "maintain" && !(Number.isFinite(weekly) && weekly > 0))
    return { issue: "Isi target perubahan mingguan dengan angka positif." };
  // Mifflin–St Jeor estimates resting energy expenditure.
  const rest = 10 * kg + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
  const bmr = Math.round(rest),
    tdee = Math.round(rest * factor);
  const minimum = Math.max(bmr, sex === "male" ? 1500 : 1200);
  if (tdee < minimum)
    return {
      issue:
        "Estimasi kebutuhan energi terlalu rendah untuk target otomatis. Periksa data atau gunakan target manual.",
    };
  const direction = objective === "cut" ? -1 : objective === "bulk" ? 1 : 0;
  const remaining = goal > 0 ? (goal - kg) * direction : Infinity;
  const toLowerLimit = kg - 18.5 * (height / 100) ** 2;
  const requested = Math.min(
    weekly,
    Math.max(0, remaining),
    direction < 0 ? Math.max(0, toLowerLimit) : Infinity,
  );
  const maxChange = direction < 0 ? Math.min(500, tdee - minimum) : 500;
  const adjustment =
    direction * Math.min(maxChange, Math.round(requested / advance(0, 1, 7))) ||
    0;
  const kcal = tdee + adjustment;
  const pace = Math.round(advance(0, adjustment, 7) * 100) / 100;
  let note = "";
  if (direction && remaining <= 0)
    note =
      "Berat sudah mencapai atau melewati target. Porsi memakai kalori pemeliharaan. Cek kembali tujuan dan target berat.";
  else if (direction < 0 && toLowerLimit <= 0)
    note =
      "Defisit dinonaktifkan karena berat berada di bawah atau pada batas IMT 18,5.";
  else if (Math.abs(pace) < weekly - 0.005) {
    if (Math.abs(adjustment) === 500)
      note =
        "Target mingguan melebihi batas penyesuaian Porsi. Perhitungan memakai maksimal 500 kkal per hari.";
    else if (kcal === minimum)
      note =
        "Defisit dibatasi agar target harian tetap di atas atau sama dengan " +
        minimum.toLocaleString("id-ID") +
        " kkal.";
    else
      note =
        "Laju diperkecil karena berat mendekati target atau batas IMT 18,5.";
  }
  const macros = {
    p: Math.round((kcal * 0.25) / 4),
    c: Math.round((kcal * 0.5) / 4),
    f: Math.round((kcal * 0.25) / 9),
  };
  return {
    plan: { bmr, tdee, kcal, macros, adjustment, kg, age, pace, factor, note },
  };
}
export function dailyPlan(data: Diary, date: string) {
  return data.profile.targetMode === "auto"
    ? calculatePlan(data, date).plan
    : undefined;
}
