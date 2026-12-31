import type { AppState, FormDataState, SketchPoint, SketchState } from '../types';
import { BITUNG_KEC_CENTERS, BITUNG_WILAYAH } from '../data/bitungWilayah';
import { findProvince } from '../data/indonesiaWilayah';
import { resolveLocationLabels } from './locationHelper';
import { getServiceById, SERVICE_SCHEMES } from '../data/services';
import { createDefaultSketch, resolveCompanionDocs, resolveServiceConfig } from './serviceResolver';

export type DummyPresetVariant = 'otomatis' | 'perorangan' | 'badan_hukum' | 'lembeh';

/**
 * Generates a realistic rectangular/trapezoidal parcel polygon around a center point
 * with approximately the requested area (in m²).
 */
export function generateSampleParcelPolygon(
  centerLat: number,
  centerLon: number,
  targetAreaM2: number
): SketchPoint[] {
  const clampedArea = Math.max(80, Math.min(250000, targetAreaM2 || 400));
  const widthM = Math.sqrt(clampedArea * 1.25);
  const heightM = clampedArea / widthM;

  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const mPerDegLat = 111132.92;
  const mPerDegLon = 111412.84 * cosLat;

  const dLat = (heightM / 2) / mPerDegLat;
  const dLon = (widthM / 2) / mPerDegLon;

  // Slight natural tilt so it feels like a real Bitung parcel
  const skew = dLon * 0.08;
  return [
    { x: Number((centerLon - dLon).toFixed(6)), y: Number((centerLat + dLat).toFixed(6)) },
    { x: Number((centerLon + dLon + skew).toFixed(6)), y: Number((centerLat + dLat).toFixed(6)) },
    { x: Number((centerLon + dLon).toFixed(6)), y: Number((centerLat - dLat).toFixed(6)) },
    { x: Number((centerLon - dLon - skew).toFixed(6)), y: Number((centerLat - dLat).toFixed(6)) },
  ];
}

/**
 * Generates comprehensive, legally aligned dummy data for ANY of the 73 services
 * in Kantor Pertanahan Kota Bitung.
 */
