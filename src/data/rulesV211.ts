import type { ServiceDef } from '../types';

export interface RegulatoryOptimizationV211 {
  id: string;
  judul: string;
  regulasi: string;
  sumberNotebook: string;
  serviceIds: string[];
  ringkasan: string;
}

export const RULES_V211_META = {
  version: '2.11',
  sourceNotebook: 'Penanganan dan Penyelesaian Kasus Pertanahan',
  totalGroups: 14,
  totalServices: 73,
  newOptimizationsCount: 3,
} as const;

export const OPTIMASI_REGULASI_V211: RegulatoryOptimizationV211[] = [
  {
    id: 'opt_pp34_2026_p276',
    judul: 'Pembatalan KKPR (PP 34/2026 Pasal 276)',
    regulasi: 'PP Nomor 34 Tahun 2026 Pasal 276',
    sumberNotebook: 'Penanganan dan Penyelesaian Kasus Pertanahan',
    serviceIds: ['s59', 's60', 's61'],
    ringkasan:
      'KKPR dapat dibatalkan apabila: (a) diterbitkan tidak melalui prosedur benar; (b) tidak sesuai RTR; (c) terdapat ketidaksesuaian data; (d) atas inisiasi pemegang; (e) tidak melaporkan pemenuhan persyaratan/pelaksanaan berkala; atau (f) terdapat perubahan RTR. Untuk huruf (b) dan (f) wajib diberikan ganti kerugian yang layak sesuai ketentuan peraturan perundang-undangan.',
  },
  {
    id: 'opt_permen21_2020_kasus',
    judul: '7 Tahapan Penanganan Kasus & Pencatatan Yustisia/SKP',
    regulasi: 'Permen ATR/BPN Nomor 21 Tahun 2020 (Pasal 1, 16–19, 39, 50, 53)',
    sumberNotebook: 'Penanganan dan Penyelesaian Kasus Pertanahan',
    serviceIds: ['s51', 's54', 's55'],
    ringkasan:
      'Penanganan Sengketa, Konflik, dan Perkara mengikuti 7 tahapan: Pengkajian → Gelar Awal → Penelitian → Ekspos Hasil Penelitian → Rapat Koordinasi → Gelar Akhir → Penyelesaian (Kriteria K1/K2/K3). Kasus dicatat dalam sistem informasi Penanganan Kasus (Seksi V di Kantah, Bidang V di Kanwil, Ditjen VII di Pusat). Pelaksanaan hasil mediasi wajib melampirkan Putusan Perdamaian, Akta Perdamaian, dan dokumen tanah objek kasus.',
  },
  {
    id: 'opt_ppat_7hk_5hk',
    judul: 'Batas Penyampaian & Pemeriksaan Akta PPAT Elektronik',
    regulasi: 'Permen ATR/BPN Nomor 3 Tahun 2023 Pasal 25–27',
    sumberNotebook: 'Penanganan dan Penyelesaian Kasus Pertanahan',
    serviceIds: ['s1', 's3', 's4', 's5', 's6', 's63'],
    ringkasan:
      'Penyampaian akta PPAT secara elektronik paling lambat 7 (tujuh) hari kerja sejak tanggal ditandatangani (Pasal 25). Pemeriksaan permohonan oleh petugas dilakukan paling lama 5 (lima) hari kerja sejak permohonan terkonfirmasi (Pasal 26–27); apabila lewat 5 hari kerja tanpa penolakan/koreksi, permohonan dianggap disetujui (fiktif positif) sesuai ketentuan.',
  },
];

export const NOTEBOOK_OPT_BY_SERVICE: Record<string, string> = {
  s59: 'Pembatalan KKPR (PP 34/2026 Pasal 276): dapat dibatalkan karena tidak sesuai prosedur, tidak sesuai RTR, ketidaksesuaian data, inisiasi pemegang, tidak melapor berkala, atau perubahan RTR (ganti kerugian layak untuk huruf b & f).',
  s60: 'Pembatalan KKPR (PP 34/2026 Pasal 276): dapat dibatalkan karena tidak sesuai prosedur, tidak sesuai RTR, ketidaksesuaian data, inisiasi pemegang, tidak melapor berkala, atau perubahan RTR (ganti kerugian layak untuk huruf b & f).',
  s61: 'Pembatalan KKPR (PP 34/2026 Pasal 276): sinkronisasi alasan pembatalan KKPR & perubahan RTR terhadap objek LSD.',
  s51: 'Penanganan Kasus (Permen ATR/BPN 21/2020): 7 tahapan (Pengkajian, Gelar Awal, Penelitian, Ekspos, Rakor, Gelar Akhir, Penyelesaian) & pencatatan di aplikasi Penanganan Kasus (Yustisia/SKP).',
  s54: 'Penanganan Kasus (Permen ATR/BPN 21/2020): blokir terkait sengketa/konflik/perkara dicatat & dimonitor mengikuti 7 tahapan penyelesaian kasus.',
  s55: 'Penanganan Kasus (Permen ATR/BPN 21/2020): penghapusan blokir hasil mediasi melampirkan Putusan/Akta Perdamaian & dokumen tanah objek kasus.',
  s1: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
  s3: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
  s4: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
  s5: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
  s6: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
  s63: 'PPAT Elektronik (Permen ATR/BPN 3/2023 Pasal 25–27): penyampaian akta maks. 7 HK sejak ditandatangani; pemeriksaan maks. 5 HK sejak terkonfirmasi (lewat 5 HK dianggap disetujui / fiktif positif).',
};

export function getOptimizationsForService(serviceId: string): RegulatoryOptimizationV211[] {
  return OPTIMASI_REGULASI_V211.filter((opt) => opt.serviceIds.includes(serviceId));
}

export function buildServiceUraianAturan(srv: ServiceDef): string {
  const reqSummary =
    srv.baseReqs.length > 0
      ? `Persyaratan dasar (${srv.baseReqs.length} item): ${srv.baseReqs.slice(0, 4).join('; ')}${
          srv.baseReqs.length > 4 ? '; dll.' : '.'
        }`
      : 'Persyaratan mengikuti ketentuan pada formulir layanan.';
  return `Dasar hukum: ${srv.dasar}. Estimasi penyelesaian (SLA): ${srv.sla}. ${reqSummary}`;
}
