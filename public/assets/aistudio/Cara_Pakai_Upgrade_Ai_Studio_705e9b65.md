# Cara Pakai & Panduan Upgrade Formulir Syarat Khusus di Google AI Studio (Build App)

Dokumen ini berisi hasil audit seluruh **60 toggle syarat khusus** pada aplikasi **SIMPEL PERTANAHAN — BERKASMU Kota Bitung** serta panduan langkah demi langkah untuk meng-upgrade aplikasi Anda di **Google AI Studio Build App** menggunakan file pendamping `upgrade_syarat_khusus_berkas_pendamping.json`.

## Ringkasan Audit Syarat Khusus

Dari seluruh **60 toggle kondisi/syarat khusus** di `src/logic/serviceResolver.ts` dan `src/data/services.ts`:

- **19 toggle** sudah otomatis menghasilkan berkas pendamping di tab **Surat Pendamping**.
- **41 toggle** sebelumnya **hanya berupa centang** (menambah teks di Ceklis Loket, tetapi tidak men-generate berkas pendamping).
- Setelah diteliti terhadap regulasi di NotebookLM (*Permen ATR/BPN 18/2021*, *Permen ATR/BPN 16/2021*, *Juknis PTP 2025/2026*, *Juklak Redistribusi Tanah 2026*, *SEB MBR 13/2026*, *Permen 2/2017*, *UUHT*):
  - **5 toggle (Kategori A — Format Lampiran Resmi)** di-upgrade menjadi **4 template baru** yang mengacu langsung pada lampiran resmi regulasi.
  - **17 toggle (Kategori B — Norma Pasal Regulasi)** di-upgrade menjadi **10 template baru** (draft surat permohonan/pernyataan/persetujuan/akta di bawah tangan yang siap cetak).
  - **1 toggle (`cond_lsd_berusaha`)** di-upgrade dengan **penyuntikan blok NIB & Kode/Nama KBLI** langsung di dalam template `[LSD-1]` (`permohonan_lsd_lamp6`).
  - **18 toggle (Kategori C)** dipertahankan sebagai **centang ceklis saja** karena berupa dokumen resmi dari instansi eksternal/Notaris/PPAT/Pengadilan/KPKNL atau sekadar pengubah logika kewenangan.

Total template berkas pendamping aplikasi akan meningkat dari **41 template** menjadi **55 template**.

## Daftar 14 Template Baru + 1 Enhancement Inline

