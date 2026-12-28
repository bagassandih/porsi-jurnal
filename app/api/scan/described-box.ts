// Example cooked portions for an explicitly described full takeaway box.
// These are editable assumptions. The topping includes estimated cooking oil.
export function describedBox(text: string) {
  const s = text.toLowerCase();
  if (
    !s.includes("nasi") ||
    !s.includes("bihun") ||
    !s.includes("ayam") ||
    !s.includes("penuh") ||
    !/(kotak|styrofoam|stirofoam)/.test(s) ||
    /[0-9]+\s*(g\b|gram|kg)/.test(s) ||
    /(jeruk panas|minuman|kopi|teh manis|jus)/.test(s)
  )
    return null;
  return [
    { name: "Nasi putih", grams: 150, kcal: 195, p: 4, c: 42.3, f: 0.4 },
    { name: "Bihun rebus", grams: 100, kcal: 109, p: 0.9, c: 24.9, f: 0.2 },
    {
      name: "Ayam orak-arik dan topping",
      grams: 200,
      kcal: 385,
      p: 44,
      c: 4,
      f: 20,
      ingredients:
        "Contoh porsi ayam, telur, sayur dan minyak. Sesuaikan dengan isi sebenarnya.",
    },
  ];
}
