# Windmill Cloud Integration — Sahabat Tanah (`SIMPEL_TANAH`)

Workspace Windmill Cloud **`masykuransar`** sudah **terhubung langsung** ke project Supabase **`windmill-masykuransar`** (`scitjbszsiojzmvsaaht`) melalui resource PostgreSQL yang sudah ada (`f/pertanahan/supabase_windmill_masykuransar`) — **tanpa** perlu menambahkan `service_role` key baru.

## Komponen Aktif di Windmill Cloud

| Tipe | Path di Windmill Cloud | Fungsi |
|---|---|---|
| **Folder** | `f/sahabat_tanah` | Terpisah rapi dari folder internal existing `f/pertanahan` |
| **Script** | `f/sahabat_tanah/verify_qr_public` | Verifikasi publik 1 kode QR (`ST-XXXXXXXXXXXX`) dengan `preprocessor` & `wmill.getResource()` internal (aman, bebas PII) |
| **Script** | `f/sahabat_tanah/issue_qr_token` | Penerbitan token QR server-side ber-entropi tinggi (opsional tertaut ke `pertanahan.berkas.kode`) |
| **Script** | `f/sahabat_tanah/sync_draft_webhook` | Penerima Supabase Database Webhook untuk perubahan `public.drafts` |
| **HTTP Route** | `GET /sahabat_tanah/qr/verify` (`u/masykuransar/verify_qr_public_get`) | Endpoint publik tanpa auth untuk cek QR lintas perangkat |

## URL Publik Verifikasi QR (Live)

```env
VITE_WINDMILL_QR_VERIFY_URL=https://app.windmill.dev/api/r/masykuransar/sahabat_tanah/qr/verify
```

Contoh uji cepat:

```bash
curl "https://app.windmill.dev/api/r/masykuransar/sahabat_tanah/qr/verify?code=ST-000000000000"
```

## Sinkronisasi Ulang via CLI `wmill` (Opsional)

```bash
cd windmill
wmill workspace add masykuransar cloud https://app.windmill.dev
wmill sync push --workspace cloud
```

## Opsional: Supabase Database Webhook

1. Buka **Supabase Dashboard → Database → Webhooks → Create a new hook**.
2. Tabel target: `public.drafts` (event `INSERT`, `UPDATE`).
3. Target URL: Webhook URL script `f/sahabat_tanah/sync_draft_webhook` dari Windmill Cloud.
4. Header: `Authorization: Bearer <WINDMILL_SCOPED_TOKEN>`.
