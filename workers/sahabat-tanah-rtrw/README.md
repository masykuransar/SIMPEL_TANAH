# Cloudflare Worker — `sahabat-tanah-rtrw`

Edge API gratis (Cloudflare Workers Free Tier, **100.000 req/hari**, tanpa kartu kredit) untuk **Sahabat Tanah**.

## Endpoint Aktif (`https://sahabat-tanah-rtrw.masykuransar.workers.dev`)

| Method & Path | Fungsi | Cache Edge |
|---|---|---|
| `GET /` & `GET /api/rtrw` | Katalog RTRW 38 Provinsi (`public/rtrw-catalog.json`) | ETag + 24 jam |
| `GET /api/kamus` | Kamus Pertanahan 198 Istilah (`src/data/kamus_pertanahan_db.json`) | ETag + 24 jam |
| `GET /api/geocode?q=...&limit=5` | Proxy pencarian alamat Nominatim Indonesia (`User-Agent` resmi) | 24 jam |
| `GET /api/reverse?lat=...&lon=...&zoom=5` | Proxy *reverse geocoding* deteksi provinsi | 24 jam |
| `POST /api/overpass` | Proxy Overpass 3D bangunan/jalan + *failover* 3 mirror | 6 jam |
| `GET /api/health` | Status & jumlah data aktif | — |

## Pembaruan & Deploy

```bash
# Bangun ulang worker.mjs saja
node scripts/deploy-worker.mjs

# Bangun & deploy langsung ke Cloudflare Workers
CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/deploy-worker.mjs --deploy
```

Data formulir warga (NIK, alamat, kronologis sengketa) **tidak pernah** dikirim ke Worker — tetap disimpan lokal di browser pengguna.
