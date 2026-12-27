export type IndonesiaRegion = 'jawa_bali' | 'luar_jawa_bali';

export interface ProvinceEntry {
  name: string;
  center: [number, number];
  region: IndonesiaRegion;
  sbmHotelCap: number;
  sbmUangHarianLuarKota: number;
  kabKota: string[];
}

export const INDONESIA_CENTER: [number, number] = [-2.5489, 118.0149];
export const INDONESIA_ZOOM = 5;

/**
 * 38 Provinsi Indonesia (UU Pemekaran terbaru) dengan koordinat ibu kota,
 * wilayah batas luas (Jawa-Bali vs Luar Jawa-Bali), serta daftar Kab/Kota utama.
 * Pengguna tetap dapat mengetik Kab/Kota, Kecamatan, dan Kelurahan/Desa mana saja.
 */
export const INDONESIA_PROVINCES: ProvinceEntry[] = [
  {
    name: 'Aceh',
    center: [5.5483, 95.3238],
    region: 'luar_jawa_bali',
    sbmHotelCap: 770000,
    sbmUangHarianLuarKota: 360000,
    kabKota: ['Kota Banda Aceh', 'Kota Sabang', 'Kota Lhokseumawe', 'Kota Langsa', 'Kota Subulussalam', 'Kabupaten Aceh Besar', 'Kabupaten Pidie', 'Kabupaten Bireuen', 'Kabupaten Aceh Utara', 'Kabupaten Aceh Barat', 'Kabupaten Aceh Tengah', 'Kabupaten Aceh Selatan', 'Kabupaten Aceh Timur'],
  },
  {
    name: 'Sumatera Utara',
    center: [3.5952, 98.6722],
    region: 'luar_jawa_bali',
    sbmHotelCap: 699000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Medan', 'Kota Binjai', 'Kota Tebing Tinggi', 'Kota Pematangsiantar', 'Kota Tanjungbalai', 'Kota Sibolga', 'Kota Padangsidimpuan', 'Kota Gunungsitoli', 'Kabupaten Deli Serdang', 'Kabupaten Langkat', 'Kabupaten Karo', 'Kabupaten Simalungun', 'Kabupaten Asahan', 'Kabupaten Serdang Bedagai', 'Kabupaten Tapanuli Utara', 'Kabupaten Samosir'],
  },
  {
    name: 'Sumatera Barat',
    center: [-0.9471, 100.4172],
    region: 'luar_jawa_bali',
    sbmHotelCap: 701000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Padang', 'Kota Bukittinggi', 'Kota Payakumbuh', 'Kota Padang Panjang', 'Kota Solok', 'Kota Sawahlunto', 'Kota Pariaman', 'Kabupaten Agam', 'Kabupaten Tanah Datar', 'Kabupaten Padang Pariaman', 'Kabupaten Solok', 'Kabupaten Lima Puluh Kota', 'Kabupaten Pesisir Selatan'],
  },
  {
    name: 'Riau',
    center: [0.5071, 101.4478],
    region: 'luar_jawa_bali',
    sbmHotelCap: 852000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Pekanbaru', 'Kota Dumai', 'Kabupaten Kampar', 'Kabupaten Siak', 'Kabupaten Pelalawan', 'Kabupaten Bengkalis', 'Kabupaten Indragiri Hulu', 'Kabupaten Indragiri Hilir', 'Kabupaten Rokan Hulu', 'Kabupaten Rokan Hilir', 'Kabupaten Kuantan Singingi', 'Kabupaten Kepulauan Meranti'],
  },
  {
    name: 'Kepulauan Riau',
    center: [0.9188, 104.4666],
    region: 'luar_jawa_bali',
    sbmHotelCap: 792000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Tanjungpinang', 'Kota Batam', 'Kabupaten Bintan', 'Kabupaten Karimun', 'Kabupaten Lingga', 'Kabupaten Natuna', 'Kabupaten Kepulauan Anambas'],
  },
  {
    name: 'Jambi',
    center: [-1.6101, 103.6131],
    region: 'luar_jawa_bali',
    sbmHotelCap: 580000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Jambi', 'Kota Sungai Penuh', 'Kabupaten Muaro Jambi', 'Kabupaten Batanghari', 'Kabupaten Bungo', 'Kabupaten Tebo', 'Kabupaten Merangin', 'Kabupaten Sarolangun', 'Kabupaten Tanjung Jabung Barat', 'Kabupaten Tanjung Jabung Timur', 'Kabupaten Kerinci'],
  },
  {
    name: 'Sumatera Selatan',
    center: [-2.9761, 104.7754],
    region: 'luar_jawa_bali',
    sbmHotelCap: 861000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Palembang', 'Kota Prabumulih', 'Kota Pagar Alam', 'Kota Lubuklinggau', 'Kabupaten Banyuasin', 'Kabupaten Ogan Ilir', 'Kabupaten Ogan Komering Ilir', 'Kabupaten Ogan Komering Ulu', 'Kabupaten Muara Enim', 'Kabupaten Lahat', 'Kabupaten Musi Banyuasin', 'Kabupaten Musi Rawas'],
  },
  {
    name: 'Kepulauan Bangka Belitung',
    center: [-2.1316, 106.1169],
    region: 'luar_jawa_bali',
    sbmHotelCap: 649000,
    sbmUangHarianLuarKota: 410000,
    kabKota: ['Kota Pangkalpinang', 'Kabupaten Bangka', 'Kabupaten Bangka Barat', 'Kabupaten Bangka Tengah', 'Kabupaten Bangka Selatan', 'Kabupaten Belitung', 'Kabupaten Belitung Timur'],
  },
  {
    name: 'Bengkulu',
    center: [-3.7928, 102.2608],
    region: 'luar_jawa_bali',
    sbmHotelCap: 692000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Bengkulu', 'Kabupaten Bengkulu Tengah', 'Kabupaten Bengkulu Utara', 'Kabupaten Bengkulu Selatan', 'Kabupaten Rejang Lebong', 'Kabupaten Kepahiang', 'Kabupaten Seluma', 'Kabupaten Mukomuko', 'Kabupaten Kaur', 'Kabupaten Lebong'],
  },
  {
    name: 'Lampung',
    center: [-5.3971, 105.2668],
    region: 'luar_jawa_bali',
    sbmHotelCap: 580000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Bandar Lampung', 'Kota Metro', 'Kabupaten Lampung Selatan', 'Kabupaten Lampung Tengah', 'Kabupaten Lampung Timur', 'Kabupaten Lampung Utara', 'Kabupaten Lampung Barat', 'Kabupaten Pesawaran', 'Kabupaten Pringsewu', 'Kabupaten Tanggamus', 'Kabupaten Tulang Bawang', 'Kabupaten Way Kanan'],
  },
  {
    name: 'DKI Jakarta',
    center: [-6.2088, 106.8456],
    region: 'jawa_bali',
    sbmHotelCap: 730000,
    sbmUangHarianLuarKota: 530000,
    kabKota: ['Kota Adm. Jakarta Pusat', 'Kota Adm. Jakarta Utara', 'Kota Adm. Jakarta Barat', 'Kota Adm. Jakarta Selatan', 'Kota Adm. Jakarta Timur', 'Kabupaten Adm. Kepulauan Seribu'],
  },
  {
    name: 'Banten',
    center: [-6.12, 106.1503],
    region: 'jawa_bali',
    sbmHotelCap: 724000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Serang', 'Kota Cilegon', 'Kota Tangerang', 'Kota Tangerang Selatan', 'Kabupaten Serang', 'Kabupaten Tangerang', 'Kabupaten Pandeglang', 'Kabupaten Lebak'],
  },
  {
    name: 'Jawa Barat',
    center: [-6.9175, 107.6191],
    region: 'jawa_bali',
    sbmHotelCap: 686000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Bandung', 'Kota Cimahi', 'Kota Bogor', 'Kota Depok', 'Kota Bekasi', 'Kota Sukabumi', 'Kota Cirebon', 'Kota Tasikmalaya', 'Kota Banjar', 'Kabupaten Bandung', 'Kabupaten Bandung Barat', 'Kabupaten Bogor', 'Kabupaten Bekasi', 'Kabupaten Karawang', 'Kabupaten Purwakarta', 'Kabupaten Subang', 'Kabupaten Sumedang', 'Kabupaten Garut', 'Kabupaten Tasikmalaya', 'Kabupaten Cirebon', 'Kabupaten Indramayu', 'Kabupaten Sukabumi', 'Kabupaten Cianjur', 'Kabupaten Majalengka', 'Kabupaten Kuningan', 'Kabupaten Ciamis', 'Kabupaten Pangandaran'],
  },
  {
    name: 'Jawa Tengah',
    center: [-6.9932, 110.4203],
    region: 'jawa_bali',
    sbmHotelCap: 750000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Semarang', 'Kota Surakarta', 'Kota Salatiga', 'Kota Magelang', 'Kota Pekalongan', 'Kota Tegal', 'Kabupaten Semarang', 'Kabupaten Kendal', 'Kabupaten Demak', 'Kabupaten Kudus', 'Kabupaten Jepara', 'Kabupaten Pati', 'Kabupaten Boyolali', 'Kabupaten Klaten', 'Kabupaten Sukoharjo', 'Kabupaten Karanganyar', 'Kabupaten Magelang', 'Kabupaten Banyumas', 'Kabupaten Cilacap', 'Kabupaten Brebes', 'Kabupaten Tegal', 'Kabupaten Pemalang', 'Kabupaten Kebumen', 'Kabupaten Purworejo'],
  },
  {
    name: 'DI Yogyakarta',
    center: [-7.7956, 110.3695],
    region: 'jawa_bali',
    sbmHotelCap: 845000,
    sbmUangHarianLuarKota: 420000,
    kabKota: ['Kota Yogyakarta', 'Kabupaten Sleman', 'Kabupaten Bantul', 'Kabupaten Kulon Progo', 'Kabupaten Gunungkidul'],
  },
  {
    name: 'Jawa Timur',
    center: [-7.2575, 112.7521],
    region: 'jawa_bali',
    sbmHotelCap: 814000,
    sbmUangHarianLuarKota: 410000,
    kabKota: ['Kota Surabaya', 'Kota Malang', 'Kota Batu', 'Kota Sidoarjo', 'Kota Mojokerto', 'Kota Pasuruan', 'Kota Probolinggo', 'Kota Kediri', 'Kota Blitar', 'Kota Madiun', 'Kabupaten Sidoarjo', 'Kabupaten Gresik', 'Kabupaten Mojokerto', 'Kabupaten Malang', 'Kabupaten Pasuruan', 'Kabupaten Banyuwangi', 'Kabupaten Jember', 'Kabupaten Kediri', 'Kabupaten Lamongan', 'Kabupaten Tuban', 'Kabupaten Bojonegoro', 'Kabupaten Jombang', 'Kabupaten Madiun', 'Kabupaten Bangkalan', 'Kabupaten Pamekasan', 'Kabupaten Sumenep'],
  },
  {
    name: 'Bali',
    center: [-8.65, 115.2167],
    region: 'jawa_bali',
    sbmHotelCap: 1138000,
    sbmUangHarianLuarKota: 480000,
    kabKota: ['Kota Denpasar', 'Kabupaten Badung', 'Kabupaten Gianyar', 'Kabupaten Tabanan', 'Kabupaten Klungkung', 'Kabupaten Bangli', 'Kabupaten Karangasem', 'Kabupaten Buleleng', 'Kabupaten Jembrana'],
  },
  {
    name: 'Nusa Tenggara Barat',
    center: [-8.5833, 116.1167],
    region: 'luar_jawa_bali',
    sbmHotelCap: 907000,
    sbmUangHarianLuarKota: 440000,
    kabKota: ['Kota Mataram', 'Kota Bima', 'Kabupaten Lombok Barat', 'Kabupaten Lombok Tengah', 'Kabupaten Lombok Timur', 'Kabupaten Lombok Utara', 'Kabupaten Sumbawa', 'Kabupaten Sumbawa Barat', 'Kabupaten Dompu', 'Kabupaten Bima'],
  },
  {
    name: 'Nusa Tenggara Timur',
    center: [-10.1772, 123.607],
    region: 'luar_jawa_bali',
    sbmHotelCap: 688000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Kupang', 'Kabupaten Kupang', 'Kabupaten Manggarai Barat', 'Kabupaten Manggarai', 'Kabupaten Ende', 'Kabupaten Sikka', 'Kabupaten Flores Timur', 'Kabupaten Sumba Timur', 'Kabupaten Sumba Barat', 'Kabupaten Timor Tengah Selatan', 'Kabupaten Belu', 'Kabupaten Alor', 'Kabupaten Rote Ndao'],
  },
  {
    name: 'Kalimantan Barat',
    center: [-0.0263, 109.3425],
    region: 'luar_jawa_bali',
    sbmHotelCap: 538000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Pontianak', 'Kota Singkawang', 'Kabupaten Kubu Raya', 'Kabupaten Mempawah', 'Kabupaten Sambas', 'Kabupaten Sanggau', 'Kabupaten Sintang', 'Kabupaten Ketapang', 'Kabupaten Kapuas Hulu', 'Kabupaten Bengkayang', 'Kabupaten Landak'],
  },
  {
    name: 'Kalimantan Tengah',
    center: [-2.2161, 113.9139],
    region: 'luar_jawa_bali',
    sbmHotelCap: 659000,
    sbmUangHarianLuarKota: 360000,
    kabKota: ['Kota Palangka Raya', 'Kabupaten Kotawaringin Barat', 'Kabupaten Kotawaringin Timur', 'Kabupaten Kapuas', 'Kabupaten Pulang Pisau', 'Kabupaten Katingan', 'Kabupaten Barito Selatan', 'Kabupaten Barito Utara', 'Kabupaten Murung Raya', 'Kabupaten Seruyan'],
  },
  {
    name: 'Kalimantan Selatan',
    center: [-3.3194, 114.5908],
    region: 'luar_jawa_bali',
    sbmHotelCap: 697000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Banjarmasin', 'Kota Banjarbaru', 'Kabupaten Banjar', 'Kabupaten Barito Kuala', 'Kabupaten Tanah Laut', 'Kabupaten Tanah Bumbu', 'Kabupaten Kotabaru', 'Kabupaten Tapin', 'Kabupaten Hulu Sungai Selatan', 'Kabupaten Hulu Sungai Tengah', 'Kabupaten Hulu Sungai Utara', 'Kabupaten Tabalong'],
  },
  {
    name: 'Kalimantan Timur',
    center: [-0.5022, 117.1536],
    region: 'luar_jawa_bali',
    sbmHotelCap: 804000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Samarinda', 'Kota Balikpapan', 'Kota Bontang', 'Kabupaten Kutai Kartanegara', 'Kabupaten Penajam Paser Utara', 'Kabupaten Paser', 'Kabupaten Kutai Timur', 'Kabupaten Kutai Barat', 'Kabupaten Berau', 'Kabupaten Mahakam Ulu'],
  },
  {
    name: 'Kalimantan Utara',
    center: [2.8375, 117.3653],
    region: 'luar_jawa_bali',
    sbmHotelCap: 904000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Tarakan', 'Kabupaten Bulungan', 'Kabupaten Malinau', 'Kabupaten Nunukan', 'Kabupaten Tana Tidung'],
  },
  {
    name: 'Sulawesi Utara',
    center: [1.4748, 124.8421],
    region: 'luar_jawa_bali',
    sbmHotelCap: 978000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Manado', 'Kota Bitung', 'Kota Tomohon', 'Kota Kotamobagu', 'Kabupaten Minahasa', 'Kabupaten Minahasa Utara', 'Kabupaten Minahasa Selatan', 'Kabupaten Minahasa Tenggara', 'Kabupaten Bolaang Mongondow', 'Kabupaten Bolaang Mongondow Utara', 'Kabupaten Bolaang Mongondow Timur', 'Kabupaten Bolaang Mongondow Selatan', 'Kabupaten Kepulauan Sangihe', 'Kabupaten Kepulauan Talaud', 'Kabupaten Kepulauan Sitaro'],
  },
  {
    name: 'Gorontalo',
    center: [0.5435, 123.0568],
    region: 'luar_jawa_bali',
    sbmHotelCap: 955000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Gorontalo', 'Kabupaten Gorontalo', 'Kabupaten Bone Bolango', 'Kabupaten Gorontalo Utara', 'Kabupaten Boalemo', 'Kabupaten Pohuwato'],
  },
  {
    name: 'Sulawesi Tengah',
    center: [-0.8917, 119.8707],
    region: 'luar_jawa_bali',
    sbmHotelCap: 951000,
    sbmUangHarianLuarKota: 370000,
    kabKota: ['Kota Palu', 'Kabupaten Donggala', 'Kabupaten Sigi', 'Kabupaten Parigi Moutong', 'Kabupaten Poso', 'Kabupaten Morowali', 'Kabupaten Morowali Utara', 'Kabupaten Banggai', 'Kabupaten Tolitoli', 'Kabupaten Buol'],
  },
  {
    name: 'Sulawesi Barat',
    center: [-2.6775, 118.8866],
    region: 'luar_jawa_bali',
    sbmHotelCap: 704000,
    sbmUangHarianLuarKota: 410000,
    kabKota: ['Kabupaten Mamuju', 'Kabupaten Polewali Mandar', 'Kabupaten Majene', 'Kabupaten Mamasa', 'Kabupaten Pasangkayu', 'Kabupaten Mamuju Tengah'],
  },
  {
    name: 'Sulawesi Selatan',
    center: [-5.1477, 119.4327],
    region: 'luar_jawa_bali',
    sbmHotelCap: 745000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Makassar', 'Kota Parepare', 'Kota Palopo', 'Kabupaten Gowa', 'Kabupaten Maros', 'Kabupaten Takalar', 'Kabupaten Pangkajene dan Kepulauan', 'Kabupaten Bone', 'Kabupaten Bulukumba', 'Kabupaten Sinjai', 'Kabupaten Bantaeng', 'Kabupaten Luwu', 'Kabupaten Luwu Timur', 'Kabupaten Luwu Utara', 'Kabupaten Tana Toraja', 'Kabupaten Toraja Utara'],
  },
  {
    name: 'Sulawesi Tenggara',
    center: [-3.9985, 122.5129],
    region: 'luar_jawa_bali',
    sbmHotelCap: 786000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Kendari', 'Kota Baubau', 'Kabupaten Konawe', 'Kabupaten Konawe Selatan', 'Kabupaten Konawe Utara', 'Kabupaten Kolaka', 'Kabupaten Kolaka Utara', 'Kabupaten Muna', 'Kabupaten Buton', 'Kabupaten Wakatobi', 'Kabupaten Bombana'],
  },
  {
    name: 'Maluku',
    center: [-3.6954, 128.1814],
    region: 'luar_jawa_bali',
    sbmHotelCap: 667000,
    sbmUangHarianLuarKota: 380000,
    kabKota: ['Kota Ambon', 'Kota Tual', 'Kabupaten Maluku Tengah', 'Kabupaten Maluku Tenggara', 'Kabupaten Seram Bagian Barat', 'Kabupaten Seram Bagian Timur', 'Kabupaten Buru', 'Kabupaten Kepulauan Tanimbar', 'Kabupaten Kepulauan Aru', 'Kabupaten Maluku Barat Daya'],
  },
  {
    name: 'Maluku Utara',
    center: [0.7893, 127.3779],
    region: 'luar_jawa_bali',
    sbmHotelCap: 600000,
    sbmUangHarianLuarKota: 430000,
    kabKota: ['Kota Ternate', 'Kota Tidore Kepulauan', 'Kabupaten Halmahera Barat', 'Kabupaten Halmahera Utara', 'Kabupaten Halmahera Tengah', 'Kabupaten Halmahera Timur', 'Kabupaten Halmahera Selatan', 'Kabupaten Kepulauan Sula', 'Kabupaten Pulau Morotai', 'Kabupaten Pulau Taliabu'],
  },
  {
    name: 'Papua',
    center: [-2.5337, 140.7181],
    region: 'luar_jawa_bali',
    sbmHotelCap: 829000,
    sbmUangHarianLuarKota: 580000,
    kabKota: ['Kota Jayapura', 'Kabupaten Jayapura', 'Kabupaten Keerom', 'Kabupaten Sarmi', 'Kabupaten Biak Numfor', 'Kabupaten Kepulauan Yapen', 'Kabupaten Waropen', 'Kabupaten Supiori', 'Kabupaten Mamberamo Raya'],
  },
  {
    name: 'Papua Barat',
    center: [-0.8615, 134.062],
    region: 'luar_jawa_bali',
    sbmHotelCap: 956000,
    sbmUangHarianLuarKota: 480000,
    kabKota: ['Kabupaten Manokwari', 'Kabupaten Manokwari Selatan', 'Kabupaten Pegunungan Arfak', 'Kabupaten Teluk Bintuni', 'Kabupaten Teluk Wondama', 'Kabupaten Fakfak', 'Kabupaten Kaimana'],
  },
  {
    name: 'Papua Barat Daya',
    center: [-0.8762, 131.2558],
    region: 'luar_jawa_bali',
    sbmHotelCap: 956000,
    sbmUangHarianLuarKota: 480000,
    kabKota: ['Kota Sorong', 'Kabupaten Sorong', 'Kabupaten Sorong Selatan', 'Kabupaten Raja Ampat', 'Kabupaten Tambrauw', 'Kabupaten Maybrat'],
  },
  {
    name: 'Papua Tengah',
    center: [-3.3667, 135.4833],
    region: 'luar_jawa_bali',
    sbmHotelCap: 829000,
    sbmUangHarianLuarKota: 580000,
    kabKota: ['Kabupaten Nabire', 'Kabupaten Mimika', 'Kabupaten Paniai', 'Kabupaten Deiyai', 'Kabupaten Dogiyai', 'Kabupaten Intan Jaya', 'Kabupaten Puncak', 'Kabupaten Puncak Jaya'],
  },
  {
    name: 'Papua Selatan',
    center: [-8.4932, 140.4018],
    region: 'luar_jawa_bali',
    sbmHotelCap: 829000,
    sbmUangHarianLuarKota: 580000,
    kabKota: ['Kabupaten Merauke', 'Kabupaten Boven Digoel', 'Kabupaten Mappi', 'Kabupaten Asmat'],
  },
  {
    name: 'Papua Pegunungan',
    center: [-4.0956, 138.943],
    region: 'luar_jawa_bali',
    sbmHotelCap: 829000,
    sbmUangHarianLuarKota: 580000,
    kabKota: ['Kabupaten Jayawijaya', 'Kabupaten Lanny Jaya', 'Kabupaten Tolikara', 'Kabupaten Yahukimo', 'Kabupaten Pegunungan Bintang', 'Kabupaten Nduga', 'Kabupaten Mamberamo Tengah', 'Kabupaten Yalimo'],
  },
];

