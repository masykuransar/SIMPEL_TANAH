# Panduan Upgrade & Integrasi Menyeluruh: Surat Kuasa Khusus Pertanahan (BERKASMU / Sahabat Tanah)

Panduan ini merancang peningkatan total format **Surat Kuasa Pengurusan Berkas Pertanahan (`kuasa`)** sekaligus mengintegrasikannya ke seluruh alur web app (`src/types.ts`, `src/App.tsx`, `src/components/SmartFormPane.tsx`, `src/data/companionCatalog.ts`, dan `src/templates/documentRenderers.ts`).

---

## 1. Akar Masalah yang Diperbaiki dari Versi Existing

Dari inspeksi langsung kode sumber `src/templates/documentRenderers.ts` dan screenshot tampilan cetak Anda:
1. **Menumpang di renderer fallback Surat Pernyataan** → menyebabkan label tanda tangan salah cetak menjadi *"Yang membuat pernyataan,"* dan hanya menampilkan 1 kolom tanda tangan.
2. **Tabrakan field `f.pihakLain` & bug kurung ganda** → nama penerima kuasa tercetak `(Rina Kusuma, S.H. (Penerima Kuasa))` serta rawan bentrok dengan nama Bank/Kreditur, Pewaris, atau Pemegang HPL yang juga memakai `f.pihakLain`.
3. **Kantor Pertanahan hardcoded `"Kota Bitung"`** → tidak mengikuti `f.kabKota` saat pemohon berasal dari daerah lain (mis. Kota Bandung pada screenshot).
4. **Mode Badan Hukum tidak terdeteksi** → ketika Pemberi Kuasa adalah *Direktur Utama*, nama PT/CV (`f.namaBH`) dan dasar kewenangan akta belum muncul pada narasi Pemberi Kuasa.

---

## 2. Arsitektur Integrasi 5 File Web App

### A. `src/types.ts` & `src/App.tsx` (State Terpisah untuk Penerima Kuasa)
Tambahkan 12 field opsional-aman pada `FormDataState` (dan inisialisasi string kosong pada default state di `App.tsx`) agar data Penerima Kuasa terpisah bersih dari `pihakLain`:
- Identitas Penerima Kuasa: `kuasaNama`, `kuasaNik`, `kuasaTtl`, `kuasaPekerjaan`, `kuasaAlamat`, `kuasaHp`, `kuasaHubungan`.
- Metadata & Klausul Kuasa: `noSuratKuasa`, `tglSuratKuasa`, `kuasaDasarBH`, `kuasaMasaBerlaku`, `kuasaHakSubstitusi` (`'tanpa' | 'dengan'`, default `'tanpa'`).

### B. `src/components/SmartFormPane.tsx` (Panel Input Kondisional `A2`)
- Tambahkan kartu **`A2. Data Penerima Kuasa & Surat Kuasa Khusus`** yang muncul otomatis saat toggle `dynState.kuasa === true` atau pengguna membuka tab `kuasa` di preview.
- Jika `f.namaBH` terisi, tampilkan badge **"Mode Badan Hukum Aktif"** dan munculkan field `kuasaDasarBH` (*No. & Tanggal Akta Pendirian/Perubahan Terakhir*).
- Sediakan tombol cepat **"Salin dari Pihak Lain"** agar migrasi data lama tetap mulus.

### C. `src/data/companionCatalog.ts`
Perbarui metadata `kuasa`:
- `title`: `'Surat Kuasa Khusus Pengurusan Berkas Pertanahan'`
- `reg`: `'KUHPerdata Pasal 1792–1819 jo. PMNA/Ka.BPN No. 3/1997 & Inmendagri No. 14/1982'`

### D. `src/templates/documentRenderers.ts` (Dedicated `renderSuratKuasaKhusus`)
- Hapus cabang `else if (key === 'kuasa')` dari renderer fallback.
- Pasang fungsi `renderSuratKuasaKhusus(state: AppState)` (kode TypeScript lengkap sudah tersedia di dalam field `rendererCodeTs` pada `upgrade_surat_kuasa_berkasmu.json`) dan panggil lewat `if (key === 'kuasa') return renderSuratKuasaKhusus(state);`.
- Struktur cetak F4/A4 yang dihasilkan:
  1. **Header resmi** + judul **`SURAT KUASA KHUSUS PENGURUSAN BERKAS PERTANAHAN`** + baris **`Nomor:`**.
  2. **Blok I — PEMBERI KUASA** (adaptif otomatis Perorangan vs. Badan Hukum/Direktur).
  3. **Blok II — PENERIMA KUASA** (identitas lengkap 7 baris untuk verifikasi KTP asli di loket).
  4. **Pemisah `K H U S U S`**.
  5. **Blok III — Jenis Layanan & Identitas Objek Tanah** (dinamis sesuai `f.kabKota`, `noHak/dasarPerolehan`, `nib`, `luas`, `letak`).
  6. **Blok IV — 5 Poin Rincian Wewenang Loket** (pendaftaran, pendampingan/penunjukan batas, SPS & PNBP, perbaikan berkas & tanda terima, pengambilan Sertipikat/Sertipikat-el).
  7. **Blok V — Klausul Pengaman Hukum**: penegasan **Bukan Kuasa Mutlak** (PP 24/1997 Pasal 39 ayat 1 huruf d jo. Inmendagri 14/1982), pilihan **Tanpa/Dengan Hak Substitusi**, dan **Masa Berlaku** (Pasal 1797 KUHPerdata).
  8. **Blok VI — Tanda Tangan Dua Pihak** (Kiri: **Penerima Kuasa**, Kanan: **Pemberi Kuasa** dengan kotak `Meterai Rp10.000`) + **Catatan Lampiran Wajib Loket**.

### E. Sinkronisasi Lintas Formulir (`crossFormBindings`)
Begitu pengguna mengisi panel `A2` sekali saja, data `kuasaNama`, `kuasaNik`, `kuasaAlamat`, `noSuratKuasa`, dan `tglSuratKuasa` otomatis terisi di:
- **Formulir Permohonan Utama (`sub-permohonan` / Lampiran 13 PMNA 3/1997)**
- **Formulir Pendaftaran PTSL (`formulir_pendaftaran_ptsl`)**
- **Surat Sanggahan Pengumuman (`sanggahan_pengumuman_ptsl`)**
- **Formulir Permohonan KKPR (`s69` & `s70`)**

---

## 3. Prompt Siap Pakai untuk AI Studio / Antigravity

> "Bacalah file `upgrade_surat_kuasa_berkasmu.json`. Implementasikan seluruh perubahan secara terintegrasi: (1) tambahkan `formDataAdditions.newFields` ke `FormDataState` di `src/types.ts` dan default state di `src/App.tsx`; (2) tambahkan panel input kondisional `A2. Data Penerima Kuasa & Surat Kuasa Khusus` di `src/components/SmartFormPane.tsx` sesuai `smartFormUiSection`; (3) perbarui key `kuasa` di `src/data/companionCatalog.ts`; (4) tambahkan fungsi `renderSuratKuasaKhusus` dari `rendererCodeTs` ke `src/templates/documentRenderers.ts` dan hapus cabang fallback `kuasa` yang lama; (5) hubungkan `crossFormBindings` ke Formulir Permohonan utama serta formulir PTSL/KKPR. Pastikan backward-compatible bila `kuasaNama` kosong (fallback otomatis dari `pihakLain` tanpa kurung ganda) dan cetak F4/A4 muat 1 halaman rapi."