export function buildDummyDataForService(
  currentState: AppState,
  variant: DummyPresetVariant = 'otomatis'
): AppState {
  const serviceId = currentState.activeServiceId || 's45';
  const srv = getServiceById(serviceId);
  const today = new Date().toISOString().slice(0, 10);

  // Detect subject profile from serviceId unless explicitly overridden
  const isBadanHukumService = [
    's8', 's15', 's17', 's18', 's20', 's24', 's25', 's27', 's30', 's32', 's34',
    's38', 's39', 's40', 's41', 's59', 's60', 's61', 's64', 's65', 's65b',
    's69', 's70', 's72', 's73',
  ].includes(serviceId);
  const isInstansiService = ['s23', 's26', 's65'].includes(serviceId);
  const isWakafService = ['s13', 's13b'].includes(serviceId);
  const isWnaService = serviceId === 's22';
  const isMhaService = serviceId === 's66';
  const isHguPerorangan = serviceId === 's19';
  const isHguBh = ['s20', 's31', 's32'].includes(serviceId);
  const isRumahTinggal = ['s35', 's36'].includes(serviceId);
  const isPeralihan = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].includes(serviceId);
  const isPemekaran = ['s9', 's10', 's11'].includes(serviceId);

  const useBadanHukum =
    variant === 'badan_hukum' || (variant === 'otomatis' && isBadanHukumService);
  const useLembeh = variant === 'lembeh';

  // Pick representative Indonesian location (honors user's current selection if set)
  const useUserLocation = Boolean(currentState.form.provinsi || currentState.form.kabKota);
  const isUserBitung = /bitung/i.test(currentState.form.kabKota || '');
  let provinsi = useUserLocation ? currentState.form.provinsi : 'Jawa Barat';
  let kabKota = useUserLocation ? currentState.form.kabKota : 'Kota Bandung';
  let kec = 'Coblong';
  let kel = 'Dago';

  if (useLembeh) {
    if (isUserBitung) {
      kec = 'Lembeh Selatan';
      kel = 'Papusungan';
    } else {
      provinsi = 'DKI Jakarta';
      kabKota = 'Kabupaten Adm. Kepulauan Seribu';
      kec = 'Kepulauan Seribu Selatan';
      kel = 'Pulau Tidung';
    }
  } else if (isUserBitung) {
    kec = isHguPerorangan || isHguBh || isMhaService ? 'Ranowulu' : useBadanHukum ? 'Matuari' : isPemekaran || serviceId === 's45' ? 'Girian' : isWakafService ? 'Madidir' : isPeralihan ? 'Aertembaga' : 'Maesa';
    kel = (BITUNG_WILAYAH[kec] || ['Bitung Tengah'])[0];
  } else if (useUserLocation) {
    kec = currentState.form.kec || 'Kecamatan Contoh';
    kel = currentState.form.kel || 'Kelurahan Contoh';
  } else if (isHguPerorangan || isHguBh || isMhaService) {
    provinsi = 'Kalimantan Tengah';
    kabKota = 'Kabupaten Kotawaringin Timur';
    kec = 'Mentaya Hulu';
    kel = 'Kuala Kuayan';
  } else if (useBadanHukum) {
    provinsi = 'Jawa Timur';
    kabKota = 'Kota Surabaya';
    kec = 'Rungkut';
    kel = 'Kali Rungkut';
  } else if (isWakafService) {
    provinsi = 'DI Yogyakarta';
    kabKota = 'Kabupaten Sleman';
    kec = 'Depok';
    kel = 'Caturtunggal';
  }
  const loc = resolveLocationLabels({ provinsi, kabKota, kec, kel });
  const provEntry = findProvince(provinsi);

  // Determine target area tailored to each regulation cap
  let areaM2 = 420;
  let luasStr = '420 m2';
  if (isHguPerorangan) {
    areaM2 = 85000;
    luasStr = '8,5 Ha (85.000 m2)';
  } else if (isHguBh) {
    areaM2 = 180000;
    luasStr = '18 Ha (180.000 m2)';
  } else if (isWnaService) {
    areaM2 = 1200;
    luasStr = '1.200 m2';
  } else if (isRumahTinggal) {
    areaM2 = 360;
    luasStr = '360 m2';
  } else if (isPemekaran) {
    areaM2 = 1200;
    luasStr = '1.200 m2';
  } else if (useBadanHukum) {
    areaM2 = 2500;
    luasStr = '2.500 m2';
  } else if (isMhaService) {
    areaM2 = 45000;
    luasStr = '4,5 Ha (45.000 m2)';
  } else if (serviceId === 's28') {
    areaM2 = 2000;
    luasStr = '2.000 m2';
  }

  // Determine Jenis Hak
  let jenisHak = 'Hak Milik (HM)';
  if (['s16', 's17', 's18', 's29', 's30', 's35'].includes(serviceId)) {
    jenisHak = 'Hak Guna Bangunan (HGB)';
  } else if (['s19', 's20', 's31', 's32', 's37b'].includes(serviceId)) {
    jenisHak = 'Hak Guna Usaha (HGU)';
  } else if (['s21', 's22', 's23', 's24', 's25', 's33', 's34', 's36'].includes(serviceId)) {
    jenisHak = 'Hak Pakai (HP)';
  } else if (['s26', 's27'].includes(serviceId)) {
    jenisHak = 'Hak Pengelolaan (HPL)';
  } else if (['s62', 's63', 's64'].includes(serviceId)) {
    jenisHak = 'Hak Milik Satuan Rumah Susun (HMSRS)';
  } else if (isWakafService) {
    jenisHak = 'Tanah Wakaf';
  }

  // Determine Dasar Perolehan & Dokumen Pendukung
  let dasarPerolehan = 'Jual Beli berdasarkan Akta PPAT';
  let noDokPendukung = `AJB No. 114/2026 tanggal 14 Februari 2026 (PPAT ${loc.kabKotaLabel})`;
  let penggunaan = 'Rumah Tinggal';
  let perolehDari = 'Bapak Hendra Wijaya';

  if (serviceId === 's2') {
    dasarPerolehan = 'Pewarisan (Surat Keterangan Waris)';
    noDokPendukung = 'SKW No. 474/28/Kel-01/2026 tanggal 05 Maret 2026';
    perolehDari = 'Alm. Slamet Raharjo';
  } else if (serviceId === 's3') {
    dasarPerolehan = 'Hibah Akta PPAT';
    noDokPendukung = 'Akta Hibah No. 42/2026 tanggal 18 Januari 2026';
  } else if (serviceId === 's7') {
    dasarPerolehan = 'Pembelian Lelang KPKNL Setempat';
    noDokPendukung = 'Kutipan Risalah Lelang No. 215/71/2026';
  } else if (serviceId === 's12') {
    dasarPerolehan = 'Penguasaan Fisik Turun-Temurun > 20 Tahun (Bekas Milik Adat)';
    noDokPendukung = 'SPPT PBB NOP 32.73.050.004.012-0088.0 & Surat Keterangan Lurah';
    perolehDari = 'Keluarga Raharjo (Turun-temurun sejak 1998)';
  } else if (isWakafService) {
    dasarPerolehan = 'Ikrar Wakaf';
    noDokPendukung = `AIW No. W2/018/KUA-${kec.replace(/\s+/g, '')}/2026 tanggal 12 Februari 2026`;
    penggunaan = 'Tempat Ibadah / Masjid & Fasilitas Sosial';
    perolehDari = 'H. Abdurahman Hidayat (Wakif)';
  } else if (serviceId === 's42') {
    dasarPerolehan = 'Penggantian Sertipikat Hilang (Sumpah & Pengumuman 30 Hari)';
    noDokPendukung = `STTLP Kepolisian Resor ${loc.shortCity} No. SKTLK/108/III/2026/SPKT`;
  } else if (['s38', 's39', 's40', 's41'].includes(serviceId)) {
    dasarPerolehan = 'Pembebanan / Roya Hak Tanggungan Elektronik (HT-el)';
    noDokPendukung = `APHT No. 88/2026 & Surat Keterangan Lunas Bank Cab. ${loc.shortCity}`;
  } else if (isHguPerorangan || isHguBh || serviceId === 's37b') {
    dasarPerolehan = 'Pelepasan Hak & Pengusahaan Perkebunan';
    noDokPendukung = 'NIB OSS 9120304458821 & PKKPR Nomor 2026/DPMPTSP/044';
    penggunaan = serviceId === 's37b' ? 'Emplasemen & Gudang Pengolahan Hasil Kebun' : 'Perkebunan & Pertanian Produktif';
  } else if (isWnaService) {
    dasarPerolehan = 'Pembelian Rumah Tinggal Kategori Rumah Mewah (WNA)';
    noDokPendukung = 'KITAS No. 2C21JA0982-V & Paspor Asing';
    penggunaan = 'Rumah Tinggal Hunian WNA';
  } else if (isMhaService) {
    dasarPerolehan = 'Pengakuan Tanah Ulayat Masyarakat Hukum Adat (Permen 14/2024)';
    noDokPendukung = `Perda/SK Pengakuan MHA ${loc.kabKotaLabel} No. 188.45/212/2025`;
    penggunaan = 'Wilayah Kelola Adat & Kebun Komunal MHA';
  } else if (['s62', 's63', 's64'].includes(serviceId)) {
    dasarPerolehan = 'Akta Pemisahan Rumah Susun / AJB Satuan Rumah Susun';
    noDokPendukung = `AJB HMSRS No. 77/2026 & SLF No. 640/SLF-RS/2025`;
    penggunaan = 'Hunian Satuan Rumah Susun (Apartemen)';
  } else if (serviceId === 's54' || serviceId === 's55' || serviceId === 's56') {
    dasarPerolehan = 'Pencatatan Blokir / Sita / Perkara';
    noDokPendukung = `Surat Gugatan Register Pengadilan Negeri ${loc.shortCity} No. 24/Pdt.G/2026`;
  } else if (serviceId === 's68') {
    dasarPerolehan = 'Permohonan Keringanan / Tarif Rp0 PNBP (Permen 25/2016)';
    noDokPendukung = `SKTM Lurah/Kades ${kel} No. 401/19/III/2026 (Terdaftar DTKS)`;
  } else if (serviceId === 's75') {
    dasarPerolehan = 'Permohonan Keringanan PNBP Terutang — Cicilan/Penundaan (Permen 13/2026)';
    noDokPendukung = `SPS Kantor Pertanahan ${loc.shortCity} No. SPS-2026/08412`;
  } else if (useBadanHukum) {
    dasarPerolehan = 'Perolehan Tanah Badan Hukum / Akta Pelepasan Hak';
    noDokPendukung = 'NIB OSS 8120112233445 & Akta Pendirian PT No. 12 Tahun 2021';
    penggunaan = serviceId === 's61' ? 'Lahan Sawah Eksisting' : 'Kawasan Komersial / Gudang Logistik';
  }

  const nama = isWnaService
    ? 'Daniel Tan Wei Ming'
    : isInstansiService
    ? 'Drs. Arif Rahman, M.Si'
    : isWakafService
    ? 'H. Ahmad Fauzi (Ketua Nazhir)'
    : isMhaService
    ? 'Bapak Surya Pratama'
    : useBadanHukum
    ? 'Ir. Wahyu Nugroho'
    : 'Budi Santoso';

  const form: FormDataState = {
    nama,
    nik: isWnaService ? 'S9844120E (Paspor/KITAS)' : '3273011406820003',
    umur: '44 Tahun',
    agama: 'Islam',
    pekerjaan: isInstansiService
      ? 'Aparatur Sipil Negara (ASN)'
      : useBadanHukum
      ? 'Direktur Utama'
      : isHguPerorangan
      ? 'Petani / Pekebun'
      : 'Wiraswasta',
    hp: '081200001234',
    alamat: `Jl. Merdeka No. 48, RT 002 / RW 005, Kel./Desa ${kel}, Kec. ${kec}, ${kabKota}, ${provinsi}`,
    provinsi,
    kabKota,
    kec,
    kel,
    letak: `Jl. Raya ${kel}, RT 003 / RW 004, Blok B`,
    noHak: ['s12', 's14', 's15', 's16', 's17', 's19', 's20', 's21', 's26', 's28', 's45', 's66'].includes(
      serviceId
    )
      ? ''
      : ['s62', 's63', 's64'].includes(serviceId)
      ? `SHMSRS No. 00128 / ${kel}`
      : `SHM No. 00412 / ${kel}`,
    luas: luasStr,
    nib: '10.02.04.01.00845',
    dasarPerolehan,
    penggunaan,
    tahunKuasai: '2001',
    perolehDari,
    batasU: 'Jalan Lingkungan (Aspal ± 6 m)',
    batasT: 'Tanah Milik Bpk. Agus Setiawan',
    batasS: 'Saluran Drainase / Tanah Ibu Siti Aminah',
    batasB: 'Tanah Milik Bpk. Dedi Kurniawan',
    saksi1: 'Agus Setiawan / 53 Tahun / Wiraswasta (Tetangga Timur)',
    saksi2: 'Siti Aminah / 48 Tahun / Ibu Rumah Tangga (Tetangga Selatan)',
    tanggal: today,
    namaBH: isInstansiService
      ? `${loc.pemdaName} (Dinas Perumahan & Kawasan Permukiman)`
      : isMhaService
      ? `Masyarakat Hukum Adat ${loc.shortCity}`
      : useBadanHukum
      ? 'PT Nusantara Mandiri Properti'
      : '',
    jabatan: isInstansiService
      ? 'Kepala Dinas'
      : isMhaService
      ? 'Ketua Adat'
      : useBadanHukum
      ? 'Direktur Utama'
      : '',
    npwp: useBadanHukum || isInstansiService ? '02.415.882.1-401.000' : '41.228.910.4-401.000',
    pihakLain: ['s38', 's39', 's40', 's41'].includes(serviceId)
      ? 'PT Bank Nusantara (Persero) Tbk'
      : isWakafService
      ? `H. Abdurahman Hidayat (Wakif)`
      : 'Rina Kusuma, S.H.',
    noDokPendukung,
    jenisHak,
    ttl: `${loc.shortCity}, 14 Juni 1982`,
    kewarganegaraan: isWnaService ? 'WNA (Singapura)' : 'WNI (Indonesia)',
    email: 'pemohon.pertanahan@contoh.id',
    noAhu: useBadanHukum ? 'AHU-0041822.AH.01.01.TAHUN 2021' : '',
    aktaBh: useBadanHukum ? 'Akta Notaris No. 12 Tanggal 10 Mei 2021' : '',
    nipKarpeg: isInstansiService || ['s35', 's36'].includes(serviceId) ? '19820614 200604 1 008' : '',
    rencanaPenggunaan:
      serviceId === 's61'
        ? 'Pembangunan Fasilitas Pergudangan Pangan & Penggilingan Terpadu'
        : penggunaan,
    kbli: useBadanHukum || ['s59', 's61'].includes(serviceId) ? '68111 - Real Estat yang Dimiliki Sendiri atau Disewa' : '',
    noPbt: '118/PBT/2026',
    tglPbt: '10 Februari 2026',
    unitLantaiHmsrs: ['s62', 's63', 's64', 's64b'].includes(serviceId) ? 'Tower A / Lantai 08 / Unit 08-12' : '',
    luasDimohonRekonstruksi: serviceId === 's67' ? '280 m2' : '',
    pihak1Nik: '3273025504880002',
    pihak1Pekerjaan: ['s38', 's39', 's40', 's41'].includes(serviceId) ? 'Pimpinan Cabang Bank' : 'Advokat / Konsultan Pertanahan',
    pihak1Alamat: `Jl. Ahmad Yani No. 19, Kel. ${kel}, Kec. ${kec}, ${kabKota}`,
    tglDokPendukung: '14 Februari 2026',
    kronologiPengaduan:
      serviceId === 's51'
        ? 'Permohonan peninjauan kembali nilai ZNT pada Zona 014 berdasarkan pembanding transaksi AJB sekitar lokasi tahun berjalan.'
        : '',
    noAiw: isWakafService ? `W2/018/KUA-${kec.replace(/\s+/g, '')}/2026` : '',
    tglAiw: isWakafService ? '12 Februari 2026' : '',
    noSkNazhir: isWakafService ? `B-044/KUA.${kec.replace(/\s+/g, '')}/BA.03.2/02/2026` : '',
    tglSkNazhir: isWakafService ? '14 Februari 2026' : '',
    nikWakif: isWakafService ? '3273010903650001' : '',
    alamatWakif: isWakafService ? `Jl. Masjid Raya No. 7, Kel. ${kel}, Kec. ${kec}, ${kabKota}` : '',
    nazhirLama: isWakafService ? 'Alm. H. Mahmud Syukur' : '',
    noSkBwi: isWakafService ? '029/BWI/SK-NZH/II/2026' : '',
    tglSkBwi: isWakafService ? '20 Februari 2026' : '',
    boNama: useBadanHukum ? 'Ir. Wahyu Nugroho' : '',
    boNik: useBadanHukum ? '3273011406820003' : '',
    boAlamat: useBadanHukum ? `Jl. Merdeka No. 48, ${kabKota}` : '',
    boKriteria: useBadanHukum ? 'Pemilik >25% saham dan pengendali utama korporasi (Pasal 4 ayat (1) Perpres 13/2018)' : '',
    afiliasiNama: useBadanHukum ? 'Tidak ada perusahaan terafiliasi di grup usaha yang menguasai HGU melebihi batas maksimum' : '',
    afiliasiAkta: '',
    afiliasiBidangUsaha: '',
    afiliasiTanah: '',
    pejabatHpl: `Sekretaris Daerah ${loc.kabKotaLabel}`,
    jabatanHpl: 'Pejabat Pemegang Hak Pengelolaan (HPL)',
    noHpl: 'HPL No. 00004',
    luasHplInduk: '250.000 m2',
    noPbtInduk: '04/PBT-HPL/2022',
    tglPbtInduk: '18 Agustus 2022',
    nibInduk: '10.02.04.01.00012',
    noPpt: '593/PPT-HPL/019/2026',
    tglPpt: '22 Januari 2026',
    notarisPpt: 'Dr. Hendriawan, S.H., M.Kn.',
    kotaNotaris: loc.shortCity,
    namaPpat: ['s1', 's3', 's4', 's5', 's6', 's38', 's40', 's63', 's64b'].includes(serviceId)
      ? 'Hj. Ratna Sari, S.H., M.Kn.'
      : '',
    noSkPpat: ['s1', 's3', 's4', 's5', 's6', 's38', 's40', 's63', 's64b'].includes(serviceId)
      ? '142/KEP-17.3/X/2019'
      : '',
    nilaiTransaksi: 'Rp 450.000.000',
    nominalBphtbBayar: 'Rp 18.500.000',
    kanalBphtb: `Bank Pembangunan Daerah / QRIS Bapenda ${loc.shortCity}`,
    tglBayarBphtb: '13 Februari 2026',
    pnbpBentukKeringanan: serviceId === 's75' ? 'pengangsuran' : currentState.form.pnbpBentukKeringanan || 'pengangsuran',
    pnbpKategoriWajibBayar: serviceId === 's75' ? 'perorangan_umkm' : currentState.form.pnbpKategoriWajibBayar || 'perorangan_umkm',
    pnbpSumberTagihan: 'sps',
    pnbpNominalTerutang: serviceId === 's75' ? '6000000' : currentState.form.pnbpNominalTerutang || '',
    pnbpNoSps: serviceId === 's75' ? `SPS-2026/08412/${loc.shortCity.toUpperCase().replace(/\s+/g, '')}` : currentState.form.pnbpNoSps || '',
    pnbpTglJatuhTempo: serviceId === 's75' ? '2027-01-31' : currentState.form.pnbpTglJatuhTempo || '',
    pnbpLayananTerkait: serviceId === 's75' ? 'Pengukuran & Pendaftaran Tanah Pertama Kali' : currentState.form.pnbpLayananTerkait || '',
    pnbpDurasiBulan: serviceId === 's75' ? '12' : currentState.form.pnbpDurasiBulan || '12',
    pnbpFrekuensiCicilan: serviceId === 's75' ? 'bulanan' : currentState.form.pnbpFrekuensiCicilan || 'bulanan',
    pnbpUraianKesulitan:
      serviceId === 's75'
        ? 'Usaha mikro keluarga mengalami penurunan omzet 35% selama 6 bulan terakhir pasca perbaikan akses jalan, sehingga pembayaran SPS sekaligus memberatkan arus kas operasional.'
        : currentState.form.pnbpUraianKesulitan || '',
  };

  // Pick default scheme if service has schemes
  const nextSchemeSelection = { ...currentState.schemeSelection };
  if (SERVICE_SCHEMES[serviceId]?.items?.length) {
    nextSchemeSelection[serviceId] =
      nextSchemeSelection[serviceId] || SERVICE_SCHEMES[serviceId].items[0].id;
  }

  // Activate a few smart toggles when relevant
  const nextDyn: Record<string, boolean> = { ...currentState.dynState };
  if (useLembeh) {
    nextDyn.cond_pulau_kecil_pesisir = true;
  }
  if (useBadanHukum) {
    nextDyn.badanHukum = true;
  }
  if (serviceId === 's75') {
    nextDyn.cond_pnbp13_perorangan_umkm = true;
  }

  // Check first 3 requirements so checklist looks live
  const resolved = resolveServiceConfig(serviceId, nextDyn, form, nextSchemeSelection);
  const nextManualChecks: Record<string, boolean> = { ...currentState.manualChecks };
  resolved.requirements.forEach((_, idx) => {
    if (idx < 3) nextManualChecks[`${serviceId}_req_${idx}`] = true;
  });

  // Generate sample polygon on map for the chosen Indonesian region
  const centerTuple: [number, number] =
    isUserBitung && BITUNG_KEC_CENTERS[kec]
      ? BITUNG_KEC_CENTERS[kec]
      : useLembeh && !isUserBitung
      ? [-5.8001, 106.5015]
      : provEntry
      ? provEntry.center
      : [-6.9175, 107.6191];
  const samplePts = generateSampleParcelPolygon(centerTuple[0], centerTuple[1], areaM2);
  const sketch: SketchState = {
    ...createDefaultSketch(),
    mode: 'geo',
    basemap: currentState.sketch.basemap || 'google_hybrid',
    points: samplePts,
    pinpoint: { lat: centerTuple[0], lon: centerTuple[1] },
    edgeBoundaries: {
      0: form.batasU,
      1: form.batasT,
      2: form.batasS,
      3: form.batasB,
    },
    opts: {
      ...currentState.sketch.opts,
      includeBasemap: true,
      showEdgeBoundaries: true,
      showSideLengths: true,
    },
    subParcels: [],
  };

  const companions = resolveCompanionDocs(serviceId, nextDyn, nextSchemeSelection);

  return {
    ...currentState,
    activeServiceId: srv.id,
    activeCompanionKey: companions[0] || currentState.activeCompanionKey,
    schemeSelection: nextSchemeSelection,
    form,
    dynState: nextDyn,
    manualChecks: nextManualChecks,
    sketch,
  };
}
