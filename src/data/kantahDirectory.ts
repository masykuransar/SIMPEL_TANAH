export interface KantahEntry {
  name: string;
  kabKota: string;
  provinsi: string;
  lat: number;
  lon: number;
  /** true = koordinat gedung/kompleks Kantor Pertanahan; false = pusat pemerintahan Kab/Kota */
  exact?: boolean;
}

/**
 * Direktori awal titik koordinat Kantor Pertanahan (ATR/BPN) & pusat Kab/Kota utama
 * di 38 Provinsi Indonesia sebagai rujukan instan (offline-ready) untuk simulasi jarak TAK.
 * Untuk Kab/Kota lain di luar daftar ini, sistem otomatis melengkapi lewat pencarian OSM live.
 */
export const KANTAH_DIRECTORY: KantahEntry[] = [
  // Sulawesi Utara (lengkap 15 Kab/Kota)
  { name: 'Kantor Pertanahan Kota Bitung', kabKota: 'Kota Bitung', provinsi: 'Sulawesi Utara', lat: 1.4452, lon: 125.1886, exact: true },
  { name: 'Kantor Pertanahan Kota Manado', kabKota: 'Kota Manado', provinsi: 'Sulawesi Utara', lat: 1.4847, lon: 124.8501, exact: true },
  { name: 'Kantor Pertanahan Kota Tomohon', kabKota: 'Kota Tomohon', provinsi: 'Sulawesi Utara', lat: 1.3264, lon: 124.8398, exact: true },
  { name: 'Kantor Pertanahan Kota Kotamobagu', kabKota: 'Kota Kotamobagu', provinsi: 'Sulawesi Utara', lat: 0.7351, lon: 124.3168, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Minahasa', kabKota: 'Kabupaten Minahasa', provinsi: 'Sulawesi Utara', lat: 1.3046, lon: 124.9126, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Minahasa Utara', kabKota: 'Kabupaten Minahasa Utara', provinsi: 'Sulawesi Utara', lat: 1.4437, lon: 124.9784, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Minahasa Selatan', kabKota: 'Kabupaten Minahasa Selatan', provinsi: 'Sulawesi Utara', lat: 1.1825, lon: 124.5944, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Minahasa Tenggara', kabKota: 'Kabupaten Minahasa Tenggara', provinsi: 'Sulawesi Utara', lat: 1.0558, lon: 124.7975, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Bolaang Mongondow', kabKota: 'Kabupaten Bolaang Mongondow', provinsi: 'Sulawesi Utara', lat: 0.8557, lon: 124.1653 },
  { name: 'Kantor Pertanahan Kabupaten Bolaang Mongondow Utara', kabKota: 'Kabupaten Bolaang Mongondow Utara', provinsi: 'Sulawesi Utara', lat: 0.9035, lon: 123.2584 },
  { name: 'Kantor Pertanahan Kabupaten Bolaang Mongondow Timur', kabKota: 'Kabupaten Bolaang Mongondow Timur', provinsi: 'Sulawesi Utara', lat: 0.7618, lon: 124.5979 },
  { name: 'Kantor Pertanahan Kabupaten Bolaang Mongondow Selatan', kabKota: 'Kabupaten Bolaang Mongondow Selatan', provinsi: 'Sulawesi Utara', lat: 0.4024, lon: 123.9781 },
  { name: 'Kantor Pertanahan Kabupaten Kepulauan Sangihe', kabKota: 'Kabupaten Kepulauan Sangihe', provinsi: 'Sulawesi Utara', lat: 3.6064, lon: 125.4958 },
  { name: 'Kantor Pertanahan Kabupaten Kepulauan Talaud', kabKota: 'Kabupaten Kepulauan Talaud', provinsi: 'Sulawesi Utara', lat: 4.0084, lon: 126.6788 },
  { name: 'Kantor Pertanahan Kabupaten Kepulauan Sitaro', kabKota: 'Kabupaten Kepulauan Sitaro', provinsi: 'Sulawesi Utara', lat: 2.7519, lon: 125.4126 },

  // DKI Jakarta
  { name: 'Kantor Pertanahan Kota Adm. Jakarta Pusat', kabKota: 'Kota Adm. Jakarta Pusat', provinsi: 'DKI Jakarta', lat: -6.1695, lon: 106.8434, exact: true },
  { name: 'Kantor Pertanahan Kota Adm. Jakarta Utara', kabKota: 'Kota Adm. Jakarta Utara', provinsi: 'DKI Jakarta', lat: -6.1219, lon: 106.8926, exact: true },
  { name: 'Kantor Pertanahan Kota Adm. Jakarta Barat', kabKota: 'Kota Adm. Jakarta Barat', provinsi: 'DKI Jakarta', lat: -6.1873, lon: 106.7376, exact: true },
  { name: 'Kantor Pertanahan Kota Adm. Jakarta Selatan', kabKota: 'Kota Adm. Jakarta Selatan', provinsi: 'DKI Jakarta', lat: -6.3065, lon: 106.8273, exact: true },
  { name: 'Kantor Pertanahan Kota Adm. Jakarta Timur', kabKota: 'Kota Adm. Jakarta Timur', provinsi: 'DKI Jakarta', lat: -6.2127, lon: 106.9445, exact: true },

  // Banten
  { name: 'Kantor Pertanahan Kota Serang', kabKota: 'Kota Serang', provinsi: 'Banten', lat: -6.1149, lon: 106.1502 },
  { name: 'Kantor Pertanahan Kota Tangerang', kabKota: 'Kota Tangerang', provinsi: 'Banten', lat: -6.1783, lon: 106.6319 },
  { name: 'Kantor Pertanahan Kota Tangerang Selatan', kabKota: 'Kota Tangerang Selatan', provinsi: 'Banten', lat: -6.2886, lon: 106.6656 },
  { name: 'Kantor Pertanahan Kabupaten Tangerang', kabKota: 'Kabupaten Tangerang', provinsi: 'Banten', lat: -6.2654, lon: 106.4793 },
  { name: 'Kantor Pertanahan Kota Cilegon', kabKota: 'Kota Cilegon', provinsi: 'Banten', lat: -6.0174, lon: 106.0538 },

  // Jawa Barat
  { name: 'Kantor Pertanahan Kota Bandung', kabKota: 'Kota Bandung', provinsi: 'Jawa Barat', lat: -6.9397, lon: 107.6634, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Bandung', kabKota: 'Kabupaten Bandung', provinsi: 'Jawa Barat', lat: -7.0247, lon: 107.5284 },
  { name: 'Kantor Pertanahan Kabupaten Bandung Barat', kabKota: 'Kabupaten Bandung Barat', provinsi: 'Jawa Barat', lat: -6.8406, lon: 107.5122 },
  { name: 'Kantor Pertanahan Kota Bekasi', kabKota: 'Kota Bekasi', provinsi: 'Jawa Barat', lat: -6.2389, lon: 107.0017 },
  { name: 'Kantor Pertanahan Kabupaten Bekasi', kabKota: 'Kabupaten Bekasi', provinsi: 'Jawa Barat', lat: -6.3653, lon: 107.1714 },
  { name: 'Kantor Pertanahan Kota Depok', kabKota: 'Kota Depok', provinsi: 'Jawa Barat', lat: -6.4256, lon: 106.8286 },
  { name: 'Kantor Pertanahan Kota Bogor', kabKota: 'Kota Bogor', provinsi: 'Jawa Barat', lat: -6.5841, lon: 106.7988 },
  { name: 'Kantor Pertanahan Kabupaten Bogor', kabKota: 'Kabupaten Bogor', provinsi: 'Jawa Barat', lat: -6.4816, lon: 106.8378 },
  { name: 'Kantor Pertanahan Kabupaten Karawang', kabKota: 'Kabupaten Karawang', provinsi: 'Jawa Barat', lat: -6.3065, lon: 107.3025 },
  { name: 'Kantor Pertanahan Kota Cirebon', kabKota: 'Kota Cirebon', provinsi: 'Jawa Barat', lat: -6.7155, lon: 108.5567 },
  { name: 'Kantor Pertanahan Kota Tasikmalaya', kabKota: 'Kota Tasikmalaya', provinsi: 'Jawa Barat', lat: -7.3274, lon: 108.2207 },
  { name: 'Kantor Pertanahan Kota Sukabumi', kabKota: 'Kota Sukabumi', provinsi: 'Jawa Barat', lat: -6.9277, lon: 106.93 },

  // Jawa Tengah & DIY
  { name: 'Kantor Pertanahan Kota Semarang', kabKota: 'Kota Semarang', provinsi: 'Jawa Tengah', lat: -6.9932, lon: 110.4203 },
  { name: 'Kantor Pertanahan Kota Surakarta', kabKota: 'Kota Surakarta', provinsi: 'Jawa Tengah', lat: -7.5658, lon: 110.8243 },
  { name: 'Kantor Pertanahan Kota Magelang', kabKota: 'Kota Magelang', provinsi: 'Jawa Tengah', lat: -7.4797, lon: 110.2177 },
  { name: 'Kantor Pertanahan Kota Tegal', kabKota: 'Kota Tegal', provinsi: 'Jawa Tengah', lat: -6.8694, lon: 109.1402 },
  { name: 'Kantor Pertanahan Kota Pekalongan', kabKota: 'Kota Pekalongan', provinsi: 'Jawa Tengah', lat: -6.8898, lon: 109.6746 },
  { name: 'Kantor Pertanahan Kabupaten Banyumas', kabKota: 'Kabupaten Banyumas', provinsi: 'Jawa Tengah', lat: -7.4243, lon: 109.2396 },
  { name: 'Kantor Pertanahan Kabupaten Cilacap', kabKota: 'Kabupaten Cilacap', provinsi: 'Jawa Tengah', lat: -7.7279, lon: 109.0059 },
  { name: 'Kantor Pertanahan Kabupaten Kudus', kabKota: 'Kabupaten Kudus', provinsi: 'Jawa Tengah', lat: -6.8048, lon: 110.8405 },
  { name: 'Kantor Pertanahan Kota Yogyakarta', kabKota: 'Kota Yogyakarta', provinsi: 'DI Yogyakarta', lat: -7.7956, lon: 110.3695 },
  { name: 'Kantor Pertanahan Kabupaten Sleman', kabKota: 'Kabupaten Sleman', provinsi: 'DI Yogyakarta', lat: -7.7165, lon: 110.3556 },
  { name: 'Kantor Pertanahan Kabupaten Bantul', kabKota: 'Kabupaten Bantul', provinsi: 'DI Yogyakarta', lat: -7.8881, lon: 110.3288 },

  // Jawa Timur
  { name: 'Kantor Pertanahan Kota Surabaya I', kabKota: 'Kota Surabaya', provinsi: 'Jawa Timur', lat: -7.2747, lon: 112.7126, exact: true },
  { name: 'Kantor Pertanahan Kabupaten Sidoarjo', kabKota: 'Kabupaten Sidoarjo', provinsi: 'Jawa Timur', lat: -7.4478, lon: 112.7183 },
  { name: 'Kantor Pertanahan Kabupaten Gresik', kabKota: 'Kabupaten Gresik', provinsi: 'Jawa Timur', lat: -7.1678, lon: 112.6335 },
  { name: 'Kantor Pertanahan Kota Malang', kabKota: 'Kota Malang', provinsi: 'Jawa Timur', lat: -7.9666, lon: 112.6326 },
  { name: 'Kantor Pertanahan Kabupaten Malang', kabKota: 'Kabupaten Malang', provinsi: 'Jawa Timur', lat: -8.1331, lon: 112.5724 },
  { name: 'Kantor Pertanahan Kota Kediri', kabKota: 'Kota Kediri', provinsi: 'Jawa Timur', lat: -7.8169, lon: 112.0114 },
  { name: 'Kantor Pertanahan Kabupaten Jember', kabKota: 'Kabupaten Jember', provinsi: 'Jawa Timur', lat: -8.1724, lon: 113.7007 },
  { name: 'Kantor Pertanahan Kabupaten Banyuwangi', kabKota: 'Kabupaten Banyuwangi', provinsi: 'Jawa Timur', lat: -8.2192, lon: 114.3691 },
  { name: 'Kantor Pertanahan Kota Madiun', kabKota: 'Kota Madiun', provinsi: 'Jawa Timur', lat: -7.6298, lon: 111.5239 },

  // Bali & Nusa Tenggara
  { name: 'Kantor Pertanahan Kota Denpasar', kabKota: 'Kota Denpasar', provinsi: 'Bali', lat: -8.6691, lon: 115.2286 },
  { name: 'Kantor Pertanahan Kabupaten Badung', kabKota: 'Kabupaten Badung', provinsi: 'Bali', lat: -8.5819, lon: 115.1771 },
  { name: 'Kantor Pertanahan Kabupaten Gianyar', kabKota: 'Kabupaten Gianyar', provinsi: 'Bali', lat: -8.5441, lon: 115.3255 },
  { name: 'Kantor Pertanahan Kabupaten Buleleng', kabKota: 'Kabupaten Buleleng', provinsi: 'Bali', lat: -8.112, lon: 115.0882 },
  { name: 'Kantor Pertanahan Kota Mataram', kabKota: 'Kota Mataram', provinsi: 'Nusa Tenggara Barat', lat: -8.5833, lon: 116.1167 },
  { name: 'Kantor Pertanahan Kabupaten Lombok Tengah', kabKota: 'Kabupaten Lombok Tengah', provinsi: 'Nusa Tenggara Barat', lat: -8.7059, lon: 116.2712 },
  { name: 'Kantor Pertanahan Kota Bima', kabKota: 'Kota Bima', provinsi: 'Nusa Tenggara Barat', lat: -8.4601, lon: 118.7267 },
  { name: 'Kantor Pertanahan Kota Kupang', kabKota: 'Kota Kupang', provinsi: 'Nusa Tenggara Timur', lat: -10.1772, lon: 123.607 },
  { name: 'Kantor Pertanahan Kabupaten Manggarai Barat', kabKota: 'Kabupaten Manggarai Barat', provinsi: 'Nusa Tenggara Timur', lat: -8.4964, lon: 119.8877 },

  // Sumatera
  { name: 'Kantor Pertanahan Kota Banda Aceh', kabKota: 'Kota Banda Aceh', provinsi: 'Aceh', lat: 5.5483, lon: 95.3238 },
  { name: 'Kantor Pertanahan Kota Lhokseumawe', kabKota: 'Kota Lhokseumawe', provinsi: 'Aceh', lat: 5.1801, lon: 97.1507 },
  { name: 'Kantor Pertanahan Kota Medan', kabKota: 'Kota Medan', provinsi: 'Sumatera Utara', lat: 3.5952, lon: 98.6722 },
  { name: 'Kantor Pertanahan Kabupaten Deli Serdang', kabKota: 'Kabupaten Deli Serdang', provinsi: 'Sumatera Utara', lat: 3.5535, lon: 98.8758 },
  { name: 'Kantor Pertanahan Kota Pematangsiantar', kabKota: 'Kota Pematangsiantar', provinsi: 'Sumatera Utara', lat: 2.9595, lon: 99.0687 },
  { name: 'Kantor Pertanahan Kota Padang', kabKota: 'Kota Padang', provinsi: 'Sumatera Barat', lat: -0.9471, lon: 100.4172 },
  { name: 'Kantor Pertanahan Kota Bukittinggi', kabKota: 'Kota Bukittinggi', provinsi: 'Sumatera Barat', lat: -0.3056, lon: 100.3692 },
  { name: 'Kantor Pertanahan Kota Pekanbaru', kabKota: 'Kota Pekanbaru', provinsi: 'Riau', lat: 0.5071, lon: 101.4478 },
  { name: 'Kantor Pertanahan Kota Dumai', kabKota: 'Kota Dumai', provinsi: 'Riau', lat: 1.6671, lon: 101.4432 },
  { name: 'Kantor Pertanahan Kota Batam', kabKota: 'Kota Batam', provinsi: 'Kepulauan Riau', lat: 1.1301, lon: 104.0529 },
  { name: 'Kantor Pertanahan Kota Tanjungpinang', kabKota: 'Kota Tanjungpinang', provinsi: 'Kepulauan Riau', lat: 0.9168, lon: 104.4433 },
  { name: 'Kantor Pertanahan Kota Jambi', kabKota: 'Kota Jambi', provinsi: 'Jambi', lat: -1.6101, lon: 103.6131 },
  { name: 'Kantor Pertanahan Kota Palembang', kabKota: 'Kota Palembang', provinsi: 'Sumatera Selatan', lat: -2.9761, lon: 104.7754 },
  { name: 'Kantor Pertanahan Kota Lubuklinggau', kabKota: 'Kota Lubuklinggau', provinsi: 'Sumatera Selatan', lat: -3.2967, lon: 102.8617 },
  { name: 'Kantor Pertanahan Kota Pangkalpinang', kabKota: 'Kota Pangkalpinang', provinsi: 'Kepulauan Bangka Belitung', lat: -2.1316, lon: 106.1169 },
  { name: 'Kantor Pertanahan Kota Bengkulu', kabKota: 'Kota Bengkulu', provinsi: 'Bengkulu', lat: -3.7928, lon: 102.2608 },
  { name: 'Kantor Pertanahan Kota Bandar Lampung', kabKota: 'Kota Bandar Lampung', provinsi: 'Lampung', lat: -5.4292, lon: 105.261 },
  { name: 'Kantor Pertanahan Kota Metro', kabKota: 'Kota Metro', provinsi: 'Lampung', lat: -5.1131, lon: 105.3067 },

  // Kalimantan
  { name: 'Kantor Pertanahan Kota Pontianak', kabKota: 'Kota Pontianak', provinsi: 'Kalimantan Barat', lat: -0.0263, lon: 109.3425 },
  { name: 'Kantor Pertanahan Kota Singkawang', kabKota: 'Kota Singkawang', provinsi: 'Kalimantan Barat', lat: 0.9069, lon: 108.9873 },
  { name: 'Kantor Pertanahan Kota Palangka Raya', kabKota: 'Kota Palangka Raya', provinsi: 'Kalimantan Tengah', lat: -2.2161, lon: 113.9139 },
  { name: 'Kantor Pertanahan Kota Banjarmasin', kabKota: 'Kota Banjarmasin', provinsi: 'Kalimantan Selatan', lat: -3.3194, lon: 114.5908 },
  { name: 'Kantor Pertanahan Kota Banjarbaru', kabKota: 'Kota Banjarbaru', provinsi: 'Kalimantan Selatan', lat: -3.4414, lon: 114.8315 },
  { name: 'Kantor Pertanahan Kota Samarinda', kabKota: 'Kota Samarinda', provinsi: 'Kalimantan Timur', lat: -0.5022, lon: 117.1536 },
  { name: 'Kantor Pertanahan Kota Balikpapan', kabKota: 'Kota Balikpapan', provinsi: 'Kalimantan Timur', lat: -1.2654, lon: 116.8312 },
  { name: 'Kantor Pertanahan Kota Bontang', kabKota: 'Kota Bontang', provinsi: 'Kalimantan Timur', lat: 0.1333, lon: 117.5 },
  { name: 'Kantor Pertanahan Kabupaten Penajam Paser Utara', kabKota: 'Kabupaten Penajam Paser Utara', provinsi: 'Kalimantan Timur', lat: -1.2943, lon: 116.7376 },
  { name: 'Kantor Pertanahan Kota Tarakan', kabKota: 'Kota Tarakan', provinsi: 'Kalimantan Utara', lat: 3.3, lon: 117.6333 },
  { name: 'Kantor Pertanahan Kabupaten Bulungan', kabKota: 'Kabupaten Bulungan', provinsi: 'Kalimantan Utara', lat: 2.8375, lon: 117.3653 },

  // Sulawesi lainnya
  { name: 'Kantor Pertanahan Kota Gorontalo', kabKota: 'Kota Gorontalo', provinsi: 'Gorontalo', lat: 0.5435, lon: 123.0568 },
  { name: 'Kantor Pertanahan Kabupaten Gorontalo', kabKota: 'Kabupaten Gorontalo', provinsi: 'Gorontalo', lat: 0.6256, lon: 122.9789 },
  { name: 'Kantor Pertanahan Kota Palu', kabKota: 'Kota Palu', provinsi: 'Sulawesi Tengah', lat: -0.8917, lon: 119.8707 },
  { name: 'Kantor Pertanahan Kabupaten Banggai', kabKota: 'Kabupaten Banggai', provinsi: 'Sulawesi Tengah', lat: -0.9516, lon: 122.7875 },
  { name: 'Kantor Pertanahan Kabupaten Morowali', kabKota: 'Kabupaten Morowali', provinsi: 'Sulawesi Tengah', lat: -2.5419, lon: 121.9693 },
  { name: 'Kantor Pertanahan Kabupaten Mamuju', kabKota: 'Kabupaten Mamuju', provinsi: 'Sulawesi Barat', lat: -2.6775, lon: 118.8866 },
  { name: 'Kantor Pertanahan Kota Makassar', kabKota: 'Kota Makassar', provinsi: 'Sulawesi Selatan', lat: -5.1477, lon: 119.4327 },
  { name: 'Kantor Pertanahan Kabupaten Gowa', kabKota: 'Kabupaten Gowa', provinsi: 'Sulawesi Selatan', lat: -5.2063, lon: 119.4557 },
  { name: 'Kantor Pertanahan Kabupaten Maros', kabKota: 'Kabupaten Maros', provinsi: 'Sulawesi Selatan', lat: -5.0044, lon: 119.5736 },
  { name: 'Kantor Pertanahan Kota Parepare', kabKota: 'Kota Parepare', provinsi: 'Sulawesi Selatan', lat: -4.0135, lon: 119.6255 },
  { name: 'Kantor Pertanahan Kota Palopo', kabKota: 'Kota Palopo', provinsi: 'Sulawesi Selatan', lat: -2.9925, lon: 120.1969 },
  { name: 'Kantor Pertanahan Kota Kendari', kabKota: 'Kota Kendari', provinsi: 'Sulawesi Tenggara', lat: -3.9985, lon: 122.5129 },
  { name: 'Kantor Pertanahan Kota Baubau', kabKota: 'Kota Baubau', provinsi: 'Sulawesi Tenggara', lat: -5.4633, lon: 122.6022 },

  // Maluku & Papua
  { name: 'Kantor Pertanahan Kota Ambon', kabKota: 'Kota Ambon', provinsi: 'Maluku', lat: -3.6954, lon: 128.1814 },
  { name: 'Kantor Pertanahan Kota Tual', kabKota: 'Kota Tual', provinsi: 'Maluku', lat: -5.6303, lon: 132.7484 },
  { name: 'Kantor Pertanahan Kota Ternate', kabKota: 'Kota Ternate', provinsi: 'Maluku Utara', lat: 0.7893, lon: 127.3872 },
  { name: 'Kantor Pertanahan Kota Tidore Kepulauan', kabKota: 'Kota Tidore Kepulauan', provinsi: 'Maluku Utara', lat: 0.6844, lon: 127.4024 },
  { name: 'Kantor Pertanahan Kota Jayapura', kabKota: 'Kota Jayapura', provinsi: 'Papua', lat: -2.5337, lon: 140.7181 },
  { name: 'Kantor Pertanahan Kabupaten Manokwari', kabKota: 'Kabupaten Manokwari', provinsi: 'Papua Barat', lat: -0.8615, lon: 134.062 },
  { name: 'Kantor Pertanahan Kota Sorong', kabKota: 'Kota Sorong', provinsi: 'Papua Barat Daya', lat: -0.8762, lon: 131.2558 },
  { name: 'Kantor Pertanahan Kabupaten Merauke', kabKota: 'Kabupaten Merauke', provinsi: 'Papua Selatan', lat: -8.4932, lon: 140.4018 },
  { name: 'Kantor Pertanahan Kabupaten Nabire', kabKota: 'Kabupaten Nabire', provinsi: 'Papua Tengah', lat: -3.3667, lon: 135.4833 },
  { name: 'Kantor Pertanahan Kabupaten Mimika', kabKota: 'Kabupaten Mimika', provinsi: 'Papua Tengah', lat: -4.5468, lon: 136.8891 },
  { name: 'Kantor Pertanahan Kabupaten Jayawijaya', kabKota: 'Kabupaten Jayawijaya', provinsi: 'Papua Pegunungan', lat: -4.0977, lon: 138.9439 },
];
