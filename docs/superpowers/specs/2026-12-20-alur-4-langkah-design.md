# Desain: Alur 4 Langkah + Visual "Loket Jelas"

Tanggal: 2026-12-20 · Repo: `masykuransar/SIMPEL_TANAH`

## Maksud & alasan

Aplikasi dipakai bersama oleh warga (kios mandiri, HP) dan petugas loket/PPAT. Audit browser menemukan pemohon tidak tahu harus mulai dari mana: header berisi 15 tombol, kolom isian pertama baru muncul sekitar 1.000 px di bawah catatan regulasi, form tidak punya tombol lanjut, tombol PDF/Cetak bercampur dengan 8 aksi lain, di HP ada dua bar navigasi yang tumpang tindih, dan hampir semua teks berukuran 10 sampai 12 px.

Tujuannya: warga bisa menyelesaikan berkas dari pilih layanan sampai cetak tanpa bantuan, dengan urutan yang terlihat jelas, dan petugas tetap bisa memakai semua alat yang ada.

## Sasaran

- Alur utama menjadi 4 langkah urut: **1 Pilih Layanan → 2 Isi Data → 3 Cek Syarat → 4 Cetak**.
- Setiap langkah berakhir dengan tombol **Lanjut** yang jelas; langkah 4 punya satu aksi utama **Unduh Paket PDF**.
- Header cukup satu baris. Tombol petugas dipisah ke menu **Petugas**.
- HP hanya punya satu navigasi (bar bawah 4 langkah). Tidak ada overflow horizontal.
- Teks alur utama minimal 14 px, isian/label 16 px, target sentuh minimal 44 px.

## Bukan sasaran

- Tidak mengubah templat surat, logika kalkulator, data layanan, atau isi alat Peta/Bhumi/Georef.
- Tidak menambah router atau dependensi baru (navigasi tetap berbasis state React).
- Tidak menambah mode gelap. Mode Kontras Tinggi yang sudah ada tetap dipertahankan dan harus tetap berfungsi.

## Anti-sasaran (gagal walau secara teknis jalan)

- Ada fitur lama yang hilang atau tidak bisa dijangkau lagi.
- Cetak/PDF/Word menghasilkan dokumen yang berbeda dari sebelumnya.
- Draf tersimpan (localStorage / JSON) milik pengguna lama tidak bisa dimuat.

## Pendekatan yang dipertimbangkan

| Pendekatan | Untung | Rugi | Keputusan |
|---|---|---|---|
| A. Alur 4 langkah | Urutan jelas untuk warga, header dan HP jadi ringkas | Perombakan App, Header, form, dan nav | **Dipilih pengguna** |
| B. Rapikan 3 panel | Risiko kecil | Pemohon tetap harus menebak urutan | Tidak dipilih |

Arah visual yang dipilih pengguna: **Loket Jelas** (bukan "Arsip Negara", bukan mempertahankan tampilan lama).

## Rancangan

### Struktur layar

```
Desktop (≥1024px)
┌──────────────────────────────────────────────────────────────────┐
│ [BPN] SIMPEL PERTANAHAN   ①Pilih ─ ②Isi Data ─ ③Cek ─ ④Cetak    │
│                                    Alat ▾  Tampilan ▾  Kamus  Petugas ▾ │
└──────────────────────────────────────────────────────────────────┘
 Langkah 1: daftar layanan (cari + populer + kelompok) | ringkasan layanan terpilih + skema
 Langkah 2: form identitas, bidang, batas, pihak khusus  | pratinjau surat langsung
 Langkah 3: kondisi khusus, catatan, ceklis, pendamping  | pratinjau surat langsung
 Langkah 4: pratinjau penuh + Unduh Paket PDF / Cetak / Word / Lainnya ▾
 Kaki tiap langkah: [‹ Kembali]                    [Lanjut: <langkah berikut> ›]

HP (<1024px)
┌ [BPN] SIMPEL PERTANAHAN            [Menu] ┐  ← satu baris
│ isi langkah aktif                          │
│ [‹ Kembali]          [Lanjut ›]            │
└ ① Layanan  ② Data  ③ Syarat  ④ Cetak ──────┘  ← satu-satunya navigasi
```

### Isi tiap langkah (memakai komponen yang sudah ada)

