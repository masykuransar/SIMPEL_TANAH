# DESIGN.md: SIMPEL PERTANAHAN (UX Movement Edition)

Dokumen ini mengadaptasi panduan desain **UX Movement (Anthony Tseng)** yang diberikan pemilik produk untuk aplikasi layanan mandiri **SIMPEL PERTANAHAN | BERKASMU** (Kantor Pertanahan Kota Bitung).

## 1. Enam Prinsip Evaluasi
1. **Attention:** arahkan mata langsung ke tugas paling mendesak lewat Action Card di area pertama, bukan banner pasif.
2. **Trust:** alignment, spacing konsisten, dan kontras warna WCAG AA (>= 4.5:1) di seluruh layar.
3. **Signifiers:** elemen klik, edit, dan status memakai isyarat universal (ikon + teks + bentuk, bukan warna saja).
4. **Effort:** gabungkan kolom tabel yang dibaca bersamaan, pangkas mental math pada biaya, dan sediakan aksi 1-klik.
5. **Safety:** aksi destruktif memakai dialog konfirmasi 3-zona yang menyebutkan secara eksplisit data yang terdampak.
6. **Progress:** status kelengkapan data inti, langkah aktif, dan perubahan tersimpan selalu terlihat jelas.

## 2. Token Warna: Statis (Komponen) vs Dinamis (Status Data)

```css
/* Static UI Action Tokens */
--action-primary: #183a63;
--action-primary-hover: #122c4d;
--action-neutral-bg: #f1f5f9;
--action-caution: #b45309;
--action-destructive: #b91c1c;

/* Dynamic Data State Tokens */
--state-healthy: #15803d;
--state-healthy-bg: #f0fdf4;
--state-warning: #a16207;
--state-warning-bg: #fefce8;
--state-critical: #b91c1c;
--state-critical-bg: #fef2f2;
--state-neutral: #475569;
--state-neutral-bg: #f8fafc;
```

Emas BPN (`#b5851d` / `#f3d17c`) dipakai terbatas sebagai penanda identitas dan langkah aktif (bukan teks putih di atas emas).

## 3. Anatomi Komponen Standar
- **3-Zone Cards & Dialogs:** Header (tint/border bawah, judul + meta/badge), Body (isi utama / konsekuensi eksplisit), Footer (ringkasan kiri, aksi sekunder *outlined* + aksi primer *solid* kanan).
- **Dashboard Action Card:** judul berorientasi aksi, keterangan urutan, tiap baris memuat (1) item/isu, (2) dampak singkat, (3) badge urgensi non-warna, (4) tombol aksi spesifik 1-klik (solid hanya pada prioritas #1), serta footer `Menampilkan X dari Y`.
- **Combined Columns (`CatalogTab`):** gabungkan pasangan data yang selalu dibaca bersama (`Kode + Nama + Kelompok + Dasar Hukum`, `SLA + Lampiran + Peta`) dengan progressive disclosure untuk rincian aturan.
- **Transparent Pricing (`CalculatorTab`):** tampilkan total akhir (PNBP + BPHTB + PPh), grafik batang proporsi, nominal & persentase penghematan keringanan Permen 25/2016, serta threshold bar TAK (`Dalam plafon` / `Mendekati` / `Melebihi`).
- **Aksesibilitas:** huruf dasar 16 px (`A-` 14 px, `A+` 18 px), target sentuh >= 44 px pada aksi utama, `:focus-visible` 2 px, `cursor: pointer`, `prefers-reduced-motion: reduce`, dan mode Kontras Tinggi (`html.hc-mode`) dengan kertas surat tetap hitam di atas putih.
