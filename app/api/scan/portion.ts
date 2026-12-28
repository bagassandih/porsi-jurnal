import portions from "../../../models/portions.json";
export type Match = { name: string; group: string; score: number };
// Similarity scores are ranking heuristics, not calibrated probabilities.
// Reject weak whole-photo matches, including near ties with non-food labels.
export function plausible(row: Match[]) {
  const top = row[0];
  return (
    top &&
    top.group !== "skip" &&
    top.score >= 0.245 &&
    top.score - (row.find((x) => x.group === "skip")?.score ?? 0) > 0.012
  );
}
export function selectPortions([whole, ...tiles]: Match[][]) {
  if (!whole || !plausible(whole)) return [];
  const top = whole[0];
  const plate = /^Nasi (campur|Padang|ayam|dan ikan|dan telur)$/.test(top.name);
  const chosen = new Map<string, Match>();
  if (!plate) chosen.set(top.group, top);
  if (plate) {
    // Distinct foods on a mixed plate may occupy only a small part of it.
    // Do not count a full rice dish as well as its individual components.
    for (const row of tiles) {
      if (!plausible(row)) continue;
      const item = row[0];
      if (
        ["meal", "drink", "breakfast", "cake", "dessert"].includes(item.group)
      )
        continue;
      if (
        item.score < 0.29 ||
        (item.group !== "rice" && item.score - (row[1]?.score ?? 0) < 0.006)
      )
        continue;
      const prev = chosen.get(item.group);
      if (!prev || item.score > prev.score) chosen.set(item.group, item);
    }
    if (chosen.size < 2 || !chosen.has("rice")) {
      chosen.clear();
      chosen.set(top.group, top);
    }
  }
  return [...chosen.values()]
    .sort(
      (a, b) =>
        Number(b.group === "rice") - Number(a.group === "rice") ||
        b.score - a.score,
    )
    .slice(0, 5)
    .map(({ name }) => {
      const { grams, kcal, p, c, f } = portions[name as keyof typeof portions];
      return { name, grams, kcal, p, c, f };
    });
}