export function findProvince(name: string | undefined | null): ProvinceEntry | null {
  const q = String(name || '').trim().toLowerCase();
  if (!q) return null;
  return (
    INDONESIA_PROVINCES.find((p) => p.name.toLowerCase() === q) ||
    INDONESIA_PROVINCES.find((p) => p.name.toLowerCase().includes(q)) ||
    null
  );
}

/**
 * 6 Provinsi di Pulau Jawa (Pasal 4 huruf a Permen ATR/BPN 25/2016).
 * Catatan penting: Provinsi Bali berada di LUAR Pulau Jawa (batas rumah tinggal 600 m², pertanian 2 Ha, perkebunan 4 Ha),
 * meskipun untuk pelimpahan kewenangan HGU Badan Hukum (Permen 9/2025 Pasal 4A & 6) Bali digabung dalam Jawa-Bali.
 */
export const PULAU_JAWA_PROVINCES = [
  'DKI Jakarta',
  'Banten',
  'Jawa Barat',
  'Jawa Tengah',
  'DI Yogyakarta',
  'Jawa Timur',
] as const;

export function isProvinceOnPulauJawa(provinsi: string | undefined | null): boolean {
  const found = findProvince(provinsi);
  if (!found) return false;
  return (PULAU_JAWA_PROVINCES as readonly string[]).includes(found.name);
}

