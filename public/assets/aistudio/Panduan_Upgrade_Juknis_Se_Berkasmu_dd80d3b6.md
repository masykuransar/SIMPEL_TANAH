# Panduan Upgrade Regulasi, Format Formulir Resmi, dan Layanan Baru — BERKASMU Kota Bitung (SIMPEL PERTANAHAN)

**Cakupan Audit:** Sinkronisasi seluruh 14 grup (`g1–g14`), 73 sub-layanan (`s1–s68`), dan 57 template formulir pendamping pada `src/data/companionCatalog.ts` & `src/templates/documentRenderers.ts` terhadap **19 Surat Edaran/SKB baru (2014–2025)** serta **9 Petunjuk Teknis (Juknis) aktif (2021–2026)** di arsip JDIH ATR/BPN Google Drive.

---

## Ringkasan Eksekutif Audit

Aplikasi BERKASMU Kota Bitung saat ini sudah sangat matang untuk regulasi inti (Permen 16/2021, Permen 18/2021, Permen 14/2024, Permen 2/2024 jo. Perpres 4/2026, Permen 3/2026, hingga SEB 2026). Namun, hasil pemeriksaan mendalam terhadap SE baru dan Juknis yang masih berlaku menemukan **empat celah strategis** yang perlu segera diintegrasikan agar tidak ada formulir resmi Juknis/SE yang terlewat atau masih dibuat manual:

1. **11 Format Formulir Resmi Baru (`newCompanionCatalog`)** yang sudah memiliki format baku di Lampiran SE dan Juknis aktif (KKPR Non-Elektronik, SLA KJSB, Surat Keterangan PSR Non-HGU, paket formulir PTSL, Pernyataan Penggunaan Informasi Elektronik, hingga Berita Acara Alih Media Warkah).
2. **4 Peningkatan Inline (`inlineEnhancements`)** pada template existing (`pernyataan_bo_hgu`, `sppfbt16`, `kesediaan_serah_20persen_hgu`, dan `pernyataan_perairan_198`) agar klausul dan tabelnya 100% patuh terhadap SE 6/2019, Juknis 3/2023, SE 11/2020, dan SE HT.03/757/VI/2022.
3. **6 Tambahan Sub-Layanan Baru (`s69`–`s74`)** untuk menampung layanan publik yang diatur tegas dalam SE/Juknis aktif namun belum memiliki kartu layanan sendiri di `src/data/services.ts`.
4. **Pembaruan Validasi & Aturan Bisnis (`validationRules`)** — termasuk batas usia dewasa 18 tahun / sudah kawin (SE 4/2015), masa kedaluwarsa SPS 3 hari kalender (Juknis 3/2022), tarif persiapan PTSL Kategori III Kota Bitung Rp200.000 (SKB 25/2017), dan cek validasi HAT berakhir jangka waktu (Juknis 1/2026).

---

## Bagian 1: 11 Format Formulir Resmi Baru dari Juknis & SE yang Masih Berlaku

Semua formulir berikut **belum ada** di daftar 57 template `companionCatalog.ts` dan memiliki format atau struktur baku langsung dari Lampiran regulasi aktif:

