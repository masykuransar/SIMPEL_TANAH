# Alur 4 Langkah + Visual "Loket Jelas" Implementation Plan

> **For agentic workers:** Executing inline in this session (user approved spec and asked to proceed & push). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Merombak alur utama SIMPEL PERTANAHAN menjadi 4 langkah urut (1 Pilih Layanan, 2 Isi Data, 3 Cek Syarat, 4 Cetak) dengan arah visual "Loket Jelas", header satu baris, menu Petugas terpisah, dan navigasi HP tunggal.

**Architecture:** Menggunakan state React yang sudah ada tanpa menambah router atau dependensi. `App.tsx` menyimpan `currentStep: 1 | 2 | 3 | 4` terpisah dari `activeTab` (Alat). `SmartFormPane` menerima `section: 'data' | 'syarat'` untuk menampilkan kelompok bagian yang sudah ada. `Header` menyusut menjadi satu baris (`h-16`, 64px) dengan stepper angka di desktop dan drawer `Menu` di HP.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4, Vite 8.

**Spec:** [2026-12-20-alur-4-langkah-design.md](../specs/2026-12-20-alur-4-langkah-design.md)

## Global Constraints

- Tanpa em dash (`—`) pada teks UI baru/diubah.
- Huruf dasar 16 px (`font-sm` 14 px, `font-md` 16 px, `font-lg` 18 px); teks alur utama minimal 14 px (`text-sm`).
- Target sentuh minimal 44 px (`min-h-[44px]` / `h-11`).
- Warna utama `#183a63`; emas `#b5851d`/`#f3d17c` hanya sebagai penanda langkah aktif (bukan teks putih di atas emas).
- Fokus keyboard `outline` 2 px terlihat dan `cursor: pointer` di `@layer base`.
- Hormati `prefers-reduced-motion: reduce`.
- Tidak mengubah bentuk `AppState`, templat surat, kalkulator, data layanan, atau isi Peta/Bhumi/Georef.
- Wajib lulus `npm run lint`, `npm run build`, dan cek browser 1440px, 1015px, 390px + mode Kontras Tinggi.

## Review Focus

1. Layanan terpilih tanpa klik "Lanjut": memilih di sidebar tetap di langkah 1 dan memperbarui kartu ringkasan + skema di kanan.
2. Tombol lompat lama (Terapkan peta, buat TAK, keringanan PNBP, Lihat pendamping) selalu mendarat di langkah 4 dengan `activeTab = 'tab-form'`.
3. Akses Alat (Kalkulator, Katalog, Peta, Bhumi) menampilkan bilah `‹ Kembali ke Langkah N` yang mengembalikan tepat ke langkah sebelumnya.
4. Di HP (390px): header satu baris tanpa wrap berlebih, hanya satu navigasi (bar bawah 4 langkah), nol horizontal overflow.
5. Mode Kontras Tinggi (`html.hc-mode`): header, stepper, dropdown, kartu, dan tombol tetap kontras terbaca; kertas surat tetap hitam di atas putih.

---

### Task 1: Base CSS (`Loket Jelas`) & Type
- **Files:** Modify `src/index.css`, `src/types.ts`
- **Changes:**
  - `src/index.css`: set `html` font-size 16px (`font-sm` 14px, `font-md` 16px, `font-lg` 18px); add `cursor: pointer` on enabled interactive elements and `cursor: not-allowed` on disabled; visible `:focus-visible` outline (`2px solid #183a63`, high contrast `#ffd54f`); `@media (prefers-reduced-motion: reduce)` rule; ensure `html.hc-mode` handles `.hc-btn-primary` / focus outline.
  - `src/types.ts`: add `export type FlowStep = 1 | 2 | 3 | 4;`.

### Task 2: Single-Row `Header` & 4-Step `MobileBottomNav`
- **Files:** Modify `src/components/Header.tsx`, `src/components/MobileBottomNav.tsx`
- **Changes:**
  - `Header.tsx`: single `h-16` row. Left: `[BPN]` mark + `SIMPEL PERTANAHAN`. Center (≥1024px): 4-step numeric stepper (`1 Pilih Layanan`, `2 Isi Data`, `3 Cek Syarat`, `4 Cetak`; step 2 shows checkmark when `coreFilled === 6`). Right (≥1024px): `Alat ▾` (PNBP/TAK, Katalog 73 Layanan, Peta & Bagi Bidang with point count, Bhumi ATR/BPN), `Tampilan ▾` (A-/A/A+, Kontras Tinggi), `Kamus`, `Petugas ▾` (Isi Dummy 3 varian, Kosongkan Isian, Hapus Data Kios 2-klik). Below 1024px: single `Menu` button opening a slide-down panel containing Alat, Tampilan, Kamus, and Petugas. Escape and outside-click close menus.
  - `MobileBottomNav.tsx`: replace with 4-step bar (`1 Layanan`, `2 Data`, `3 Syarat`, `4 Cetak`), `min-h-[56px]`, visible below `lg` (`lg:hidden`).

