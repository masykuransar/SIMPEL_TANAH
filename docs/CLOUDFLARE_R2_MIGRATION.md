# Migrasi Katalog RTRW ke Cloudflare R2

Dokumen ini menjelaskan langkah lengkap memindahkan `public/rtrw-catalog.json`
ke Cloudflare R2, mengaktifkan akses publik, dan mengarahkan aplikasi ke URL
publik tersebut. Katalog berisi 38 provinsi (status Perda RTRW, geoportal,
ketersediaan data spasial / SHP).

Status terbaru (**29 Desember 2026**): API edge terpadu sudah **aktif dan ter-deploy** ke Cloudflare Worker gratis **`sahabat-tanah-rtrw`** (`https://sahabat-tanah-rtrw.masykuransar.workers.dev`) mencakup RTRW 38 provinsi, Kamus Pertanahan 198 istilah, proxy geocode/reverse Nominatim (cache 24 jam), dan proxy Overpass 3D multi-mirror (cache 6 jam). Lihat `workers/sahabat-tanah-rtrw/README.md` dan `scripts/deploy-worker.mjs` untuk deploy ulang satu perintah.

Panduan R2 di bawah tetap berguna jika nanti Anda mengunggah dataset spasial besar (SHP/GeoJSON per kabupaten/kota) ke bucket R2.

## Prasyarat

- Akun Cloudflare (tier gratis cukup).
- API token dengan izin **Account:R2:Edit** dan **Account:R2 Storage:Edit**
  (atau akses dashboard penuh).
- `wrangler` (opsional): `npm i -g wrangler` lalu `wrangler login`.
- File sumber: `public/rtrw-catalog.json` (ukuran ~ beberapa puluh KB).

## 1. Buat bucket R2

Dashboard:
1. Cloudflare Dashboard → **R2 Object Storage** → **Create bucket**.
2. Nama bucket: `simpel-tanah-rtrw` (atau nama lain).
3. Location: **Automatic** (atau pilih region terdekat, mis. APAC untuk Indonesia).
4. Klik **Create bucket**.

Wrangler:
```bash
wrangler r2 bucket create simpel-tanah-rtrw
```

Catat **Account ID** (Dashboard → kanan atas profil → **Account ID**) dan
**nama bucket**.

## 2. Aktifkan akses publik (r2.dev)

Dashboard:
1. Buka bucket → **Settings** → **Public access**.
2. Klik **Allow Access** (r2.dev subdomain).
3. Salin URL publik yang muncul, format:
   `https://simpel-tanah-rtrw.<account-id>.r2.dev`

Catatan:
- `r2.dev` ditujukan untuk pengembangan / pengujian. Untuk produksi,
  gunakan **custom domain** (bucket → Settings → Custom Domains → Connect Domain)
  agar cache dan CORS lebih stabil.
- Pastikan bucket CORS mengizinkan origin aplikasi jika perlu. r2.dev
  menyajikan CORS permisif secara default.

## 3. Upload `rtrw-catalog.json`

Dashboard:
1. Bucket → **Objects** → **Upload**.
2. Pilih `public/rtrw-catalog.json`.
3. Atur **Object key** = `rtrw-catalog.json` (tanpa folder).
4. Content-Type = `application/json`.
5. Klik **Upload**.

Wrangler:
```bash
wrangler r2 object put simpel-tanah-rtrw/rtrw-catalog.json \
  --file=public/rtrw-catalog.json \
  --content-type=application/json
```

Verifikasi:
```bash
wrangler r2 object get simpel-tanah-rtrw/rtrw-catalog.json --file=/tmp/check.json
curl -sI https://simpel-tanah-rtrw.<account-id>.r2.dev/rtrw-catalog.json
```

## 4. Hubungkan `VITE_RTRW_DATA_URL`