| No | Key Template Baru | Judul Formulir Resmi | Dasar Hukum & Lampiran | Target Sub-Layanan |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `permohonan_kkpr_nonberusaha` | `[KKPR-13] Surat Permohonan KKPR untuk Kegiatan Nonberusaha (Kewenangan Daerah/Pusat)` | Lampiran I Petunjuk Teknis No. 13/Juknis-PF.01/XII/2023 (hal. 116–117) | `s70` (Baru) |
| 2 | `permohonan_perpanjangan_pemutakhiran_kkpr` | `[KKPR-03A] Surat Permohonan Perpanjangan / Pemutakhiran KKPR Secara Non-Elektronik` | Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28–33) | `s69` (Baru) |
| 3 | `sptjm_kkpr_3_2025` | `[KKPR-03B] SPTJM Kebenaran Data & Informasi Usulan Perpanjangan/Pemutakhiran KKPR` | Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28–33) | `s69` (Baru) |
| 4 | `daftar_bukti_tanah_kkpr_vi` | `[KKPR-03C] Tabel Daftar Bukti Pemilikan/Penguasaan Tanah & Spesifikasi Atribut SHP KKPR` | Lampiran VI SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 44–45) | `s69` (Baru) |
| 5 | `sla_kjsb_17_2022` | `[KJSB-17] Service Level Agreement (SLA) Surveyor Berlisensi dan Pemohon` | Lampiran I SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022 (hal. 5) | `s71` (Baru), `s47` |
| 6 | `surat_ket_psr_non_hgu` | `[PSR-02] Permohonan & Konsep Surat Keterangan Tidak Berada di Lahan HGU (Program PSR)` | Lampiran I SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023 (hal. 2–3) | `s72` (Baru) |
| 7 | `formulir_pendaftaran_ptsl` | `[PTSL-01] Formulir Pendaftaran PTSL (Konversi/Penegasan/Pengakuan/Pemberian Hak)` | Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 95) | `s74` (Baru), `s12`, `s13` |
| 8 | `ba_tandabatas_gemapatas` | `[PTSL-02] Berita Acara Pemasangan dan Persetujuan Tanda Batas (GEMAPATAS)` | Lampiran 5 Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 86) | `s74` (Baru) |
| 9 | `sanggahan_pengumuman_ptsl` | `[PTSL-03] Surat Sanggahan / Keberatan atas Pengumuman Data Fisik & Yuridis` | Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 103) | `s74` (Baru), `s12`, `s13` |
| 10 | `pernyataan_penggunaan_info_el` | `[INFO-05] Surat Pernyataan Penggunaan Informasi Pertanahan / Nilai Tanah Elektronik` | Petunjuk Teknis No. 5/Juknis-100.HK.02/VIII/2021 (hal. 27) | `s51`, `s52` |
| 11 | `ba_alih_media_warkah` | `[WRK-05] Berita Acara Alih Media Warkah & Daftar Arsip Alih Media (Internal Kantah)` | Lampiran III & IV SE No. 5/SE-100.TU.02.01/VIII/2019 (hal. 10–11) | `s53` (Alih Media) |

> **Catatan Audit Juknis Internal:** Beberapa Juknis aktif lainnya juga memuat Lampiran baku, namun bersifat **dokumen kerja internal petugas BPN/Pemda** (bukan formulir pemohon di loket), sehingga tidak perlu membebani pilihan formulir pemohon:
> - **Juknis No. 1 Tahun 2026** (*Identifikasi & Penelitian HAT Berakhir Jangka Waktu*): Lampiran I–XIV (Surat Tugas, BA Inventarisasi, Daftar Isian Lapang, Rekomendasi). Cukup dijadikan acuan validasi internal pada grup `g5` (Perpanjangan & Pembaruan Hak).
> - **Juknis No. 5/Juknis-HK.02/VI/2022** (*Penyelesaian Ketidaksesuaian LSD*): Lampiran F (BA Kesepakatan Hasil Verifikasi LSD) dan Lampiran G (Surat Pernyataan Kesanggupan Kepala Daerah) — berlaku untuk koordinasi Pemda/Pusat.
> - **Juknis No. 6/Juknis-PF.01/VIII/2023** (*PKKPR Berusaha*) & **Juknis No. 3/Juknis-HK.02.02/VII/2025** (*FPR Daerah*): memuat format kajian, surat tanggapan, dan konsep PKKPR internal.
> - **Juknis No. 6/Juknis-HR.01/XI/2022** (*Pendaftaran Tanah Lintas Sektor*): Lampiran I–II berupa SK Penetapan CPCL oleh OPD terkait.
> - **Juknis No. 1/Juknis-300.UK.01.03/XII/2023 Tahun 2024** (arsip PTSL 14 MB di Drive): gunakan sebagai referensi pembaruan teknis lapangan jika ada penyesuaian tahun berjalan terhadap Juknis 3/2023.

---

## Bagian 2: Pembaruan Inline pada 4 Template Existing (`inlineEnhancements`)

Alih-alih membuat template duplikat, 4 template yang sudah ada di BERKASMU cukup diperkaya klausul/tabelnya:

