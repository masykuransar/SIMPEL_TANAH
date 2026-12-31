import type {
  AlertItem,
  AppState,
  FormDataState,
  ResolvedServiceConfig,
  ResolvedToggle,
  SchemeItem,
  SketchState,
} from '../types';
import { COMPANION_CATALOG } from '../data/companionCatalog';
import { getWnaMinPriceInfo } from '../data/indonesiaWilayah';
import {
  getServiceById,
  PNBP_PASAL10_NOTE,
  SERVICE_SCHEMES,
  TAK_FIELD_SERVICES,
} from '../data/services';
import { localizeInstitutionalText, resolveLocationLabels } from './locationHelper';
import { sanitizeState } from './sanitizeState';

export const STORAGE_KEY = 'sahabat_tanah_v1';
const LEGACY_STORAGE_KEYS = [
  'simpel_pertanahan_bitung_v30_react',
  'simpel_pertanahan_bitung_v29_carbon_merged',
  'simpel_pertanahan_bitung_v28_carbon_merged',
];

export function createDefaultForm(): FormDataState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nama: '',
    nik: '',
    umur: '',
    agama: '',
    pekerjaan: '',
    hp: '',
    alamat: '',
    provinsi: '',
    kabKota: '',
    kec: '',
    kel: '',
    letak: '',
    noHak: '',
    luas: '',
    nib: '',
    dasarPerolehan: '',
    penggunaan: '',
    tahunKuasai: '',
    perolehDari: '',
    batasU: '',
    batasT: '',
    batasS: '',
    batasB: '',
    saksi1: '',
    saksi2: '',
    tanggal: today,
    namaBH: '',
    jabatan: '',
    npwp: '',
    pihakLain: '',
    noDokPendukung: '',
    jenisHak: '',
    ttl: '',
    tanggalLahir: '',
    statusPerkawinan: '',
    kewarganegaraan: '',
    email: '',
    noKkprl: '',
    noAhu: '',
    aktaBh: '',
    nipKarpeg: '',
    rencanaPenggunaan: '',
    kbli: '',
    noPbt: '',
    tglPbt: '',
    unitLantaiHmsrs: '',
    luasDimohonRekonstruksi: '',
    pihak1Nik: '',
    pihak1Pekerjaan: '',
    pihak1Alamat: '',
    tglDokPendukung: '',
    kronologiPengaduan: '',
    noAiw: '',
    tglAiw: '',
    noSkNazhir: '',
    tglSkNazhir: '',
    nikWakif: '',
    alamatWakif: '',
    nazhirLama: '',
    noSkBwi: '',
    tglSkBwi: '',
    boNama: '',
    boNik: '',
    boAlamat: '',
    boKriteria: '',
    afiliasiNama: '',
    afiliasiAkta: '',
    afiliasiBidangUsaha: '',
    afiliasiTanah: '',
    pejabatHpl: '',
    jabatanHpl: '',
    noHpl: '',
    luasHplInduk: '',
    noPbtInduk: '',
    tglPbtInduk: '',
    nibInduk: '',
    noPpt: '',
    tglPpt: '',
    notarisPpt: '',
    kotaNotaris: '',
    namaPpat: '',
    noSkPpat: '',
    nilaiTransaksi: '',
    nominalBphtbBayar: '',
    kanalBphtb: '',
    tglBayarBphtb: '',
    noSuratKuasa: '',
    tglSuratKuasa: '',
    kuasaNama: '',
    kuasaNik: '',
    kuasaTtl: '',
    kuasaPekerjaan: '',
    kuasaAlamat: '',
    kuasaHp: '',
    kuasaHubungan: '',
    kuasaDasarBH: '',
    kuasaMasaBerlaku: '',
    kuasaHakSubstitusi: 'tanpa',
    pnbpBentukKeringanan: 'pengangsuran',
    pnbpKategoriWajibBayar: 'perorangan_umkm',
    pnbpSumberTagihan: 'sps',
    pnbpNominalTerutang: '',
    pnbpNoSps: '',
    pnbpTglJatuhTempo: '',
    pnbpLayananTerkait: '',
    pnbpDurasiBulan: '12',
    pnbpFrekuensiCicilan: 'bulanan',
    pnbpUraianKesulitan: '',
  };
}

export function createDefaultSketch(): SketchState {
  return {
    mode: 'geo',
    scaleM: 5,
    basemap: 'google_hybrid',
    points: [],
    pinpoint: null,
    edgeBoundaries: {},
    opts: {
      includeBasemap: true,
      showEdgeBoundaries: true,
      showSideLengths: true,
      showCoordTable: false,
    },
    rasterDataUrl: '',
    subParcels: [],
  };
}

export function createDefaultState(): AppState {
  return {
    activeServiceId: 's1',
    activeSubTab: 'sub-permohonan',
    activeCompanionKey: '',
    paperSize: 'f4',
    schemeSelection: {},
    form: createDefaultForm(),
    dynState: {},
    manualChecks: {},
    takSnapshot: null,
    sketch: createDefaultSketch(),
  };
}

