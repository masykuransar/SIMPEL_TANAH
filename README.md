# Sahabat Tanah

Aplikasi web asisten layanan pertanahan untuk seluruh Indonesia dengan 73 layanan, 43 templat surat resmi, kalkulator PNBP/Pajak/TAK, dan pemetaan sketsa bidang interaktif.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Perintah

- `npm run dev`: jalankan server pengembangan Vite di port 3000
- `npm run lint`: cek tipe TypeScript (`tsc --noEmit`)
- `npm run build`: build produksi ke `dist/`
- `npm run preview`: pratinjau hasil build produksi
- `npm run clean`: hapus folder `dist/`

## Konfigurasi Feedback (Jotform)

Menu **Feedback** di header sudah terhubung bawaan ke formulir Jotform (`https://form.jotform.com/263563967232061`). Jika ingin mengganti formulir untuk semua pengguna, salin `.env.example` menjadi `.env` lalu isi:

```bash
VITE_JOTFORM_URL=https://form.jotform.com/FORM_ID_ANDA
```

Anda juga bisa mengganti tautan atau Form ID Jotform sementara langsung lewat tombol **Atur Form** di dalam jendela **Feedback**.

