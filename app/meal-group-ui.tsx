export function MealGrouping({
  enabled,
  change,
  name,
  rename,
}: {
  enabled: boolean;
  change: (value: boolean) => void;
  name: string;
  rename: (value: string) => void;
}) {
  return (
    <div className="draft">
      <label className="line">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => change(e.target.checked)}
        />
        Gabungkan sebagai satu hidangan
      </label>
      {enabled && (
        <details>
          <summary>Nama hidangan</summary>
          <label>
            Nama (opsional)
            <input
              value={name}
              maxLength={100}
              onChange={(e) => rename(e.target.value)}
              placeholder="Misalnya nasi orak-arik ayam"
            />
          </label>
        </details>
      )}
      <small>Komponen tetap bisa diedit satu per satu di jurnal.</small>
    </div>
  );
}