| Kode Template | Nama Berkas Pendamping Baru | Toggle Pemicu (`dynState`) | Layanan | Dasar Hukum / Contoh Format |
| :--- | :--- | :--- | :--- | :--- |
| `daftar_perolehan_18` | **[DPT-IA]** Daftar Perolehan Tanah (> 5 Bidang, 11 Kolom Resmi) | `cond_perolehan_lebih_5_bidang` | `s14`–`s27` | **Lampiran I.A Permen ATR/BPN 18/2021** |
| `pelepasan_hak_ixf` | **[PH-IXF]** Surat Pernyataan Pelepasan HAT / HPL kepada Negara | `cond_pelepasan_hak_183`, `cond_hm_ke_hgb_pelepasan` | `s65b`, `s37` | **Lampiran IX.F Permen ATR/BPN 18/2021** jo. Pasal 20(1)b Permen 5/2025 jo. Permen 9/2025 |
| `ubah_poligon_ptp_20` | **[PTP-20]** Surat Permohonan Perubahan Data Poligon PTP | `cond_ptp_ubah_poligon` | `s59`, `s60` | **Lampiran 20 Juknis PTP TA 2025/2026** |
| `kesediaan_rrr_sempadan` | **[TORA-RRR]** Surat Pernyataan Kesediaan RRR Kawasan Lindung Sempadan (7 Butir) | `cond_tora_sempadan_rrr` | `s28` | **Juklak Redistribusi Tanah 2026** (hal. 61 & 68–69) |
| `persetujuan_kreditur_ht` | **[HT-104A]** Draft Surat Persetujuan Tertulis Pemegang HT (Kreditur) | `cond_beban_ht`, `cond_ht_s35_s36`, `cond_perpanjangan_ht_atau_luas` | `s1`–`s11`, `s29`–`s36` | Pasal 104A Permen 16/2021, Pasal 48–50 PP 24/1997, Perkaban 1/2010 |
| `persetujuan_roya_parsial` | **[HT-ROYA]** Draft Surat Persetujuan Roya Parsial & Daftar Bidang/Unit | `cond_roya_parsial` | `s39` | Pasal 2(2) UUHT jo. Juknis PMNA 3/1997 Buku III |
| `akta_pembagian_waris_111` | **[WRS-111]** Akta Pembagian Waris di Bawah Tangan (2 Saksi) | `cond_waris_lebih_1` | `s2` | Pasal 111 ayat (2)–(5) Permen ATR/BPN 16/2021 |
| `pernyataan_ahli_waris_111` | **[WRS-SKW]** Surat Pernyataan Ahli Waris di Bawah Tangan (Lurah & Camat) | `cond_s41_ahli_waris`, `cond_s41_asn_wafat` | `s35`, `s36` | Pasal 111(1)c angka 4 Permen 16/2021 jo. Pasal 150 & 154–155 Permen 18/2021 |
| `pemberitahuan_persetujuan_hpl` | **[HPL-49]** Surat Permohonan Rekomendasi/Persetujuan atau Pemberitahuan Lelang HPL | `cond_diatas_hpl_alih` (non-`s2`), `cond_ht_diatas_hpl`, `cond_perpanjangan_diatas_hpl`, `cond_asal_hpl_hat`, `cond_wakaf_diatas_hpl_hm` | `s1`, `s3`–`s8`, `s13b`, `s16`–`s25`, `s29`–`s34`, `s38` | Pasal 49(1)–(3) & Pasal 125(2)c Permen 18/2021 jo. Pasal 3(3) & 9 Permen 2/2017 |
| `kesediaan_serah_20persen_hgu` | **[HGU-165]** Surat Pernyataan Kesediaan Menyerahkan Min. 20% Luas HGU (Revisi RTR) | `cond_s41_hgu_revisi_rtr` | `s37b` | Pasal 165 Permen ATR/BPN 18/2021 |
| `surat_keterangan_mbr_lurah` | **[MBR-13]** Draft Surat Keterangan MBR dari Kepala Desa / Lurah | `cond_mbr_lintas_sektor` | `s12` | SEB Menteri ATR/BPN No. 13/SE-HR.01/VII/2026, Menteri PKP No. 01/SE/M/2026, & Kepala BPS No. 2/2026 (Formal & Nonformal/DTSEN) |
| `permohonan_ubah_batal_pbt` | **[PBT-35B]** Surat Permohonan Perubahan / Pembatalan PBT | `cond_ubah_batal_pbt` | `s46` | Pasal 35B(1)b Permen ATR/BPN 16/2021 |
| `permohonan_izin_menteri_wna` | **[WNA-186]** Surat Permohonan Izin Menteri ATR/BPN Hunian WNA (>1 Bidang / >2.000 m²) | `cond_wna_lebih_1_bidang` | `s34b` | Pasal 186(2) Permen ATR/BPN 18/2021 |
| `permohonan_izin_wakaf_pasal5` | **[WKF-05]** Surat Permohonan Izin Tertulis Mewakafkan Tanah | `cond_wakaf_izin_alih` | `s13b` | Pasal 5 Permen ATR/BPN 2/2017 |
| *(Enhancement)* `permohonan_lsd_lamp6` | Tambah baris kondisional **NIB OSS** & **Kode/Nama KBLI** di dalam `[LSD-1]` | `cond_lsd_berusaha` | `s61` | Pasal 13(5) Permen ATR/BPN 2/2024 |

## Cara Pakai di Google AI Studio (Build App)

1. Buka proyek **SIMPEL PERTANAHAN — BERKASMU Kota Bitung** di **Google AI Studio Build**.
2. Lampirkan file `upgrade_syarat_khusus_berkas_pendamping.json` ke kolom chat Build App (atau salin seluruh isi JSON-nya).
3. Salin dan jalankan **Prompt Upgrade** di bawah ini agar AI Studio memperbarui ketiga file secara sinkron tanpa merusak layout F4/A4, ekspor PDF/Word, maupun peta Leaflet.

### Prompt Siap Pakai untuk AI Studio Build App