export interface WnaMinPriceInfo {
  provinsiLabel: string;
  tapakRp: number;
  sarusunRp: number;
  diasporaTapakRp: number;
  diasporaSarusunRp: number;
}

/**
 * Batasan Harga Minimal Rumah Tunggal (Tapak) & Satuan Rumah Susun Komersial bagi Orang Asing / WNA
 * sesuai Kepmen ATR/Kepala BPN Nomor 1241/SK-HK.02/IX/2022 (dan 75% bagi Diaspora).
 */
export function getWnaMinPriceInfo(provinsi: string | undefined | null): WnaMinPriceInfo {
  const found = findProvince(provinsi);
  const name = found ? found.name : '';

  const tier5M = [
    'DKI Jakarta',
    'Banten',
    'Jawa Barat',
    'Jawa Tengah',
    'DI Yogyakarta',
    'Jawa Timur',
    'Bali',
  ];
  const tier3M = ['Nusa Tenggara Barat'];
  const tier2M = ['Sumatera Utara', 'Kalimantan Timur', 'Sulawesi Selatan', 'Kepulauan Riau'];

  let tapakRp = 1_000_000_000;
  if (tier5M.includes(name)) tapakRp = 5_000_000_000;
  else if (tier3M.includes(name)) tapakRp = 3_000_000_000;
  else if (tier2M.includes(name)) tapakRp = 2_000_000_000;

  let sarusunRp = 1_000_000_000;
  if (name === 'DKI Jakarta') sarusunRp = 3_000_000_000;
  else if (tier5M.includes(name)) sarusunRp = 2_000_000_000;

  return {
    provinsiLabel: name || 'Daerah/Provinsi Lainnya',
    tapakRp,
    sarusunRp,
    diasporaTapakRp: Math.round(tapakRp * 0.75),
    diasporaSarusunRp: Math.round(sarusunRp * 0.75),
  };
}

