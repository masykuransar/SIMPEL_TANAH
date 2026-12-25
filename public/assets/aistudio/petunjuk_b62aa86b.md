# Sahabat Tanah: Hasil Kurasi & Petunjuk (25 Desember 2026)

## Hasil pemeriksaan
- Cek tipe dan build lolos; `npm audit` menemukan 0 kerentanan; pola API key umum tidak ditemukan.
- 73 layanan dan 61 templat dirender otomatis: tidak ada error, `undefined`, atau `NaN`.
- 443 kombinasi centang syarat: dokumen yang dijanjikan "otomatis dibuat" memang dibuat.
- Menu utama dibuka di layar 360 px tanpa error JavaScript. Peta dan 3D tidak diuji dengan data satelit (tanpa internet).
- Tabel 11 kolom yang gepeng di screenshot Anda sudah teratasi di kode sekarang (bisa digeser).

## Yang diperbaiki di perbaikan.json
1. **Keamanan:** file JSON impor atau isian provinsi/kab-kota bisa menyisipkan skrip ke halaman. Sekarang dibersihkan.
2. **Privasi:** `public/assets/aistudio/` (catatan upgrade, screenshot) ikut terbit ke publik. Sekarang dibuang saat build. `.aistudio/` masuk `.gitignore`.
3. **Akurasi:** ditambah catatan BPHTB/PPh untuk waris, dan peringatan bahwa tarif TAK adalah tarif Sulawesi Utara.
4. **Bug:** luas "±500" terbaca 0.
5. **Konten:** "43 templat" menjadi "61 templat".

## Cara A: Google AI Studio
Lampirkan `perbaikan.json` dan `petunjuk.md`, lalu tempel:

```text
Terapkan perbaikan.json ke proyek ini. Ikuti "changes" berurutan: action=create tulis content ke file; action=replace ganti teks find (cocok persis) dengan replace (replaceAll=true: semua kemunculan). Jangan ubah hal lain. Kalau ada find yang tidak cocok, berhenti dan laporkan. Setelah itu jalankan npm run lint dan npm run build. Jangan simpan lampiran ini di folder public.
```

Setelah lolos, pakai tombol GitHub di AI Studio untuk commit.

## Cara B: Komputer atau Termux
Simpan `perbaikan.json` **di luar** folder repo. Simpan skrip ini sebagai `terapkan.mjs`, juga di luar repo:

```js
import fs from 'node:fs';
import path from 'node:path';
const { changes } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = new Map();
for (const c of changes) {
  let t = out.get(c.file);
  if (c.action === 'create') t = c.content;
  else {
    t ??= fs.readFileSync(c.file, 'utf8').replace(/\r\n/g, '\n');
    if (!t.includes(c.replace)) {
      const n = t.split(c.find).length - 1;
      if (!n || (n > 1 && !c.replaceAll)) throw new Error(`Gagal di ${c.file}: cocok ${n}x`);
      t = t.split(c.find).join(c.replace);
    }
  }
  out.set(c.file, t);
}
for (const [f, t] of out) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, t);
}
console.log('OK:', out.size, 'file');
```

Lalu dari folder repo:

```bash
node ../terapkan.mjs ../perbaikan.json
npm install && npm run lint && npm run build
git rm -r --cached --ignore-unmatch .aistudio
git add .gitignore README.md index.html metadata.json vite.config.ts public/llms.txt src
git commit -m "fix: sanitasi data impor, koreksi catatan pajak/TAK, sembunyikan lampiran internal"
git push
```

## Uji setelah terbit
- Buka `https://sahabat-tanah.ai.studio/assets/aistudio/Cara_Pakai_Upgrade_Ai_Studio_705e9b65.md`. Kalau isinya masih tampil, hapus folder `public/assets/aistudio/` lalu terbitkan ulang.
- Impor satu cadangan JSON lama dan pastikan data serta peta muncul.
- Buka kalkulator TAK dengan provinsi di luar Sulawesi Utara, lalu cek peringatannya.

## Belum diubah, perlu keputusan Anda
- **Tile Google (`mt1.google.com`)** diambil langsung. Ini berisiko melanggar ketentuan Google Maps. Pertimbangkan API resmi atau Esri/OSM sesuai ketentuannya.
- **NIK dan data tanah** tersimpan di browser tanpa kedaluwarsa. Untuk komputer loket, tambahkan hapus otomatis setelah tidak aktif.
- **`metadata.json`** meminta kemampuan Gemini sisi server, padahal saya tidak menemukan pemakaiannya.
- **Ukuran:** berkas JavaScript utama sekitar 840 KB. Data layanan bisa dimuat belakangan.
- **Isi hukum:** saya **tidak** memverifikasi teks 61 templat, pasal, dan seluruh angka tarif terhadap naskah resmi. Minta orang loket atau PPAT meninjaunya.

## Rujukan pajak
- PPh waris: https://pajak.go.id/en/node/117926
- NPOPTKP BPHTB waris: https://pajak.go.id/en/node/117952