1. **Pilih Layanan**: `ServiceNavigator` (pencarian, layanan populer, 14 kelompok) di kiri; di kanan kartu layanan terpilih (kode, nama, SLA, dasar hukum, tujuan surat) beserta pemilih **skema** (dipindah dari form) dan tombol **"Belum tahu? Pakai Asisten"** yang membuka `WizardModal` yang sudah ada. Memilih layanan tidak lagi melompat otomatis; pengguna menekan **Lanjut: Isi Data**.
2. **Isi Data**: bagian A Identitas, B Bidang Tanah (dengan bar konteks peta), C Batas & Saksi, dan Pihak Khusus (dilipat) dari `SmartFormPane`. Bilah kemajuan "Data inti x/6" tetap tampil.
3. **Cek Syarat**: validator WNA (s22), Kondisi Khusus, Catatan Regulasi, Surat Pendamping Aktif, dan D Ceklis Loket dari `SmartFormPane`.
4. **Cetak**: `DocumentPreviewPane` lebar penuh. Toolbar: tombol utama **Unduh Paket PDF**, tombol sekunder **Cetak** dan **Word**, menu **Lainnya** (Salin Teks, Ringkas WA, Buka WA, Simpan Draf JSON, Muat Draf JSON). Toggle F4/A4 tetap. Ada keterangan bahwa paket PDF berisi semua dokumen (surat permohonan, ceklis, pendamping), sesuai perilaku `exportPdfPackage(state)`.

`SmartFormPane` menerima prop `section: 'data' | 'syarat'` untuk menampilkan kelompok bagian yang sesuai; isi bagian tidak ditulis ulang.

### Header & menu

- **Stepper** 4 langkah di tengah header (≥1024 px). Semua langkah bisa diklik bebas (petugas perlu melompat). Langkah 2 diberi tanda selesai bila data inti 6/6.
- **Alat ▾**: Simulasi PNBP & TAK, Katalog 73 Layanan, Peta & Bagi Bidang (dengan jumlah titik), Bhumi ATR/BPN. Saat alat dibuka, muncul bilah **"‹ Kembali ke Langkah N"** di atasnya.
- **Tampilan ▾**: ukuran huruf A- / A / A+ dan Kontras Tinggi.
- **Kamus**: membuka `GlossaryModal`.
- **Petugas ▾**: Isi Dummy (3 varian), Kosongkan Isian Formulir, Hapus Data Kios (tetap konfirmasi 2 klik).
- Di HP keempat menu digabung dalam satu tombol **Menu** yang membuka panel.
- Strip "Anjungan Mandiri 73 Layanan · Sinkronisasi Regulasi v2.12" pindah ke langkah 1 sebagai keterangan kecil.
- Strip tab atas versi HP dan `MobileBottomNav` lama dihapus, diganti bar bawah 4 langkah.

### Visual "Loket Jelas"

| Keputusan | Alasan (satu baris) |
|---|---|
| Huruf dasar 16 px (A- 14 px, A+ 18 px), teks alur utama minimal 14 px | Kios publik dan warga lansia; 10 sampai 12 px sulit dibaca dari jarak berdiri. |
| Nomor langkah besar dalam kotak biru tua dengan angka emas | Meniru nomor antrean loket yang sudah dikenal warga di kantor BPN. |
| Biru tua `#183a63` untuk aksi utama, emas `#b5851d`/`#f3d17c` hanya untuk penanda langkah aktif | Warna identitas yang sudah ada; putih di atas emas hanya sekitar 3:1 sehingga tidak dipakai untuk teks tombol. |
| Tinggi tombol dan isian minimal 44 px | Layar sentuh kios dan HP. |
| Font tetap Plus Jakarta Sans + IBM Plex Mono untuk kode/NIK | Sudah dimuat; bentuk huruf terbuka nyaman untuk kata Indonesia yang panjang; mono menjaga angka sejajar. |
| Ikon lucide dikurangi: stepper memakai angka, ikon hanya bila menambah makna | Dependensi yang sudah ada; ikon hiasan menambah kebisingan visual. |
| Fokus keyboard terlihat (outline 2 px) dan `cursor: pointer` di lapisan dasar CSS | Kios bisa dipakai dengan keyboard; aturan aksesibilitas. |

## Batasan

- Status langkah tidak disimpan; aplikasi selalu dibuka di langkah 1 dengan layanan terakhir tetap terpilih (draf lama tetap kompatibel karena bentuk `AppState` tidak berubah).
- Aksi lama yang melompat ke pratinjau (Terapkan peta ke formulir, buat dokumen TAK, keringanan PNBP, buka surat pendamping) sekarang membuka **langkah 4**.
- Harus lulus `npm run lint` dan `npm run build`, lalu dicek di browser pada lebar 1440, 1015, dan 390 px, dalam mode normal dan Kontras Tinggi.

## Diserahkan ke pelaksana

Kelas Tailwind persis, jarak antar elemen, animasi transisi (cukup tanpa animasi atau maksimal 150 ms, dan berhenti saat `prefers-reduced-motion`), serta teks tombol yang lebih spesifik selama sesuai rancangan ini.