1. Salin `.env.example` menjadi `.env` (pengembangan) atau `.env.local`.
2. Isi:
   ```env
   VITE_RTRW_DATA_URL=https://simpel-tanah-rtrw.<account-id>.r2.dev/rtrw-catalog.json
   ```
3. Rebuild:
   ```bash
   npm run build
   ```
4. Untuk produksi (Cloudflare Pages / Vercel / host lain), set variabel
   `VITE_RTRW_DATA_URL` di dashboard hosting, lalu redeploy.

Aplikasi membaca variabel ini di `src/components/RtrwKkprPanel.tsx`
(`DATA_URL`). Jika kosong, default ke `/rtrw-catalog.json` (file lokal).

## 5. Verifikasi di aplikasi

1. Buka aplikasi → tab **Peta** → tab **RTRW**.
2. Panel menampilkan "Sumber data: <URL>".
3. Buka DevTools → Network → pastikan request ke URL R2 mengembalikan 200.
4. Uji fallback: kosongkan `VITE_RTRW_DATA_URL`, rebuild → data dimuat dari
   file lokal.

## Pembaruan katalog di masa depan

Setiap kali `public/rtrw-catalog.json` berubah (mis. Perda baru), upload ulang
ke key yang sama (`rtrw-catalog.json`) dengan perintah Wrangler di atas. Karena
aplikasi memakai `cache: 'no-cache'` untuk katalog, perubahan terlihat setelah
refresh.

## Pemecahan masalah

- **403 / CORS di browser**: pastikan bucket CORS mengizinkan origin
  aplikasi, atau gunakan custom domain.
- **Data tidak berubah setelah upload**: cek cache CDN; tambahkan
  `?v=<timestamp>` pada `VITE_RTRW_DATA_URL` atau purge cache.
- **Aplikasi tetap memakai file lokal**: pastikan variabel env tersedia saat
  build (Vite membaca `VITE_*` saat build, bukan runtime).

## Jika integrasi Freebuff diperbaiki

Integrasi Cloudflare saat ini mengembalikan 403. Jika token diperbaiki:
1. Simpan token sebagai secret project `CLOUDFLARE_API_TOKEN` (Settings →
   Project settings → Secrets) dan `CLOUDFLARE_ACCOUNT_ID`.
2. Hubungkan ulang app Cloudflare di Freebuff.
3. Jalankan ulang migrasi otomatis: create bucket → upload → enable public
   access → set `VITE_RTRW_DATA_URL`.

Jangan simpan token di file, command, atau chat; gunakan secret project.

---

## Alternatif tanpa kartu kredit: Cloudflare Workers (dipakai)

Karena R2 memerlukan metode pembayaran, data dimigrasikan ke Cloudflare Workers (gratis, tanpa kartu kredit).

- Worker: `sahabat-tanah-rtrw`
- URL publik: `https://sahabat-tanah-rtrw.masykuransar.workers.dev/`
- Env var: `VITE_RTRW_DATA_URL=https://sahabat-tanah-rtrw.masykuransar.workers.dev/`

### Cara memperbarui data
1. Edit `public/rtrw-catalog.json`.
2. Bangun ulang script worker dengan JSON terbaru:
   ```bash
   python3 - <<'PY'
   import json
   raw = open('public/rtrw-catalog.json').read()
   json.loads(raw)
   script = 'export default { async fetch() { const data = ' + raw + '; return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" } }); } };'
   open('/tmp/worker.js','w').write(script)
   PY
   ```
3. Upload ulang:
   ```bash
   curl -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/sahabat-tanah-rtrw" \
     -H "X-Auth-Email: <email>" -H "X-Auth-Key: $CLOUDFLARE_API_TOKEN" \
     -F 'metadata={"main_module":"worker.js"};type=application/json' \
     -F 'worker.js=@/tmp/worker.js;type=application/javascript+module'
   ```
4. Verifikasi: `curl https://sahabat-tanah-rtrw.masykuransar.workers.dev/`
