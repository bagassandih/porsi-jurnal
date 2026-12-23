import { Food, nutrientKeys, nutrientNames, Nutrients, round } from "./data";
export function scaleNutrients(values: Nutrients | undefined, factor: number) {
  if (!values) return;
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [
      k,
      Math.round(v * factor * 100) / 100,
    ]),
  );
}
export function NutrientFields({
  food,
  change,
}: {
  food: Food;
  change: (v: Food) => void;
}) {
  return (
    <details>
      <summary>Nutrisi tambahan</summary>
      <div className="fields">
        {nutrientKeys.map((k) => (
          <label key={k}>
            {nutrientNames[k]}
            {food.partial?.includes(k) ? " · parsial" : ""}
            <input
              type="number"
              step="any"
              min="0"
              placeholder="—"
              value={food.nutrients?.[k] ?? ""}
              onChange={(e) => {
                const nutrients = { ...food.nutrients };
                if (e.target.value === "") delete nutrients[k];
                else nutrients[k] = +e.target.value;
                change({
                  ...food,
                  nutrients: Object.keys(nutrients).length
                    ? nutrients
                    : undefined,
                  partial: food.partial?.filter((n) => n !== k),
                });
              }}
            />
          </label>
        ))}
      </div>
    </details>
  );
}
export function NutrientSummary({ foods }: { foods: Food[] }) {
  return (
    <details>
      <summary>Nutrisi tambahan</summary>
      <p>
        Jumlah dari entri yang punya data. Tanda — berarti belum diketahui.
        Nilai parsial hanya mencakup sebagian bahan.
      </p>
      {nutrientKeys.map((k) => {
        const known = foods.filter((f) => f.nutrients?.[k] != null);
        return (
          <div className="detail between" key={k}>
            <div>
              {nutrientNames[k]}
              <small>
                {known.length}/{foods.length} entri
                {known.some((f) => f.partial?.includes(k)) ? " · parsial" : ""}
              </small>
            </div>
            <b>
              {known.length
                ? round(known.reduce((s, f) => s + f.nutrients![k]!, 0))
                : "—"}
            </b>
          </div>
        );
      })}
    </details>
  );
}
