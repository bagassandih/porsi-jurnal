import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";

const groups: [string, [string, string][]][] = [
  [
    "Berat badan",
    [
      [
        "Estimasi berat",
        "Berat terakhir dari timbangan atau profil ditambah perkiraan perubahan dari jurnal. Catatan makan dan aktivitas hari ini mulai memengaruhi estimasi besok. Hasil timbang di tanggal yang sama selalu diutamakan.",
      ],
      [
        "Proyeksi 7 hari",
        "Perkiraan berat seminggu lagi jika rata-rata asupan dan pola aktivitas 7 hari sebelumnya berlanjut. Hanya hari dengan minimal dua kategori makan yang dihitung. Tanpa data energi, Porsi bisa memakai tren timbang. Perubahan cairan tubuh bisa membuat hasil nyata berbeda.",
      ],
      [
        "Kalibrasi otomatis",
        "Porsi membandingkan perubahan berat di timbangan dengan perkiraan jurnal. Dibutuhkan empat hasil timbang dengan tiga selang 7–14 hari, masing-masing mencakup setidaknya 80% hari dengan dua kategori makan. Jika selisih konsisten, Porsi menyesuaikan estimasi pengeluaran secara terbatas. Target makan dan data profil tetap sama.",
      ],
      [
        "Besaran kalibrasi",
        "Jika selisih setara minimal 50 kkal/hari ke arah yang sama di ketiga selang, Porsi memakai seperempat nilai tengah selisih. Batasnya 150 kkal/hari atau 10% TDEE, mana yang lebih kecil. Koreksi menyusut setelah 14 hari tanpa timbang baru dan hilang pada hari ke-28. Ini aturan perkiraan Porsi, bukan pengukuran metabolisme.",
      ],
      [
        "Dukungan data",
        "Terbatas jika hanya 1–3 hari bisa dihitung. Sedang mulai 4 hari. Kuat jika minimal 6 hari disertai tren timbang yang konsisten dan hasil timbang dalam 7 hari terakhir. Ini menunjukkan banyaknya bukti untuk proyeksi, bukan jaminan akurasi.",
      ],
    ],
  ],
  [
    "Energi dan aktivitas",
    [
      [
        "TDEE",
        "Total daily energy expenditure adalah perkiraan pengeluaran energi harian, termasuk aktivitas rutin. Porsi memakai TDEE dari profil atau perhitungan otomatis berdasarkan tubuh dan tingkat aktivitas.",
      ],
      [
        "BMR",
        "Basal metabolic rate adalah energi yang dibutuhkan tubuh untuk fungsi dasarnya saat istirahat. Porsi memperkirakannya dari data tubuh di profil.",
      ],
      [
        "Penyesuaian aktivitas",
        "Porsi membandingkan kalori aktif dengan rata-rata hari beraktivitas yang tercatat dalam 14 hari sebelumnya. Minimal 5 hari diperlukan. Setengah selisih dipakai, maksimal 250 kkal atau 10% TDEE, mana yang lebih kecil. Contoh, jika biasanya 200 kkal lalu tercatat 300 kkal, pengeluaran naik sekitar 50 kkal. Hari tanpa data tetap netral.",
      ],
      [
        "Kalori aktif",
        "Energi dari langkah dan olahraga terpisah. Jalan atau lari yang ditandai sudah termasuk dalam langkah tidak dijumlahkan lagi jika kalori langkah tersedia. Angkat beban tetap dihitung terpisah.",
      ],
      [
        "Kalori bersih",
        "Asupan makanan dan minuman dikurangi kalori aktif. Angka ini belum memperhitungkan seluruh energi yang dipakai tubuh saat beristirahat.",
      ],
      [
        "Defisit dan surplus",
        "Defisit berarti asupan lebih rendah dari estimasi pengeluaran. Surplus berarti asupan lebih tinggi. Di kartu berat, selisih dihitung dari rata-rata asupan dan pengeluaran yang dipakai untuk proyeksi.",
      ],
      [
        "Target dan sisa kalori",
        "Target adalah anggaran makan harian. Sisa kalori adalah target akhir dikurangi asupan tercatat. Pengaturan tambahan kalori aktivitas di mode manual tetap berlaku terpisah dari proyeksi berat.",
      ],
      [
        "kkal",
        "Kilokalori adalah satuan energi makanan dan aktivitas. Label pangan juga sering menulisnya sebagai kcal.",
      ],
    ],
  ],
  [
    "Gizi dan jurnal",
    [
      [
        "Makro",
        "Protein, karbohidrat dan lemak. Porsi menampilkan jumlah ketiganya dalam gram serta membandingkannya dengan target harian.",
      ],
      [
        "Hidrasi",
        "Total cairan yang kamu catat untuk tanggal tersebut, dalam mililiter (ml).",
      ],
      [
        "Draf Coach",
        "Awali pesan dengan “Catat” untuk menyiapkan entri atau “Koreksi” untuk mengubah draf. Draf baru masuk jurnal setelah kamu mengonfirmasi.",
      ],
    ],
  ],
];

export function Glossary() {
  const [query, search] = useState("");
  const term = query.trim().toLowerCase();
  const results = groups
    .map(([title, entries]) => ({
      title,
      entries: entries.filter(([name, description]) =>
        [title, name, description].some((s) => s.toLowerCase().includes(term)),
      ),
    }))
    .filter((group) => group.entries.length);
  return (
    <div className="glossary">
      <div className="termSearch">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          aria-label="Cari istilah"
          placeholder="Cari TDEE, kalibrasi, makro…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {results.length === 0 && (
        <p role="status">Istilah belum ditemukan. Coba kata lain.</p>
      )}
      {results.map(({ title, entries }) => (
        <section key={title}>
          <h3>{title}</h3>
          {entries.map(([name, description]) => (
            <details key={name}>
              <summary>
                {name}
                <ChevronDown size={16} />
              </summary>
              <p>{description}</p>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
