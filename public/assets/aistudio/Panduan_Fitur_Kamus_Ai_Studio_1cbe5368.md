# Panduan Fitur Menu Kamus Pertanahan (Model KBBI Daring)

Panduan ini dirancang untuk menambahkan menu **Kamus Pertanahan** ke dalam aplikasi **SIMPEL PERTANAHAN / BERKASMU** di Google AI Studio Build App menggunakan database `kamus_pertanahan_db.json`.

## 1. Mengapa Database Tetap Ringan Saat Dimuat?

Walaupun berisi **198 istilah**, **47 sumber aturan**, dan **13 kategori bidang**, file `kamus_pertanahan_db.json` hanya berukuran **82,8 KB** (dan hanya **22,7 KB** setelah dikompresi gzip/Brotli oleh server) karena:

1. **Normalisasi tabel `sources` & `categories`** — Judul panjang regulasi (mis. *PP No. 18 Tahun 2021 tentang Hak Pengelolaan...*) hanya disimpan satu kali di objek `sources`, lalu setiap entri cukup merujuk kode pendek seperti `"PP18_2021"`.
2. **Skema kunci pendek (`minified keys`)** — Menghilangkan duplikasi teks panjang dan meminimalkan payload JSON.
3. **Lazy Loading** — File dimuat hanya saat pengguna membuka tab/menu **Kamus** (`React.lazy` atau `fetch('/data/kamus_pertanahan_db.json')`), sehingga loading awal aplikasi utama sama sekali tidak melambat.

## 2. Struktur Data `kamus_pertanahan_db.json`

| Kunci | Arti | Contoh |
| :--- | :--- | :--- |
| `id` | Slug unik untuk routing & tautan silang | `"sertipikat-el"` |
| `t` | Lema / istilah resmi | `"Sertipikat Elektronik"` |
| `a` | Singkatan / akronim resmi (opsional) | `"Sertipikat-el"` |
| `v` | Variasi ejaan / sinonim populer (opsional) | `["e-sertifikat", "sertifikat digital"]` |
| `c` | Kode kategori bidang (merujuk `categories`) | `"daftar"` |
| `d` | Definisi hukum resmi | `"Sertipikat yang diterbitkan melalui..."` |
| `n` | Penjelasan praktis / bahasa awam (opsional) | `"Mulai berlaku efektif setelah..."` |
| `s` | Array kode sumber aturan (merujuk `sources`) | `["PERMEN3_2023"]` |
| `p` | Pasal / bagian rujukan spesifik | `"Pasal 1 angka 9 & Pasal 17 Permen 3/2023"` |
| `r` | Array `id` istilah terkait (*Lihat juga*) | `["bt-el", "tanda-tangan-elektronik"]` |

## 3. Desain UX Terinspirasi KBBI Daring

Agar nyaman dipakai masyarakat awam maupun petugas ATR/BPN:

- **Kotak Pencarian Instan (Auto-match + Debounce 150 ms)** — Mencari berdasarkan lema (`t`), singkatan (`a`), variasi ejaan/bahasa awam (`v`, mis. ketik `"sertifikat"` tetap menemukan `"Sertipikat"` atau ketik `"cek sertipikat"` menemukan `"Pengecekan Sertipikat"`), dan isi definisi (`d`).
- **Indeks Abjad A–Z** — Deretan tombol huruf horizontal (scrollable di HP) seperti indeks kamus klasik untuk menjelajah cepat.
- **Filter Kategori (Pills)** — Filter berdasarkan 13 bidang (`Hak & Penguasaan`, `Pendaftaran & Sertipikat`, `Pengukuran & Pemetaan`, `Sengketa, Blokir & Sita`, `Reforma Agraria`, `Tata Ruang & Lahan Sawah`, dll.).
- **Tampilan Entri ala KBBI**:
  - **Lema tebal** + **badge akronim** + *label kategori* + variasi ejaan miring (`juga: SHM, sertifikat hak milik`).
  - **Definisi resmi** ditampilkan jelas di atas, diikuti kotak halus **"Penjelasan Praktis"** (jika `n` tersedia).
  - **Sumber Aturan** menampilkan badge **Primer (Regulasi)** / **Sekunder (Publikasi Resmi)**, pasal rujukan (`p`), serta tautan eksternal jika `sources[id].u` tersedia.
  - **Lihat juga** berisi chip istilah terkait (`r`) yang bisa diklik langsung untuk melompat ke entri tersebut dan menyorotnya.
- **Tombol Aksi Cepat** — Tombol **Salin Kutipan** (menyalin: *Istilah — Definisi. Sumber: Pasal..., Peraturan...*) dan riwayat 5 pencarian terakhir di `localStorage`.
- **Pagination / Virtual Slice** — Saat tanpa filter/pencarian, tampilkan **20–30 entri pertama** dengan tombol *"Muat lebih banyak"* agar DOM tetap ringan di ponsel.
- **State Pencarian Kosong (Empty State)** — Jika kata tidak ditemukan, tampilkan saran istilah yang mirip (pencocokan substring/awalan 3 huruf) seperti fitur *mungkin maksud Anda* pada kamus digital.

## 4. Prompt Siap Tempel untuk Google AI Studio Build App

Lampirkan `kamus_pertanahan_db.json` ke project aplikasi Anda di Google AI Studio Build App, lalu kirimkan prompt berikut:

> Tambahkan fitur menu baru bernama **Kamus** (Kamus Pertanahan) dengan menggunakan file `kamus_pertanahan_db.json` sebagai database statis lokal (taruh di `src/data/kamus_pertanahan_db.json` atau `public/data/kamus_pertanahan_db.json` dan muat secara lazy hanya saat tab Kamus dibuka agar loading awal tetap cepat).
>
> Bangun antarmuka bergaya kamus modern yang nyaman seperti KBBI Daring dengan fitur:
> 1. Kolom pencarian instan (debounce 150 ms) yang mencocokkan lema (`t`), singkatan (`a`), variasi/sinonim (`v`), dan definisi (`d`), beserta tombol hapus pencarian dan riwayat 5 pencarian terakhir di `localStorage`.
> 2. Bilah indeks huruf **A–Z** (bisa digeser horizontal di layar HP) dan filter kategori (`categories`).
> 3. Tampilan kartu/entri bersih yang menampilkan: lema tebal, akronim, badge kategori, variasi ejaan (`juga: ...`), definisi hukum resmi (`d`), kotak "Penjelasan Praktis" jika ada (`n`), rujukan pasal & nama lengkap sumber aturan dari objek `sources` (`s` + `p`) lengkap dengan link JDIH/BPK bila tersedia (`u`), tombol **Salin Kutipan**, dan chip **Lihat juga** (`r`) yang dapat diklik untuk melompat ke entri terkait.
> 4. Tampilkan maksimal 25 entri per halaman dengan tombol "Muat lebih banyak" agar rendering tetap ringan, serta tampilkan saran kata mirip bila pencarian tidak ditemukan.
>
> Pastikan desain warna, tipografi, dan navigasi menyatu dengan tema aplikasi yang sudah ada, responsif di HP/desktop, dan tidak mengganggu menu maupun template dokumen lainnya.
