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

## Konfigurasi Wall Feedback (UserJot)

Menu **Feedback** membuka halaman penuh **Wall Masukan Publik** yang sudah terhubung bawaan ke workspace UserJot (`https://masykur.userjot.com` · Project ID `cmy0gbd4x0kcs0kp7f5d0p8yf`) melalui SDK v3 (`uj.createEmbed`). Untuk mengganti workspace secara permanen bagi semua pengguna, salin `.env.example` menjadi `.env` lalu isi salah satu atau keduanya:

```bash
VITE_USERJOT_PROJECT_ID=PROJECT_ID_ANDA
VITE_USERJOT_URL=https://namaprojek.userjot.com
```

Anda juga dapat mengganti Project ID atau URL workspace sementara lewat tombol **Atur UserJot** di halaman **Wall Masukan Publik**.

