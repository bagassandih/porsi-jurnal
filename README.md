# Porsi

Jurnal makan dan aktivitas berbahasa Indonesia. Catat makanan, pantau makro, dan tinjau estimasi AI sebelum menyimpannya.

[Buka aplikasi](https://porsi-jurnal.vercel.app) · [Selected Works](https://bagassandih.my.id/#project)

![Halaman masuk Porsi dengan pilihan Masuk dan Daftar](docs/login.png)

## Mulai

Masuk dengan akun Porsi atau daftar lewat email. Buka tautan konfirmasi dan pemulihan pada browser yang memulai proses. Alur PKCE kembali ke alamat aplikasi yang memulai proses. Google muncul jika provider Google diaktifkan di Supabase. Pengaturan ini memerlukan kredensial OAuth Google milik pengelola.

Akun baru dapat langsung mengimpor ekspor PlateLens atau cadangan JSON Porsi. Pilihan lain adalah memasukkan data pribadi dan target harian sendiri. Angka awal pada formulir hanya contoh. Pengguna lama bisa mengakses impor dari Profil. Jika ada data lokal versi lama di browser yang sama, pilih Pulihkan jurnal lokal, simpan salinannya dan impor ke akun yang benar. File cadangan berisi data pribadi tanpa enkripsi.

## Beranda

Pantau sisa kalori, makro, hidrasi, dan aktivitas pada tanggal yang dipilih. Gunakan tombol **Tambah** untuk mencatat makanan atau olahraga.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png">
  <img alt="Beranda Porsi dengan sisa kalori, progres makro, hidrasi, dan aktivitas harian" src="docs/dashboard-light.png">
</picture>

Beranda dengan data contoh · [Mode terang](docs/dashboard-light.png) · [Mode gelap](docs/dashboard-dark.png) · 2560 × 2130

Ketuk lingkaran untuk beralih antara kalori tersisa dan konsumsi. Ketuk label status untuk melihat arti warna berdasarkan persentase target. Warna menunjukkan progres pencatatan.

## Jurnal

Pilih hari dari kalender untuk melihat catatan per waktu makan. Cari makanan atau bahan lintas tanggal dan gunakan filter **Favorit** untuk mempersempit hasil. Pilih tanggal pada hasil pencarian untuk membuka jurnal hari itu.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/journal-dark.png">
  <img alt="Jurnal Porsi dengan kalender mingguan, enam entri makanan, dan catatan aktivitas" src="docs/journal-light.png">
</picture>

Jurnal dengan data contoh · [Mode terang](docs/journal-light.png) · [Mode gelap](docs/journal-dark.png) · 2560 × 2250

Tombol tambah membuka pilihan input. Ketuk atau geser entri untuk membuka bahan, edit, salin dan hapus. Hati menandai entri favorit. Pilihan simpan thumbnail menyertakan gambar kecil dalam jurnal. Data satu akun disimpan di satu baris Supabase dengan kebijakan RLS dan pemeriksaan revisi. Muat ulang untuk melihat perubahan dari perangkat lain. Gunakan ekspor berkala.

## Target otomatis

Buka **Profil → Target harian → Otomatis**, pilih tujuan dan periksa pratinjau sebelum menyimpan. Masukkan besar perubahan mingguan sebagai angka positif. Tujuan menentukan arahnya. Profil lama tetap dalam mode manual sampai pemiliknya memilih mode otomatis. Beralih kembali ke Manual mengembalikan angka kalori, makro, BMR, TDEE dan pengaturan kredit aktivitas yang disimpan.

Porsi mengestimasi energi istirahat dengan [Mifflin–St Jeor](https://pubmed.ncbi.nlm.nih.gov/2305711/) dan memperkirakan TDEE dengan [pengali aktivitas](https://pmc.ncbi.nlm.nih.gov/articles/PMC11679847/). Tanggal lahir diutamakan jika tersedia. Porsi memakai hasil timbang terbaru sampai tanggal yang dilihat, lalu berat profil bila belum ada hasil timbang. Estimasi berat tidak masuk kembali ke perhitungan. TDEE sudah mencakup aktivitas sehingga pencatatan olahraga tidak menambah target lagi.

Porsi menggunakan model energi pada bagian Statistik untuk menghubungkan target mingguan dengan perkiraan penyesuaian harian. Batas aplikasi adalah 500 kkal/hari untuk defisit atau surplus. Batas bawah kalori memakai nilai tertinggi antara estimasi energi istirahat dan 1.500 kkal untuk laki-laki atau 1.200 kkal untuk perempuan. Defisit berhenti saat target berat tercapai atau IMT mencapai 18,5. Porsi membagi energi menjadi 25% protein, 50% karbohidrat dan 25% lemak, lalu membulatkan gram. Angka ini merupakan pilihan desain untuk perkiraan umum bagi orang dewasa yang tidak hamil atau menyusui. Target yang ditetapkan tenaga kesehatan bisa dimasukkan di mode manual.

## Statistik

Grafik memakai target saat ini. Rata-rata hanya mencakup hari yang tercatat. Grafik harian menampilkan hingga 366 hari terakhir. Ringkasan **Semua** mencakup seluruh riwayat.

Di **Beranda** atau **Statistik**, buka **Berat badan** lalu pilih **Catat** atau **Koreksi**. Satu tanggal menyimpan satu hasil timbang. Garis putus-putus di Statistik menunjukkan perkiraan 7 hari ke depan. Hasil timbang menggantikan perkiraan di tanggal yang sama. Perkiraan tidak masuk ke riwayat atau perhitungan kalori olahraga.

Estimasi berat memakai TDEE otomatis atau nilai manual di **Profil → Data pribadi**. Berat profil berlaku sejak tanggal mulai target atau hari pertama dengan asupan yang bisa dihitung. Porsi menghitung perubahan dari asupan harian dibandingkan dengan TDEE, yang sudah mencakup aktivitas rutin. Hanya hari yang telah lewat dengan minimal dua kategori makan yang dihitung. Setiap hasil timbang menjadi titik awal baru pada pagi tanggal tersebut. Makanan hari itu memengaruhi estimasi esok hari.

Perkiraan 7 hari memakai rata-rata asupan dan penyesuaian aktivitas dari hari yang dihitung dalam 7 hari sebelumnya. Pengeluaran untuk proyeksi terdiri dari TDEE, penyesuaian aktivitas dan koreksi timbang saat ini. Kartu menampilkan dasar perhitungan dan jumlah hari yang terpakai. **Glosarium** di Profil dan kartu berat menjelaskan istilah dan batasannya.

- **Aktivitas.** Setelah ada minimal 5 hari catatan aktivitas dalam 14 hari sebelumnya, Porsi memakai separuh selisih kalori aktif dari rata-rata hari tercatat. Batasnya ±250 kkal atau ±10% TDEE, mana yang lebih kecil. Hari tanpa catatan aktivitas tidak menambah atau mengurangi pengeluaran. Aturan tumpang tindih langkah sama dengan Neraca energi. [Estimasi energi perangkat wearable bisa meleset](https://pubmed.ncbi.nlm.nih.gov/39080098/).
- **Kalibrasi.** Dari hasil timbang terakhir, Porsi mencari tiga selang berurutan masing-masing 7–14 hari dengan minimal 80% hari makan yang bisa dihitung. Selisih neraca jurnal terhadap perubahan timbang dikonversi ke kkal/hari memakai model yang sama. Bila ketiga selisih searah dan masing-masing minimal 50 kkal/hari secara absolut, koreksinya seperempat median selisih, dibatasi ±150 kkal/hari atau ±10% TDEE. Setelah dua minggu, pengaruhnya turun linier sampai nol pada hari ke-28 tanpa timbang baru. Setiap hasil timbang tetap menjadi patokan langsung.
- **Dukungan data.** Terbatas untuk 1–3 hari, sedang mulai 4 hari, kuat mulai 6 hari dengan hasil timbang dalam 7 hari terakhir dan tiga selang yang selaras atau konsisten. Indikator ini menggambarkan cakupan data. Aturan penyesuaian dan ambang adalah pilihan desain Porsi, tanpa validasi klinis. Semuanya dihitung di perangkat tanpa mengubah profil, target kalori, atau isi jurnal.

Perhitungan mengadaptasi [model keseimbangan energi linear Hall dan Chow](https://pmc.ncbi.nlm.nih.gov/articles/PMC3127505/) untuk orang dewasa. Ini perkiraan kasar. Catatan yang kurang lengkap, TDEE yang meleset, dan perubahan cairan tubuh dapat memengaruhi selisih dengan timbangan. Jika data energi belum cukup, Porsi bisa memakai tren hasil timbang dalam 28 hari terakhir.

## Integrasi

- Label gizi memakai Tesseract.js di perangkat dengan bahasa Indonesia dan Inggris. Periksa takaran saji dan nilai kosong. Aset dan lisensi ada di public/ocr.
- Barcode dicari di Open Food Facts. Periksa satuan dasar per 100 gram atau 100 ml.
- **Foto** dan **Galeri** menawarkan Kamera dan Pilih dari galeri. Cek pratinjau, lalu ketuk **Pindai foto**. Porsi memperkecil gambar di perangkat dan mengirim JPEG saat pemindaian diminta. Browser yang kesulitan membuka HEIC/HEIF memuat [heic-to](https://github.com/hoppergee/heic-to) sesuai kebutuhan. Jika analisis gagal, ulangi tanpa memilih ulang foto. Thumbnail hanya tersimpan jika dipilih.
- **Suara** memakai layanan dikte bahasa Indonesia dari browser. Tekan **Selesai** untuk menyunting hasil lalu **Hitung estimasi**. Porsi menyambung kembali setelah jeda, maksimal tiga kali berturut-turut tanpa suara. Dikte berhenti ketika formulir ditutup, halaman disembunyikan, atau setelah dua menit atau 800 karakter. Untuk browser yang tidak mendukungnya, pakai mikrofon keyboard di kolom deskripsi.
- Foto, deskripsi, koreksi, analisis, dan AI Coach memakai satu rute server. Hanya pemilik dengan email terverifikasi yang cocok dengan `SCAN_EMAIL` dapat memakainya. Hasil menampilkan penyedia yang menjawab.
- Impor JSON PlateLens memakai dateISO, totalCalories dan makro akhir. Profil, target, bahan jika ada, hidrasi dan aktivitas dipetakan tanpa menggandakan porsi. Foto sumber, pesan pribadi, informasi pembayaran dan akun tidak disalin. Periksa pratinjau sebelum impor.

### OpenRouter dan NVIDIA NIM

Simpan `SCAN_EMAIL` dan kunci API sebagai variabel server di lingkungan yang sesuai. Di Vercel, pilih **Settings → Environment Variables → Production**. Simpan kunci sebagai **Sensitive**, lalu buat deployment baru. Jangan gunakan awalan `NEXT_PUBLIC_` untuk kunci atau email pemilik.

- `OPENROUTER_API_KEY` mengaktifkan OpenRouter sebagai pilihan pertama. Teks memakai [Gemma 4 26B A4B versi gratis](https://openrouter.ai/google/gemma-4-26b-a4b-it:free) secara default. Foto memakai [OpenRouter Free](https://openrouter.ai/docs/guides/routing/routers/free-router) agar pemindaian dapat memakai model gambar gratis yang tersedia. Model yang memproses foto dapat berbeda di setiap permintaan. Jika kamu memilih **Coba pindai lagi**, Porsi meminta [Particle-1 gratis](https://openrouter.ai/particle-ai/particle-1:free) lewat OpenRouter. Batas kuota tetap berlaku. Untuk menggantinya, atur `OPENROUTER_MODEL` ke model yang menerima kedua jenis masukan dan mendukung JSON. Model lain bisa dikenai biaya.
- `NVIDIA_API_KEY` mengaktifkan NVIDIA NIM sebagai cadangan. Jika hanya kunci ini yang terpasang, Porsi langsung memakai NVIDIA. Teks menggunakan Nemotron 3.5 Lightning terlebih dahulu. Jika model ini lambat (15 detik), tidak tersedia, atau gagal memberikan JSON, Porsi mencoba Super VL. Untuk foto, Porsi mencoba Super VL lalu Nano Omni jika Super VL lambat atau tidak tersedia. Jika `NVIDIA_MODEL` diisi, hanya model NVIDIA tersebut yang dipakai.
- Saat kedua kunci tersedia, Porsi memberi OpenRouter waktu 15 detik. Jika kredit habis, kena batas permintaan, model tidak tersedia, koneksi gagal, atau balasan tidak bisa dibaca, Porsi beralih ke NVIDIA. Untuk teks, batas waktu gabungan adalah 47 detik. Untuk pemindaian foto jurnal, Porsi membatasi panggilan eksternal hingga 6 detik per model dan 12 detik secara keseluruhan. Jika kuota NVIDIA habis, Porsi tidak mengulang panggilan ke model NVIDIA lain. Setelah kendala kuota, proses server yang sama dapat memakai NVIDIA sementara sebelum mencoba OpenRouter lagi. Penolakan akses atau moderasi tidak diteruskan.
- Masukan yang sama bisa terkirim ke kedua layanan saat terjadi peralihan. Tinjau [pengaturan privasi OpenRouter](https://openrouter.ai/settings/privacy) dan kebijakan penyedia model sebelum menggunakan jurnal pribadi. Untuk memeriksa konfigurasi, `GET /api/scan` menampilkan penyedia utama tanpa menguji kunci. Setelah masuk, coba deskripsi makanan dan periksa label di hasilnya.

### Pemindai foto cadangan

Jika layanan gambar kehabisan kuota, melewati batas waktu, atau mengalami gangguan, Porsi menjalankan [CLIP ViT-B/32](https://huggingface.co/Xenova/clip-vit-base-patch32) di server. Porsi tidak meneruskan penolakan moderasi atau otorisasi. Gambar diproses per permintaan. Hanya model dan vektor nama makanan yang digunakan ulang. Tidak ada model yang perlu diunduh ke HP.

- Pemindai cadangan mencocokkan foto dengan 99 jenis makanan dan minuman. Untuk hidangan nasi campur, pemindai juga memeriksa beberapa bagian gambar. Makanan yang mirip bisa tertukar dan lauk bisa terlewat.
- **CLIP · contoh porsi** memakai takaran awal yang bisa diedit. Nilai gizi dihitung dari [USDA FoodData Central SR Legacy](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip). Setiap `fdcGrams` di `models/portions.json` memetakan ID bahan ke berat dalam gram. Resep campuran, padanan bahan dan takaran merupakan perkiraan Porsi. Periksa jenis, porsi, gula, minyak dan saus sebelum menyimpan.
- `npm run dev` dan `npm run build` menyiapkan model server sekali dari Hugging Face dengan versi dan checksum yang dikunci. Untuk mengubah daftar, perbarui `scripts/foods.txt` dan tabel porsi. Buat ulang vektor via `node scripts/index-foods.mjs /path/to/models` dengan `@huggingface/transformers@3.8.1` terpasang sementara dan berkas tokenizer, konfigurasi serta `onnx/text_model_quantized.onnx` dari revisi yang sama di subfolder `clip/`.

## Pengembangan

1. Siapkan Node.js 22 atau lebih baru, npm, dan proyek Supabase milikmu. Jalankan [schema.sql](schema.sql) sekali di SQL Editor proyek baru. Kebijakan RLS membatasi akses jurnal ke pemiliknya.
2. Salin [.env.example](.env.example) ke `.env.local`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan URL proyek dan publishable key. Hindari penggunaan kunci admin di browser.
3. Di pengaturan URL Supabase Auth, tambahkan `http://localhost:3000/` dan alamat deployment milikmu sebagai redirect yang diizinkan. Atur Site URL ke alamat aplikasi.
4. Jalankan perintah berikut dari folder proyek.

```sh
npm ci
npm test
npm run dev
```

Buka [localhost](http://localhost:3000/). Untuk produksi, siapkan variabel yang sama di Vercel sebelum menjalankan `npm run build`. Fitur AI bersifat opsional dan terbatas pada akun terverifikasi sesuai `SCAN_EMAIL`. Simpan semua kunci AI di sisi server. Hindari memasukkan file ekspor pribadi ke Git.

## Deployment

Vercel terhubung ke branch `main` di `bagassandih/porsi-jurnal`. Setiap push ke branch itu memicu deployment produksi untuk [porsi-jurnal.vercel.app](https://porsi-jurnal.vercel.app/). Jalankan `npm test` dan `npm run build` sebelum push. Periksa status deployment pada commit di GitHub.

## Aktivitas dan Coach

Ketuk satu sesi di Aktivitas untuk mengedit, menyalin atau menghapusnya. Angka dari impor dipertahankan sampai kamu memilih estimasi. Mode Smartwatch menerima angka yang kamu ketik dari jam. Masukkan total langkah harian dan kalori dari langkah saja. Tandai sesi jalan atau lari yang sudah tercakup agar kalorinya dihitung sekali. Angkat beban dan olahraga lain tetap dihitung terpisah, termasuk pada catatan lama. Cek total aktif sebelum mengonfirmasi langkah. Langkah lama tanpa kalori menunggu konfirmasi. Target tetap menjadi pilihan awal bila belum ada pengaturan. Persentase di Profil berlaku untuk semua tanggal.

Kalori aktif menggunakan perkiraan (MET − 1) × berat dalam kg × durasi dalam jam dengan intensitas perwakilan dari [Compendium of Physical Activities](https://pacompendium.com/). Berat diambil dari timbangan terakhir sampai tanggal itu, lalu dari profil jika tidak ada. Untuk langkah, perkiraan awal panjang langkah sebesar 41,4% tinggi bisa diubah. Durasi diperkirakan dari jarak dan tempo jalan. Angka ini perkiraan dan bisa berbeda dari hasil alat.

Buka **Coach** di tengah navigasi utama. Ringkasan otomatis dihitung di perangkat. Saat diminta, analisis AI memakai total termasuk cairan dan aktivitas. Chat AI Coach menyertakan tiga percakapan terakhir, draf, target, preferensi, alergi dan ringkasan harian. Rekap 7 hari beserta perubahan berat dan tujuan bersifat opsional. Chat dan draf Coach tetap tersedia saat berpindah menu pada tanggal yang sama. Ganti tanggal, muat ulang, keluar atau pilih Mulai ulang untuk mengakhiri sesi. Pertanyaan, estimasi dan ide menu dijawab lewat teks. Awali pesan dengan **Catat** untuk membuat draf, misalnya “Catat nasi 150 g dan lari 30 menit”. Saat draf sudah ada, gunakan **Koreksi** untuk mengubahnya, misalnya “Koreksi nasi jadi 100 g”. Indikator di atas kolom pesan muncul sebelum permintaan draf dikirim. Entri baru tersimpan setelah konfirmasi. Kamu bisa mengurungkan penyimpanan terakhir selama enam detik. Saat mengimpor ulang, pilih Lengkapi nutrisi saja untuk mengisi data yang kosong pada makanan yang ID dan rincian porsinya masih cocok.

### Review foto dan evaluasi

Jika `GEMINI_API_KEY` tersedia di server, scan foto mencoba Gemini terlebih dahulu dan beralih ke OpenRouter atau NVIDIA saat layanan gagal. `GEMINI_MODEL` opsional, dengan default `gemini-3.5-flash-lite`. Tambahkan key sebagai variabel Sensitive di Vercel dan deploy ulang. Periksa kuota serta ketentuan penggunaan data Google sebelum mengaktifkan. Pada Free Tier, Google menyatakan konten dapat digunakan untuk peningkatan produk.

Foto fisik dapat disertai satu screenshot menu sebagai konteks. Porsi menjalankan pengamatan lalu estimasi nutrisi. Lapisan yang tertutup tetap ditandai sebagai belum pasti. Pengamatan minyak dari foto bersifat perkiraan. Periksa jumlah minyak yang sudah masuk hidangan sebelum menambahkannya lagi.

Draf menyediakan koreksi cepat dan pilihan berat total isi kotak. Pilihan berat adalah asumsi yang dipilih pengguna. Minuman dipisahkan dari berat makanan. Item yang disimpan bersama dikelompokkan di jurnal. Menghapus satu item dari draf mengeluarkannya dari total.

Evaluasi opsional menyimpan maksimal 20 perbandingan dan hash foto di penyimpanan lokal browser. Tidak ada foto mentah atau pengiriman otomatis. Pengguna dapat mengekspor atau menghapus catatan tersebut dari draf.

CI menjalankan tes kontrak pengamatan dan perhitungan dengan kasus sintetis. Pengukuran akurasi visual memerlukan kumpulan foto berizin dengan berat dan estimasi energi pembanding. Foto pribadi tidak dimasukkan ke repositori publik.