### Task 3: Step 1 Summary/Scheme Panel & `SmartFormPane` Section Split
- **Files:** Create `src/components/ServiceSummaryPanel.tsx`, Modify `src/components/ServiceNavigator.tsx`, Modify `src/components/SmartFormPane.tsx`
- **Changes:**
  - `ServiceSummaryPanel.tsx`: shows active service code, name, SLA, dasar hukum, tujuan surat, scheme selector (`SERVICE_SCHEMES`), `"Belum tahu? Pakai Asisten Pilih Layanan"` button, `"Anjungan Mandiri 73 Layanan · Sinkronisasi Regulasi v2.12"` note, and primary `Lanjut: Isi Data` CTA.
  - `ServiceNavigator.tsx`: bump text to `text-sm`, tap targets `min-h-[44px]`, remove desktop close button clutter (optional `onClose`).
  - `SmartFormPane.tsx`: add optional `section?: 'data' | 'syarat' | 'all'` prop (default `'all'`). When `'data'`, render compact active service header + progress bar (`coreFilled/6`), Section A, Section B, Section C, Collapsible Data Tambahan, and bottom step footer (`Kembali` / `Lanjut: Cek Syarat`). When `'syarat'`, render compact header + WNA validator, Kondisi Khusus, Catatan Regulasi, Surat Pendamping Aktif, Section D Ceklis, and bottom step footer (`Kembali` / `Lanjut: Cetak`). Bump labels/inputs to readable `text-sm`/`text-base` and `min-h-[44px]`.

### Task 4: Streamline `DocumentPreviewPane` Toolbar
- **Files:** Modify `src/components/DocumentPreviewPane.tsx`
- **Changes:**
  - Add optional props `compactMode?: boolean`, `onBackStep?: () => void`, `onOpenStep?: (step: FlowStep) => void`.
  - Toolbar primary row: F4/A4 toggle, primary button **Unduh Paket PDF** (`bg-[#183a63] text-white min-h-[44px]`), secondary **Cetak** and **Word**, and **Lainnya ▾** dropdown (Salin Teks, Ringkas WA, Buka WA, Simpan Draf JSON, Muat Draf JSON).
  - Add clear helper note: `PDF & Cetak memuat semua dokumen: Surat Permohonan, Ceklis Loket, dan Surat Pendamping.`
  - Bump sub-tabs and buttons to `text-sm` and `min-h-[44px]`.

### Task 5: Wire 4-Step Flow in `App.tsx` & Adjust Tool Heights
- **Files:** Modify `src/App.tsx`, `src/components/CalculatorTab.tsx`, `src/components/CatalogTab.tsx`, `src/components/SketchMapTab.tsx`, `src/components/BhumiJiplakMap.tsx`
- **Changes:**
  - `App.tsx`: track `currentStep: FlowStep` (initial `1`), `showPreviewSide` toggle for Steps 2 & 3 on desktop if desired (default true), `returnStep` when opening Alat (`tab-calc`, `tab-catalog`, `tab-sketch`, `tab-bhumi`). Selecting a service stays on Step 1 (unless triggered from Wizard/Catalog which keeps step 1 or advances cleanly — spec says selecting a service stays on Step 1 so user sees SLA/scheme and presses Lanjut; wait: Wizard/Catalog selecting a service sets step 1 with notification so user confirms scheme and clicks Lanjut). Actions that previously jumped to preview (apply map, TAK doc, PNBP service, open companion) set `activeTab = 'tab-form'` and `currentStep = 4`. When `activeTab !== 'tab-form'`, render top back bar `‹ Kembali ke Langkah N`.
  - Tool tabs: change `h-[calc(100vh-96px)]` to `h-[calc(100vh-112px)]` (or `h-[calc(100vh-64px)]` minus back bar `48px` = `112px`) so there is no double scrollbar or clipped bottom.

### Task 6: Verification, Browser Check, Commit & Push
- Run `npm run lint` and `npm run build`.
- Verify live in browser subagent at `1440x900`, `1015x768`, `390x844`, and High Contrast mode.
- Fix any issues found.
- Commit all changes (spec, plan, code) and `git push origin main`.