```text
Saya melampirkan file spesifikasi `upgrade_syarat_khusus_berkas_pendamping.json`. Tolong upgrade fitur Berkas Pendamping pada aplikasi ini dengan memperbarui 3 file berikut secara rapi dan type-safe tanpa mengubah UI/layout lain:

1. `src/data/companionCatalog.ts`:
   - Tambahkan seluruh 14 entri dari `newCompanionCatalog` ke dalam `COMPANION_CATALOG` (total menjadi 55 template).

2. `src/logic/serviceResolver.ts`:
   - Pada fungsi `resolveCompanionDocs`, tambahkan aturan pemetaan dari `toggleMappingRules` sehingga ketika masing-masing toggle `dyn.<toggleKey>` dicentang pada `serviceIds` terkait, kunci `companionKey` otomatis ditambahkan ke daftar `docs` melalui `add(...)`.
   - Perhatikan pengecualian pada `cond_diatas_hpl_alih`: untuk `serviceId === 's2'` (Pewarisan), JANGAN tambahkan `pemberitahuan_persetujuan_hpl` karena Pasal 49 ayat (4) Permen 18/2021 mengecualikan persetujuan HPL untuk pewarisan.
   - Pada label teks `addReq(...)` untuk toggle yang kini otomatis men-generate template, tambahkan keterangan singkat `(Otomatis dibuat di Surat Pendamping)` agar pengguna langsung tahu dokumennya sudah tersedia.

3. `src/templates/documentRenderers.ts`:
   - Tambahkan renderer HTML F4/A4 (Bookman Old Style 11pt, konsisten dengan gaya template eksisting & gunakan helper `valOrDots`, `esc`, `formatIndoDate`, `parseWitness`, serta `buildTemplateData`) untuk seluruh 14 template baru berdasarkan struktur, kolom tabel, klausul, dan blok tanda tangan pada `templateSpecs`.
   - Untuk `persetujuan_kreditur_ht` dan `pemberitahuan_persetujuan_hpl`, sesuaikan judul dan paragraf pembuka secara dinamis berdasarkan `state.activeServiceId` (misalnya `s7` Lelang memakai judul "SURAT PEMBERITAHUAN PELAKSANAAN LELANG KEPADA PEMEGANG HPL").
   - Untuk `permohonan_lsd_lamp6`, terapkan `inlineEnhancements` agar saat `state.dynState.cond_lsd_berusaha === true`, baris Nomor Induk Berusaha (NIB OSS) dan Kode/Nama KBLI otomatis tampil di dalam formulir `[LSD-1]`.

4. Verifikasi akhir:
   - Jalankan type-check / build (`npm run build` atau `tsc --noEmit`) dan pastikan tidak ada error TypeScript, serta pastikan seluruh template baru ikut tercetak pada fitur Cetak & Ekspor PDF/Word.
```

## Daftar Uji Coba Setelah Build

Setelah AI Studio selesai membangun ulang aplikasi, uji 5 skenario kunci ini:

1. Pilih layanan **Pemberian HGB Badan Hukum (`s17`)** → centang **Perolehan tanah lebih dari 5 bidang** → cek tab **Surat Pendamping** muncul `[DPT-IA]` dengan tabel 11 kolom resmi Lampiran I.A Permen 18/2021.
2. Pilih **Perubahan HM ke HGB (`s37`)** atau **Izin Peralihan Hak (`s65b`)** → centang toggle pelepasan hak → cek muncul `[PH-IXF]` format Lampiran IX.F Permen 18/2021.
3. Pilih **Pertimbangan Teknis Pertanahan (`s59`)** → centang **Perubahan Data Poligon** → cek muncul `[PTP-20]` format Lampiran 20 Juknis PTP.
4. Pilih **Redistribusi Tanah (`s28`)** → centang **Kawasan Lindung Sempadan** → cek muncul `[TORA-RRR]` memuat 7 butir RRR Juklak 2026.
5. Pilih **Peralihan Hak Lelang (`s7`)** vs **Pewarisan (`s2`)** → centang **Di atas tanah HPL** → pastikan pada `s7` muncul surat pemberitahuan lelang `[HPL-49]`, sedangkan pada `s2` tidak memunculkan surat persetujuan HPL.
