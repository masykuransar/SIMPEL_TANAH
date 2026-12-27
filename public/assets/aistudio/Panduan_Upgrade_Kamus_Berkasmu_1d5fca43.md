# Panduan Upgrade Kamus Istilah Pertanahan (`GLOSSARY`) — BERKASMU Kota Bitung

**Hasil Audit Aplikasi Existing:** Pada `src/data/services.ts`, array `GLOSSARY` saat ini baru berisi **12 istilah** (`NIB`, `PBT`, `SPPFBT`, `BPHTB`, `PNBP`, `HT-el`, `Roya`, `KKPR`, `PTP`, `LSD`, `HPL`, `Sertipikat-el`). Bahkan contoh istilah pada placeholder kotak pencarian di `GlossaryModal` (`"Cari istilah (mis. NIB, BPHTB, SKPT, TAK)..."`) — yaitu **SKPT** dan **TAK** — belum tersedia di dalam daftar kamus.

Berdasarkan arsip regulasi aktif di folder Google Drive JDIH ATR/BPN Anda (termasuk 19 SE/SKB baru 2014–2025, 9 Juknis aktif 2021–2026, PP 48/2025, PP 34/2026, Perpres 4/2026, dan Permen 2024–2026), kamus telah diperluas dari **12 istilah menjadi 65 istilah** (12 diperbarui + 53 istilah baru) dalam 8 klaster tematik.

---

## Ringkasan 8 Klaster Kamus (65 Istilah)

| No | Klaster | Jumlah | Cakupan Istilah Utama |
| :--- | :--- | :---: | :--- |
| 1 | **Hak Atas Tanah** | 10 | `HM`, `HGB`, `HGU`, `HP`, `HPL` *(update)*, `HMSRS`, `Tanah Ulayat / MHA`, `Tanah Musnah`, `Tanah Telantar` (PP 48/2025), `Wilayah Perairan / KKPRL` (SE HT.03/757/2022) |
| 2 | **Pendaftaran Tanah & PTSL** | 10 | `NIB` *(update)*, `SPPFBT` *(update)*, `PTSL`, `GEMAPATAS`, `K1 / K2 / K3 / K4` (SE 12/2022), `TORA`, `PERINTIS`, `Badan Bank Tanah`, `Lintas Sektor (CPCL)`, `SKB 3 Menteri (PTSL)` (Kategori III Kota Bitung Rp200.000) |
| 3 | **Pengukuran & Pemetaan** | 9 | `PBT` *(update)*, `SU / SU-el`, `GU`, `KJSB`, `Surveyor Berlisensi`, `SLA (KJSB)` (SE 17/2022), `Plotting / Validasi Bidang`, `Pengembalian Batas`, `BHUMI ATR/BPN` |
| 4 | **Peralihan & Pembebanan** | 9 | `AJB`, `APHB`, `Inbreng`, `HT-el` *(update)*, `Roya` *(update)*, `Roya Parsial`, `PPJB`, `Pemilik Manfaat (BO)` (SE 6/2019), `Persekutuan Komanditer (CV)` (SE 2/2019) |
| 5 | **Tata Ruang, PTP & LSD** | 9 | `KKPR` *(update)*, `KKKPR`, `PKKPR`, `RKKPR`, `Perpanjangan & Pemutakhiran KKPR` (SE 3/2025), `PTP` *(update)*, `LSD` *(update)*, `LP2B`, `FPR Daerah` (Juknis 3/2025) |
| 6 | **Layanan Elektronik & Informasi** | 8 | `Sertipikat-el` *(update)*, `Alih Media`, `SKPT` (Juknis 3/2022), `Pengecekan Sertipikat`, `ZNT` (Permen 3/2026), `Warkah & DI 208` (SE 5/2019), `PPID`, `PSR (Non-HGU)` (SE 2/2023) |
| 7 | **Pajak, PNBP & Biaya** | 5 | `BPHTB` *(update)*, `PPh Final`, `PNBP` *(update)*, `SPS` (batas 3 hari kalender), `TAK` (PP 128/2015 Pasal 21) |
| 8 | **Catatan Hukum & Kepatuhan** | 5 | `Blokir` (30 hari Permen 13/2017), `Sita`, `Plasma / Kemitraan 20%` (SE 11/2020), `MBR` (SEB 13/2026), `Usia Dewasa Pertanahan` (18 tahun/kawin SE 4/2015) |

---

## Cara Implementasi ke BERKASMU Kota Bitung

File pendamping `upgrade_kamus_berkasmu.json` menyediakan **dua format sekaligus** agar fleksibel:

1. **Opsi Cepat (*Drop-in Replacement*, tanpa ubah UI):**
   - Ambil array `glossaryTuples` (format `[string, string][]`) dari `upgrade_kamus_berkasmu.json` dan ganti langsung konstanta `export const GLOSSARY: [string, string][]` di `src/data/services.ts`.
   - `GlossaryModal` di `src/components/Modals.tsx` akan otomatis menampilkan `Kamus Istilah Pertanahan (65)` dan pencarian `SKPT`, `TAK`, `KJSB`, `PTSL`, `KKPR`, dll. langsung berfungsi.
2. **Opsi Pro (Dengan Filter Kategori & Badge Dasar Hukum di `GlossaryModal`):**
   - Gunakan array `glossaryStructured` (berisi `term`, `fullName`, `category`, `definition`, `legalBasis`, `relatedServices`) untuk menambahkan chip filter 8 kategori di atas kotak pencarian serta tautan klik cepat menuju layanan terkait (`onSelectService`).

### Contoh Prompt Siap Pakai untuk AI Studio / Antigravity
> "Gunakan file `upgrade_kamus_berkasmu.json` untuk memperbarui `GLOSSARY` di `src/data/services.ts` menjadi 65 istilah pertanahan terbaru. Opsional: tingkatkan `GlossaryModal` di `src/components/Modals.tsx` menggunakan `glossaryStructured` agar memiliki chip filter 8 kategori, badge dasar hukum, dan tombol pintasan ke layanan terkait tanpa mengubah estetika modal existing."