1. **`pernyataan_bo_hgu` (`[B1]` Pemilik Manfaat)** → Tambahkan **Tabel 2: Perusahaan Terafiliasi** serta kolom rincian **Tanah Terdaftar (Nomor Hak/Luas/Lokasi)** dan **Tanah Belum Terdaftar** sesuai format resmi **Lampiran SE No. 6/SE-HM.01/IX/2019 (hal. 5)**. Perluas pemicu template ini agar juga muncul pada layanan **Peralihan Hak untuk Badan Hukum** (`s1`, `s3`, `s6`, `s8`), bukan hanya penetapan hak baru.
2. **`sppfbt16` (SPPFBT Sporadik)** → Tambahkan toggle mode **PTSL (Juknis 3/2023 hal. 96–97)** yang menampilkan butir pernyataan lengkap PTSL (termasuk butir 8–11) dan catatan kaki resmi **4 kondisi pengecualian meterai Rp10.000** (tidak bersedia terutang BPHTB/PPh, objek di areal PIPPIB, tidak bersedia diterbitkan sertipikat, atau anggaran terbatas sampai puldatan).
3. **`kesediaan_serah_20persen_hgu` (`[HGU-165]`)** → Tambahkan opsi varian klausul **Kewajiban Fasilitasi Pembangunan Kebun Masyarakat Sekitar (Plasma) Minimal 20% & Kemitraan** sesuai **SE No. 11/SE-HK.02.02/VIII/2020** (dibedakan dengan serah 20% akibat revisi RTR Pasal 165 Permen 18/2021).
4. **`pernyataan_perairan_198` (`[AIR]`)** → Tambahkan field input nomor/tanggal **KKPRL (Kesesuaian Kegiatan Pemanfaatan Ruang Laut)** atau izin pemanfaatan ruang laut dari KKP dan pengecekan syarat penguasaan fisik di wilayah perairan sesuai **SE No. HT.03/757/VI/2022**.

---

## Bagian 3: 6 Rekomendasi Tambahan Sub-Layanan Baru (`s69`–`s74`)

| ID | Grup Tujuan | Nama Sub-Layanan Baru | Dasar Hukum Utama | Formulir Pendamping Wajib |
| :--- | :--- | :--- | :--- | :--- |
| `s69` | `g12` (PTP, LSD & KKPR) | **Perpanjangan & Pemutakhiran KKPR Secara Non-Elektronik** | SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (mencabut SE 5/2024) | `permohonan_perpanjangan_pemutakhiran_kkpr`, `sptjm_kkpr_3_2025`, `daftar_bukti_tanah_kkpr_vi`, `kuasa` |
| `s70` | `g12` (PTP, LSD & KKPR) | **Permohonan KKPR Kegiatan Nonberusaha Secara Non-Elektronik** | Juknis No. 13/Juknis-PF.01/XII/2023 jo. SE No. 4/SE-PF.01/III/2021 | `permohonan_kkpr_nonberusaha`, `kuasa` |
| `s71` | `g9` (Pengukuran & Pemetaan) | **Permohonan Langsung Pengukuran Kadaster oleh KJSB** | SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022 | `sla_kjsb_17_2022`, `sppfbt16`, `tandabatas16` |
| `s72` | `g10` (Informasi, Pengecekan & Pengaduan) | **Surat Keterangan Tidak Berada di Lahan HGU (Program PSR)** | SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023 (mencabut SE 396/2022) | `surat_ket_psr_non_hgu` |
| `s73` | `g4` (Pemberian Hak) | **Pemberian HGB untuk Persekutuan Komanditer (CV)** | SE Menteri ATR/BPN No. 2/SE-HT.02.01/VI/2019 | `sppfbt`, `draft_akta_sppfbt_bh`, `pernyataan_bo_hgu`, `kuasa` |
| `s74` | `g3` (Konversi, Pengakuan, Wakaf & PTSL) | **Pendaftaran Tanah Sistematis Lengkap (PTSL) & Lintas Sektor** | Juknis No. 3/Juknis-HK.02/III/2023, Juknis No. 6/Juknis-HR.01/XI/2022, SKB No. 25/SKB/V/2017 | `formulir_pendaftaran_ptsl`, `ba_tandabatas_gemapatas`, `sppfbt16`, `sanggahan_pengumuman_ptsl`, `bphtb_terutang_tora` |

---

## Bagian 4: Pembaruan Aturan Bisnis & Validasi pada Layanan Existing

1. **Validasi Usia Dewasa Pemohon (`SE No. 4/SE/I/2015`):** Pada `SmartFormPane.tsx`, tambahkan peringatan otomatis apabila usia pemohon/penerima hak dari input Tanggal Lahir/NIK **di bawah 18 tahun** dan status perkawinan **belum kawin** (wajib diwakili wali/orang tua yang sah).
2. **Aturan SPS & Validasi Elektronik (`Juknis No. 3/Juknis-HK.02/IV/2022` & `Juknis No. 5/Juknis-100.HK.02/VIII/2021`):**
   - Pada `s49` (Pengecekan Sertipikat) dan `s50` (SKPT): tambahkan banner informasi bahwa **SPS wajib dibayar maksimal 3 hari kalender** sejak terbit, jika lewat berkas **batal otomatis** oleh sistem. Data Buku Tanah, Surat Ukur, dan persil wajib sudah tervalidasi sebelum hasil TTE terbit.
   - Pada `s51` (Informasi Nilai Tanah / ZNT): SLA penerbitan maksimal **3 hari kerja**; pemohon non-pemegang hak wajib melampirkan `pernyataan_penggunaan_info_el`.