export function loadPersistedState(): AppState {
  const fallback = createDefaultState();
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const legacy of LEGACY_STORAGE_KEYS) {
        const hit = localStorage.getItem(legacy);
        if (hit) {
          raw = hit;
          break;
        }
      }
    }
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const mergedForm = { ...fallback.form, ...(parsed.form || {}) };
    const isUntouchedDefaultS45 =
      parsed.activeServiceId === 's45' &&
      !mergedForm.nama.trim() &&
      !mergedForm.nik.trim() &&
      !mergedForm.luas.trim() &&
      (!Array.isArray(parsed.sketch?.points) || parsed.sketch.points.length === 0);

    return sanitizeState({
      ...fallback,
      ...parsed,
      activeServiceId: isUntouchedDefaultS45 ? 's1' : parsed.activeServiceId || fallback.activeServiceId,
      form: mergedForm,
      schemeSelection: { ...(parsed.schemeSelection || {}) },
      dynState: { ...(parsed.dynState || {}) },
      manualChecks: { ...(parsed.manualChecks || {}) },
      sketch: {
        ...fallback.sketch,
        ...(parsed.sketch || {}),
        points: Array.isArray(parsed.sketch?.points) ? parsed.sketch.points : [],
        edgeBoundaries: parsed.sketch?.edgeBoundaries ? { ...parsed.sketch.edgeBoundaries } : {},
        opts: { ...fallback.sketch.opts, ...(parsed.sketch?.opts || {}) },
        subParcels: Array.isArray(parsed.sketch?.subParcels) ? parsed.sketch.subParcels : [],
      },
    });
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: AppState): void {
  try {
    // Avoid storing huge base64 PNG rasters if localStorage is tight
    const compact: AppState = {
      ...state,
      sketch: {
        ...state.sketch,
        rasterDataUrl:
          state.sketch.rasterDataUrl && state.sketch.rasterDataUrl.length < 350_000
            ? state.sketch.rasterDataUrl
            : '',
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Fallback without rasterDataUrl if quota exceeded
    try {
      const stripped: AppState = {
        ...state,
        sketch: { ...state.sketch, rasterDataUrl: '' },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }
}

export function parseLuasToM2(str: string): number {
  if (!str) return 0;
  const s = String(str).trim().toLowerCase();
  const isHa = /ha|hektar/.test(s);
  const cleaned = s
    .replace(/±|~|≈|\+\/-/g, '')
    .replace(/m2|m²|ha|hektar/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return isHa ? num * 10000 : num;
}

export interface WnaValidationResult {
  valid: boolean;
  level: 'info' | 'warning' | 'success';
  title: string;
  message: string;
}

export function validateWnaHunian(
  luasM2: number,
  jumlahBidang: number,
  isPerwakilanAsing: boolean
): WnaValidationResult {
  if (isPerwakilanAsing) {
    return {
      valid: true,
      level: 'info',
      title: 'Pengecualian Perwakilan Asing (Pasal 186 ayat (3) Permen 18/2021)',
      message:
        'Pembatasan luas 2.000 m² dan 1 bidang dikecualikan bagi Perwakilan Negara Asing dan/atau Perwakilan Badan Internasional.',
    };
  }
  const luas = Number(luasM2) || 0;
  const bidang = Number(jumlahBidang) || 1;
  if (luas > 2000 || bidang > 1) {
    return {
      valid: false,
      level: 'warning',
      title: 'PERHATIAN: Melebihi Batas Hunian WNA (Pasal 186 ayat (1)-(2) Permen 18/2021)',
      message: `Kepemilikan rumah tapak Orang Asing dibatasi kategori rumah mewah, maks. 1 bidang per orang/keluarga, dan luas paling luas 2.000 m² (terbaca: ${
        luas > 0 ? luas.toLocaleString('id-ID') + ' m²' : 'belum diisi'
      }, ${bidang} bidang). Permohonan melebihi batas ini WAJIB melampirkan IZIN MENTERI ATR/BPN dengan pertimbangan dampak positif ekonomi dan sosial.`,
    };
  }
  return {
    valid: true,
    level: 'success',
    title: 'Memenuhi Batas Hunian WNA (Pasal 186 Permen 18/2021)',
    message: `${
      luas > 0
        ? `Luas ${luas.toLocaleString('id-ID')} m² memenuhi batas <= 2.000 m² dan 1 bidang.`
        : 'Isi kolom Luas Tanah untuk verifikasi otomatis (batas <= 2.000 m², 1 bidang).'
    } Pastikan kategori rumah mewah dan memenuhi batasan harga minimal sesuai Kepmen ATR/BPN 1241/SK-HK.02/IX/2022.`,
  };
}

export function getActiveScheme(
  serviceId: string,
  schemeSelection: Record<string, string>
): SchemeItem | null {
  const def = SERVICE_SCHEMES[serviceId];
  if (!def || !def.items.length) return null;
  const chosenId = schemeSelection[serviceId] || def.items[0].id;
  return def.items.find((it) => it.id === chosenId) || def.items[0];
}

export function resolveServiceConfig(
  serviceId: string,
  dyn: Record<string, boolean>,
  form: Pick<FormDataState, 'luas' | 'penggunaan'> &
    Partial<Pick<FormDataState, 'provinsi' | 'kabKota' | 'kec' | 'kel' | 'jenisHak'>>,
  schemeSelection: Record<string, string>
): ResolvedServiceConfig {
  const srv = getServiceById(serviceId);
  const loc = resolveLocationLabels(form);
  const toggles: ResolvedToggle[] = [];
  const extraReqs: string[] = [];
  const alerts: AlertItem[] = [];
  let outputBadge = '';
  let effectiveSla = srv.sla;
  let tujuanSurat = 'Kepala Kantor Pertanahan Kota Bitung';
  let tujuanSuratHtml =
    'Kepada Yth.<br/><strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di –<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<strong>Bitung</strong>';

  const addToggle = (key: string, label: string, note = '') => {
    if (!toggles.some((t) => t.key === key)) {
      toggles.push({ key, label, note });
    }
  };
  const addReq = (txt: string) => {
    if (txt && !extraReqs.includes(txt) && !srv.baseReqs.includes(txt)) {
      extraReqs.push(txt);
    }
  };

  const scheme = getActiveScheme(serviceId, schemeSelection);
  if (scheme) {
    if (scheme.sla) effectiveSla = scheme.sla;
    (scheme.extraDocs || []).forEach(addReq);
    (scheme.toggles || []).forEach((t) => {
      addToggle(t.key, t.label, t.note || '');
      if (dyn[t.key]) (t.extraDocs || []).forEach(addReq);
    });
  }

  // --- KLASTER A (Kelompok 1, 2, 3) ---
  if (['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].includes(serviceId)) {
    addToggle(
      'cond_tanah_pertanian',
      'Objek berupa Tanah Pertanian (Pasal 99 Permen 16/2021)',
      'PPAT wajib menjelaskan maksud & isi pernyataan kepada calon penerima hak sebelum penandatanganan akta.'
    );
    addToggle(
      'cond_beban_ht',
      'Objek sedang dibebani Hak Tanggungan (Pasal 104A Permen 16/2021)',
      'Sesuai Pasal 104A ayat (3), Hak Tanggungan tetap melekat pada Hak Atas Tanah atau HMSRS yang dialihkan.'
    );
    addToggle(
      'cond_catatan_perkara_30h',
      'Terdapat Catatan Perkara Pengadilan (> 30 hari kalender tanpa perintah status quo/sita)',
      'Sesuai Pasal 126B ayat (2), pendaftaran peralihan hak TIDAK menghapus catatan perkara pada Buku Tanah.'
    );
    addToggle(
      'cond_sita_pidana',
      'Terdapat Catatan Sita Pidana pada Buku Tanah (Pasal 127 ayat (7))',
      'Tanpa izin tertulis penyidik dan/atau Ketua PN, pendaftaran peralihan atas objek Sita Pidana wajib ditolak.'
    );
    addToggle(
      'cond_diatas_hpl_alih',
      'Objek merupakan HGU/HGB/Hak Pakai di atas tanah Hak Pengelolaan / HPL (Pasal 49 Permen 18/2021)',
      'Pasal 49 ayat (1)-(4) Permen 18/2021: Peralihan karena PEWARISAN tidak memerlukan persetujuan pemegang HPL; peralihan karena LELANG cukup pemberitahuan kepada pemegang HPL; rekomendasi/persetujuan pemegang HPL TIDAK dikenakan tarif/UWT/biaya lainnya.'
    );
    if (['s6', 's8'].includes(serviceId)) {
      addToggle(
        'cond_bo_afiliasi',
        'Lampirkan Pernyataan Pemilik Manfaat (Beneficial Ownership) & Perusahaan Terafiliasi (SE 6/SE-HM.01/IX/2019)',
        'Wajib bagi korporasi penerima peralihan/inbreng/merger untuk pengendalian batas maksimum penguasaan tanah.'
      );
      if (dyn.cond_bo_afiliasi) {
        addReq(
          'Surat Pernyataan Pemilik Manfaat (Beneficial Ownership) beserta Daftar Tanah & Perusahaan Terafiliasi (SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019 jo. Perpres 13/2018)'
        );
      }
    }

    if (dyn.cond_tanah_pertanian) {
      addReq(
        'Surat Pernyataan Calon Penerima Hak atas Tanah Pertanian (tidak melebihi batas maksimum & tidak absentee/guntai): dibuat sebelum Akta PPAT (Pasal 99 ayat (1) Permen ATR/BPN 16/2021)'
      );
    }
    if (dyn.cond_beban_ht) {
      addReq(
        'Surat Persetujuan Tertulis dari Pemegang Hak Tanggungan (Kreditur) dan diketahui oleh Penerima Peralihan Hak: wajib ada sebelum pembuatan Akta PPAT (Otomatis dibuat di Surat Pendamping — [HT-104A])'
      );
      addReq('Surat Perjanjian Pengakuan Utang (apabila dipersyaratkan bersama persetujuan pemegang HT)');
    }
    if (dyn.cond_catatan_perkara_30h) {
      addReq(
        'Surat Pernyataan Para Pihak (Pihak yang Mengalihkan dan Penerima Peralihan) mengetahui objek dalam perkara dan tunduk pada putusan inkracht, ATAU Surat Izin Ketua PN setempat (Pasal 126 ayat (2)-(3) Permen 16/2021)'
      );
    }
    if (dyn.cond_sita_pidana) {
      addReq(
        'Surat Izin Tertulis dari Penyidik dan/atau Surat Izin Ketua Pengadilan Negeri setempat untuk pencatatan peralihan/pembebanan hak'
      );
    }
    if (dyn.cond_diatas_hpl_alih) {
      if (serviceId === 's2') {
        alerts.push({
          level: 'success',
          title: 'Pengecualian Persetujuan HPL (Pasal 49 ayat (4) Permen 18/2021)',
          text: 'Peralihan Hak Atas Tanah di atas HPL karena PEWARISAN tidak memerlukan rekomendasi/persetujuan dari pemegang HPL.',
        });
      } else if (serviceId === 's7') {
        addReq(
          'Surat Pemberitahuan pelaksanaan lelang kepada Pemegang Hak Pengelolaan (tidak memerlukan persetujuan — Pasal 49 ayat (2) Permen 18/2021) (Otomatis dibuat di Surat Pendamping — [HPL-49])'
        );
      } else {
        addReq(
          'Surat Rekomendasi / Persetujuan tertulis dari Pemegang Hak Pengelolaan (TIDAK dikenakan tarif/UWT/biaya lainnya — Pasal 49 ayat (3) Permen 18/2021) (Otomatis dibuat di Surat Pendamping — [HPL-49])'
        );
      }
    }
    if (serviceId === 's2') {
      addToggle(
        'cond_waris_lebih_1',
        'Ahli Waris lebih dari 1 (satu) orang (Pasal 111 ayat (2)–(5) Permen 16/2021)',
        'Jika belum ada pembagian waris, hak didaftar sebagai pemilikan bersama seluruh ahli waris.'
      );
      alerts.push({
        level: 'info',
        title: 'Biaya Pewarisan ≤ 6 Bulan (Pasal 61 ayat (3) PP 24/1997)',
        text: 'Pendaftaran peralihan hak karena pewarisan yang diajukan dalam waktu 6 (enam) bulan sejak tanggal meninggalnya pewaris tidak dipungut biaya pendaftaran. Surat tanda bukti ahli waris mengacu tempat tinggal pewaris pada waktu meninggal dunia (Pasal 111 ayat (1) huruf c).',
      });
      if (dyn.cond_waris_lebih_1) {
        addReq(
          'Akta Pembagian Waris (dibuat di bawah tangan oleh semua ahli waris disaksikan 2 saksi ATAU Akta Notaris) / Putusan atau Penetapan Pengadilan — apabila hak akan didaftar atas nama 1 penerima waris tertentu (Pasal 111 ayat (2)–(5)) (Otomatis dibuat di Surat Pendamping — [WRS-111])'
        );
      }
    }
    if (serviceId === 's7') {
      alerts.push({
        level: 'warning',
        title: 'Ketentuan Khusus Lelang (Pasal 35 Permen 13/2017 & Juknis PMNA 3/1997)',
        text: '1) Objek Sita Perkara yang dilelang eksekusi tetap dapat didaftar peralihannya dengan mencatat gugatan pada Buku Tanah, namun pemenang lelang DILARANG mengalihkan kembali sebelum putusan inkracht (Pasal 35 ayat (3)-(5) Permen 13/2017). 2) Khusus pembeli lelang yang ditunjuk Bank, pendaftaran risalah lelang wajib diajukan paling lama 1 (satu) tahun sejak tanggal Risalah Lelang (jika lewat wajib AJB PPAT).',
      });
    }
    if (serviceId === 's8') {
      alerts.push({
        level: 'info',
        title: 'Merger dengan Likuidasi (Pasal 43 ayat (2) PP 24/1997)',
        text: 'Penggabungan/peleburan tanpa likuidasi memakai akta penggabungan/peleburan (Pasal 113 Permen 16/2021); bila didahului likuidasi wajib dibuktikan dengan akta pemindahan hak PPAT.',
      });
    }
    alerts.push({
      level: 'info',
      title: 'Kewajiban PPAT 7 HK, Sertipikat-el Cetak & Izin Alih (Pasal 40 PP 24/1997; Permen 16/2021; Permen 3/2023 Pasal 23(4) & 28(3))',
      text: 'PPAT wajib menyampaikan akta ke Kantah paling lambat 7 HK sejak penandatanganan (Pasal 40), memastikan kesesuaian Sertipikat-el & objek tidak sengketa (Pasal 97), serta memperoleh izin alih sebelum akta bila dipersyaratkan/HP Tanah Negara (Pasal 98). Apabila pemegang hak memegang cetakan Sertipikat-el pada blangko kertas pengaman, fisik cetakan lama WAJIB diserahkan ke Kantah untuk dinonaktifkan sebelum terbit Sertipikat-el edisi baru (Pasal 23 ayat (4) & Pasal 28 ayat (3) Permen 3/2023).',
    });
    if (serviceId === 's1') {
      alerts.push({
        level: 'info',
        title: 'PPJB dari Notaris di Luar Letak Tanah (Pasal 127A Permen ATR/BPN 16/2021)',
        text: 'Apabila akta PPAT dibuat berdasarkan PPJB yang dibuat di hadapan Notaris dengan tempat kedudukan TIDAK sesuai dengan letak tanah yang diperjanjikan, PPAT wajib meneliti kelengkapan dokumen dengan menerapkan asas kehati-hatian untuk melindungi pemilik sebenarnya dan mengurangi konflik pertanahan.',
      });
    }
    if (['s1', 's3', 's6', 's8'].includes(serviceId)) {
      addToggle(
        'cond_bh_peralihan',
        'Pemohon / Penerima Hak adalah Badan Hukum (Wajib Pernyataan Pemilik Manfaat & Perusahaan Terafiliasi — SE 6/SE-HM.01/IX/2019)',
        'Meliputi Tabel 1 (Tanah Terdaftar & Belum Terdaftar Perusahaan Pemohon) dan Tabel 2 (Perusahaan Terafiliasi) sesuai Lampiran SE 6/2019 hal. 5.'
      );
      if (dyn.cond_bh_peralihan || ['s6', 's8'].includes(serviceId)) {
        addReq(
          'Surat Pernyataan Pemilik Manfaat (Beneficial Ownership) & Daftar Perusahaan Terafiliasi beserta rincian tanah terdaftar/belum terdaftar (SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019) (Otomatis dibuat di Surat Pendamping — [B1])'
        );
      }
    }
    addToggle(
      'cond_bphtb_belum_verif',
      'SSPD BPHTB Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 9)',
      'Pendaftaran tanah tetap dilanjutkan dengan Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB dan pembekuan sementara layanan pertanahan berikutnya.'
    );
    addToggle(
      'cond_bphtb_nihil',
      'BPHTB Nihil Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 10)',
      'Wajib telah mengajukan permohonan surat keterangan bukan objek BPHTB kepada kepala daerah.'
    );
    if (dyn.cond_bphtb_belum_verif) {
      addReq(
        'Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB (Otomatis dibuat — Templat [BPHTB-16], SEB 16/SE-HR.01/VIII/2026 angka 9)'
      );
    }
    if (dyn.cond_bphtb_nihil) {
      addReq(
        'Tanda Terima Permohonan Surat Keterangan Bukan Objek BPHTB kepada Kepala Daerah (SEB 16/SE-HR.01/VIII/2026 angka 10 huruf b)'
      );
      addReq('Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB (Otomatis dibuat — Templat [BPHTB-16])');
    }
    alerts.push({
      level: 'info',
      title: 'Mekanisme BPHTB & NTPD 2026 (SEB ATR/BPN 16/SE-HR.01/VIII/2026 & Mendagri 900.1.13.1/5782/SJ)',
      text: '1) Pemeriksaan & kode billing BPHTB: paling lama 1 HK untuk berkas lengkap & terintegrasi elektronik (angka 4), atau paling lama 3 HK bila terindikasi nilai tidak wajar / perlu tinjauan lapangan / NOP PBB-P2 belum sesuai / perbedaan material data (angka 3); lewat batas dianggap lengkap & terbit billing (angka 6). 2) NTPD terbit di hari yang sama (hari kerja berikutnya bila libur, angka 7–8). 3) Kekurangan bayar BPHTB ditagih Pemda melalui STPD/SKPDKB (angka 12); pembekuan sementara layanan berikutnya dipantau bersama bila belum selesai dalam 90 hari kalender sejak pencatatan (angka 15).',
    });
    alerts.push({
      level: 'info',
      title: 'Larangan Perbuatan Hukum Tanah Telantar (Pasal 28 PP 48/2025 jo. Pasal 59 Permen 20/2021)',
      text: 'Sesuai PP Nomor 48 Tahun 2025 (mencabut PP 20/2021) Pasal 28 & Penjelasan jo. Pasal 59 Permen ATR/BPN 20/2021, bidang tanah yang diusulkan untuk ditetapkan sebagai Tanah Telantar TIDAK dapat dilakukan: (1) peralihan hak, (2) pemecahan, (3) penggabungan, (4) perpanjangan, (5) pembaruan, (6) pembebanan Hak Tanggungan, dan/atau (7) pengusahaan, penggunaan, dan/atau pemanfaatan tanah sampai diterbitkan Keputusan Menteri.',
    });
  }

  if (['s9', 's10', 's11'].includes(serviceId)) {
    addReq('Foto tanda batas/patok yang telah terpasang (geotagging/koordinat) sesuai Pasal 19A Permen 16/2021');
    addToggle('badanHukum', 'Subjek Badan Hukum / Developer (Site Plan Pemkot Bitung)');
    addToggle(
      'cond_beban_ht',
      'Objek dibebani Hak Tanggungan / beban terdaftar (Pasal 48–50 PP 24/1997)',
      'Wajib persetujuan tertulis pemegang HT / pihak berwenang sebelum pemecahan, pemisahan, atau penggabungan.'
    );
    if (dyn.cond_beban_ht) {
      addReq(
        'Surat Persetujuan Tertulis Pemegang Hak Tanggungan / pihak berwenang (Pasal 48 ayat (3), Pasal 49 ayat (3), & Pasal 50 ayat (3) PP 24/1997) (Otomatis dibuat di Surat Pendamping — [HT-104A])'
      );
    }
    addToggle(
      'perubahanPtp',
      'Disertai Perubahan Penggunaan Tanah / Rencana Kavling (Juknis PTP 2025)',
      'Pengukuran kembali memperhatikan batas minimal & maksimum tanah pertanian (Pasal 48(4) PP 24/1997 jo. UU 56/1960) dan kesesuaian RTRW/fungsi sosial (Pasal 42 ayat (4) Permen 16/2021).'
    );
    if (dyn.badanHukum) addReq('Site Plan yang disahkan Pemerintah Kota Bitung & Akta Badan Hukum');
    if (dyn.perubahanPtp) {
      addReq(
        'Pertimbangan Teknis Pertanahan (PTP) dalam rangka Penyelenggaraan Kebijakan Penggunaan dan Pemanfaatan Tanah'
      );
      addReq(
        'Sketsa Rencana Pemecahan Bidang Tanah berupa Rencana Tapak Kavling (Siteplan) dari pemohon (khusus Pemecahan Bidang)'
      );
    }
    alerts.push({
      level: 'info',
      title: 'Mitigasi Pengukuran, Sertipikat-el & Syarat Ukur Penggabungan (Perkaban 1/2010; Pasal 42 Permen 16/2021; Pasal 29 Permen 3/2023)',
      text: '1) Pemecahan mengganti sertipikat asal (Pasal 48); Pemisahan mengambil sebagian & menerbitkan Sertipikat-el sisa induk edisi baru (Pasal 49 & Pasal 29 Permen 3/2023); Penggabungan mensyaratkan sisa jangka waktu sama (Pasal 50). SLA 15 HK berlaku s.d. 5 bidang (>5 bidang waktu disesuaikan; perorangan >5 bidang hanya untuk pewarisan). 2) Khusus Penggabungan (s11): pengukuran kembali wajib apabila sertipikat belum dilampiri GS/SU atau terjadi perubahan tanda batas. 3) Bila hasil ukur lebih kecil dari luas sertipikat induk/siteplan, wajib Berita Acara Menerima Kekurangan Luas.',
    });
    alerts.push({
      level: 'warning',
      title: 'Larangan Mutlak (Pasal 42(3) Permen 16/2021; Pasal 21(2) Permen 9/2025; Pasal 28 PP 48/2025)',
      text: '1) Tanah Ulayat MHA DILARANG dipecah atas nama perorangan kecuali diperbolehkan peraturan. 2) Penerima pelimpahan kewenangan DILARANG memecah bidang untuk mengakali batas luas kewenangan penetapan hak (Pasal 21 ayat (2) Permen 9/2025). 3) Bidang usulan Tanah Telantar tidak dapat dipecah/digabung hingga terbit Keputusan Menteri (PP 48/2025).',
    });
  }

  if (['s12', 's14', 's17'].includes(serviceId)) {
    addToggle(
      'cond_mbr_lintas_sektor',
      'Pemohon MBR — Program Pendaftaran Tanah Lintas Sektor (SEB 13/SE-HR.01/VII/2026)',
      'Sporadik (atau PTSL bila lokasi ditetapkan PTSL). Sumber data: BSPS/Bedah Rumah, pembebasan BPHTB/PBG, pembiayaan bank, atau permohonan mandiri MBR.'
    );
    if (dyn.cond_mbr_lintas_sektor) {
      addReq(
        'Surat Keterangan MBR dari Kepala Desa / Lurah setempat: pekerja formal mengacu Permen PKP 5/2025 jo. Permen PKP 1/2026 (+ keterangan penghasilan); pekerja nonformal berdasarkan DTSEN (Inpres 4/2025) (Otomatis dibuat di Surat Pendamping — [MBR-13])'
      );
      alerts.push({
        level: 'info',
        title:
          'Percepatan Pendaftaran Tanah Lintas Sektor bagi MBR (SEB 13/SE-HR.01/VII/2026, PKP 01/SE/M/2026, BPS 2/2026)',
        text: 'Dilaksanakan secara sporadik (atau melalui PTSL jika lokasi ditetapkan PTSL) untuk penerima BSPS/Bedah Rumah, pembebasan BPHTB/retribusi PBG, pembiayaan perbankan program MBR, maupun pemohon mandiri MBR.',
      });
    }
  }
  if (serviceId === 's12') {
    alerts.push({
      level: 'warning',
      title: 'Peringatan Status Tahun 2026: Mekanisme Pengakuan Hak (Pasal 76A Permen 16/2021)',
      text: 'Sejak 5 tahun berlakunya PP 18/2021 (diundangkan 2 Februari 2021, berakhir 2 Februari 2026 — Pasal 96 PP 18/2021 & Pasal 97 surat keterangan desa/lurah/camat), alat bukti tertulis tanah bekas milik adat (Petuk Pajak Bumi/Landrente, Girik, Pipil, Kekitir, Verponding Indonesia, dsb.) tidak lagi berlaku sebagai alat pembuktian hak dan hanya berfungsi sebagai PETUNJUK. Pendaftaran wajib melalui mekanisme Pengakuan Hak dengan SPPFBT Lampiran III Permen 16/2021 (penguasaan fisik berturut-turut minimal 20 tahun, 2 saksi non-keluarga s.d. derajat ke-2) dan pengumuman DI 201B/201C selama 30 hari kalender.',
    });
  }

  if (['s12', 's13', 's45', 's71', 's74'].includes(serviceId)) {
    addToggle(
      'cond_sppfbt_mode_ptsl',
      serviceId === 's74'
        ? 'Mode SPPFBT PTSL Aktif (Butir 8–11 & 4 Kondisi Pengecualian Meterai — Juknis 3/2023 hal. 96–97)'
        : 'Gunakan Mode SPPFBT PTSL (Butir 8–11 & 4 Kondisi Pengecualian Meterai — Juknis 3/2023 hal. 96–97)'
    );
  }
  if (['s12', 's13'].includes(serviceId)) {
    addToggle(
      'cond_ptsl_formulir',
      'Lampirkan Formulir Pendaftaran PTSL [PTSL-01] (Juknis No. 3/Juknis-HK.02/III/2023 hal. 95)'
    );
    addToggle(
      'cond_sanggahan_ptsl',
      'Terdapat Sanggahan / Keberatan atas Pengumuman Data Fisik & Yuridis [PTSL-03] (Juknis 3/2023 hal. 103)'
    );
  }

  // --- KLASTER B1 (Kelompok 4 & 5: s14..s34, s73) ---
  const isPemberian = [
    's14', 's15', 's16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25', 's26', 's27', 's28', 's73',
  ].includes(serviceId);
  const isPerpanjangan = ['s29', 's30', 's31', 's32', 's33', 's34'].includes(serviceId);

  if (['s16', 's17'].includes(serviceId)) {
    addToggle(
      'cond_subjek_cv',
      'Subjek berupa Persekutuan Komanditer / CV (SE Menteri ATR/BPN No. 2/SE-HT.02.01/VI/2019)',
      'HGB dapat diberikan atas nama seluruh sekutu komplementer & komanditer atau sekutu yang ditunjuk bertindak untuk dan atas nama CV.'
    );
    if (dyn.cond_subjek_cv) {
      addReq(
        'Akta Pendirian/Perubahan Persekutuan Komanditer (CV) yang telah terdaftar pada SABH Kementerian Hukum beserta persetujuan seluruh sekutu (SE Menteri ATR/BPN No. 2/SE-HT.02.01/VI/2019)'
      );
    }
  }

  if (['s18', 's25'].includes(serviceId)) {
    addToggle(
      'badanHukum',
      'Pemohon adalah Badan Hukum (Wajib Akta Notariil SPPFBT Badan Hukum: Pasal 88 / 114 Permen 18/2021)'
    );
    if (dyn.badanHukum) {
      addReq(
        'SPPFBT dalam bentuk Akta Notariil bagi Pemohon Badan Hukum (bertanggung jawab secara perdata dan pidana; memuat klausul CSR bila terkait SDA, tidak menutup akses publik, & konservasi sempadan badan air)'
      );
    }
  }

  if (['s31', 's32'].includes(serviceId)) {
    addToggle(
      'cond_hgu_perorangan_g5',
      'Pemohon HGU adalah Orang Perseorangan (bukan Badan Hukum — batas 5–25 Ha, Pasal 11 Permen 5/2025)'
    );
  }
  if (['s19', 's20', 's31', 's32'].includes(serviceId)) {
    alerts.push({
      level: 'warning',
      title: 'Kebakaran Lahan & Kewajiban Kebun Masyarakat 20% (Permen 15/2016 Pasal 4–5; UU 10/2026 Pasal 48(1))',
      text: '1) Permen ATR/BPN 15/2016 Pasal 4–5: Permohonan pemberian/perpanjangan/pembaruan HGU DITUNDA apabila terdapat areal terbakar sampai ada kejelasan hukum; bila terbukti akibat kelalaian/kesengajaan pemohon, luas HGU dibatasi (jika terbakar ≤50%) atau dikenai kewajiban dana rehabilitasi Rp1.000.000.000/Ha sebelum diproses (jika terbakar >50%). 2) UU 10/2026 Pasal 48 ayat (1): Perusahaan perkebunan pemegang HGU wajib memfasilitasi pembangunan kebun masyarakat sekitar paling sedikit 20% dari luas HGU.',
    });
  }
  if (serviceId === 's20' || (['s31', 's32'].includes(serviceId) && !dyn.cond_hgu_perorangan_g5)) {
    addReq(
      'Surat Pernyataan Pemilik Manfaat (Beneficial Ownership) beserta Daftar Tanah & Perusahaan Terafiliasi (Pasal 64 ayat (1) huruf h & Pasal 73 ayat (1) huruf j Permen 18/2021 jo. Perpres 13/2018 & SE 6/SE-HM.01/IX/2019)'
    );
    addReq(
      'Akta Notariil Pernyataan Penguasaan Fisik Bidang Tanah (SPPFBT Badan Hukum) memuat klausul lengkap: kewajiban CSR, pemeliharaan HCV & sempadan badan air, penerapan pusat penanganan krisis pemadaman kebakaran dini (crisis center), dan kesediaan tidak mengusahakan lahan dengan cara membakar'
    );
    if (['s31', 's32'].includes(serviceId)) {
      addReq('Penilaian Kelas Kebun atau Klasifikasi Kegiatan Usaha Lainnya dari instansi teknis terkait (Pasal 73 ayat (1) huruf f)');
      addReq(
        'Bukti pelaksanaan kewajiban memfasilitasi pembangunan kebun masyarakat sekitar 20% (PKS kemitraan, daftar CPCL ditetapkan Bupati/Wali Kota, dan progres realisasi) bagi perusahaan perkebunan yang belum melaksanakannya saat pemberian hak (Pasal 73 & Pasal 82)'
      );
      addReq('Bukti pelaksanaan Tanggung Jawab Sosial dan Lingkungan / CSR (Pasal 73 ayat (1) huruf h)');
      addToggle('cond_hgu_ubah_komoditas', 'Terdapat Perubahan Komoditas Usaha (Pasal 73 ayat (1) huruf c angka 2)');
      if (dyn.cond_hgu_ubah_komoditas) {
        addReq('Surat Persetujuan Perubahan Komoditas dari instansi teknis terkait (Draft permohonan otomatis dibuat di Surat Pendamping — [HGU-KMD])');
      }
    }
    addToggle(
      'cond_hgu_plasma_20persen',
      'Varian Klausul 20%: Kewajiban Fasilitasi Kebun Masyarakat Sekitar (Plasma) Min. 20% & Kemitraan (SE 11/SE-HK.02.02/VIII/2020)'
    );
    if (dyn.cond_hgu_plasma_20persen) {
      addReq(
        'Surat Pernyataan Kewajiban Fasilitasi Pembangunan Kebun Masyarakat Sekitar (Plasma) min. 20% & Rencana/Perjanjian Kemitraan (SE Menteri ATR/BPN No. 11/SE-HK.02.02/VIII/2020) (Otomatis dibuat di Surat Pendamping — [HGU-165])'
      );
    }
  }

  if (['s17', 's24', 's29', 's30', 's33', 's34'].includes(serviceId)) {
    if (['s29', 's30', 's33', 's34'].includes(serviceId)) {
      addToggle('badanHukum', 'Pemohon adalah Badan Hukum (Wajib Akta Notariil SPPFBT Badan Hukum: Pasal 98 / 125)');
    }
    if (['s17', 's24'].includes(serviceId)) {
      addToggle(
        'cond_bo_afiliasi',
        'Lampirkan Pernyataan Pemilik Manfaat / Beneficial Ownership & Perusahaan Terafiliasi (SE 6/SE-HM.01/IX/2019)',
        'Direkomendasikan/diwajibkan bagi korporasi yang wajib melaporkan Beneficial Ownership sesuai Perpres 13/2018.'
      );
      if (dyn.cond_bo_afiliasi) {
        addReq(
          'Surat Pernyataan Pemilik Manfaat (Beneficial Ownership) beserta Daftar Tanah & Perusahaan Terafiliasi (SE Menteri ATR/BPN No. 6/SE-HM.01/IX/2019)'
        );
      }
    }
    addToggle(
      'cond_sarusun_slf',
      'Di atas tanah dibangun Satuan Rumah Susun / Sarusun (Pasal 96 & 102)',
      'Sesuai Pasal 96 Permen 18/2021, HGB Sarusun di atas Tanah Negara dapat mengajukan Perpanjangan sekaligus Pemberian; di atas HPL dapat Perpanjangan & Pembaruan sekaligus.'
    );
    addToggle('cond_bh_sda_csr', 'Badan Hukum bergerak di bidang / berkaitan dengan Sumber Daya Alam (SDA)');
    if (dyn.cond_sarusun_slf) addReq('Sertifikat Laik Fungsi (SLF) bangunan Satuan Rumah Susun');
    if (dyn.cond_bh_sda_csr) {
      addReq(
        'Bukti pelaksanaan CSR (untuk Perpanjangan/Pembaruan) atau klausul kesanggupan CSR dalam Akta Notariil SPPFBT (untuk Pemberian) (Otomatis dibuat di Surat Pendamping — [CSR-74])'
      );
    }
    if (['s17', 's24'].includes(serviceId) || dyn.badanHukum) {
      addReq(
        'SPPFBT dalam bentuk Akta Notariil bagi Pemohon Badan Hukum (bertanggung jawab secara perdata dan pidana; memuat pernyataan pemanfaatan bangunan efektif untuk HGB Pasal 98 / terlaksana seluruhnya untuk Hak Pakai Pasal 125)'
      );
    }
    if (['s29', 's30', 's33', 's34'].includes(serviceId)) {
      alerts.push({
        level: 'info',
        title: 'SOP Pemeriksaan Tanah oleh Petugas Konstatasi (Pasal 99, 126, 135–137 & 142–143 Permen 18/2021)',
        text: 'Perpanjangan/Pembaruan HGB & Hak Pakai dengan jangka waktu diperiksa oleh Petugas Konstatasi (2 orang anggota SK Kepala Kantah — Pasal 142(1)) dengan SLA maks. 14 HK sejak surat tugas (Pasal 136(1)a). Output: Risalah Pemeriksaan Tanah (Konstatering Rapport) yang ditandatangani Petugas Konstatasi & diketahui Kepala Kantah (Pasal 143(5)). Kebenaran formal diverifikasi petugas, kebenaran materiil dokumen menjadi tanggung jawab Pemohon (Pasal 135(4)–(5)). Bila kondisi fisik/batas berubah di lapangan, wajib pengukuran ulang dan/atau penataan batas (Pasal 99(2) & 126(2)).',
      });
    }
  }

  if (isPemberian || serviceId === 's66') {
    addToggle(
      'belumPbt',
      serviceId === 's66'
        ? 'Belum memiliki PBT / Sekaligus Pengukuran Baru (Default aktif untuk s66 / Permen 14/2024)'
        : 'Belum memiliki PBT / Sekaligus Pengukuran Baru'
    );
    if (['s19', 's20', 's26', 's27'].includes(serviceId)) {
      addToggle('luasBesar1000', 'Luas > 1.000 Ha (Lampiran VI Juknis 2021)');
    }
    if (dyn.belumPbt || serviceId === 's66') {
      addReq('Foto tanda batas/patok/tugu yang telah terpasang (geotagging/koordinat) sesuai Permen 16/2021');
    }
    if (dyn.luasBesar1000) {
      addReq('Daftar Koordinat Tugu Batas, Rekapitulasi Perolehan Lahan, & file .shp/.dwg');
    }
  }

  const isIknCandidate = /kalimantan\s*timur/i.test(loc.provinsi) || /penajam|kutai\s*kartanegara|nusantara|ikn/i.test(loc.kabKota);
  if (
    (['s18', 's25'].includes(serviceId) ||
      (['s17', 's24'].includes(serviceId) && dyn.cond_asal_hpl_hat) ||
      (['s29', 's30', 's33', 's34'].includes(serviceId) && dyn.cond_perpanjangan_diatas_hpl)) &&
    isIknCandidate
  ) {
    addToggle(
      'cond_hpl_otorita_ikn',
      'Objek berada di atas HPL Otorita Ibu Kota Nusantara / IKN (Pasal 7(1)b angka 3 & Pasal 8(1)c angka 3 Permen 9/2025)',
      'Pemberian/perpanjangan/pembaruan HGB atau Hak Pakai di atas HPL Otorita IKN dilimpahkan kepada Kepala Kanwil BPN Provinsi Kalimantan Timur.'
    );
  }

  if (isPemberian) {
    if (serviceId === 's15') {
      addReq(
        'SK Penunjukan Badan Hukum yang dapat memperoleh Hak Milik dari Menteri ATR/BPN berdasarkan rekomendasi Menteri Agama (badan keagamaan) atau Menteri Sosial (badan sosial) — Pasal 52 ayat (2) Permen 18/2021 jo. PP 38/1963'
      );
      addReq(
        'Surat Izin Memperoleh Hak Milik dari pejabat berwenang (hanya untuk tempat ibadah, gedung dakwah, panti asuhan/jompo/yatim piatu, atau faskes/pendidikan penunjang langsung — Pasal 52 ayat (3))'
      );
    }
    if (['s16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25', 's26', 's27'].includes(serviceId)) {
      addReq(
        'Dokumen Perencanaan Peruntukan, Penggunaan, dan Pemanfaatan Tanah (DP3T) memuat zona peruntukan, penggunaan, pemanfaatan, & jenis usaha (Pasal 23(3), 34, 88, 114–115 & Lamp. I.C Permen 18/2021)'
      );
    }
    if (['s16', 's17', 's21', 's24'].includes(serviceId)) {
      addToggle(
        'cond_hgb_hp_diatas_hm',
        'HGB / Hak Pakai diberikan di atas tanah Hak Milik (Pasal 88(3) & 114(3) Permen 18/2021)',
        'Langsung didaftarkan di Kantor Pertanahan tanpa pemeriksaan Panitia A.'
      );
      if (dyn.cond_hgb_hp_diatas_hm) {
        addReq('Akta Pemberian HGB / Hak Pakai di atas Hak Milik yang dibuat oleh PPAT');
      }
    }
    if (serviceId === 's23') {
      addReq(
        'Peraturan perundang-undangan mengenai pembentukan lembaga & Surat Pernyataan Penguasaan Fisik Aset oleh Penanggung Jawab Pengelola Aset bahwa tercatat dalam daftar inventaris kekayaan aset & Clean and Clear (SE 1855/15.1/IV/2016 jo. Pasal 115 Permen 18/2021)'
      );
      addToggle(
        'cond_s23_perwakilan_asing',
        'Pemohon adalah Perwakilan Negara Asing / Badan Internasional (Pasal 111(3) huruf d & Pasal 115)'
      );
      if (dyn.cond_s23_perwakilan_asing) {
        addReq('Rekomendasi dari Kementerian Luar Negeri / kementerian bidang fasilitas diplomatik + visa/paspor/izin tinggal');
      }
    }
    if (['s26', 's27'].includes(serviceId)) {
      addReq(
        'Surat Pernyataan Penguasaan Fisik Aset Instansi / BUMN / BUMD oleh Penanggung Jawab Pengelola Aset (tercatat dalam daftar inventaris kekayaan aset & bebas sengketa — SE 1855/15.1/IV/2016 jo. Pasal 34 Permen 18/2021)'
      );
      if (serviceId === 's27') {
        addReq(
          'Penyesuaian Anggaran Dasar dan Rumah Tangga (AD/ART) bagi BUMN/BUMD, atau persetujuan tertulis Menteri terkait bagi BHMN/BHMD (Pasal 31 Permen 18/2021)'
        );
      }
      addToggle('cond_hpl_kawasan_hutan', 'Objek berasal dari Kawasan Hutan Negara (Pasal 16 Permen 18/2021)');
      if (dyn.cond_hpl_kawasan_hutan) {
        addReq('SK Pelepasan Status Kawasan Hutan Negara dari Kementerian Kehutanan / instansi berwenang');
      }
    }
    if (['s14', 's15'].includes(serviceId)) {
      addToggle('cond_asal_hpl_hm', 'Tanah berasal dari bagian tanah Hak Pengelolaan / HPL (Pasal 45 ayat (3))');
      if (dyn.cond_asal_hpl_hm) {
        addReq(
          'Surat Pernyataan Pelepasan Sebagian Tanah Hak Pengelolaan dan Persetujuan Permohonan Hak Milik dari Pemegang HPL sesuai format Lampiran II.B Permen ATR/BPN 18/2021'
        );
        addReq('Perjanjian Pemanfaatan Tanah antara Pemegang HPL dan Pemohon (jika ada)');
      }
    }
    if (['s16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25'].includes(serviceId)) {
      addToggle('cond_asal_hpl_hat', 'Pemberian Hak di atas tanah Hak Pengelolaan / HPL');
      if (dyn.cond_asal_hpl_hat) {
        addReq(
          'Perjanjian Pemanfaatan Tanah (PPT) dengan Pemegang HPL yang memuat kewajiban CSR bila terkait SDA, tidak menutup akses publik & jalan air, konservasi sempadan badan air/HCV, serta (khusus HGU) crisis center kebakaran dini & larangan membakar'
        );
        addReq(
          'Surat Permohonan Persetujuan / Rekomendasi Pemegang HPL (termasuk Persetujuan Pemberian Hak Pakai Selama Dipergunakan atas bagian tanah HPL) (Otomatis dibuat di Surat Pendamping — [HPL-49])'
        );
      }
    }
    if (serviceId !== 's28') {
      addToggle('cond_perolehan_lebih_5_bidang', 'Perolehan tanah lebih dari 5 (lima) bidang (Pasal 18 ayat (1))');
      if (dyn.cond_perolehan_lebih_5_bidang) {
        addReq('Daftar dan Peta Perolehan Tanah sesuai format Lampiran I.A Permen ATR/BPN 18/2021 (Otomatis dibuat di Surat Pendamping — [DPT-IA])');
      }
    }
    if (!['s14', 's15', 's28'].includes(serviceId)) {
      addToggle('cond_tanah_reklamasi', 'Objek berupa Tanah Hasil Reklamasi (Pasal 189 Permen 18/2021)');
      if (dyn.cond_tanah_reklamasi) {
        addReq(
          'Izin Reklamasi / Perizinan Berusaha untuk pelaksanaan reklamasi dari Pemerintah Pusat atau Pemerintah Daerah sesuai kewenangan (reklamasi tanpa izin wajib penelitian teknis & tata ruang terlebih dahulu — Pasal 192 Permen 18/2021)'
        );
      }
    }
    if (serviceId !== 's28') {
      addToggle(
        'cond_pulau_kecil_pesisir',
        'Objek berada di Wilayah Pesisir / Pulau Kecil (mis. Pulau Lembeh — Permen ATR/BPN 17/2016)',
        'Pasal 9 Permen 17/2016: Penguasaan HAT di pulau kecil (≤2.000 km²) maks. 70% luas pulau & min. 30% dikuasai langsung Negara untuk kawasan lindung/publik.'
      );
      addToggle(
        'cond_wilayah_perairan',
        'Objek berada di Wilayah Perairan — Kegiatan Usaha (Pasal 197 Permen 18/2021 — relevan Pesisir/Lembeh Bitung)',
        'Pemberian HPL/HAT untuk kegiatan usaha di Wilayah Perairan wajib melampirkan Persetujuan KKPRL atau Konfirmasi KKPRL dari Kementerian Kelautan dan Perikanan.'
      );
      if (!['s14', 's15'].includes(serviceId)) {
        addToggle(
          'cond_perairan_permukiman_20th',
          'Objek permukiman di Wilayah Perairan dikuasai turun-temurun ≥20 tahun (Pasal 198 ayat (2) Permen 18/2021 jo. SE HT.03/757/VI/2022)',
          'Hanya dapat diberikan HGB atau Hak Pakai (dilarang diubah menjadi Hak Milik dan dilarang dialihkan ke luar komunitas — SE Menteri ATR/BPN No. HT.03/757/VI/2022).'
        );
      }
      if (dyn.cond_pulau_kecil_pesisir) {
        addReq(
          'Keterangan kesesuaian RTRW / Rencana Zonasi Wilayah Pesisir & Pulau-Pulau Kecil (RZWP3K) serta bukti tidak melampaui batas penguasaan 70% pulau kecil (minimal 30% kawasan lindung/area publik dikuasai Negara — Pasal 9 Permen ATR/BPN 17/2016) (Otomatis dibuat di Surat Pendamping — [PKS-17])'
        );
      }
      if (dyn.cond_wilayah_perairan) {
        addReq(
          'Persetujuan Kesesuaian Kegiatan Pemanfaatan Ruang Laut (KKPRL) atau Konfirmasi KKPRL dari Kementerian Kelautan dan Perikanan (Pasal 197 Permen ATR/BPN 18/2021)'
        );
      }
      if (!['s14', 's15'].includes(serviceId) && dyn.cond_perairan_permukiman_20th) {
        addReq(
          'Surat Pernyataan telah tinggal dan menetap di Wilayah Perairan secara turun-temurun selama 20 (dua puluh) tahun atau lebih berturut-turut (Otomatis dibuat — Pasal 198 ayat (2) Permen 18/2021 jo. SE HT.03/757/VI/2022)'
        );
        alerts.push({
          level: 'warning',
          title: 'Pembatasan Permukiman di Atas Air (SE Menteri ATR/BPN No. HT.03/757/VI/2022)',
          text: 'Masyarakat tradisional/komunitas yang bermukim di wilayah perairan hanya dapat diberikan HGB atau Hak Pakai (TIDAK dapat diberikan atau ditingkatkan menjadi Hak Milik), tidak mengganggu fungsi perairan/alur pelayaran, serta dilarang dialihkan kepada pihak di luar komunitasnya.',
        });
      }
      if (
        dyn.cond_pulau_kecil_pesisir ||
        dyn.cond_wilayah_perairan ||
        (!['s14', 's15'].includes(serviceId) && dyn.cond_perairan_permukiman_20th)
      ) {
        alerts.push({
          level: 'warning',
          title: 'Larangan Pesisir, Pulau Kecil & KKPRL (Permen 17/2016, Permen 18/2021, Permen KP 28/2021, Kepdirjen PRL 50/2023)',
          text: '1) Permen 17/2016 Pasal 8–9: Dilarang HAT atas bangunan luar batas laut provinsi, instalasi migas/tambang/panas bumi, kabel/pipa bawah laut, & bangunan terapung; pulau kecil (≤2.000 km², termasuk Pulau Lembeh) penguasaan HAT maks. 70% & min. 30% dikuasai Negara. 2) Permen 18/2021 Pasal 194–196: Tanah 1 pulau utuh atau berbatasan pantai tidak dapat diberikan kepada 1 orang/1 badan hukum; pulau ≤100 km² (PMA belum ada RTR) wajib rekomendasi instansi kelautan/perikanan; pulau ≤10.000 m²/terluar tanpa penguasaan diberikan ke Pemerintah Pusat. 3) Permen KP 28/2021 Pasal 115: KKPRL tidak dapat diberikan di zona inti konservasi laut; di luar zona inti dilarang tambang terbuka, dumping, & reklamasi (kecuali PSN/pengelolaan konservasi). 4) Kepdirjen PRL 50/2023: KKPRL berlaku 2 tahun apabila perizinan berusaha/nonberusaha belum diterbitkan.',
        });
      }
    }
    if (serviceId === 's17') {
      addToggle(
        'cond_hgb_bh_mbr',
        'Pembangunan Rumah bagi Masyarakat Berpenghasilan Rendah / MBR (Kewenangan Kepala Kantah tanpa batas luas — Pasal 12 ayat (1) huruf c Permen 9/2025)'
      );
      if (dyn.cond_hgb_bh_mbr) {
        addReq(
          'Surat Pernyataan Peruntukan Pembangunan Rumah bagi MBR oleh Badan Hukum / Pengembang (PP 64/2016 jo. Pasal 12 ayat (1) huruf c Permen 9/2025) (Otomatis dibuat di Surat Pendamping — [MBR-BH])'
        );
      }
    }
    if (serviceId === 's28') {
      outputBadge = 'Produk Akhir: Sertipikat-el';
      addToggle(
        'cond_tora_wakaf_nazhir_sementara',
        'Objek TORA berupa rumah ibadah / fasos untuk tanah wakaf yang belum ada Nazhir ditetapkan (Lampiran 10 Juklak Redistribusi 2025/2026)'
      );
      addToggle(
        'cond_tora_bphtb_terutang',
        'Penerima hak Redistribusi belum mampu melunasi BPHTB — Lampirkan Surat Pernyataan BPHTB Terutang (Juklak Redistribusi 2025/2026)',
        'Sertipikat-el tetap dapat diterbitkan dengan mengunggah Surat Pernyataan BPHTB Terutang, dan larangan pengalihan dicatat pada kolom Batasan Buku Tanah & Sertipikat.'
      );
      addToggle(
        'cond_tora_hpl_bbt',
        'TORA dilaksanakan di atas HPL Badan Bank Tanah (Lampiran 3 Juklak Penetapan TORA 2026)',
        'Surat Pernyataan Persetujuan calon subjek Reforma Agraria (Lampiran 3) WAJIB dibuat secara INDIVIDUAL per bidang tanah (dilarang kolektif).'
      );
      addToggle(
        'cond_tora_sempadan_rrr',
        'Objek TORA berada pada Kawasan Lindung Sempadan (Pantai / Sungai / Danau-Waduk — Juklak Redistribusi 2026)',
        'Diberikan Hak Pakai Perorangan Berjangka Waktu dengan pembatasan & kewajiban RRR (Right, Restriction, and Responsibility); hak dapat dibatalkan bila RRR dilanggar.'
      );
      if (dyn.cond_tora_wakaf_nazhir_sementara) {
        addReq('Surat Penunjukan dan Pernyataan Nazhir Sementara Tanah Wakaf TORA (Otomatis dibuat — Lampiran 10 Juklak Redistribusi)');
      }
      if (dyn.cond_tora_bphtb_terutang) {
        addReq('Surat Pernyataan BPHTB Terutang oleh Penerima Hak Redistribusi Tanah (Otomatis dibuat — Juklak Redistribusi Tanah TA 2025/2026)');
      }
      if (dyn.cond_tora_hpl_bbt) {
        addReq(
          'Surat Pernyataan Persetujuan Calon Subjek Reforma Agraria di atas HPL Badan Bank Tanah (Lampiran 3 Juklak Penetapan TORA 2026 — INDIVIDUAL per bidang, dilarang kolektif)'
        );
        addReq('Perjanjian Pemanfaatan Tanah antara Badan Bank Tanah dan Subjek Reforma Agraria');
      }
      if (dyn.cond_tora_sempadan_rrr) {
        addReq(
          'Surat Pernyataan Kesediaan mematuhi ketentuan RRR (Right, Restriction, and Responsibility) kawasan lindung sempadan — diberikan Hak Pakai Perorangan Berjangka Waktu (Otomatis dibuat di Surat Pendamping — [TORA-RRR])'
        );
      }
      alerts.push({
        level: 'warning',
        title: 'Ketentuan Redistribusi Tanah 2026 (UU 10/2026 Pasal 27, 36(4) & 45; Surat Menteri B/LR.03.01/48/I/2026 & Juklak 2026)',
        text: '1) UU 10/2026 Pasal 27: Subjek Reforma Agraria WAJIB mengusahakan/memanfaatkan tanah secara aktif paling lambat 2 (dua) tahun sejak ditetapkan; apabila ditelantarkan diberi peringatan tertulis 1 tahun dan dicabut haknya untuk dikembalikan sebagai Objek Reforma Agraria. 2) Pasal 36 ayat (4) & Pasal 45: Dilarang dialihkan sepanjang mengakibatkan konsentrasi penguasaan/pemilikan tanah. 3) Juklak 2026: SK, Buku Tanah, & Sertipikat-el wajib mencantumkan larangan pengalihan < 10 (sepuluh) tahun (dikecualikan fasum/fasos termasuk tanah wakaf atas nama Nazhir) serta kewajiban memelihara kesuburan tanah.',
      });
      alerts.push({
        level: 'info',
        title: 'Tarif Pendaftaran Pemberian Hak Bekas Tanah Terlantar (PP 128/2015 Pasal 20 ayat (1))',
        text: '1) Perorangan melalui Reforma Agraria: Rp0,00. 2) Instansi Pemerintah (tugas/fungsi non-profit): Rp0,00. 3) Yayasan bidang pendidikan & kesehatan: 25% dari nilai tanah. 4) BUMN / BHMN / BUMD: 75% dari nilai tanah. 5) Badan Hukum Swasta: 100% dari nilai tanah.',
      });
    }

    const luasM2G4 = parseLuasToM2(form.luas);
    const isTani = /tani|kebun|sawah|ladang/i.test(String(form.penggunaan || ''));
    const isJawaBali = loc.region === 'jawa_bali';
    const isBatam = /batam/i.test(loc.kabKota);
    const isAboveHplG4 = serviceId === 's18' || serviceId === 's25' || Boolean(dyn.cond_asal_hpl_hat);
    let kewenanganNote =
      'Permen ATR/BPN 2/2025, 5/2025, & 9/2025 (mencabut Permen 16/2022): ';
    if (serviceId === 's14') {
      if (!isTani && luasM2G4 > 15000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = luasM2G4 > 25000 ? '97 Hari Kerja (Wajib beralih ke HGB/HP)' : '57 Hari Kerja (Wajib beralih ke HGB/HP)';
        alerts.push({
          level: 'danger',
          title: 'BATAS MAKSIMUM HM NONPERTANIAN TERLAMPAUI (Pasal 5 ayat (3) Permen ATR/BPN 2/2025)',
          text: `Tanah nonpertanian perorangan dengan luas >15.000 m² (terbaca: ${luasM2G4.toLocaleString('id-ID')} m²) TIDAK dapat diberikan Hak Milik, melainkan diberikan dengan Hak Guna Bangunan (HGB — layanan s16/s17) atau Hak Pakai (layanan s21/s24) sesuai Pasal 5 ayat (3) Permen ATR/BPN Nomor 2 Tahun 2025.`,
        });
        kewenanganNote +=
          'PERHATIAN Pasal 5 ayat (3) Permen 2/2025: Tanah nonpertanian >15.000 m² tidak dapat diberikan Hak Milik perorangan, melainkan diberikan dengan Hak Guna Bangunan (HGB) atau Hak Pakai!';
      } else if (isTani && luasM2G4 > 200000) {
        tujuanSurat = 'Kepala Kantor Pertanahan Kota Bitung';
        effectiveSla = '57 Hari Kerja (Wajib beralih ke HGU)';
        alerts.push({
          level: 'warning',
          title: 'MELEBIHI BATAS MAKSIMUM TANAH PERTANIAN PERORANGAN (Pasal 5 ayat (2) Permen ATR/BPN 2/2025)',
          text: `Luas tanah pertanian ${luasM2G4.toLocaleString('id-ID')} m² melampaui batas maksimum kepemilikan tanah pertanian perorangan (UU 56/Prp/1960 maks. 20 Ha). Sesuai Pasal 5 ayat (2) Permen ATR/BPN 2/2025, kelebihan/bidang tersebut diberikan dengan Hak Guna Usaha (HGU — layanan s19/s20).`,
        });
        kewenanganNote +=
          'PERHATIAN Pasal 5 ayat (2) Permen 2/2025: Tanah pertanian melebihi batas maksimum kepemilikan perorangan diberikan dengan Hak Guna Usaha (HGU)!';
      } else if ((!isTani && luasM2G4 > 5000) || (isTani && luasM2G4 > 50000)) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = luasM2G4 > 25000 ? '97 Hari Kerja (>25.000 m² — Lamp. II Perkaban 1/2010)' : '57 Hari Kerja (Kewenangan Kanwil — Lamp. II Perkaban 1/2010)';
        kewenanganNote +=
          'HM Perorangan non-pertanian >5.000–15.000 m² atau pertanian >50.000 m² (s.d. batas maksimum) menjadi kewenangan Kepala Kanwil BPN (Pasal 5 Permen 5/2025).';
      } else {
        effectiveSla = luasM2G4 > 25000 ? '97 Hari Kerja (>25.000 m² — Lamp. II Perkaban 1/2010)' : '38 Hari Kerja';
        kewenanganNote +=
          'HM Perorangan pertanian ≤50.000 m² atau non-pertanian ≤5.000 m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 10 Permen 5/2025).';
      }
    } else if (serviceId === 's15') {
      if (luasM2G4 > 50000) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja (>50.000 m² Kewenangan Menteri — Lamp. II Perkaban 1/2010)';
        kewenanganNote +=
          'HM Badan Hukum Keagamaan/Sosial (PP 38/1963) luas >50.000 m² ditetapkan oleh Menteri ATR/BPN (Pasal 5 ayat (1) huruf c Permen ATR/BPN 2/2025 jo. Permen 5/2025).';
      } else {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '38 Hari Kerja (≤50.000 m² Kewenangan Kepala Kanwil)';
        kewenanganNote +=
          'HM Badan Hukum Keagamaan/Sosial (PP 38/1963) luas ≤50.000 m² ditetapkan oleh Kepala Kanwil BPN (Pasal 5 ayat (1) huruf c Permen ATR/BPN 2/2025 jo. Pasal 5 ayat (1) huruf c Permen 5/2025); izin perolehan HM oleh Kepala Kantah (Pasal 10 ayat (2)).';
      }
    } else if (serviceId === 's16') {
      if (luasM2G4 > 20000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara / Dirjen PHPT melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja';
        kewenanganNote +=
          'PERHATIAN Pasal 7 ayat (2) Permen 9/2025: Pemberian HGB Perorangan >20.000 m² WAJIB berbentuk Badan Hukum dan dilengkapi Perizinan Berusaha!';
      } else if (luasM2G4 > 10000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja (Kewenangan Kanwil)';
        kewenanganNote +=
          'HGB Perorangan di atas TN/HPL >10.000–20.000 m² menjadi kewenangan Kepala Kanwil BPN (Pasal 7 ayat (1) huruf a Permen 9/2025).';
      } else {
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'HGB Perorangan di atas TN/HPL ≤10.000 m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 12 ayat (1) huruf a Permen 9/2025).';
      }
    } else if (serviceId === 's17' || serviceId === 's18' || serviceId === 's73') {
      if (serviceId === 's73') {
        alerts.push({
          level: 'info',
          title: 'Pencatatan HGB Persekutuan Komanditer / CV (SE Menteri ATR/BPN No. 2/SE-HT.02.01/VI/2019)',
          text: 'Pencatatan pemegang HGB untuk CV dilakukan atas nama seluruh pesero komplementer (pengurus) atau pesero yang ditunjuk bertindak untuk dan atas nama CV sesuai akta pendirian yang telah didaftarkan di Sistem Administrasi Badan Usaha (SABU) Kementerian Hukum (eks Kemenkumham).',
        });
      }
      if (serviceId === 's17' && dyn.cond_hgb_bh_mbr) {
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'HGB Badan Hukum untuk pembangunan rumah MBR menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung tanpa batas luas (Pasal 12 ayat (1) huruf c Permen 9/2025).';
      } else if (isAboveHplG4 && dyn.cond_hpl_otorita_ikn) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'HGB di atas HPL Otorita Ibu Kota Nusantara (IKN) merupakan kewenangan Kepala Kanwil BPN Provinsi Kalimantan Timur (Pasal 7 ayat (1) huruf b angka 3 Permen 9/2025).';
      } else if (isAboveHplG4 && isBatam) {
        if (luasM2G4 > 2000000) {
          tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          effectiveSla = '97 Hari Kerja';
          kewenanganNote +=
            'HGB di atas HPL di wilayah Kota Batam dengan luas >2.000.000 m² (200 Ha) merupakan kewenangan Menteri ATR/BPN (Permen 9/2025).';
        } else if (luasM2G4 > 1000000) {
          tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          effectiveSla = '57 Hari Kerja';
          kewenanganNote +=
            'HGB di atas HPL di wilayah Kota Batam luas >1.000.000–2.000.000 m² (100–200 Ha) merupakan kewenangan Kepala Kanwil BPN Provinsi Kepulauan Riau (Pasal 7 ayat (1) huruf b angka 2 Permen 9/2025).';
        } else {
          effectiveSla = '38 Hari Kerja (5 HK pendaftaran SK di atas HPL)';
          kewenanganNote +=
            'Kekhususan Kota Batam: HGB di atas HPL di wilayah Kota Batam s.d. 1.000.000 m² (100 Ha) merupakan kewenangan Kepala Kantor Pertanahan Kota Batam (Pasal 12 ayat (1) huruf d Permen 9/2025).';
        }
      } else if (luasM2G4 > 1000000) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja';
        kewenanganNote +=
          'HGB Badan Hukum di atas Tanah Negara/HPL >1.000.000 m² menjadi kewenangan Menteri ATR/BPN (Permen 9/2025).';
      } else if (luasM2G4 > 250000) {
        tujuanSurat =
          'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>Kementerian ATR/BPN di Jakarta<br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja';
        kewenanganNote +=
          'HGB Badan Hukum di atas TN/HPL >250.000–1.000.000 m² menjadi kewenangan Dirjen PHPT (Pasal 4B Permen 9/2025).';
      } else if (luasM2G4 > 30000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja';
        kewenanganNote +=
          'HGB Badan Hukum di atas TN/HPL >30.000–250.000 m² menjadi kewenangan Kepala Kanwil BPN (Pasal 7 ayat (1) huruf b Permen 9/2025).';
      } else {
        effectiveSla = serviceId === 's18' ? '38 Hari Kerja (5 HK pendaftaran SK di atas HPL)' : '38 Hari Kerja';
        kewenanganNote +=
          'HGB Badan Hukum di atas TN/HPL ≤30.000 m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 12 ayat (1) huruf b Permen 9/2025).';
      }
    } else if (serviceId === 's19') {
      if (luasM2G4 > 250000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kewenanganNote +=
          'PERHATIAN Pasal 11 ayat (2) Permen ATR/BPN 5/2025: HGU orang perseorangan >250.000 m² (25 Ha) WAJIB berbentuk Badan Hukum dan dilengkapi Perizinan Berusaha!';
      } else if (luasM2G4 > 0 && luasM2G4 < 50000) {
        kewenanganNote +=
          'PERHATIAN Pasal 11 ayat (1) Permen ATR/BPN 5/2025: HGU perorangan berlaku untuk luas 50.000 m² (5 Ha) s.d. 250.000 m² (25 Ha). Untuk luas di bawah 5 Ha, pertimbangkan Hak Milik atau Hak Pakai.';
      } else {
        kewenanganNote +=
          'HGU orang perseorangan luas 50.000–250.000 m² (5–25 Ha) menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 11 ayat (1) Permen 5/2025).';
      }
    } else if (serviceId === 's20') {
      const hguKanwilCap = isJawaBali ? 2_500_000 : 5_000_000;
      const hguDirjenCap = isJawaBali ? 5_000_000 : 10_000_000;
      const hguWilayahStr = isJawaBali ? 'Jawa dan Bali' : 'Luar Jawa dan Bali';
      if (luasM2G4 > hguDirjenCap) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja (Kewenangan Menteri)';
        kewenanganNote += `HGU Badan Hukum (${hguWilayahStr}) >${(hguDirjenCap / 10000).toLocaleString('id-ID')} Ha (${hguDirjenCap.toLocaleString('id-ID')} m²) menjadi kewenangan Menteri ATR/BPN (Permen 9/2025).`;
      } else if (luasM2G4 > hguKanwilCap) {
        tujuanSurat =
          'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>Kementerian ATR/BPN di Jakarta<br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja (Kewenangan Dirjen PHPT)';
        kewenanganNote += `HGU Badan Hukum (${hguWilayahStr}) >${(hguKanwilCap / 10000).toLocaleString('id-ID')}–${(hguDirjenCap / 10000).toLocaleString('id-ID')} Ha menjadi kewenangan Dirjen PHPT (Pasal 4A huruf ${isJawaBali ? 'a' : 'b'} Permen 9/2025).`;
      } else {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja (Kewenangan Kanwil — Lamp. II Perkaban 1/2010)';
        kewenanganNote += `HGU Badan Hukum (${hguWilayahStr}) ≤${(hguKanwilCap / 10000).toLocaleString('id-ID')} Ha (${hguKanwilCap.toLocaleString('id-ID')} m²) menjadi kewenangan Kepala Kanwil BPN (Pasal 6 huruf ${isJawaBali ? 'a' : 'b'} Permen 9/2025).`;
      }
    } else if (serviceId === 's26' || serviceId === 's27') {
      tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
      kewenanganNote +=
        'Penetapan Hak Pengelolaan (HPL) merupakan kewenangan Menteri ATR/BPN (diajukan melalui Kantah Kota Bitung).';
    } else if (['s21', 's22'].includes(serviceId)) {
      if ((!isTani && luasM2G4 > 20000) || (isTani && luasM2G4 > 250000)) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara / Dirjen PHPT melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja';
        kewenanganNote +=
          'PERHATIAN Pasal 8 ayat (2) Permen 9/2025: Pemberian Hak Pakai Perorangan non-pertanian >20.000 m² atau pertanian >250.000 m² WAJIB berbentuk Badan Hukum dan dilengkapi Perizinan Berusaha!';
      } else if ((!isTani && luasM2G4 > 10000) || (isTani && luasM2G4 > 50000)) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja (Kewenangan Kanwil)';
        kewenanganNote +=
          'HP Perorangan non-pertanian >10.000–20.000 m² atau pertanian >50.000–250.000 m² menjadi kewenangan Kepala Kanwil BPN (Pasal 8 ayat (1) huruf a-b Permen 9/2025).';
      } else {
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'HP Perorangan non-pertanian ≤10.000 m² atau pertanian ≤50.000 m² menjadi kewenangan Kepala Kantah Kota Bitung (Pasal 13 ayat (1) huruf a-b Permen 9/2025).';
      }
    } else if (serviceId === 's24' || serviceId === 's25') {
      if (isAboveHplG4 && dyn.cond_hpl_otorita_ikn) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'Hak Pakai di atas HPL Otorita Ibu Kota Nusantara (IKN) merupakan kewenangan Kepala Kanwil BPN Provinsi Kalimantan Timur (Pasal 8 ayat (1) huruf c angka 3 Permen 9/2025).';
      } else if (isAboveHplG4 && isBatam) {
        if (luasM2G4 > 2000000) {
          tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          effectiveSla = '97 Hari Kerja';
          kewenanganNote +=
            'Hak Pakai di atas HPL di wilayah Kota Batam luas >2.000.000 m² (200 Ha) menjadi kewenangan Menteri ATR/BPN.';
        } else if (luasM2G4 > 1000000) {
          tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          effectiveSla = '57 Hari Kerja';
          kewenanganNote +=
            'Hak Pakai di atas HPL di wilayah Kota Batam luas >1.000.000–2.000.000 m² (100–200 Ha) menjadi kewenangan Kepala Kanwil BPN Provinsi Kepulauan Riau (Pasal 8 ayat (1) huruf c angka 2 Permen 9/2025).';
        } else {
          effectiveSla = '38 Hari Kerja';
          kewenanganNote +=
            'Kekhususan Kota Batam: Hak Pakai di atas HPL di wilayah Kota Batam s.d. 1.000.000 m² (100 Ha) merupakan kewenangan Kepala Kantor Pertanahan Kota Batam (Pasal 13 ayat (1) huruf e Permen 9/2025).';
        }
      } else if (luasM2G4 > 1000000) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja';
        kewenanganNote +=
          'Hak Pakai Badan Hukum di atas TN/HPL >1.000.000 m² menjadi kewenangan Menteri ATR/BPN (Permen 9/2025).';
      } else if (luasM2G4 > 250000) {
        tujuanSurat =
          'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>Kementerian ATR/BPN di Jakarta<br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '97 Hari Kerja';
        kewenanganNote +=
          'Hak Pakai Badan Hukum di atas TN/HPL >250.000–1.000.000 m² menjadi kewenangan Dirjen PHPT (Pasal 4C Permen 9/2025).';
      } else if (luasM2G4 > 30000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        effectiveSla = '57 Hari Kerja';
        kewenanganNote +=
          'Hak Pakai Badan Hukum di atas TN/HPL >30.000–250.000 m² menjadi kewenangan Kepala Kanwil BPN (Pasal 8 ayat (1) huruf c Permen 9/2025).';
      } else {
        effectiveSla = '38 Hari Kerja';
        kewenanganNote +=
          'Hak Pakai Badan Hukum di atas TN/HPL ≤30.000 m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 13 ayat (1) huruf c Permen 9/2025).';
      }
    } else if (serviceId === 's23') {
      kewenanganNote +=
        'Hak Pakai selama dipergunakan bagi Instansi Pemerintah/Pemda/Desa/Perwakilan Asing menjadi kewenangan Kepala Kantah Kota Bitung (Pasal 13 ayat (1) huruf d Permen 9/2025).';
    } else {
      kewenanganNote +=
        'Penetapan objek redistribusi oleh Kepala Kanwil (Pasal 9); pemberian HM hasil redistribusi oleh Kepala Kantah (Pasal 10 ayat (1) huruf c Permen 5/2025).';
    }
    kewenanganNote +=
      ' Larangan Pasal 21 ayat (2) Permen 9/2025: dilarang memecah bidang tanah untuk mengakali batas kewenangan.';
    alerts.push({
      level: 'info',
      title: 'Kewenangan Penetapan Hak (Permen ATR/BPN 2/2025, 5/2025, & 9/2025)',
      text: kewenanganNote,
    });
    alerts.push({
      level: 'info',
      title: 'Batas & Perpanjangan Pendaftaran SK (Pasal 201 ayat (1)–(3) Permen 18/2021)',
      text: 'Keputusan Pemberian Hak wajib didaftarkan paling lama 6 (enam) bulan sejak tanggal keputusan (atau 3 bulan sesuai diktum SK HGB Lampiran). Bila terkendala keadaan tertentu, pemegang hak dapat mengajukan perpanjangan pendaftaran SK 1 (satu) kali paling lama 6 bulan SEBELUM jangka waktu berakhir.',
    });
    if (['s14', 's15', 's16', 's17', 's18'].includes(serviceId)) {
      addReq(
        'Ketentuan Teknis Penetapan Hak: seluruh fotokopi persyaratan wajib dilegalisir pejabat penerbit/pejabat umum, dilengkapi PTP/CSR bila dipersyaratkan (SE 5/SE/VI/2014), serta tidak melanggar pembatasan kawasan lindung (SE 4/SE-100.PG.01.01/II/2022)'
      );
      alerts.push({
        level: 'info',
        title: 'Ketentuan Teknis Penetapan Hak & Kawasan Lindung (SE 5/SE/VI/2014 & SE 4/SE-100.PG.01.01/II/2022)',
        text: 'Pastikan seluruh fotokopi dokumen persyaratan dilegalisir pejabat berwenang, kelengkapan PTP dan CSR (untuk badan hukum SDA) terpenuhi (SE 5/2014), serta objek tanah tidak melanggar pembatasan penatagunaan tanah pada kawasan lindung (SE 4/2022).',
      });
    }
  }

  if (isPerpanjangan) {
    if (['s29', 's30'].includes(serviceId)) {
      alerts.push({
        level: 'info',
        title: 'Syarat Pendaftaran Perpanjangan/Pembaruan Sarusun (Permen 18/2021 Pasal 105)',
        text: 'Untuk Perpanjangan dan/atau Pembaruan HGB yang dibangun Satuan Rumah Susun, keputusan didaftarkan kembali setelah melampirkan Sertifikat Laik Fungsi (SLF).',
      });
    }
    addToggle('cond_perpanjangan_diatas_hpl', 'Perpanjangan / Pembaruan Hak di atas tanah Hak Pengelolaan / HPL');
    addToggle('cond_perpanjangan_ht_atau_luas', 'Hak dibebani Hak Tanggungan dan/atau terjadi Perubahan Luas Tanah');
    if (dyn.cond_perpanjangan_diatas_hpl) {
      addReq(
        'Surat Rekomendasi Perpanjangan atau Pembaruan Hak dari Pemegang HPL (untuk Hak Pakai wajib memuat keterangan bahwa pemanfaatan tanah dan/atau bangunan telah terlaksana seluruhnya: Pasal 125 ayat (2) huruf c) (Otomatis dibuat di Surat Pendamping — [HPL-49])'
      );
    }
    if (dyn.cond_perpanjangan_ht_atau_luas) {
      addReq(
        'Surat Persetujuan Tertulis dari Pemegang Hak Tanggungan (Kreditur) agar HT tetap dipertahankan/melekat pada hak yang diperpanjang atau diperbarui (Otomatis dibuat di Surat Pendamping — [HT-104A])'
      );
      addReq('Peta Bidang Tanah (PBT) baru apabila dilakukan pengukuran ulang akibat perubahan luas/tata batas');
    }
    addToggle(
      'cond_akhir_1_siklus',
      'Hak akan/telah berakhir 1 (satu) siklus — Rekomendasi Penetapan Hak Kembali (Pasal 80/108/132 Permen 18/2021 jo. Juknis 1/2026)',
      'Dalam tenggang waktu 5 tahun sebelum 1 siklus berakhir, Kepala Kantah melaksanakan tahapan Inventarisasi, Identifikasi & Penelitian Lapang, Pengolahan Data/Evaluasi, Ekspose, dan Penyusunan Rekomendasi berdasarkan Juknis No. 1/Juknis-HK.02.01/VIII/2026 (27 Agustus 2026, mencabut Juknis No. 5/JUKNIS-700.TL.02.01/II/2022). Sesuai Pasal 4 ayat (2) Permen 9/2025, rekomendasi diberikan oleh Menteri (bila penetapan hak kembali kewenangan Menteri atau Kepala Kanwil) atau Kepala Kanwil (bila penetapan hak kembali kewenangan Kepala Kantah).'
    );
    if (dyn.cond_akhir_1_siklus) {
      addReq(
        'Hasil Penelitian Penggunaan, Pemanfaatan, dan Pemilikan Tanah oleh Kepala Kantah & Rekomendasi Penetapan Hak Atas Tanah Kembali (Juknis No. 1/Juknis-HK.02.01/VIII/2026 & Pasal 4 ayat (2) Permen 9/2025)'
      );
    }
    addReq('Surat Keterangan Pendaftaran Tanah (SKPT) / Layanan Informasi Pertanahan & bukti perpajakan terkait tanah (bila ada)');

    const luasM2G5 = parseLuasToM2(form.luas);
    const isTaniG5 = /tani|kebun|sawah|ladang/i.test(String(form.penggunaan || ''));
    const isJawaBaliG5 = loc.region === 'jawa_bali';
    const isBatamG5 = /batam/i.test(loc.kabKota);
    let kwG5 = 'Kewenangan Perpanjangan/Pembaruan (Pasal 22(1)b Permen 9/2025): ';
    if (['s31', 's32'].includes(serviceId)) {
      if (dyn.cond_hgu_perorangan_g5) {
        if (luasM2G5 > 250000) {
          tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          kwG5 += 'PERHATIAN Pasal 11 ayat (2) Permen 5/2025: HGU Perorangan >25 Ha wajib berbentuk Badan Hukum & Perizinan Berusaha.';
        } else {
          kwG5 += 'HGU Perorangan 5–25 Ha menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 11 ayat (1) Permen 5/2025).';
        }
      } else {
        const hguKanwilCap = isJawaBaliG5 ? 2_500_000 : 5_000_000;
        const hguDirjenCap = isJawaBaliG5 ? 5_000_000 : 10_000_000;
        const hguWilayahStr = isJawaBaliG5 ? 'Jawa dan Bali' : 'Luar Jawa dan Bali';
        if (luasM2G5 > hguDirjenCap) {
          tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          kwG5 += `HGU Badan Hukum (${hguWilayahStr}) >${(hguDirjenCap / 10000).toLocaleString('id-ID')} Ha menjadi kewenangan Menteri ATR/BPN.`;
        } else if (luasM2G5 > hguKanwilCap) {
          tujuanSurat =
            'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          kwG5 += `HGU Badan Hukum (${hguWilayahStr}) >${(hguKanwilCap / 10000).toLocaleString('id-ID')}–${(hguDirjenCap / 10000).toLocaleString('id-ID')} Ha menjadi kewenangan Dirjen PHPT (Pasal 4A huruf ${isJawaBaliG5 ? 'a' : 'b'} Permen 9/2025).`;
        } else {
          tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
          tujuanSuratHtml =
            'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
          kwG5 += `HGU Badan Hukum (${hguWilayahStr}) ≤${(hguKanwilCap / 10000).toLocaleString('id-ID')} Ha menjadi kewenangan Kepala Kanwil BPN (Pasal 6 huruf ${isJawaBaliG5 ? 'a' : 'b'} Permen 9/2025).`;
        }
      }
    } else if (dyn.cond_perpanjangan_diatas_hpl && dyn.cond_hpl_otorita_ikn) {
      tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Kalimantan Timur</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
      kwG5 += 'HGB/HP di atas HPL Otorita IKN menjadi kewenangan Kepala Kanwil BPN Provinsi Kalimantan Timur (Permen 9/2025).';
    } else if (dyn.cond_perpanjangan_diatas_hpl && isBatamG5) {
      if (luasM2G5 > 2000000) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += 'HGB/HP di atas HPL Kota Batam >200 Ha menjadi kewenangan Menteri ATR/BPN.';
      } else if (luasM2G5 > 1000000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += 'HGB/HP di atas HPL Kota Batam >100–200 Ha menjadi kewenangan Kepala Kanwil BPN Provinsi Kepulauan Riau.';
      } else {
        kwG5 += 'HGB/HP di atas HPL Kota Batam ≤100 Ha menjadi kewenangan Kepala Kantor Pertanahan Kota Batam.';
      }
    } else if (!dyn.badanHukum) {
      const kantahCapPerorangan = ['s33', 's34'].includes(serviceId) && isTaniG5 ? 50000 : 10000;
      const kanwilCapPerorangan = ['s33', 's34'].includes(serviceId) && isTaniG5 ? 250000 : 20000;
      if (luasM2G5 > kanwilCapPerorangan) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += `HGB/HP Perorangan >${kanwilCapPerorangan.toLocaleString('id-ID')} m² melebihi batas perorangan (wajib Badan Hukum sesuai Pasal 7(2)/8(2) Permen 9/2025; centang toggle Badan Hukum bila pemohon adalah Badan Hukum).`;
      } else if (luasM2G5 > kantahCapPerorangan) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += `HGB/HP Perorangan >${kantahCapPerorangan.toLocaleString('id-ID')}–${kanwilCapPerorangan.toLocaleString('id-ID')} m² menjadi kewenangan Kepala Kanwil BPN (Pasal 7/8 jo. Pasal 22(1)b Permen 9/2025).`;
      } else {
        kwG5 += `HGB/HP Perorangan ≤${kantahCapPerorangan.toLocaleString('id-ID')} m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung (Pasal 12/13 Permen 9/2025).`;
      }
    } else {
      if (luasM2G5 > 1000000) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += 'HGB/HP Badan Hukum >1.000.000 m² (100 Ha) menjadi kewenangan Menteri ATR/BPN.';
      } else if (luasM2G5 > 250000) {
        tujuanSurat =
          'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += 'HGB/HP Badan Hukum >250.000–1.000.000 m² (25–100 Ha) menjadi kewenangan Dirjen PHPT (Pasal 4B/4C Permen 9/2025).';
      } else if (luasM2G5 > 30000) {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
        kwG5 += 'HGB/HP Badan Hukum >30.000–250.000 m² (3–25 Ha) menjadi kewenangan Kepala Kanwil BPN (Pasal 7/8 Permen 9/2025).';
      } else {
        kwG5 += 'HGB/HP Badan Hukum ≤30.000 m² menjadi kewenangan Kepala Kantor Pertanahan Kota Bitung.';
      }
    }
    alerts.push({
      level: 'info',
      title: 'Batas Pengajuan 2 Tahun, Siklus Hak & Kewenangan (Permen 18/2021 & Permen 9/2025)',
      text:
        kwG5 +
        ' Permohonan Pembaruan diajukan paling lama 2 (dua) tahun setelah jangka waktu hak/perpanjangan berakhir (Pasal 79, 95(2), 131). Siklus: HGU 35+25+35 th; HGB/HP 30+20+30 th. Status perkara/sita tidak menghalangi proses; bidang usulan Tanah Telantar tidak dapat diperpanjang/diperbarui (PP 48/2025).',
    });
    alerts.push({
      level: 'warning',
      title: 'Cek Status HAT Berakhir Jangka Waktu & Rekomendasi Pengendalian (Juknis No. 1 Tahun 2026)',
      text: 'Sebelum pembaruan hak atas HAT yang telah berakhir jangka waktunya, pastikan hasil identifikasi, inventarisasi lapang, penelitian penggunaan/pemanfaatan tanah, dan rekomendasi pengendalian pertanahan sesuai Petunjuk Teknis No. 1 Tahun 2026 telah diverifikasi oleh Kantah/Kanwil.',
    });
  }

  if (serviceId === 's22') {
    addToggle(
      'cond_wna_perwakilan_asing',
      'Pemohon adalah Perwakilan Negara Asing / Badan Internasional (Dikecualikan: Pasal 186 ayat (3))'
    );
    addToggle('cond_wna_lebih_1_bidang', 'Permohonan > 1 bidang per orang/keluarga (Wajib Izin Menteri ATR/BPN)');
    const luasM2 = parseLuasToM2(form.luas);
    const v = validateWnaHunian(luasM2, dyn.cond_wna_lebih_1_bidang ? 2 : 1, !!dyn.cond_wna_perwakilan_asing);
    const wnaPrice = getWnaMinPriceInfo(form.provinsi);
    if (!v.valid) {
      addReq(
        'IZIN MENTERI ATR/BPN (khusus hunian rumah tapak WNA yang melebihi 2.000 m² atau > 1 bidang: Pasal 186 ayat (2) Permen 18/2021) (Otomatis dibuat di Surat Pendamping — [WNA-186])'
      );
    }
    alerts.push({
      level: 'info',
      title: `Batasan Harga Minimal Hunian WNA — ${wnaPrice.provinsiLabel} (Kepmen ATR/BPN 1241/SK-HK.02/IX/2022)`,
      text: `Sesuai Kepmen ATR/Kepala BPN No. 1241/SK-HK.02/IX/2022, batasan harga minimal Rumah Tunggal (Tapak) bagi Orang Asing di ${wnaPrice.provinsiLabel} adalah Rp${wnaPrice.tapakRp.toLocaleString('id-ID')} (khusus Diaspora: 75% = Rp${wnaPrice.diasporaTapakRp.toLocaleString('id-ID')}). Apabila tanah asal berstatus HM atau HGB, wajib dilakukan perubahan hak menjadi Hak Pakai (Pasal 187 ayat (3) Permen 18/2021).`,
    });
  }

  // --- KLASTER B2 ---
  if (['s35', 's36'].includes(serviceId)) {
    addToggle('cond_ht_s35_s36', 'Objek sedang dibebani Hak Tanggungan (Perkaban 1/2010)');
    if (dyn.cond_ht_s35_s36) {
      addReq('Surat Persetujuan tertulis dari Kreditor (Pemegang Hak Tanggungan) (Otomatis dibuat di Surat Pendamping — [HT-104A])');
    }
    alerts.push({
      level: 'info',
      title: 'Batas Luas Layanan Prioritas, Definisi Ruko/Rukan & Batas 5 Bidang (Kepmen 1339/2022, Kepmen 440/2023, Permen 18/2021)',
      text: 'Layanan Prioritas 5 HK (Kepmen 440/SK-HR.02/III/2023 Diktum KESATU angka 7): rumah tinggal s.d. 600 m² dan ruko/rukan s.d. 120 m² (bukan HMSRS & IMB/PBG memiliki izin ganda tempat tinggal sekaligus komersial — Diktum KEDUA huruf b Kepmen 1339/2022). Sesuai Pasal 149 ayat (2) Permen 18/2021, rumah kantor (rukan) merupakan rumah tunggal untuk rumah sekaligus kantor. Wajib pernyataan menguasai tanah tidak lebih dari 5 bidang untuk rumah tinggal.',
    });
  }

  if (serviceId === 's37') {
    addToggle(
      'cond_s41_lelang_bh',
      'Perubahan HM ke HGB/Hak Pakai dalam rangka Lelang Umum (Pasal 159 ayat (2) Permen 18/2021 jo. Pasal 19A Permen 2/2025 & Pasal 20(1)a Permen 5/2025)'
    );
    addToggle(
      'cond_hm_ke_hgb_pelepasan',
      'Perubahan HM ke HGB atau Hak Pakai non-lelang melalui Pelepasan Hak menjadi Tanah Negara (Pasal 19A Permen 2/2025 jo. Pasal 20(1)b Permen 5/2025)'
    );
    if (dyn.cond_s41_lelang_bh) {
      addReq('Kutipan Risalah Lelang asli dari KPKNL (permohonan Perubahan Hak diajukan sekaligus dengan pendaftaran Peralihan Hak)');
      addReq('Bukti pelunasan BPHTB dan PPh Final Lelang');
    }
    if (dyn.cond_hm_ke_hgb_pelepasan) {
      addReq(
        'Akta / Surat Pernyataan Pelepasan Hak Milik menjadi Tanah Negara untuk diproses melalui mekanisme Pemberian HGB atau Hak Pakai sesuai kewenangan Permen ATR/BPN 5/2025 jo. 9/2025 (Otomatis dibuat di Surat Pendamping — [PH-IXF])'
      );
    }
    alerts.push({
      level: 'warning',
      title: 'KOREKSI REGULASI 2025 — Perubahan HM menjadi HGB atau Hak Pakai (Pasal 19A Permen 2/2025 jo. Pasal 20 Permen 5/2025)',
      text: 'Perubahan Hak Milik menjadi HGB atau Hak Pakai HANYA dapat dilakukan secara langsung dalam rangka LELANG (atau perubahan menjadi Hak Pakai untuk rumah tinggal Orang Asing sesuai Pasal 187 ayat (3) Permen 18/2021); di luar itu WAJIB melalui pelepasan hak menjadi Tanah Negara dan diproses melalui pemberian hak sesuai pelimpahan kewenangan Permen 5/2025 jo. 9/2025.',
    });
    alerts.push({
      level: 'info',
      title: 'Ketentuan Pasal 158, 160, 161, & 162 Permen 18/2021',
      text: 'Orang Asing / Badan Hukum Asing HANYA dapat mengubah HM atau HGB menjadi Hak Pakai (Pasal 158 ayat (2)). Bila terdapat perubahan kondisi fisik/tata batas di lapangan dapat dilakukan pengukuran ulang dan/atau penataan batas (Pasal 160 ayat (3)). Jangka waktu HM menjadi HGB/HP paling lama 30 tahun (Pasal 161); HGB menjadi HP atau sebaliknya mengikuti sisa jangka waktu hak asal (Pasal 162).',
    });
  }

  if (serviceId === 's37b') {
    addToggle('cond_s41_hgu_revisi_rtr', 'Perubahan HGU disebabkan oleh Revisi Rencana Tata Ruang / RTR (Pasal 165)');
    addToggle(
      'cond_hgu_plasma_20persen',
      'Varian Klausul 20%: Kewajiban Fasilitasi Kebun Masyarakat Sekitar (Plasma) Min. 20% & Kemitraan (SE 11/SE-HK.02.02/VIII/2020)'
    );
    if (dyn.cond_s41_hgu_revisi_rtr) {
      addReq(
        'Bukti / Surat Pernyataan kesediaan menyerahkan paling sedikit 20% (dua puluh persen) kepada Negara dari luas bidang tanah HGU yang diubah (jika aset BUMN/BUMD mengikuti regulasi pengelolaan aset BUMN/BUMD) (Otomatis dibuat di Surat Pendamping — [HGU-165])'
      );
    }
    if (dyn.cond_hgu_plasma_20persen) {
      addReq(
        'Surat Pernyataan Kewajiban Fasilitasi Pembangunan Kebun Masyarakat Sekitar (Plasma) minimal 20% beserta rencana/perjanjian kemitraan (SE 11/SE-HK.02.02/VIII/2020) (Otomatis dibuat di Surat Pendamping — [HGU-165])'
      );
    }
    const luasM2S37b = parseLuasToM2(form.luas);
    alerts.push({
      level: luasM2S37b > 250000 ? 'warning' : 'info',
      title: 'Batas 25 Ha Pemberian Hak Secara Umum (Kepmen ATR/BPN 1339/SK-HK.02/X/2022 Diktum KETUJUH)',
      text: `${
        luasM2S37b > 250000
          ? `PERHATIAN: Luas ${luasM2S37b.toLocaleString('id-ID')} m² melampaui batas 25 Ha (250.000 m²)! `
          : ''
      }Sesuai Diktum KETUJUH Kepmen ATR/Kepala BPN No. 1339/SK-HK.02/X/2022, Pemberian Hak Secara Umum perubahan HGU menjadi HGB atau Hak Pakai di Kantor Pertanahan hanya berlaku untuk luas paling banyak 25 Ha (250.000 m²) dengan jangka waktu sisa HGU semula paling lama 30 (tiga puluh) tahun. Untuk luas > 25 Ha wajib melalui penetapan Keputusan Pemberian Hak sesuai kewenangan Permen ATR/BPN 9/2025.`,
    });
    alerts.push({
      level: 'info',
      title: 'Pemeriksaan & Jangka Waktu Perubahan HGU (Pasal 167–168 Permen 18/2021)',
      text: 'Bila terdapat perubahan kondisi fisik/tata batas di lapangan dapat dilakukan pengukuran ulang dan/atau penataan batas (Pasal 167 ayat (3)). Jangka waktu HGB atau Hak Pakai hasil perubahan dari HGU adalah SISA jangka waktu HGU semula (Pasal 168 ayat (1), maks. 30 tahun pada skema Kepmen 1339/2022).',
    });
  }

  if (['s38', 's39', 's40', 's41'].includes(serviceId)) {
    if (serviceId === 's38') {
      addReq(
        'Surat Kuasa Membebankan Hak Tanggungan / SKMHT apabila pemberian HT melalui kuasa (Pasal 15 UU 4/1996 jo. Permen ATR/BPN 22/2017: 1 bln hak terdaftar / 3 bln belum terdaftar; berlaku s.d. berakhirnya perjanjian pokok untuk kredit program/KUR/KPR bersubsidi/UMKM tertentu)'
      );
      addToggle(
        'cond_ht_diatas_hpl',
        'Objek merupakan HGU / HGB / Hak Pakai di atas tanah Hak Pengelolaan / HPL (Pasal 49 ayat (1) & (3) Permen 18/2021)'
      );
      if (dyn.cond_ht_diatas_hpl) {
        addReq(
          'Surat Rekomendasi / Persetujuan tertulis dari Pemegang Hak Pengelolaan (TIDAK dikenakan tarif/UWT/biaya lainnya — Pasal 49 ayat (3) Permen 18/2021) (Otomatis dibuat di Surat Pendamping — [HPL-49])'
        );
      }
      alerts.push({
        level: 'warning',
        title: 'Larangan Pembebanan HT atas Tanah Telantar (Pasal 28 PP 48/2025 jo. Pasal 59 Permen 20/2021)',
        text: 'Bidang tanah yang diusulkan untuk ditetapkan sebagai Tanah Telantar DILARANG dibebani Hak Tanggungan (maupun peralihan/pemecahan/penggabungan/perpanjangan/pembaruan/pengusahaan) sampai diterbitkan Keputusan Menteri.',
      });
      alerts.push({
        level: 'info',
        title: 'Lahirnya HT, Syarat SKMHT & Force Majeure (UU 4/1996 Pasal 12, 13, 15; Permen 22/2017; Permen 5/2020 Pasal 20, 25–26)',
        text: '1) Janji yang memberi kewenangan kreditor memiliki objek HT bila debitor cidera janji batal demi hukum (Pasal 12 UUHT). 2) HT lahir pada tanggal buku-tanah HT yaitu hari ketujuh setelah dokumen lengkap diterima (hari kerja berikutnya bila libur — Pasal 13 ayat (4)–(5) UUHT). 3) SKMHT wajib akta Notaris/PPAT tanpa kuasa substitusi (Pasal 15 ayat (1)); batas 1 bln/3 bln dikecualikan bagi kredit program/mikro/KPR tertentu sesuai Permen ATR/BPN 22/2017. 4) Kebenaran materiil dokumen menjadi tanggung jawab pengirim (Pasal 20 Permen 5/2020); bila layanan batal karena force majeure/gangguan sistem, biaya yang sudah dibayar dapat dipakai untuk daftar ulang subjek & objek sama atau dikembalikan (Pasal 25–26).',
      });
    }
    if (serviceId === 's39') {
      addToggle('cond_roya_parsial', 'Roya Parsial (penghapusan sebagian objek HT — Pasal 2 ayat (2) UUHT)');
      if (dyn.cond_roya_parsial) {
        addReq('Surat Persetujuan Roya Parsial & daftar bidang/unit yang dihapus dari pembebanan HT (tarif Rp50.000/SHT — PP 128/2015) (Otomatis dibuat di Surat Pendamping — [HT-ROYA])');
      }
      alerts.push({
        level: 'info',
        title: 'Roya Pasca-Lelang Eksekusi (Pasal 54 ayat (2) PP 24/1997)',
        text: 'Apabila objek telah dilelang untuk pelunasan utang, pendaftaran hapusnya HT (roya) dapat didasarkan pada surat pernyataan kreditor melepaskan HT untuk jumlah yang melebihi hasil lelang beserta kutipan Risalah Lelang.',
      });
    }
    if (serviceId === 's40') {
      addReq(
        'Bukti beralihnya piutang juga mencakup Bukti Pewarisan atau Akta Penggabungan (Merger)/Peleburan/Pemisahan Perseroan/Koperasi Kreditor (Pasal 114 Permen 16/2021 jo. Pasal 16 UUHT)'
      );
    }
    alerts.push({
      level: 'info',
      title: 'Batas 7 HK APHT, Hari Ke-5 HT-el & Penolakan Sita/Blokir (UU 4/1996 & Permen 5/2020)',
      text: 'UUHT Pasal 13 ayat (2): PPAT wajib mendaftarkan APHT selambat-lambatnya 7 hari kerja setelah penandatanganan. Pasal 9 Permen 5/2020: HT baru (s38) & Peralihan HT (s40) disampaikan PPAT (wajib Lampiran I); Roya (s39), Ganti Nama (s41), & Perbaikan/Alih Media oleh KREDITOR. Pasal 13(4)-(5): Kekurangan berkas wajib dilengkapi maks. HARI KE-5 atau OTOMATIS BATAL. Pasal 24: Dapat ditolak bila timbul sita/blokir dalam masa proses.',
    });
  }

  if (['s44', 's45', 's46'].includes(serviceId)) {
    addToggle(
      'cond_pengukuran_terjadwal',
      'Gunakan Jalur Layanan Pengukuran Terjadwal (B/UK.01.01/40-300.14/III/2026)',
      'Wajib e-mail/WA aktif, share location, foto patok permanen unik sesuai jumlah titik batas, & Surat Pernyataan Tidak Menuntut Pengembalian PNBP bermeterai.'
    );
    if (dyn.cond_pengukuran_terjadwal) {
      addReq('Alamat e-mail dan/atau nomor telepon (WhatsApp) aktif pada surat permohonan pengukuran');
      addReq('Cuplikan lokasi yang dimohon (share location / titik koordinat dapat diakses)');
      addReq('Foto patok / batas permanen yang sesuai jumlah titik batas dan tidak terduplikasi (unique)');
      addReq(
        'Surat Pernyataan Penutupan Berkas Permohonan dan Tidak Menuntut Pengembalian PNBP bermeterai cukup (Otomatis dibuat — Templat [UKUR-2026])'
      );
    }
    alerts.push({
      level: 'info',
      title: 'Kewenangan Pengukuran, Batas Sementara & Larangan Joki (Pasal 14(2) Permen 5/2025; Surat Dirjen SPPR 317 & 318/2020)',
      text: '1) Luas ≤25 Ha dilaksanakan oleh Kantor Pertanahan Kota Bitung; >25 Ha s.d. 1.000 Ha oleh Kantor Wilayah BPN Provinsi Sulawesi Utara; dan >1.000 Ha oleh Kementerian ATR/BPN. 2) Surat Dirjen SPPR 317/2020: Bila tetangga berbatasan tidak hadir di lapangan, dicatat batas sementara dan dilakukan klarifikasi/fit-for-purpose (FFP) 3 hari. 3) Surat Dirjen SPPR 318/2020: Dilarang keras praktik percaloan/joki pengukuran; petugas ukur wajib beridentitas resmi (ASN/SKB KJSB).',
    });
    alerts.push({
      level: 'info',
      title: 'Alur Pengukuran Terjadwal & Block Adjustment 2026 (B/UK.01.01/40-300.14/III/2026; SE 1/SE-UK.01.01/I/2026)',
      text: '1) Pemohon memilih jadwal (Senin–Jumat) & petugas ukur (ASN/KJSB). 2) Pemberitahuan SPS: 7 hari sebelum jadwal; pembayaran SPS paling lambat 1 hari sebelum tanggal pengukuran (jika lewat, jadwal batal). 3) Berita Acara Pengukuran Lapangan dibuat hari yang sama; verifikasi Kasi SP / Seksi Wilayah (OTK Permen 9/2026 Pasal 24) hari berikutnya; kutipan PBT (tanpa TTE) & tautan Bhumi dikirim via WA/e-mail. 4) Pengolahan data wajib block adjustment dengan bidang terdaftar sekitarnya (output Berita Acara Peningkatan Kualitas Data Bidang Tanah sesuai SE Sekjen 1/SE-UK.01.01/I/2026).',
    });
  }

  if (serviceId === 's45') {
    addToggle('luasBesar1000', 'Luas > 1.000 Ha (Lampiran VI Juknis 2021)');
    addToggle('badanHukum', 'Subjek Badan Hukum (PT / Yayasan / Koperasi)');
    if (dyn.luasBesar1000) {
      addReq('Daftar Koordinat Tugu Batas (Lampiran VI Juknis 2021)');
      addReq('Rekapitulasi Perolehan Lahan');
      addReq('File Digital Peta Batas format .shp / .dwg (dikirim ke dit.pengukurankdast@atrbpn.go.id)');
    }
    if (dyn.badanHukum) addReq('Akta Pendirian & SK Pengesahan Badan Hukum (Kementerian Hukum / eks Kemenkumham)');
  }

  if (serviceId === 's44') {
    addToggle('perluPenegasanFisik', 'Perlu penegasan penguasaan fisik / tidak sengketa (SPPFBT Lampiran III)');
    addToggle('badanHukum', 'Subjek Badan Hukum');
    if (dyn.badanHukum) addReq('Akta Pendirian & SK Pengesahan Badan Hukum');
    alerts.push({
      level: 'warning',
      title: 'Syarat Mutlak Ketersediaan Gambar Ukur (GU) & Output Resmi (Juknis Pengukuran 2021 hal. 33–35)',
      text: 'Pengembalian Batas HANYA dapat dilaksanakan apabila Gambar Ukur (GU) tersimpan lengkap di Kantah/Kanwil dan kondisi fisik batas tidak berubah. Apabila di lapangan ditemukan perubahan fisik/patok tidak sesuai semula, dibuat Berita Acara tidak dapat dilaksanakan dan pemohon diarahkan mengajukan Pengukuran Batas Bidang Tanah baru. Output resmi berupa Berita Acara Pengembalian Batas dan Daftar Koordinat patok di lapangan.',
    });
  }

  if (serviceId === 's46') {
    addToggle('cond_ubah_batal_pbt', 'Perubahan dan/atau Pembatalan PBT (Pasal 35B Permen ATR/BPN 16/2021)');
    if (dyn.cond_ubah_batal_pbt) {
      addReq('Surat Permohonan Perubahan / Pembatalan PBT & rekomendasi panitia pemeriksaan tanah / keberatan batas / Berita Acara reviu kajian teknis (Otomatis dibuat di Surat Pendamping — [PBT-35B])');
    }
    alerts.push({
      level: 'info',
      title: '9 Unsur Tematik PBT Kewenangan Kanwil / Kementerian (Pasal 35A Permen ATR/BPN 16/2021)',
      text: 'PBT untuk penetapan pemberian HAT kewenangan Kanwil/Kementerian wajib memuat unsur tematik: (a) kawasan hutan; (b) pola ruang RTR; (c) PIPPIB; (d) konservasi sempadan/kelerengan >40%; (e) perizinan kehutanan; (f) perizinan pertambangan; (g) kebun kemitraan HGU; (h) perizinan SDA lainnya; dan/atau (i) Peta Tematik Kawasan (P4T).',
    });
  }

  if (serviceId === 's48') {
    alerts.push({
      level: 'info',
      title: '6 Parameter Validasi Spasial & Toleransi Luas ≤ 5% (Kepmen 1803/2026 Bab VI.B; Pasal 41A & 43 Permen 16/2021)',
      text: '1) Kepmen 1803/SK-HR.01/VIII/2026 Bab VI.B: Validasi kualitas data bidang tanah memeriksa 6 parameter spasial (bidang belum terpetakan, tumpang tindih/overlap, celah/sliver, keluar batas administrasi desa/kelurahan, anomali bentuk geometri, dan selisih luas peta vs tekstual dengan toleransi maksimal ≤ 5%). 2) Pasal 41A Permen 16/2021: Perbaikan peta pendaftaran, Gambar Ukur, & data ukur WAJIB dituangkan dalam Berita Acara Peningkatan Kualitas Data Bidang Tanah (SE Sekjen 1/SE-UK.01.01/I/2026).',
    });
  }

  if (serviceId === 's47') {
    addToggle(
      'cond_kjsb_sla',
      'Lampirkan Service Level Agreement (SLA) Surveyor Berlisensi dan Pemohon [KJSB-17] (SE 17/SE-PU.04.01/VIII/2022)'
    );
    alerts.push({
      level: 'info',
      title: 'Wajib Legalisasi GU oleh Kasi Survei & Pemetaan / Seksi Wilayah — Tarif Tsl 30% (Permen 9/2021; Permen 9/2026 Pasal 24)',
      text: 'Sebelum PBT diterbitkan oleh Surveyor Berlisensi/KJSB (ditandatangani Surveyor Berlisensi & diketahui Pimpinan KJSB), Gambar Ukur WAJIB dilegalisasi terlebih dahulu oleh Kepala Seksi Survei dan Pemetaan (atau Kepala Seksi Wilayah I–VI pada Kantah Tipe A sesuai transisi OTK Permen ATR/BPN 9/2026 Pasal 24) pada Kantah Kota Bitung. Tarif PNBP Legalisasi GU: Tsl = 30% × Tu (simulasi tersedia di Tab 2 Kalkulator).',
    });
  }

  if (['s44', 's45', 's46', 's47', 's48'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Standar Output Ukur, Berita Acara K4 & Pelimpahan Kewenangan Ukur (SE 11/2022, SE 12/2022, SE 16/2022)',
      text: '1) SE No. 11/SE-UK.01/VI/2022: Penuhi standar kelengkapan dan kualitas output pengukuran (GU/PBT/SU). 2) SE No. 12/SE-UK.01/VI/2022: Penanganan anomali bidang tanah (K4) dan peningkatan kualitas data spasial dituangkan dalam Berita Acara K4. 3) SE No. 16/SE-UK.01/VIII/2022: Pelimpahan kewenangan pengukuran dan kegiatan skala luas dilengkapi Berita Acara Ekspos hasil pengukuran.',
    });
  }

  if (['s42', 's43', 's53'].includes(serviceId)) {
    outputBadge = 'Produk Akhir: Sertipikat-el';
    const notesMap: Record<string, string> = {
      s42: 'Sertipikat Hilang: Wajib Laporan Kehilangan Kepolisian, Berita Acara Pengambilan Sumpah di hadapan Kepala Kantah/pejabat ditunjuk, serta Pengumuman selama 30 hari kalender di media massa/website Kementerian atas biaya pemohon sebelum Sertipikat-el pengganti diterbitkan.',
      s43: 'Sertipikat Rusak / Blangko Lama: Sertipikat analog wajib diserahkan fisik aslinya untuk divalidasi kecocokannya dengan Buku Tanah dan ditarik dari peredaran sebelum terbit Sertipikat-el pengganti.',
      s53: 'Alih Media Sertipikat-el: Sertipikat analog asli ditarik dari peredaran dan divalidasi dengan Buku Tanah untuk diterbitkan Sertipikat Elektronik (akses via aplikasi Sentuh Tanahku). Hasil pindai dokumen cetak dalam alih media disahkan menggunakan Segel Elektronik (Permen ATR/BPN 3/2023 Pasal 4–6 & 33–35).',
    };
    alerts.push({
      level: 'info',
      title: 'Penegasan Sertipikat Elektronik (Permen ATR/BPN 3/2023)',
      text: notesMap[serviceId],
    });
    if (serviceId === 's53') {
      alerts.push({
        level: 'info',
        title: 'Standar Digitalisasi & Penamaan File Warkah Internal Kantah (SE No. 5/SE-100.TU.02.01/VIII/2019)',
        text: 'Alih media warkah mengikuti standar penamaan file digital BT / SU / GU / SK / DI208 dan didokumentasikan dalam Berita Acara Alih Media Warkah & Daftar Arsip Alih Media (Lampiran III & IV SE 5/2019 — Otomatis tersedia pada Surat Pendamping [WRK-05]).',
      });
    }
    if (['s42', 's43'].includes(serviceId)) {
      alerts.push({
        level: 'info',
        title: 'Ukur Ulang & Kasus Ke-4 Lelang Eksekusi (Pasal 139 Permen 16/2021; Pasal 57 & 60 PP 24/1997)',
        text: '1) Pasal 139 Permen 16/2021: Bila ada perubahan bentuk/letak batas dilakukan penetapan batas & pengukuran kembali tanpa ubah nomor hak; bila batas tidak berubah & patok hilang cukup pengembalian batas sepanjang GU sesuai. 2) Kasus ke-4 sertipikat pengganti (PP 24/1997 Pasal 57(1) & 60): sertipikat yang tidak diserahkan kepada pembeli lelang eksekusi diterbitkan penggantinya berdasarkan Surat Keterangan Kepala Kantah + pengumuman 1× di surat kabar harian setempat.',
      });
    }
  }

  if (serviceId === 's58') {
    outputBadge = 'Produk Akhir: Sertipikat-el';
    addToggle('cond_ganti_nama_bh', 'Pemegang Hak adalah Badan Hukum (Perubahan Nama PT/Yayasan/Koperasi)');
    if (dyn.cond_ganti_nama_bh) {
      addReq('Akta Perubahan Nama Badan Hukum (Notariil)');
      addReq(
        'SK Persetujuan / Penerimaan Pemberitahuan Perubahan Anggaran Dasar dari Kementerian Hukum (AHU / eks Kemenkumham) atau instansi berwenang'
      );
    }
    alerts.push({
      level: 'info',
      title: 'Penerbitan Sertipikat-el & SLA Ganti Nama (Lamp. II Perkaban 1/2010; Permen 3/2023)',
      text: 'Standar SLA Lampiran II Perkaban 1/2010 untuk Ganti Nama adalah 7 Hari Kerja (target percepatan layanan elektronik 5 HK), dan pada Kantor Pertanahan Kota Bitung sekaligus diterbitkan dalam format Sertipikat Elektronik (Sertipikat-el).',
    });
  }

  // --- KLASTER C (Kelompok 10-14 & PNBP) ---
  if (['s49', 's50'].includes(serviceId)) {
    addToggle('cond_info_instansi_mitra', 'Pemohon adalah Instansi Pemerintah / Mitra Kerja / Kuasa Hukum');
    if (dyn.cond_info_instansi_mitra) {
      addReq('Surat Penugasan atau Perjanjian Kerja Sama/Kuasa resmi dari instansi/pihak terkait (Pasal 5 ayat (2) huruf d Permen 19/2020)');
    }
    alerts.push({
      level: 'info',
      title: 'Masa Berlaku, Batas Bayar 3 Hari, WNA & Hak Berakhir (Permen 19/2020; Juknis 3/Juknis-HK.02/IV/2022)',
      text: `1) Hasil Pengecekan Sertipikat berlaku 7 hari kalender (Pasal 11(3)); pembayaran PNBP maks. 3 hari sejak pendaftaran (Pasal 9(1)); WNA hanya dapat mengakses SKPT dan Informasi Nilai Tanah (Pasal 4(3)). 2) Juknis 3/Juknis-HK.02/IV/2022: ${
        serviceId === 's49'
          ? 'Permohonan Pengecekan Sertipikat DITOLAK apabila jangka waktu hak telah berakhir atau hak telah dibatalkan.'
          : 'Berbeda dengan Pengecekan, SKPT TETAP DITERBITKAN meskipun jangka waktu hak telah berakhir atau dibatalkan dengan mencantumkan riwayat/catatan berakhirnya hak tersebut.'
      }`,
    });
    alerts.push({
      level: 'warning',
      title: 'Batas Pembayaran SPS 3 Hari Kalender & Prasyarat Validasi (Juknis No. 3/Juknis-HK.02/IV/2022)',
      text: 'Surat Perintah Setor (SPS) layanan elektronik wajib dibayar maksimal 3 (tiga) hari kalender sejak terbit — lewat batas waktu berkas dibatalkan otomatis oleh sistem. Data Buku Tanah, Surat Ukur, dan persil wajib sudah tervalidasi sebelum hasil elektronik ber-TTE diterbitkan.',
    });
    alerts.push({
      level: 'info',
      title: 'Segel Elektronik pada Layanan Informasi (Permen ATR/BPN 3/2023 Pasal 4–6 & Pasal 32)',
      text: 'Dokumen elektronik hasil pindai dokumen cetak dan hasil layanan informasi pertanahan dibubuhi Segel Elektronik sebagai alat bukti hukum yang sah serta tidak dicatat pada Buku Tanah Elektronik (BT-el).',
    });
  }

  if (['s54', 's55', 's56', 's57', 's57b'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Pencatatan pada Buku Tanah Elektronik Tanpa Edisi Baru (Permen ATR/BPN 3/2023 Pasal 31 ayat (4))',
      text: 'Pencatatan maupun penghapusan catatan Blokir, Sita, PPJB, atau Perjanjian Sewa dicatat pada Buku Tanah Elektronik (BT-el) dan terintegrasi pada informasi elektronik pertanahan TANPA menerbitkan Sertipikat-el edisi baru.',
    });
  }

  if (['s51', 's52'].includes(serviceId)) {
    addToggle(
      'cond_info_non_pemegang',
      'Pemohon BUKAN Pemegang Sertipikat (Wajib Surat Pernyataan Penggunaan Informasi Elektronik [INFO-05] — Juknis 5/2021 hal. 27)'
    );
    if (dyn.cond_info_non_pemegang) {
      addReq(
        'Surat Pernyataan Penggunaan Informasi Pertanahan / Nilai Tanah Elektronik (Juknis No. 5/Juknis-100.HK.02/VIII/2021 hal. 27) (Otomatis dibuat di Surat Pendamping — [INFO-05])'
      );
    }
    alerts.push({
      level: 'info',
      title: 'SLA Informasi Nilai Tanah Maks. 3 HK & Pernyataan Non-Pemegang Hak (Juknis No. 5/Juknis-100.HK.02/VIII/2021)',
      text: 'Standar waktu layanan Informasi Nilai Tanah (ZNT) elektronik maksimal 3 (tiga) hari kerja sejak pelunasan SPS. Pemohon bukan pemegang sertipikat wajib melampirkan Surat Pernyataan Penggunaan Informasi Pertanahan/Nilai Tanah Elektronik ([INFO-05]) sesuai Pasal 263 KUHP dan UU ITE.',
    });
  }

  if (serviceId === 's54') {
    alerts.push({
      level: 'warning',
      title: 'Batas 1x Permohonan, Persetujuan Pemeriksaan & Masa Berlaku 30 Hari (Pasal 3, 4(2), 9, & 13 Permen 13/2017)',
      text: 'Pencatatan blokir hanya dapat diajukan paling banyak 1 (satu) kali oleh 1 (satu) pemohon pada 1 (satu) objek tanah yang sama (Pasal 3(2)b) disertai pernyataan bersedia dilakukan pemeriksaan (Pasal 4(2)); untuk sebagian hak, letak & batas tanah harus diketahui terlebih dahulu (Pasal 10(4)). Proses pengkajian & pencatatan maks. 3 HK (Pasal 9(2)) memuat waktu (jam, menit, detik), tanggal, subjek, dan alasan. Catatan blokir perorangan/BH berlaku 30 hari kalender dan hapus otomatis tanpa penetapan pengadilan (Pasal 13).',
    });
  }

  if (serviceId === 's57b') {
    alerts.push({
      level: 'info',
      title: 'PPJB oleh Notaris di Luar Letak Tanah (Pasal 127A Permen ATR/BPN 16/2021)',
      text: 'Dalam hal PPAT membuat akta berdasarkan PPJB yang dibuat di hadapan Notaris dengan tempat kedudukan tidak sesuai letak tanah, PPAT wajib meneliti kelengkapan dokumen dengan asas kehati-hatian.',
    });
  }

  if (serviceId === 's56') {
    alerts.push({
      level: 'warning',
      title: 'Larangan Objek Sita, Sita Persamaan, & Layanan yang Tetap Diperbolehkan (Pasal 25(4) & 34 Permen 13/2017; Pasal 127(5)-(6) Permen 16/2021)',
      text: '1) Sita TIDAK dapat dilakukan terhadap tanah aset BMN/BMD; bila objek dibebani HT atau sita lain, PN meletakkan SITA PERSAMAAN (Pasal 34). 2) Hak dalam keadaan sita TETAP dapat di-roya, diperpanjang, dan/atau diperbarui dengan pemberitahuan ke Ketua PN, para pihak, & penyidik (Pasal 25 ayat (4)). 3) Khusus Sita Pidana sementara (60 hari kalender tanpa izin Ketua PN): Kepala Kantah wajib memberitahukan penyidik 10 HK sebelum berakhir (tembusan Menteri & Kanwil); bila belum dilengkapi, catatan hapus otomatis (Pasal 127 ayat (5) & (6) huruf c Permen 16/2021).',
    });
  }

  if (serviceId === 's52') {
    alerts.push({
      level: 'info',
      title: 'Transisi Penataan Ruang & Tata Kelola IGT (PP 34/2026 & Permen ATR/BPN 1/2023)',
      text: 'PP Nomor 34 Tahun 2026 tentang Penyelenggaraan Penataan Ruang (berlaku 28 Juli 2026) mencabut PP Nomor 21 Tahun 2021 (Pasal 290–291). Penyelenggaraan dan pelayanan Informasi Geospasial Tematik (IGT) Pertanahan dan Ruang mengacu pada Permen ATR/BPN Nomor 1 Tahun 2023.',
    });
  }

  if (['s59', 's60'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Payung Tata Ruang, Tarif 25% KKPR & Pengecualian Kawasan (PP 34/2026; Permen 35/2021; SE 4/SE-PF.01/III/2021)',
      text: '1) PP Nomor 34 Tahun 2026 mencabut PP 21/2021. 2) Permen ATR/BPN 35/2021: Besaran tarif PNBP KKPR dikenakan 25% apabila pemohon telah menguasai/memiliki tanah yang dimohonkan. 3) SE Menteri ATR/BPN No. 4/SE-PF.01/III/2021: Kegiatan berusaha di dalam Kawasan Industri, Kawasan Pariwisata, dan Kawasan Ekonomi Khusus (KEK) yang telah memiliki Rencana Detail/Masterplan dikecualikan dari kewajiban PKKPR baru.',
    });
    addToggle('cond_ptp_bukan_pemilik', 'Pemohon Penyelesaian Administrasi (Rekomendasi KKPR OSS) BUKAN Pemilik Tanah');
    addToggle('cond_ptp_ubah_poligon', 'Perubahan Data Poligon Permohonan PTP (Lampiran 20 Juknis PTP)');
    if (dyn.cond_ptp_bukan_pemilik) {
      addReq('Fotokopi Sertipikat Hak atas Tanah');
      addReq('Surat Pernyataan Kesediaan Pemilik Tanah untuk Dilepaskan Haknya kepada Pemohon (Otomatis dibuat: Templat C4)');
    }
    if (dyn.cond_ptp_ubah_poligon) {
      addReq('Surat Permohonan Perubahan Data Poligon Permohonan PTP sesuai format Lampiran 20 Juknis PTP (Otomatis dibuat di Surat Pendamping — [PTP-20])');
    }
    alerts.push({
      level: 'info',
      title: 'Pengajuan OSS, Fiktif Positif 10 HK & Sifat PTP (Permen 12/2021; Juknis PTP 2025 hal. 25, 38, 41)',
      text: 'Permohonan PTP.01 (PKKPR Berusaha) melalui OSS. Bila belum terbit dalam 10 HK sejak pendaftaran/pelunasan PNBP, berlaku notifikasi Fiktif Positif pada GISTARU-KKPR (dokumen PTP tetap wajib diterbitkan). Bila bidang melintasi 2+ kab/kota atau 2+ provinsi, Kantah wajib memberitahukan Kanwil/Kementerian maks. 1 HK untuk KKPR (Pasal 15–16 Permen 12/2021). Penyerahan PTP KKPR dapat melalui KKP-web; PTP.04/PTP.05 melalui loket (Pasal 24). Tarif PNBP PTP mengacu PMK 180/PMK.02/2021. PTP BUKAN alas Hak Atas Tanah ataupun izin membuka tanah (Juknis PTP 2025 hal. 38). Bila terjadi keadaan darurat/kahar, Kepala Kantah wajib memberitahukan tertulis sebelum batas 10 HK berakhir (Pasal 23 ayat (6)).',
    });
    if (serviceId === 's59') {
      addReq(
        'Ketentuan Teknis & Kawasan Lindung: fotokopi persyaratan dilegalisir pejabat berwenang (SE 5/SE/VI/2014) serta memperhatikan pembatasan penatagunaan tanah pada kawasan lindung (SE 4/SE-100.PG.01.01/II/2022)'
      );
      alerts.push({
        level: 'info',
        title: 'Pembatasan Penatagunaan Tanah di Kawasan Lindung (SE 4/SE-100.PG.01.01/II/2022 & SE 5/SE/VI/2014)',
        text: 'Penatagunaan tanah di kawasan lindung wajib mematuhi pembatasan pemanfaatan ruang sesuai SE 4/2022; kelengkapan legalisir fotokopi, PTP, dan CSR mengikuti SE 5/2014.',
      });
    }
    if (serviceId === 's60' || (scheme && scheme.id === 'PTP.04')) {
      const luasTimbulM2 = parseLuasToM2(form.luas);
      alerts.push({
        level: luasTimbulM2 > 0 && luasTimbulM2 <= 100 ? 'success' : 'warning',
        title: 'Ambang Luas 100 m² Tanah Timbul (Pasal 15 ayat (3)–(4) Permen ATR/BPN 17/2016)',
        text: `${
          luasTimbulM2 > 0 && luasTimbulM2 <= 100
            ? `Luas terinput ${luasTimbulM2.toLocaleString('id-ID')} m² (≤100 m²): langsung merupakan milik pemilik tanah yang berbatasan langsung tanpa memerlukan Rekomendasi Menteri PTP.04! `
            : ''
        }Tanah timbul merupakan tanah dikuasai langsung oleh Negara. Tanah timbul dengan luas ≤100 m² merupakan milik pemilik tanah yang berbatasan langsung; sedangkan tanah timbul luas >100 m² dapat diberikan HAT setelah memperoleh Rekomendasi Kementerian ATR/BPN (PTP.04) dan sesuai RTRW/RZWP3K.`,
      });
    }
  }

  if (serviceId === 's61') {
    tujuanSurat =
      'Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional c.q. Direktur Jenderal Pengendalian dan Penertiban Tanah dan Ruang (PPTR)';
    tujuanSuratHtml =
      'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>c.q. Direktur Jenderal Pengendalian dan Penertiban Tanah dan Ruang (PPTR)<br/>di – <strong>Jakarta</strong>';
    addToggle(
      'cond_lsd_berusaha',
      'Permohonan berkaitan dengan Kegiatan Berusaha (Pasal 13 ayat (5) Permen ATR/BPN 2/2024)',
      'Wajib melampirkan NIB (jika telah terdaftar dalam Sistem OSS) dan Kode serta Nama KBLI yang diajukan.'
    );
    if (dyn.cond_lsd_berusaha) {
      addReq('Nomor Induk Berusaha (NIB) jika telah terdaftar dalam Sistem OSS — Pasal 13 ayat (5) huruf a Permen 2/2024 (Otomatis tampil di [LSD-1] Surat Pendamping)');
      addReq('Kode dan Nama KBLI yang diajukan — Pasal 13 ayat (5) huruf b Permen 2/2024 (Otomatis tampil di [LSD-1] Surat Pendamping)');
    }
    alerts.push({
      level: 'info',
      title: 'Tujuan, Larangan & Masa Berlaku Rekomendasi LSD (Permen 2/2024; Perpres 4/2026; Permenko Pangan 2/2026)',
      text: 'LSD yang belum ditetapkan sebagai KP2B/LP2B dalam RTR dilarang dialihfungsikan sebelum mendapat rekomendasi Menteri (Pasal 12). Permohonan ditujukan kepada Menteri ATR/Kepala BPN c.q. Dirjen PPTR di Jakarta (SLA maks. 14 Hari Kerja sejak berkas lengkap & sesuai — Pasal 14 ayat (10)). Keputusan Rekomendasi LSD berlaku selama 3 (tiga) tahun sejak ditetapkan (Diktum KETUJUH).',
    });
  }

  if (['s62', 's63', 's64'].includes(serviceId)) {
    const wnaSarusun = getWnaMinPriceInfo(form.provinsi);
    if (serviceId === 's62') {
      addToggle('cond_hmsrs_pecah_gabung', 'Pemecahan atau Penggabungan HMSRS (Pasal 68 PP 18/2021)');
      if (dyn.cond_hmsrs_pecah_gabung) {
        addReq('Perubahan Akta Pemisahan HMSRS yang sudah disetujui/disahkan oleh pejabat yang berwenang (Pasal 68 ayat (1) PP 18/2021)');
      }
    }
    if (serviceId === 's63') {
      addToggle(
        'cond_sarusun_umum_20th',
        'Objek berupa Satuan Rumah Susun Umum / MBR (Pembatasan Pengalihan 20 Tahun — Pasal 71 ayat (2) PP 13/2021)',
        'Sarusun Umum hanya dapat dialihkan setelah 20 tahun dihuni, kecuali karena pewarisan, perikatan KPBU, atau pindah tempat tinggal yang dibuktikan secara sah kepada Badan/Instansi berwenang.'
      );
      addToggle('cond_beban_ht', 'Objek HMSRS sedang dibebani Hak Tanggungan (Pasal 104A Permen 16/2021)');
      addToggle('cond_catatan_perkara_30h', 'Terdapat Catatan Perkara Pengadilan (> 30 hari kalender tanpa perintah status quo/sita)');
      addToggle('cond_bphtb_belum_verif', 'SSPD BPHTB Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 9)');
      addToggle('cond_bphtb_nihil', 'BPHTB Nihil Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 10)');
      if (dyn.cond_sarusun_umum_20th) {
        alerts.push({
          level: 'warning',
          title: 'Pembatasan Pengalihan Sarusun Umum 20 Tahun (Pasal 71 ayat (2) PP 13/2021)',
          text: 'Satuan Rumah Susun Umum yang diperoleh melalui kemudahan/bantuan Pemerintah DILARANG dialihkan sebelum melampaui jangka waktu 20 (dua puluh) tahun sejak dihuni, kecuali karena pewarisan, perikatan KPBU, atau pindah tempat tinggal (hanya dapat dialihkan kepada Badan/lembaga yang ditunjuk Pemerintah).',
        });
      }
      if (dyn.cond_beban_ht) {
        addReq('Surat Persetujuan Tertulis dari Pemegang Hak Tanggungan (Kreditur) diketahui Penerima Peralihan Hak');
      }
      if (dyn.cond_catatan_perkara_30h) {
        addReq('Surat Pernyataan Para Pihak mengetahui objek dalam perkara dan tunduk pada putusan inkracht (Pasal 126 Permen 16/2021)');
      }
      if (dyn.cond_bphtb_belum_verif || dyn.cond_bphtb_nihil) {
        addReq('Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB (Otomatis dibuat — Templat [BPHTB-16])');
      }
      if (dyn.cond_bphtb_nihil) {
        addReq('Tanda Terima Permohonan Surat Keterangan Bukan Objek BPHTB kepada Kepala Daerah (SEB 16/SE-HR.01/VIII/2026 angka 10 huruf b)');
      }
    }
    alerts.push({
      level: 'info',
      title: `Catatan Operasional HMSRS & Batas Harga WNA — ${wnaSarusun.provinsiLabel} (PP 13/2021; PP 18/2021; Kepmen 1241/2022)`,
      text: `1) Pasal 87(2) Permen 18/2021: HGB Sarusun di atas Tanah Negara dapat diberikan sekaligus perpanjangan maks. 50 tahun; di atas HPL sekaligus perpanjangan & pembaruan maks. 80 tahun setelah memperoleh SLF. 2) Pasal 188 & Kepmen 1241/SK-HK.02/IX/2022: WNA dapat memiliki HMSRS Komersial (di atas HGB/HP, NPP hanya mencakup bagian & benda bersama, tidak termasuk tanah bersama) dengan harga minimal di ${wnaSarusun.provinsiLabel} sebesar Rp${wnaSarusun.sarusunRp.toLocaleString('id-ID')} (Diaspora 75%: Rp${wnaSarusun.diasporaSarusunRp.toLocaleString('id-ID')}). 3) SLA Perkaban 1/2010: Pendaftaran 30/60/90 HK; Perpanjangan 20/40/90 HK.`,
    });
  }

  if (serviceId === 's64b') {
    outputBadge = 'FIFO & Fiktif Positif · 10 HK';
    addToggle('cond_catatan_perkara_30h', 'Terdapat Catatan Perkara Pengadilan >30 hari tanpa sita/status quo (Bab IV.A.6 Kepmen 1803/2026)');
    addToggle('cond_bphtb_belum_verif', 'SSPD BPHTB Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 9)');
    addToggle('cond_bphtb_nihil', 'BPHTB Nihil Belum Terverifikasi (SEB 16/SE-HR.01/VIII/2026 angka 10)');
    if (dyn.cond_catatan_perkara_30h) {
      addReq('Surat Pernyataan Para Pihak mengetahui objek dalam perkara pengadilan dan tunduk pada putusan inkracht (Bab IV.A.6 Kepmen 1803/2026 jo. Pasal 126 Permen 16/2021)');
    }
    if (dyn.cond_bphtb_belum_verif || dyn.cond_bphtb_nihil) {
      addReq('Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB (Otomatis dibuat — Templat [BPHTB-16])');
    }
    if (dyn.cond_bphtb_nihil) {
      addReq('Tanda Terima Permohonan Surat Keterangan Bukan Objek BPHTB kepada Kepala Daerah (SEB 16/SE-HR.01/VIII/2026 angka 10 huruf b)');
    }
    alerts.push({
      level: 'danger',
      title: 'RUANG LINGKUP, LOKASI UJI COBA & PENOLAKAN KHUSUS PERINTIS (Kepmen ATR/BPN 1803/SK-HR.01/VIII/2026)',
      text: '1) HANYA berlaku untuk 5 jenis Akta PPAT Elektronik: Jual Beli (AJB), Hibah, Tukar Menukar, APHB, dan Inbreng pada Kantor Pertanahan lokasi uji coba yang ditetapkan Dirjen PHPT (Diktum KESATU); Pewarisan/Lelang tidak termasuk. 2) Wajib hasil pengecekan berstatus "tidak perlu peningkatan kualitas data bidang tanah" & unggahan PDF berwarna ≥ 150 DPI. 3) Ditolak khusus apabila merupakan perubahan hak yang dilanjutkan jual beli kepada subjek non-perorangan, atau diajukan menjelang libur nasional/cuti bersama ≥ 4 hari.',
    });
    alerts.push({
      level: 'warning',
      title: 'Alur Baku Fiktif Positif (3 + 2 + 1 HK), SPS 7 Hari & STTDF 1 HK (Bab V–VIII Kepmen 1803/2026)',
      text: '1) Verifikasi pelaporan akta PPAT oleh Kantah maksimal 3 (tiga) Hari Kerja (lewat 3 HK berlaku Fiktif Positif otomatis terbit pengantar SPS). 2) Perbaikan berkas oleh PPAT maksimal 2 (dua) Hari Kerja (koreksi wajib sekaligus, dilarang pengembalian parsial/bertahap) + verifikasi ulang Kantah maksimal 1 (satu) Hari Kerja (Fiktif Positif). 3) Pembayaran SPS maksimal 7 hari kalender (lewat batas berkas tertutup otomatis). 4) Penyerahan dokumen fisik asli ke Kantah maksimal 1 (satu) Hari Kerja pasca bayar SPS untuk diterbitkan Surat Tanda Terima Dokumen Fisik (STTDF); PPAT yang menunggak penyerahan fisik 3 berkas dibatasi aksesnya otomatis oleh sistem.',
    });
  }

  if (serviceId === 's65') {
    alerts.push({
      level: 'info',
      title: 'Prosedur Pelepasan Hak Pengadaan Tanah (Permen 19/2021 Pasal 130(3), 132, 134, 136, 137, 140–141; PP 39/2023)',
      text: '1) Pelepasan hak (format Angka LXIII — Pasal 130 ayat (3)) dilaksanakan di hadapan Kepala Kantah/pejabat ditunjuk bersamaan Ganti Kerugian; SPTJM (Pasal 132 ayat (1) huruf b); kuasa perorangan terbatas s.d. hubungan darah derajat ke-2, suami/istri, atau advokat (Pasal 132 ayat (2) huruf a). 2) Konsinyasi/penitipan ganti kerugian di PN diatur Pasal 137 (penetapan PN disampaikan maks. 3 HK; BA Angka LXV Pasal 132 ayat (6)–(7)); pencatatan hapusnya hak tanah terdaftar/belum terdaftar diatur Pasal 134 ayat (3) & Pasal 136. 3) Penyerahan hasil pengadaan maks. 14 HK (Pasal 140 ayat (4)) dan Instansi wajib mendaftarkan sertipikat maks. 30 HK sejak serah terima (Pasal 141). 4) PP 39/2023: Objek tanah wakaf wajib izin Kemenag/Kanwil Kemenag atas persetujuan BWI/BWI Prov. (Pasal 41 ayat (2)); skala kecil ≤5 Ha dapat langsung atau lewat Penlok Bupati/Wali Kota (Pasal 126).',
    });
    alerts.push({
      level: 'warning',
      title: 'Ketentuan Penilai Pertanahan (Permen ATR/BPN Nomor 11 Tahun 2026)',
      text: 'Pasal 12: Lingkup Penilai Pertanahan meliputi Pengadaan Tanah (perencanaan, pelaksanaan, skala kecil ≤5 Ha), P3MB/Prk.5, konsolidasi tanah, ruang atas/bawah tanah, santunan dampak sosial kemasyarakatan, & dana kerohiman tanah musnah. Pasal 16 ayat (4): Penilai tahap perencanaan TIDAK dapat ditunjuk lagi pada tahap pelaksanaan Pengadaan Tanah yang sama. Pasal 29: Dilarang rangkap jabatan sebagai ASN/BUMN/BUMD, pejabat negara, Notaris/PPAT, Surveyor Berlisensi/ASB, dan/atau Mediator Pertanahan Berlisensi.',
    });
  }

  if (serviceId === 's65b') {
    const luasIzin = parseLuasToM2(form.luas);
    const jhIzin = String(form.jenisHak || '').toLowerCase();
    const isJawaBaliIzin = loc.region === 'jawa_bali';
    if (/hpl|pengelolaan/.test(jhIzin)) {
      tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
    } else if (/hgu|guna\s*usaha/.test(jhIzin)) {
      const kanwilCap = isJawaBaliIzin ? 2_500_000 : 5_000_000;
      const dirjenCap = isJawaBaliIzin ? 5_000_000 : 10_000_000;
      if (luasIzin > dirjenCap) {
        tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
      } else if (luasIzin > kanwilCap) {
        tujuanSurat =
          'Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah (PHPT) melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Direktur Jenderal Penetapan Hak dan Pendaftaran Tanah</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
      } else {
        tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
        tujuanSuratHtml =
          'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
      }
    } else if (/hp|pakai/.test(jhIzin) && (luasIzin === 0 || luasIzin <= 50000)) {
      tujuanSurat = 'Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Kepala Kantor Pertanahan Kota Bitung</strong><br/>di –<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<strong>Bitung</strong>';
    } else if (/hm|milik/.test(jhIzin) && luasIzin > 50000) {
      tujuanSurat = 'Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
    } else {
      tujuanSurat = 'Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Kepala Kantor Wilayah BPN Provinsi Sulawesi Utara</strong><br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
    }
    addToggle('cond_pelepasan_hak_183', 'Melibatkan Pelepasan Hak Atas Tanah / HPL kepada Negara (Pasal 183 ayat (4))');
    if (dyn.cond_pelepasan_hak_183) {
      addReq(
        'Surat Pernyataan Pelepasan Hak Atas Tanah atau Hak Pengelolaan sesuai format Lampiran IX.F Permen ATR/BPN 18/2021 (jika sertipikat tidak diserahkan, diumumkan 30 hari kalender; aset BUMN/BUMD mengikuti ketentuan aset BUMN/BUMD) (Otomatis dibuat di Surat Pendamping — [PH-IXF])'
      );
      alerts.push({
        level: 'info',
        title: 'SOP Pelepasan Hak Atas Tanah / HPL (Pasal 183 & Lampiran IX.F Permen ATR/BPN 18/2021)',
        text: '1) Diketahui pejabat berwenang: Notaris, Camat, atau Kepala Kantah (Pasal 183(3)). 2) Wajib menyerahkan sertipikat asli; jika tidak diserahkan diumumkan 30 hari kalender di website Kementerian/koran lokal (Pasal 183(1) & (6)). 3) Pelepasan sebagian wajib diukur terlebih dahulu bagian yang dilepaskan (Pasal 183(2)). 4) Format Lampiran IX.F memuat Bagian A (Pemohon), B (Tanah & PBT/NIB), C (Alasan), D (Tanah Lain — cukup Kab./Kota & Prov.), dan E (Lampiran berlegalisir). 5) Aset BUMN/BUMD mengikuti regulasi aset BUMN/BUMD (Pasal 183(7)).',
      });
    }
    alerts.push({
      level: 'success',
      title: 'Pengecualian Izin Peralihan Hak (Pasal 173 ayat (2) Permen ATR/BPN 18/2021)',
      text: 'Izin Peralihan Hak TIDAK DIPERLUKAN LAGI untuk: (a) pemindahan hak dalam rangka pelaksanaan KKPR; (b) pemasaran hasil pengembangan HGB/HP induk oleh perusahaan perumahan/kawasan industri; (c) peralihan hak karena LELANG; atau (d) pengadaan tanah kepentingan umum, PSN, maupun KEK.',
    });
    alerts.push({
      level: 'info',
      title: 'Kewenangan Pejabat Pemberi Izin & Legalisir Fotokopi (Pasal 170(2), 172, & 173(1) Permen 18/2021 jo. Permen 5 & 9/2025)',
      text: 'Sesuai Pasal 172 Permen 18/2021, Izin Peralihan Hak diberikan oleh Pejabat yang berwenang menetapkan hak (Kepala Kantah untuk HP Pertanian ≤5 Ha; Kepala Kanwil untuk HM BH Keagamaan/Sosial ≤5 Ha & HGU BH ≤250/500 Ha; Dirjen PHPT / Menteri untuk luasan di atasnya atau HPL). Seluruh fotokopi dokumen persyaratan wajib dilegalisir pejabat penerbit/pejabat umum (Pasal 170 ayat (2)).',
    });
    alerts.push({
      level: 'warning',
      title: 'Batas Pelaksanaan 3 Bulan Setelah Izin Terbit (Pasal 182 & Lampiran IX.D Permen 18/2021)',
      text: 'Izin peralihan HAT diberikan untuk jangka waktu 3 (tiga) bulan; apabila berakhir dan hak belum dialihkan, pemegang hak wajib mengajukan permohonan izin kembali (Pasal 182 ayat (1)–(2)).',
    });
  }

  if (serviceId === 's66') {
    if (scheme && scheme.id === 'ulayat_hpl') {
      tujuanSurat = 'Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional di Jakarta melalui Kepala Kantor Pertanahan Kota Bitung';
      tujuanSuratHtml =
        'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>di Jakarta<br/>melalui Kepala Kantor Pertanahan Kota Bitung<br/>di – <strong>Bitung</strong>';
    }
    alerts.push({
      level: 'info',
      title: 'Format Khusus Tanah Ulayat MHA — 12 Butir Resmi (Permen ATR/BPN 14/2024 Pasal 1–34)',
      text: 'Salinan Daftar Tanah Ulayat disampaikan maks. 14 HK (Pasal 14 ayat (2)); Tanah Ulayat yang tidak diajukan HPL tetap berstatus Tanah Ulayat dan dapat dikerjasamakan dengan pihak ketiga (Pasal 16). HPL Tanah Ulayat diajukan atas bidang yang tercatat dalam Daftar Tanah Ulayat kepada Menteri ATR/BPN melalui Kepala Kantah (Lamp. III.A) disertai DP3T (Lamp. III.B), SPPFBT Kesatuan MHA 12 Butir Resmi (Lamp. III.C), & Tanda Batas MHA (Lamp. I). HM Kelompok Anggota MHA menggunakan SPPFBT Kelompok MHA 12 Butir Resmi (Lamp. V.B), Dokumen Silsilah, pengumuman data fisik/yuridis & PBT selama 30 hari kalender (Pasal 25 ayat (1)), serta insentif penghapusan BPHTB/PNBP (Pasal 27 ayat (6)).',
    });
  }

  if (serviceId === 's67') {
    alerts.push({
      level: 'warning',
      title: 'Ketentuan Pasal 12–15 & 18 Permen 17/2021 jo. Permen 3/2024',
      text: 'Pengumuman dilakukan tertulis & terbuka di kantor kelurahan/desa, Kantor Pertanahan, atau website Kementerian selama 14 hari kalender (Pasal 12). Pernyataan rekonstruksi/reklamasi wajib disampaikan selama masa pengumuman dengan batas penyelesaian maks. 1 tahun (Pasal 13–14). Bila direkonstruksi/digunakan Pemerintah untuk kepentingan umum, pemegang hak tidak diberi prioritas rekonstruksi & diberi bantuan dana kerohiman (Pasal 15). Penyerahan sertipikat untuk hapusnya hak maks. 14 hari kalender sejak SK Penetapan.',
    });
    alerts.push({
      level: 'info',
      title: 'Penilaian Dana Kerohiman Tanah Musnah (Permen ATR/BPN 11/2026 Pasal 12)',
      text: 'Penghitungan besaran bantuan dana kerohiman atas tanah yang teridentifikasi sebagai tanah musnah dalam rangka pembangunan untuk kepentingan umum termasuk lingkup pekerjaan Penilai Pertanahan berlisensi (Permen 11/2026 Pasal 12).',
    });
  }

  if (serviceId === 's68') {
    alerts.push({
      level: 'warning',
      title: 'Catatan Wajib Pasal 10 Permen ATR/BPN 25/2016',
      text: PNBP_PASAL10_NOTE,
    });
    alerts.push({
      level: 'info',
      title: 'Payung Hukum Umum PNBP (PP Nomor 44 Tahun 2025)',
      text: 'PP Nomor 44 Tahun 2025 mengatur tarif berbasis kontrak/bentuk yang dipersamakan dengan kontrak (Pasal 17) serta kebijakan keringanan PNBP dengan pertimbangan tertentu — kegiatan sosial/keagamaan/pemerintahan, keadaan kahar, masyarakat tidak mampu/UMKM, pertumbuhan ekonomi, dan dukungan fiskal (Pasal 25).',
    });
    alerts.push({
      level: 'success',
      title: 'Sudah Terbit SPS / Berat Bayar Sekaligus? Gunakan Layanan Baru s75 (Permen ATR/BPN 13/2026)',
      text: 'Permen 25/2016 (s68) berlaku untuk Tarif Rp0/50% Pihak Tertentu saat pendaftaran di Kantah. Jika SPS atau SK PNBP Kurang Bayar sudah terbit dan berat dibayar sekaligus (misalnya karena bencana, daerah terpencil/tanpa internet, UMKM, atau kesulitan keuangan), ajukan layanan s75 untuk Cicilan s.d. 5 Tahun atau Penundaan s.d. 24 Bulan!',
    });
  }

  if (serviceId === 's75') {
    tujuanSurat = 'Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional di Jakarta (c.q. Sekretaris Jenderal)';
    tujuanSuratHtml =
      'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala Badan Pertanahan Nasional</strong><br/>di Jakarta<br/><span style="font-size:8.5pt;">(Ditindaklanjuti melalui Sekretaris Jenderal c.q. Biro yang membidangi PNBP — Pasal 8 &amp; Pasal 12 Permen 13/2026)</span>';
    outputBadge = 'BARU · Permen 13/2026';

    addToggle(
      'cond_pnbp13_perorangan_umkm',
      'Saya Pemohon Perorangan / UMKM — Ganti syarat Laporan Keuangan teraudit & RKAP menjadi Penjelasan Kemampuan Keuangan sederhana (Lampiran I.e)'
    );
    addToggle(
      'cond_pnbp13_daerah_terpencil',
      'Alasan kahar berupa lokasi daerah terpencil / tidak ada internet memadai / proses akuisisi perusahaan (Pasal 3 ayat (3)–(5))'
    );
    addToggle(
      'cond_pnbp13_sk_kurang_bayar',
      'Diajukan atas Surat Ketetapan (SK) PNBP Kurang Bayar hasil pemeriksaan — wajib pernyataan tidak mengajukan keberatan (Lampiran I.e angka 6)'
    );
    addToggle(
      'cond_pnbp13_psn',
      'Wajib Bayar Non-BUMN/BUMD pelaksana Proyek Strategis Nasional (PSN) — skema khusus s.d. 18 tahun (Pasal 5(1)b & Pasal 7(4)i–j)'
    );
    addToggle(
      'cond_pnbp13_pengurangan_bebas',
      'Bentuk keringanan berupa Pengurangan / Pembebasan PNBP Terutang — wajib persetujuan Menteri Keuangan (Pasal 21)'
    );

    if (dyn.cond_pnbp13_perorangan_umkm) {
      addReq(
        'Penjelasan Kemampuan Keuangan sederhana bagi Wajib Bayar Perorangan / UMKM (menggantikan kewajiban Laporan Keuangan teraudit & RKAP — Lampiran I Huruf e Permen 13/2026)'
      );
    } else {
      addReq(
        'Laporan Keuangan / pembukuan min. tahun berjalan + 1 tahun sebelumnya (uji 4 rasio: Current, Quick, Cash, & Cash Turnover Ratio) serta RKAP / proyeksi arus kas (khusus Badan Usaha; Perorangan/UMKM silakan centang toggle kemudahan di atas)'
      );
    }
    if (dyn.cond_pnbp13_daerah_terpencil) {
      addReq(
        'Surat pernyataan tertulis & bukti pendukung keadaan lain: lokasi di daerah terpencil, ketiadaan fasilitas internet memadai, dan/atau proses akuisisi perusahaan sebelum jatuh tempo SPS (Pasal 3 ayat (3)–(5))'
      );
    }
    if (dyn.cond_pnbp13_sk_kurang_bayar) {
      addReq(
        'Surat Pernyataan tidak akan mengajukan keberatan PNBP dan menerima substansi Laporan Hasil Pemeriksaan PNBP (terintegrasi pada [PNBP-13C] — Lampiran I Huruf e angka 6)'
      );
    }
    if (dyn.cond_pnbp13_psn) {
      addReq(
        'Surat Pernyataan keuntungan tidak optimum/kerugian beserta analisis keuangan + Surat Pernyataan Kementerian/Lembaga terkait bahwa kegiatan merupakan Proyek Strategis Nasional (Pasal 7 ayat (4) huruf i–j)'
      );
    }
    if (dyn.cond_pnbp13_pengurangan_bebas) {
      addReq(
        'Dokumen pendukung untuk proses pertimbangan APIP, rekomendasi instansi pemeriksa (wajib bila alasan kesulitan likuiditas), dan persetujuan Menteri Keuangan (Pasal 12 ayat (5)–(6) & Pasal 21 ayat (1))'
      );
    }

    alerts.push({
      level: 'success',
      title: 'Perlindungan Layanan Masyarakat: Layanan Tanah Tetap Jalan (Pasal 23 ayat (1))',
      text: 'Setelah Surat Persetujuan Keringanan PNBP Terutang terbit, satuan kerja pelaksana layanan TETAP MELAKSANAKAN layanan pertanahan yang Anda mohonkan sambil mencatat Piutang PNBP (pemberitahuan jatuh tempo pertama disampaikan maks. 1 bulan sebelumnya).',
    });
    alerts.push({
      level: 'warning',
      title: 'Aturan Batas Waktu 7-7-7 Hari Kerja & Uang Komitmen Rp100.000/Tahun',
      text: 'Uji kelengkapan oleh Sekjen maks. 7 HK sejak diterima; perbaikan wajib dilengkapi maks. 7 HK sejak surat permintaan diterima; lewat tenggat diterbitkan Surat Penolakan maks. 7 HK (Pasal 11). Khusus Penundaan wajib melapor perkembangan keuangan & membayar uang komitmen Rp100.000/tahun yang OTOMATIS mengurangi pokok PNBP Terutang (Pasal 19 ayat (3)–(4)).',
    });
    alerts.push({
      level: 'info',
      title: 'Perbedaan Kewenangan & Hubungan dengan s68 (Permen 25/2016)',
      text: 'Penundaan (s.d. 24 bln) & Pengangsuran (s.d. 5 thn / PSN 18 thn) ditetapkan langsung oleh Menteri ATR/Kepala BPN setelah pertimbangan APIP (Pasal 17). Pengurangan atau Pembebasan WAJIB mendapat persetujuan Menteri Keuangan terlebih dahulu (Pasal 21). Belum terbit SPS & termasuk Pihak Tertentu (MBR/Wakaf/MHA/Veteran/PNS)? Gunakan layanan s68 di Kantah.',
    });
  }

  // --- Upgrade Juknis & SE Aktif (s69-s74) ---
  if (serviceId === 's69') {
    tujuanSurat = 'Menteri ATR/Kepala BPN c.q. Direktur Jenderal Tata Ruang / Kepala OPD Penanaman Modal sesuai kewenangan';
    tujuanSuratHtml =
      'Kepada Yth.<br/><strong>Menteri Agraria dan Tata Ruang / Kepala BPN c.q. Dirjen Tata Ruang</strong><br/>atau Kepala OPD Penanaman Modal &amp; Pelayanan Terpadu Satu Pintu<br/>sesuai kewenangan penerbitan KKPR';
    alerts.push({
      level: 'warning',
      title: 'Ketentuan Perpanjangan & Pemutakhiran KKPR Non-Elektronik (SE 3/SE-PF.01/I/2025)',
      text: 'Wajib melampirkan koordinat poligon tanah yang sudah diperoleh dalam format .shp dengan standar atribut Lampiran VI (FID, No, Asal_Penguasaan, Pemilikan, Tanda_Bukti, NIB, Desa, Kecamatan, Luas, HAT, Non_HAT, AJB_PPJB_Lainnya, Nilai, Keterangan). Perbaikan berkas akibat Surat Tanggapan 1A hanya diperkenankan maksimal 1 (satu) kali. SE ini mencabut SE No. 5/SE-PF.01/II/2024.',
    });
  }

  if (serviceId === 's70') {
    tujuanSurat = 'Kepala Daerah Cq. Kepala OPD Penanaman Modal & Investasi (Tembusan: Kepala OPD Tata Ruang)';
    tujuanSuratHtml =
      'Kepada Yth.<br/><strong>Kepala Daerah Cq. Kepala OPD Bidang Penanaman Modal dan Investasi</strong><br/>di – <strong>Bitung</strong><br/><span style="font-size:8.5pt;">Tembusan: Kepala OPD yang membidangi urusan Tata Ruang</span>';
    alerts.push({
      level: 'info',
      title: '7 Dokumen Wajib Usulan KKPR Nonberusaha (Lampiran I Juknis 13/Juknis-PF.01/XII/2023 jo. SE 4/2021)',
      text: 'Wajib melampirkan 7 dokumen usulan: (1) koordinat lokasi (.shp/polygon), (2) kebutuhan luas lahan, (3) informasi penguasaan tanah, (4) informasi jenis kegiatan, (5) rencana jumlah lantai bangunan, (6) rencana luas lantai bangunan, serta (7) rencana teknis bangunan dan/atau rencana induk kawasan (RIK).',
    });
  }

  if (serviceId === 's71') {
    alerts.push({
      level: 'info',
      title: 'Mekanisme Permohonan Langsung KJSB (SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022)',
      text: 'Pemohon dan Surveyor Berlisensi WAJIB menandatangani Service Level Agreement (SLA) yang menyepakati waktu pekerjaan, biaya pekerjaan, dan ketelitian titik hasil ukur ([KJSB-17]). Wajib melampirkan foto geo-tagging tanda batas, bukti kepemilikan, PBB/BPHTB, serta siteplan (jika badan hukum). PBT disahkan TTE Pemimpin KJSB dan diunggah ke KKP dengan QR Code.',
    });
  }

  if (serviceId === 's72') {
    alerts.push({
      level: 'info',
      title: 'Pengecekan Mandiri Bhumi & Status Surat Keterangan PSR (SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023)',
      text: 'Kelembagaan Pekebun (Koperasi/Poktan/Gapoktan) wajib mengecek mandiri poligon .shp lahan calon PSR di bhumi.atrbpn.go.id. Permohonan ke Kantah diajukan bila terdapat indikasi tumpang tindih dengan HGU atau memerlukan surat keterangan resmi Lampiran I. Surat keterangan ini semata-mata untuk Program PSR dan BUKAN tanda bukti hak atas tanah.',
    });
  }

  if (serviceId === 's74') {
    outputBadge = 'PTSL / Lintas Sektor · SKB 25/2017';
    alerts.push({
      level: 'info',
      title: 'Batas Biaya Persiapan PTSL Kategori III & Paket Berkas (SKB 25/SKB/V/2017; Juknis 3/2023)',
      text: 'Untuk wilayah Sulawesi Utara (Kota Bitung), biaya persiapan PTSL masuk Kategori III maksimal Rp200.000 (untuk patok batas, meterai, penggandaan dokumen, dan operasional kelurahan/desa — bukan PNBP BPN). Khusus Pendaftaran Tanah Lintas Sektor (UMKM/Nelayan/Pertanian/Transmigrasi) wajib melampirkan SK Penetapan CPCL dari Dinas/OPD terkait (Juknis 6/2022).',
    });
  }

  // --- Patch v2.11: 3 Alert Regulasi Baru (Notebook Penanganan & Penyelesaian Kasus Pertanahan) ---
  if (['s59', 's60', 's61'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Ketentuan Pembatalan KKPR (PP 34/2026 Pasal 276)',
      text: 'KKPR dapat dibatalkan bila: (a) prosedur penerbitan tidak benar; (b) tidak sesuai RTR; (c) ketidaksesuaian data; (d) inisiasi pemegang; (e) tidak melapor berkala; atau (f) perubahan RTR. Khusus huruf (b) dan (f) diberikan ganti kerugian yang layak sesuai ketentuan peraturan perundang-undangan.',
    });
  }

  if (['s51', 's54', 's55'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Alur 7 Tahapan Penanganan Kasus (Permen ATR/BPN 21/2020)',
      text: 'Sengketa/konflik/perkara diproses melalui 7 tahapan: Pengkajian → Gelar Awal → Penelitian → Ekspos Hasil Penelitian → Rapat Koordinasi → Gelar Akhir → Penyelesaian (Kriteria K1/K2/K3), dan dicatat pada aplikasi Penanganan Kasus (Yustisia/SKP). Pelaksanaan hasil mediasi wajib melampirkan Putusan/Akta Perdamaian & dokumen tanah objek kasus.',
    });
  }

  if (['s1', 's3', 's4', 's5', 's6', 's63'].includes(serviceId)) {
    alerts.push({
      level: 'info',
      title: 'Batas Waktu Akta PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27)',
      text: 'Penyampaian akta PPAT secara elektronik paling lambat 7 (tujuh) hari kerja sejak ditandatangani (Pasal 25). Pemeriksaan petugas dilakukan paling lama 5 (lima) hari kerja sejak permohonan terkonfirmasi (Pasal 26–27); lewat batas waktu dianggap disetujui (fiktif positif) sesuai ketentuan.',
    });
  }

  if (TAK_FIELD_SERVICES.includes(serviceId)) {
    addToggle(
      'cond_tak_riil',
      'Lampirkan Formulir Daftar Pengeluaran Riil TAK — Bukan PNBP ([TAK-1], Lamp. IX PMK 113/2012 jo. PMK 119/2023)'
    );
  }

  addToggle('pakaiKuasa', 'Diurus melalui Penerima Kuasa (Otomatis buat Surat Kuasa)');

  const locText = (s: string) => localizeInstitutionalText(s, loc);

  return {
    service: srv,
    sla: effectiveSla,
    tujuanSurat: locText(tujuanSurat),
    tujuanSuratHtml: localizeInstitutionalText(tujuanSuratHtml, loc, (v) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    ),
    outputBadge,
    scheme,
    toggles: toggles.map((t) => ({
      ...t,
      label: locText(t.label),
      note: locText(t.note),
    })),
    alerts: alerts.map((a) => ({
      ...a,
      title: locText(a.title),
      text: locText(a.text),
    })),
    requirements: srv.baseReqs.concat(extraReqs).map(locText),
  };
}

