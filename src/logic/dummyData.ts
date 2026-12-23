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
  if (['s16', 's17', 's18', 's29', 's30', 's35', 's36'].includes(serviceId)) {
    jenisHak = 'Hak Guna Bangunan (HGB)';
  } else if (['s19', 's20', 's31', 's32'].includes(serviceId)) {
    jenisHak = 'Hak Guna Usaha (HGU)';
  } else if (['s21', 's22', 's23', 's24', 's25', 's33', 's34'].includes(serviceId)) {
    jenisHak = 'Hak Pakai (HP)';
  } else if (['s26', 's27'].includes(serviceId)) {
    jenisHak = 'Hak Pengelolaan (HPL)';
  } else if (['s37', 's37b'].includes(serviceId)) {
    jenisHak = 'Hak Milik Satuan Rumah Susun (HMSRS)';
  } else if (isWakafService) {
    jenisHak = 'Tanah Wakaf';
  }

  // Determine Dasar Perolehan & Dokumen Pendukung
  let dasarPerolehan = 'Jual Beli berdasarkan Akta PPAT';
  let noDokPendukung = `AJB No. 114/2026 tanggal 14 Februari 2026 (PPAT ${loc.kabKotaLabel})`;
  let penggunaan = 'Rumah Tinggal';
  let perolehDari = 'Bapak Hendrik Waworuntu';

  if (serviceId === 's2') {
    dasarPerolehan = 'Pewarisan (Surat Keterangan Waris)';
    noDokPendukung = 'SKW No. 474/28/Kel-PT/2026 tanggal 05 Maret 2026';
    perolehDari = 'Alm. Petrus Runtuwene';
  } else if (serviceId === 's3') {
    dasarPerolehan = 'Hibah Akta PPAT';
    noDokPendukung = 'Akta Hibah No. 42/2026 tanggal 18 Januari 2026';
  } else if (serviceId === 's7') {
    dasarPerolehan = 'Pembelian Lelang KPKNL Manado';
    noDokPendukung = 'Kutipan Risalah Lelang No. 215/71/2026';
  } else if (serviceId === 's12') {
    dasarPerolehan = 'Penguasaan Fisik Turun-Temurun > 20 Tahun (Bekas Milik Adat)';
    noDokPendukung = 'SPPT PBB NOP 71.72.050.004.012-0088.0 & Surat Keterangan Lurah';
    perolehDari = 'Keluarga Runtuwene (Turun-temurun sejak 1998)';
  } else if (isWakafService) {
    dasarPerolehan = 'Ikrar Wakaf';
    noDokPendukung = 'AIW No. W2/018/KUA-Madidir/2026 tanggal 12 Februari 2026';
    penggunaan = 'Tempat Ibadah / Masjid & Fasilitas Sosial';
    perolehDari = 'H. Abdurahman Paputungan (Wakif)';
  } else if (serviceId === 's42') {
    dasarPerolehan = 'Penggantian Sertipikat Hilang (Sumpah & Pengumuman 30 Hari)';
    noDokPendukung = `STTLP Kepolisian Resor ${loc.shortCity} No. SKTLK/108/III/2026/SPKT`;
  } else if (['s38', 's39', 's40', 's41'].includes(serviceId)) {
    dasarPerolehan = 'Pembebanan / Roya Hak Tanggungan Elektronik (HT-el)';
    noDokPendukung = `APHT No. 88/2026 & Surat Keterangan Lunas Bank Cab. ${loc.shortCity}`;
  } else if (isHguPerorangan || isHguBh) {
    dasarPerolehan = 'Pelepasan Hak & Pengusahaan Perkebunan Kelapa/Cengkeh';
    noDokPendukung = 'NIB OSS 9120304458821 & PKKPR Nomor 2026/DPMPTSP-BTG/044';
    penggunaan = 'Perkebunan Kelapa & Pertanian Produktif';
  } else if (isWnaService) {
    dasarPerolehan = 'Pembelian Rumah Tinggal Kategori Rumah Mewah (WNA)';
    noDokPendukung = 'KITAS No. 2C21JA0982-V & Paspor Republik Singapura';
    penggunaan = 'Rumah Tinggal Hunian WNA';
  } else if (isMhaService) {
    dasarPerolehan = 'Pengakuan Tanah Ulayat Masyarakat Hukum Adat (Permen 14/2024)';
    noDokPendukung = `Perda/SK Pengakuan MHA ${loc.kabKotaLabel} No. 188.45/212/2025`;
    penggunaan = 'Wilayah Kelola Adat & Kebun Komunal MHA';
  } else if (serviceId === 's54' || serviceId === 's55' || serviceId === 's56') {
    dasarPerolehan = 'Pencatatan Blokir / Sita / Perkara';
    noDokPendukung = `Surat Gugatan Register Pengadilan Negeri ${loc.shortCity} No. 24/Pdt.G/2026`;
  } else if (serviceId === 's68') {
    dasarPerolehan = 'Permohonan Keringanan / Tarif Rp0 PNBP (Permen 25/2016)';
    noDokPendukung = `SKTM Lurah/Kades ${kel} No. 401/19/III/2026 (Terdaftar DTKS)`;
  } else if (useBadanHukum) {
    dasarPerolehan = 'Perolehan Tanah Badan Hukum / Akta Pelepasan Hak';
    noDokPendukung = 'NIB OSS 8120112233445 & Akta Pendirian PT No. 12 Tahun 2021';
    penggunaan = 'Kawasan Komersial / Gudang Logistik Pelabuhan';
  }

  const nama = isWnaService
    ? 'Daniel Tan Wei Ming'
    : isInstansiService
    ? 'Drs. Frangky Lengkong, M.Si'
    : isWakafService
    ? 'H. Syahrul Paputungan (Ketua Nazhir)'
    : isMhaService
    ? 'Tonaas Marthen Sondakh'
    : useBadanHukum
    ? 'Ir. Christian Polii'
    : 'Yohanes Runtuwene';

  const form: FormDataState = {
    nama,
    nik: isWnaService ? '7172051208840009' : '7172051406820003',
    umur: '44 Tahun',
    agama: isWakafService ? 'Islam' : 'Kristen Protestan',
    pekerjaan: isInstansiService
      ? 'Aparatur Sipil Negara (ASN)'
      : useBadanHukum
      ? 'Direktur Utama'
      : isHguPerorangan
      ? 'Petani / Pekebun'
      : 'Wiraswasta',
    hp: '081244556789',
    alamat: `Jl. Merdeka No. 48, Lingkungan II, Kel./Desa ${kel}, Kec. ${kec}, ${kabKota}, ${provinsi}`,
    provinsi,
    kabKota,
    kec,
    kel,
    letak: `Jl. Raya ${kel}, Lingkungan III, Blok B`,
    noHak: ['s12', 's14', 's15', 's16', 's17', 's19', 's20', 's21', 's26', 's28', 's45', 's66'].includes(
      serviceId
    )
      ? ''
      : `SHM No. 00412 / ${kel}`,
    luas: luasStr,
    nib: `18.02.04.01.00845`,
    dasarPerolehan,
    penggunaan,
    tahunKuasai: '2001',
    perolehDari,
    batasU: 'Jalan Raya Lingkungan (Aspal ± 6 m)',
    batasT: 'Tanah Milik Bpk. Paulus Lontoh',
    batasS: 'Saluran Drainase / Tanah Ibu Rosita Mokoagow',
    batasB: 'Tanah Milik Bpk. Stenly Kalalo',
    saksi1: 'Paulus Lontoh / 53 Tahun / Wiraswasta (Tetangga Timur)',
    saksi2: 'Rosita Mokoagow / 48 Tahun / Ibu Rumah Tangga (Tetangga Selatan)',
    tanggal: today,
    namaBH: isInstansiService
      ? `${loc.pemdaName} (Dinas Perumahan & Kawasan Permukiman)`
      : isMhaService
      ? `Masyarakat Hukum Adat ${loc.shortCity}`
      : useBadanHukum
      ? 'PT Nusantara Samudra Logistik'
      : '',
    jabatan: isInstansiService
      ? 'Kepala Dinas'
      : isMhaService
      ? 'Ketua Adat'
      : useBadanHukum
      ? 'Direktur Utama'
      : '',
    npwp: useBadanHukum || isInstansiService ? '02.415.882.1-823.000' : '41.228.910.4-823.000',
    pihakLain: ['s38', 's39', 's40', 's41'].includes(serviceId)
      ? 'PT Bank Pembangunan Daerah (Bank Daerah)'
      : isWakafService
      ? `Nazhir Masjid Al-Ikhlas ${kel}`
      : 'Robby Lumintang, S.H. (Penerima Kuasa)',
    noDokPendukung,
    jenisHak,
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