3. **Pelimpahan Kewenangan Ukur, Output Ukur & K4 (`SE 11/2022`, `SE 12/2022`, `SE 16/2022`):**
   - Pada `s44`–`s48` (`g9`): tambahkan catatan standar output pengukuran (`SE 11/SE-UK.01/VI/2022`), kebutuhan **Berita Acara K4** untuk bidang anomali/peningkatan kualitas (`SE 12/SE-UK.01/VI/2022`), serta mekanisme pelimpahan kewenangan ukur & **Berita Acara Ekspos** (`SE 16/SE-UK.01/VIII/2022`).
4. **Ketentuan Teknis Penetapan Hak & Kawasan Lindung (`SE 5/SE/VI/2014` & `SE 4/SE-100.PG.01.01/II/2022`):**
   - Pada `g4` & `g12`: tampilkan catatan pengecekan legalisir fotokopi/PTP/CSR (`SE 5/2014`) dan pembatasan penatagunaan tanah di kawasan lindung (`SE 4/2022`).
5. **Tarif Persiapan PTSL Kota Bitung (`SKB 25/SKB/V/2017`):**
   - Provinsi Sulawesi Utara (termasuk Kota Bitung) masuk **Kategori III** dengan batas maksimal pembiayaan persiapan PTSL oleh masyarakat sebesar **Rp200.000** (untuk patok batas, meterai, penggandaan dokumen, dan operasional petugas desa/kelurahan; bukan PNBP BPN).
6. **Digitalisasi & Standar Penamaan Warkah (`SE 5/SE-100.TU.02.01/VIII/2019`):**
   - Pada `s53` (Alih Media Sertipikat-el): sertakan standar penamaan file digitalisasi warkah (`BT`, `SU`, `GU`, `SK`, `DI208`) dan template `ba_alih_media_warkah`.

---

## Bagian 5: Panduan & Prompt Implementasi untuk AI Studio / Antigravity

Gunakan file pendamping `upgrade_juknis_se_berkasmu.json` sebagai sumber data tunggal (*single source of truth*) saat memperbarui kode sumber aplikasi:

1. **Salin file JSON** ke folder `public/assets/aistudio/upgrade_juknis_se_berkasmu.json`.
2. **Daftarkan 11 key baru** dari `newCompanionCatalog` ke `src/data/companionCatalog.ts`.
3. **Tambahkan 11 fungsi renderer F4** di `src/templates/documentRenderers.ts` berdasarkan spesifikasi field, tabel, klausul, dan blok tanda tangan pada `templateSpecs`.
4. **Terapkan 4 `inlineEnhancements`** pada renderer existing (`renderPernyataanPemilikManfaat`, `sppfbt16`, `kesediaan_serah_20persen_hgu`, `renderPernyataanPerairan198`).
5. **Tambahkan 6 sub-layanan (`s69`–`s74`)** dari `newServices` ke `src/data/services.ts` serta perbarui label grup `g12` menjadi *Pertimbangan Teknis (PTP), LSD & KKPR* dan `g3` menjadi *Konversi, Pengakuan, Wakaf & PTSL*.
6. **Pasang `validationRules`** di `src/components/SmartFormPane.tsx` (cek usia 18 tahun / status kawin, banner SPS 3 hari kalender, dan info Kategori III PTSL Sulut Rp200.000).

### Contoh Prompt Siap Pakai untuk AI Studio / Antigravity
> "Bacalah file `upgrade_juknis_se_berkasmu.json`. Implementasikan seluruh `newCompanionCatalog` (11 template baru), `templateSpecs` (renderer F4 di `src/templates/documentRenderers.ts`), `inlineEnhancements` (4 pembaruan template existing), `newServices` (`s69`–`s74` di `src/data/services.ts`), `existingServiceUpgrades`, dan `validationRules` di `src/components/SmartFormPane.tsx` tanpa merusak 57 template dan 73 sub-layanan existing. Pastikan semua cetak F4 rapi dan tidak terpotong."