export function resolveCompanionDocs(
  serviceId: string,
  dyn: Record<string, boolean>,
  schemeSelection: Record<string, string> = {}
): string[] {
  const docs: string[] = [];
  const add = (k: string) => {
    if (COMPANION_CATALOG[k] && !docs.includes(k)) docs.push(k);
  };
  const scheme = getActiveScheme(serviceId, schemeSelection);

  if (scheme && scheme.autoCompanions) {
    scheme.autoCompanions.forEach(add);
  }

  if (['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].includes(serviceId)) {
    if (dyn.cond_tanah_pertanian) add('pernyataan_pertanian_99');
    if (dyn.cond_catatan_perkara_30h) add('pernyataan_perkara_126');
    if (dyn.cond_beban_ht) add('persetujuan_kreditur_ht');
    // Pasal 49 ayat (4) Permen 18/2021: Pewarisan (s2) dikecualikan dari persetujuan pemegang HPL
    if (dyn.cond_diatas_hpl_alih && serviceId !== 's2') add('pemberitahuan_persetujuan_hpl');
    if (serviceId === 's2' && dyn.cond_waris_lebih_1) add('akta_pembagian_waris_111');
    if (
      ['s1', 's3', 's6', 's8'].includes(serviceId) &&
      (dyn.cond_bh_peralihan || dyn.cond_bo_afiliasi || ['s6', 's8'].includes(serviceId))
    ) {
      add('pernyataan_bo_hgu');
    }
    add('keaslian');
  } else if (['s9', 's10', 's11'].includes(serviceId)) {
    add('tandabatas16');
    if (serviceId === 's11') add('pernyataan_merger');
    if (dyn.cond_beban_ht) add('persetujuan_kreditur_ht');
    if (dyn.perubahanPtp) add('rencana_ptp');
  } else if (serviceId === 's12') {
    add('tandabatas16');
    add('sppfbt16');
    if (dyn.cond_mbr_lintas_sektor) add('surat_keterangan_mbr_lurah');
    if (dyn.cond_ptsl_formulir) add('formulir_pendaftaran_ptsl');
    if (dyn.cond_sanggahan_ptsl) add('sanggahan_pengumuman_ptsl');
  } else if (serviceId === 's13') {
    add('tandabatas16');
    add('pernyataan_wakaf_nazhir');
    if (dyn.cond_ptsl_formulir) add('formulir_pendaftaran_ptsl');
    if (dyn.cond_sanggahan_ptsl) add('sanggahan_pengumuman_ptsl');
  } else if (serviceId === 's13b') {
    if (dyn.cond_wakaf_diatas_hpl_hm) add('pemberitahuan_persetujuan_hpl');
    if (dyn.cond_wakaf_izin_alih) add('permohonan_izin_wakaf_pasal5');
    if (!docs.length) add('keaslian');
  } else if (
    ['s14', 's15', 's16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25', 's26', 's27', 's28', 's73'].includes(
      serviceId
    )
  ) {
    if (serviceId === 's20') {
      add('pernyataan_bo_hgu');
      add('draft_akta_sppfbt_bh');
      if (dyn.cond_hgu_plasma_20persen) add('kesediaan_serah_20persen_hgu');
    } else if (serviceId === 's73') {
      add('sppfbt');
      add('draft_akta_sppfbt_bh');
      add('pernyataan_bo_hgu');
    } else if (serviceId === 's19') {
      add('akta_hgu');
    } else if (['s23', 's26', 's27'].includes(serviceId)) {
      add('sppfbt_aset_instansi');
    } else if (serviceId === 's17' || serviceId === 's24') {
      add('draft_akta_sppfbt_bh');
      if (dyn.cond_bo_afiliasi) add('pernyataan_bo_hgu');
    } else if ((serviceId === 's18' || serviceId === 's25') && dyn.badanHukum) {
      add('draft_akta_sppfbt_bh');
    } else {
      add('sppfbt');
    }
    if (['s14', 's15'].includes(serviceId) && dyn.cond_asal_hpl_hm) add('pelepasan_sebagian_hpl');
    if (
      ['s16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25'].includes(serviceId) &&
      dyn.cond_asal_hpl_hat
    ) {
      add('pemberitahuan_persetujuan_hpl');
    }
    if (serviceId !== 's28' && dyn.cond_perolehan_lebih_5_bidang) {
      add('daftar_perolehan_18');
    }
    if (['s14', 's17'].includes(serviceId) && dyn.cond_mbr_lintas_sektor) {
      add('surat_keterangan_mbr_lurah');
    }
    if (['s17', 's24'].includes(serviceId) && dyn.cond_bh_sda_csr) {
      add('pernyataan_csr_tjsl');
    }
    if (serviceId === 's17' && dyn.cond_hgb_bh_mbr) {
      add('pernyataan_hgb_mbr_bh');
    }
    if (serviceId !== 's28' && dyn.cond_pulau_kecil_pesisir) {
      add('pernyataan_pulau_kecil_17');
    }
    if (serviceId === 's22' && dyn.cond_wna_lebih_1_bidang && !dyn.cond_wna_perwakilan_asing) {
      add('permohonan_izin_menteri_wna');
    }
    if (serviceId === 's28') {
      add('perintis');
      if (dyn.cond_tora_wakaf_nazhir_sementara) add('nazhir_sementara_tora');
      if (dyn.cond_tora_bphtb_terutang) add('bphtb_terutang_tora');
      if (dyn.cond_tora_hpl_bbt) add('persetujuan_tora_bbt_lamp3');
      if (dyn.cond_tora_sempadan_rrr) add('kesediaan_rrr_sempadan');
    }
    if (!['s14', 's15', 's28'].includes(serviceId) && dyn.cond_perairan_permukiman_20th) {
      add('pernyataan_perairan_198');
    }
    if (dyn.belumPbt) add('tandabatas16');
    if (dyn.luasBesar1000) add('tidaksengketa_besar');
  } else if (['s29', 's30', 's31', 's32', 's33', 's34'].includes(serviceId)) {
    if ((serviceId === 's31' || serviceId === 's32') && !dyn.cond_hgu_perorangan_g5) {
      add('pernyataan_bo_hgu');
      add('draft_akta_sppfbt_bh');
      if (dyn.cond_hgu_ubah_komoditas) add('permohonan_ubah_komoditas_hgu');
      if (dyn.cond_hgu_plasma_20persen) add('kesediaan_serah_20persen_hgu');
    } else if (dyn.badanHukum) {
      add('draft_akta_sppfbt_bh');
    } else {
      add('sppfbt');
    }
    if (['s29', 's30', 's33', 's34'].includes(serviceId) && dyn.cond_bh_sda_csr) {
      add('pernyataan_csr_tjsl');
    }
    if (dyn.cond_perpanjangan_diatas_hpl) add('pemberitahuan_persetujuan_hpl');
    if (dyn.cond_perpanjangan_ht_atau_luas) add('persetujuan_kreditur_ht');
  } else if (serviceId === 's34b') {
    if (dyn.cond_wna_lebih_1_bidang) add('permohonan_izin_menteri_wna');
    if (!docs.length) add('keaslian');
  } else if (serviceId === 's35' || serviceId === 's36') {
    if (!docs.length) add('kepmen1339');
    if (dyn.cond_ht_s35_s36) add('persetujuan_kreditur_ht');
    if (dyn.cond_s41_ahli_waris || dyn.cond_s41_asn_wafat) add('pernyataan_ahli_waris_111');
  } else if (serviceId === 's37') {
    if (dyn.cond_hm_ke_hgb_pelepasan) add('pelepasan_hak_ixf');
    add('keaslian');
  } else if (serviceId === 's37b') {
    if (dyn.cond_s41_hgu_revisi_rtr || dyn.cond_hgu_plasma_20persen) add('kesediaan_serah_20persen_hgu');
    add('keaslian');
  } else if (serviceId === 's38') {
    if (!docs.length) add('pernyataan_htel_lamp1');
    if (dyn.cond_ht_diatas_hpl) add('pemberitahuan_persetujuan_hpl');
  } else if (serviceId === 's39') {
    if (dyn.cond_roya_parsial) add('persetujuan_roya_parsial');
    add('keaslian');
  } else if (serviceId === 's40') {
    add('pernyataan_htel_lamp1');
  } else if (serviceId === 's42') {
    add('hilang');
  } else if (serviceId === 's45') {
    add('tandabatas16');
    add('sppfbt16');
    if (dyn.luasBesar1000 || (scheme && scheme.id === 'ukur_skala_besar_1000ha')) add('tidaksengketa_besar');
  } else if (serviceId === 's44') {
    add('tandabatas16');
    if (dyn.perluPenegasanFisik) add('sppfbt16');
  } else if (serviceId === 's46') {
    add('tandabatas16');
    if (dyn.cond_ubah_batal_pbt) add('permohonan_ubah_batal_pbt');
  } else if (serviceId === 's47') {
    add('tandabatas16');
    if (dyn.cond_kjsb_sla) add('sla_kjsb_17_2022');
  } else if (serviceId === 's49' || serviceId === 's50') {
    add('keaslian_19');
  } else if (serviceId === 's51' || serviceId === 's52') {
    if (dyn.cond_info_non_pemegang) add('pernyataan_penggunaan_info_el');
    if (!docs.length) add('keaslian');
  } else if (serviceId === 's53') {
    add('keaslian');
    add('ba_alih_media_warkah');
  } else if (serviceId === 's54') {
    add('blokir13');
  } else if (serviceId === 's58') {
    add('pernyataan_ganti_nama');
  } else if (serviceId === 's59' || serviceId === 's60') {
    add('rencana_ptp');
    if (dyn.cond_ptp_bukan_pemilik) add('kesediaan_pelepasan_ptp');
    if (dyn.cond_ptp_ubah_poligon) add('ubah_poligon_ptp_20');
  } else if (serviceId === 's61') {
    add('komitmen_lsd_3tahun');
  } else if (serviceId === 's63') {
    if (dyn.cond_catatan_perkara_30h) add('pernyataan_perkara_126');
    add('keaslian');
  } else if (serviceId === 's64b') {
    add('sppkd_perintis_1803');
    if (dyn.cond_catatan_perkara_30h) add('pernyataan_perkara_126');
  } else if (serviceId === 's65') {
    add('pelepasan_pengadaan_lxiii');
  } else if (serviceId === 's66') {
    if (!docs.length) add('tandabatas_mha_14');
  } else if (serviceId === 's65b') {
    add('pernyataan_reputasi_176');
    if (dyn.cond_pelepasan_hak_183) add('pelepasan_hak_ixf');
  } else if (serviceId === 's67') {
    add('pernyataan_rekonstruksi_17');
  } else if (serviceId === 's68') {
    add('permohonan_pnbp_25');
  } else if (serviceId === 's69') {
    add('permohonan_perpanjangan_pemutakhiran_kkpr');
    add('sptjm_kkpr_3_2025');
    add('daftar_bukti_tanah_kkpr_vi');
  } else if (serviceId === 's70') {
    add('permohonan_kkpr_nonberusaha');
  } else if (serviceId === 's71') {
    add('sla_kjsb_17_2022');
    add('sppfbt16');
    add('tandabatas16');
  } else if (serviceId === 's72') {
    add('surat_ket_psr_non_hgu');
  } else if (serviceId === 's74') {
    add('formulir_pendaftaran_ptsl');
    add('ba_tandabatas_gemapatas');
    add('sppfbt16');
    add('sanggahan_pengumuman_ptsl');
    add('bphtb_terutang_tora');
  } else if (serviceId === 's75') {
    add('permohonan_keringanan_pnbp_13_2026');
    add('pernyataan_kesulitan_pnbp_13_2026');
    add('pernyataan_non_peradilan_pnbp_13_2026');
    add('usulan_skema_angsuran_pnbp_13_2026');
  } else {
    add('keaslian');
  }

  if (
    ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's63', 's64b'].includes(serviceId) &&
    (dyn.cond_bphtb_belum_verif || dyn.cond_bphtb_nihil)
  ) {
    add('pernyataan_kurang_bayar_bphtb');
  }
  if (['s44', 's45', 's46'].includes(serviceId) && dyn.cond_pengukuran_terjadwal) {
    add('pernyataan_tutup_berkas_ukur');
  }
  if (dyn.cond_tak_riil) {
    add('daftar_pengeluaran_riil_tak');
  }
  if (!docs.length) add('keaslian');
  if (dyn.pakaiKuasa) add('kuasa');
  return docs;
}

export function evaluateWizardRecommendation(step1: string, step2: string): string {
  if (step1 === 'pnbp') {
    return step2 === 'pnbp_25' ? 's68' : 's75';
  }
  if (step1 === 'ukur' || step2 === 'ukur_luas') return 's45';
  if (step1 === 'belum') {
    if (step2 === 'daftar') return 's12';
    return 's14';
  }
  if (step2 === 'alih') return 's1';
  if (step2 === 'ubah') return 's9';
  if (step2 === 'hilang') return 's42';
  return 's49';
}
