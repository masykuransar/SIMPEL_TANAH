# Windmill Cloud Integration — Sahabat Tanah (`SIMPEL_TANAH`)

Folder ini berisi definisi script **Windmill Cloud** untuk **Fase 1** yang terhubung ke project Supabase **`windmill-masykuransar`** (`scitjbszsiojzmvsaaht`).

> **Catatan Windmill Cloud:** Karena fitur *Postgres Logical Replication Trigger* bawaan Windmill hanya tersedia di *self-hosted*, integrasi event dari Supabase ke Windmill Cloud menggunakan **Supabase Database Webhooks** (`Authorization: Bearer <WINDMILL_TOKEN>`).

## 1. Setup Resource `supabase` di Windmill Cloud

1. Buka **Windmill Cloud → Resources → Add a resource → `supabase`**.
2. Isi:
   - **`url`**: `https://scitjbszsiojzmvsaaht.supabase.co`
   - **`key`**: *secret / `service_role` key* dari **Supabase Dashboard → Project Settings → API**.
   > **Penting:** Jangan pernah menyimpan `service_role`/secret key di file `.env` frontend (`VITE_*`) atau commit ke GitHub.

## 2. Upload / Sinkronisasi Script ke Windmill Cloud

Opsi A — lewat CLI `wmill`:

```bash
cd windmill
wmill workspace add <workspace_id> cloud https://app.windmill.dev
wmill workspace bind --workspace cloud
wmill sync push --workspace cloud
```

Opsi B — copy-paste manual di UI Windmill Cloud (**Scripts → + Script**) untuk ketiga file di `f/sahabat_tanah/`:
- `verify_qr_public.ts` — verifikasi publik satu kode QR (`ST-XXXXXXXX`) tanpa membocorkan PII.
- `issue_qr_token.ts` — penerbitan token QR resmi server-side (bisa ditautkan ke `pertanahan.berkas.kode`).
- `sync_draft_webhook.ts` — penerima event webhook dari `public.drafts`.

## 3. Pasang Custom HTTP Route Publik untuk QR

1. Di Windmill Cloud, buka **Triggers / Routes → Add HTTP Route**.
2. Atur:
   - **Path**: `/api/qr/verify` (sesuai URL rute workspace Cloud Anda)
   - **Method**: `GET`
   - **Runnable**: `f/sahabat_tanah/verify_qr_public`
   - **Parameter tetap**: bind `supabase` ke resource `supabase` yang dibuat di Langkah 1.
   - **CORS**: aktifkan untuk domain frontend Sahabat Tanah Anda (dan `http://localhost:3000` saat dev).
3. Salin URL publik HTTP Route tersebut ke `.env` frontend:

```env
VITE_WINDMILL_QR_VERIFY_URL=https://app.windmill.dev/api/r/<workspace>/api/qr/verify
```

## 4. Opsional: Supabase Database Webhook

1. Buka **Supabase Dashboard → Database → Webhooks → Create a new hook**.
2. Tabel target: `public.drafts` (event `INSERT`, `UPDATE`).
3. Target URL: Webhook URL script `f/sahabat_tanah/sync_draft_webhook` dari Windmill Cloud.
4. Header: `Authorization: Bearer <WINDMILL_SCOPED_TOKEN>`.

## 5. Catatan Keamanan Tabel Existing

Audit awal pada `windmill-masykuransar` menemukan tabel existing **`public._wm_migrations`** dan 9 tabel di schema **`pertanahan.*`** belum mengaktifkan RLS. Migrasi Fase 1 Sahabat Tanah (`supabase/migrations/20270101082000_sahabat_tanah_phase1.sql`) **bersifat aditif** dan tidak mengubah tabel existing tersebut agar aplikasi internal Kantah Anda tetap berjalan normal.
