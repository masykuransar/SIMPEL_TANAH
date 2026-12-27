import { CompanionMeta } from '../types';

export const COMPANION_CATALOG: Record<string, CompanionMeta> = {
  // Permen 16/2021 & Juknis 2021
  tandabatas16: {
    title: 'Surat Pernyataan Pemasangan Tanda Batas & Persetujuan Pemilik Berbatasan',
    reg: 'Lampiran I Permen ATR/BPN No. 16 Tahun 2021 jo. Lampiran I Juknis 2021',
  },
  sppfbt16: {
    title: 'Surat Pernyataan Penguasaan Fisik Bidang Tanah (Sporadik: Klausul Tidak Sengketa)',
    reg: 'Lampiran III Permen ATR/BPN No. 16 Tahun 2021 (Pasal 76A ayat 4–7)',
  },
  tidaksengketa_besar: {
    title: 'Surat Pernyataan Tidak Sengketa (Bidang > 1.000 Ha)',
    reg: 'Lampiran VI Butir 8 Juknis Pengukuran Berbasis Mitigasi Risiko 2021',
  },

  // Patch Tahap 1 (Klaster A): A1 & A2
  pernyataan_pertanian_99: {
    title: '[A1] Surat Pernyataan Calon Penerima Hak atas Tanah Pertanian',
    reg: 'Pasal 99 ayat (1) Permen ATR/BPN No. 16 Tahun 2021',
  },
  pernyataan_perkara_126: {
    title: '[A2] Surat Pernyataan Para Pihak atas Objek dalam Perkara Pengadilan',
    reg: 'Pasal 126 ayat (2)-(3) Permen ATR/BPN No. 16 Tahun 2021',
  },

  // Patch Tahap 2 (Klaster B1): B1, B2, B3
  pernyataan_bo_hgu: {
    title: '[B1] Surat Pernyataan Pemilik Manfaat (Beneficial Ownership)',
    reg: 'Pasal 64 ayat (1) huruf h & Pasal 73 ayat (1) huruf j Permen ATR/BPN No. 18/2021 jo. Perpres No. 13/2018',
  },
  pelepasan_sebagian_hpl: {
    title: '[B2] Pelepasan Sebagian HPL & Persetujuan Permohonan Hak Milik',
    reg: 'Format Resmi Lampiran II.B Permen ATR/BPN No. 18 Tahun 2021',
  },
  draft_akta_sppfbt_bh: {
    title: '[B3] Konsep Klausul Akta Notariil SPPFBT Badan Hukum (HGU/HGB/HP)',
    reg: 'Pasal 64, 73, 88, 98, 114, & 125 Permen ATR/BPN No. 18 Tahun 2021',
  },

  // Patch Tahap 3 (Klaster B2): B4, B5, B6
  pernyataan_bukan_aset_bmn: {
    title: '[B4] Surat Pernyataan Tanah Bukan Aset BMN/BMD atau BUMN/BUMD',
    reg: 'Pasal 155 & Lampiran VIII Permen ATR/BPN No. 18 Tahun 2021',
  },
  pernyataan_wakaf_nazhir: {
    title: '[B5] Surat Pernyataan Nazhir Bebas Sengketa / Perkara / Sita / Jaminan',
    reg: 'Pasal 7, 8, 9, & 12 Permen ATR/BPN No. 2 Tahun 2017',
  },
  persetujuan_ganti_nazhir: {
    title: '[B6] Surat Persetujuan Wakif / Ahli Waris Penggantian Nazhir',
    reg: 'Pasal 13 ayat (2) huruf c Permen ATR/BPN No. 2 Tahun 2017',
  },

  // Patch Tahap 4 (Klaster C): C1 s.d. C7
  keaslian_19: {
    title: '[C1] Surat Pernyataan Pemegang Hak: Keaslian Sertipikat (3 Poin Baku)',
    reg: 'Pasal 5 ayat (2) huruf c Permen ATR/BPN No. 19 Tahun 2020',
  },
  pernyataan_htel_lamp1: {
    title: '[C2] Surat Pernyataan Pertanggungjawaban Dokumen Elektronik PPAT (HT-el)',
    reg: 'Lampiran I Permen ATR/BPN No. 5 Tahun 2020',
  },
  pernyataan_reputasi_176: {
    title: '[C3] Surat Pernyataan 5 Butir Reputasi Baik Calon Penerima Izin Peralihan',
    reg: 'Pasal 175 huruf c, Pasal 184 huruf c, & Lampiran IX Permen ATR/BPN No. 18 Tahun 2021',
  },
  kesediaan_pelepasan_ptp: {
    title: '[C4] Surat Pernyataan Kesediaan Pemilik Tanah Dilepaskan Haknya (PTP)',
    reg: 'Juknis Layanan Pertimbangan Teknis Pertanahan TA 2025',
  },
  pernyataan_rekonstruksi_17: {
    title: '[C5] Surat Pernyataan Melaksanakan Rekonstruksi / Reklamasi Tanah Musnah',
    reg: 'Format Resmi Lampiran VI Permen ATR/BPN No. 17 Tahun 2021',
  },
  komitmen_lsd_3tahun: {
    title: '[C6] Surat Pernyataan Komitmen Pembangunan Maks. 3 Tahun (Rekomendasi LSD)',
    reg: 'Pasal 13 ayat (3) & Lampiran VI Permen ATR/BPN No. 2/2024 jo. Perpres 4/2026',
  },
  permohonan_pnbp_25: {
    title: '[C7] Surat Permohonan Pengenaan Tarif PNBP Pihak Tertentu (Tabel Resmi)',
    reg: 'Lampiran Permen ATR/BPN No. 25 Tahun 2016',
  },

  // Templat Standar Bawaan & Sync 2026
  sppfbt: {
    title: 'Surat Pernyataan Penguasaan Fisik Bidang Tanah Perorangan (Lampiran I.E.1)',
    reg: 'Lampiran I.E.1 Permen ATR/BPN No. 18 Tahun 2021',
  },
  sppfbt_aset_instansi: {
    title: '[ASET] Surat Pernyataan Penguasaan Fisik Aset Instansi Pemerintah / BUMN / BUMD',
    reg: 'Lampiran SE Menteri ATR/BPN No. 1855/15.1/IV/2016 jo. Pasal 34 & 115 Permen ATR/BPN No. 18 Tahun 2021',
  },
  akta_hgu: {
    title: 'Surat Pernyataan Penguasaan Fisik & 17 Klausul Wajib HGU Perorangan',
    reg: 'Pasal 64 ayat (1) huruf g & Lampiran I.E.1 Permen ATR/BPN No. 18 Tahun 2021',
  },
  perintis: {
    title: 'Surat Pernyataan Kesanggupan Subjek Penerima Redistribusi Tanah (TORA)',
    reg: 'UU No. 10 Tahun 2026 Pasal 27 & 36(4) jo. Perpres No. 62 Tahun 2023 & Juklak TORA 2026',
  },
  kepmen1339: {
    title: 'Surat Pernyataan Rumah Tinggal / Ruko / Rukan (Peningkatan Hak ke HM)',
    reg: 'Kepmen ATR/BPN No. 1339/SK-HK.02/X/2022 & Lampiran VIII Permen ATR/BPN No. 18 Tahun 2021',
  },
  keaslian: {
    title: 'SPTJM Keaslian Dokumen & Kesesuaian Unggahan Elektronik (PDF ≥150 DPI)',
    reg: 'Permen ATR/BPN No. 3 Tahun 2023 Pasal 8(2), 23(2), 25(4) & Standar Pelayanan Kantah',
  },
  sppkd_perintis_1803: {
    title: '[PERINTIS] Surat Pernyataan Pertanggungjawaban Keabsahan Data & Dokumen Elektronik PPAT',
    reg: 'Kepmen ATR/BPN No. 1803/SK-HR.01/VIII/2026 Bab IV.A.5 & Bab VIII.A.12',
  },
  blokir13: {
    title: 'Formulir Permohonan & Pernyataan Pencatatan Blokir (Klausul Hapus 30 Hari)',
    reg: 'Pasal 4 ayat (2), Pasal 6, & Pasal 13 Permen ATR/BPN No. 13 Tahun 2017',
  },
  hilang: {
    title: 'Surat Pernyataan Sertipikat Hilang di Bawah Sumpah',
    reg: 'PP No. 24 Tahun 1997 Pasal 59',
  },
  kuasa: {
    title: 'Surat Kuasa Pengurusan Berkas Pertanahan',
    reg: 'PMNA/Ka.BPN No. 3 Tahun 1997 jo. SE Ka.BPN No. 500-1731 (2011)',
  },
  pernyataan_merger: {
    title: 'Surat Pernyataan Penggabungan (Merger) Bidang Tanah',
    reg: 'PP No. 24 Tahun 1997 Pasal 50',
  },
  rencana_ptp: {
    title: 'Formulir Permohonan & Rencana Penggunaan Tanah (PTP)',
    reg: 'Lampiran II Permen ATR/BPN No. 12 Tahun 2021 jo. Lampiran 2 Juknis PTP TA 2025',
  },
  pernyataan_ganti_nama: {
    title: 'Surat Pernyataan Perubahan Nama Pemegang Hak',
    reg: 'PP No. 24 Tahun 1997 & Perkaban No. 1 Tahun 2010',
  },
  tandabatas_mha_14: {
    title: '[MHA-1] Surat Pernyataan Pemasangan Tanda Batas & Persetujuan Batas (MHA)',
    reg: 'Lampiran I Permen ATR/BPN No. 14 Tahun 2024',
  },
  sppfbt_mha_14: {
    title: '[MHA-2] SPPFBT Kelompok Anggota Masyarakat Hukum Adat (12 Butir Resmi)',
    reg: 'Lampiran V.B Permen ATR/BPN No. 14 Tahun 2024',
  },
  permohonan_hpl_ulayat_14: {
    title: '[MHA-3] Surat Permohonan HPL Atas Tanah Ulayat & Kerangka DP3T MHA',
    reg: 'Lampiran III.A & Lampiran III.B Permen ATR/BPN No. 14 Tahun 2024',
  },
  sppfbt_kesatuan_mha_14: {
    title: '[MHA-4] SPPFBT Kesatuan Masyarakat Hukum Adat — HPL Tanah Ulayat (12 Butir Resmi)',
    reg: 'Pasal 18 ayat (3) huruf f & Lampiran III.C Permen ATR/BPN No. 14 Tahun 2024',
  },
  formulir_pengaduan_4: {
    title: '[PGD] Formulir Pengaduan Layanan / Kasus Pertanahan',
    reg: 'Pasal 4 Permen ATR/BPN No. 4 Tahun 2022',
  },
  nazhir_sementara_tora: {
    title: '[TORA-1] Surat Penunjukan & Pernyataan Nazhir Sementara Tanah Wakaf TORA',
    reg: 'Lampiran 10 Juklak Redistribusi Tanah TA 2025/2026',
  },
  bphtb_terutang_tora: {
    title: '[TORA-2] Surat Pernyataan BPHTB Terutang (Penerima Redistribusi Tanah)',
    reg: 'Juklak Redistribusi Tanah TA 2025/2026',
  },
  permohonan_lsd_lamp6: {
    title: '[LSD-1] Formulir Permohonan Rekomendasi Perubahan Penggunaan Tanah pada LSD',
    reg: 'Format Resmi Lampiran VI Permen ATR/BPN No. 2 Tahun 2024 jo. Perpres 4/2026',
  },
  pernyataan_perairan_198: {
    title: '[AIR] Surat Pernyataan Penguasaan Wilayah Perairan Turun-Temurun ≥20 Tahun',
    reg: 'Pasal 198 ayat (2) Permen ATR/BPN No. 18 Tahun 2021 jo. SE HT.03/757/VI/2022',
  },
  persetujuan_tora_bbt_lamp3: {
    title: '[TORA-3] Surat Pernyataan Persetujuan Subjek TORA di atas HPL Badan Bank Tanah (Individual)',
    reg: 'Lampiran 3 Juklak Penetapan TORA Tahun 2026',
  },
  pelepasan_pengadaan_lxiii: {
    title: '[PTKU] Surat Pernyataan Pelepasan / Penyerahan Hak Objek Pengadaan Tanah (SPTJM)',
    reg: 'Angka LXIII Lampiran, Pasal 130 ayat (3), & Pasal 132 ayat (1) huruf b Permen ATR/BPN No. 19 Tahun 2021',
  },
  keberatan_znt_2026: {
    title: '[ZNT] Formulir Pengaduan Keberatan Informasi Nilai Tanah (Peta ZNT)',
    reg: 'Pasal 56–60 Permen ATR/BPN No. 3 Tahun 2026 jo. Bab VI.3 Juknis ZNT TA 2026',
  },
  formulir_ppid_32: {
    title: '[PPID] Formulir Permohonan Informasi Publik / Informasi Tata Ruang',
    reg: 'Lampiran III Permen ATR/BPN No. 32 Tahun 2021 jo. Permen ATR/BPN No. 3 Tahun 2025',
  },
  daftar_pengeluaran_riil_tak: {
    title: '[TAK-1] Daftar Pengeluaran Riil Biaya Lapangan / TAK (Bukan PNBP)',
    reg: 'Lampiran IX PMK 113/PMK.05/2012 jo. Pasal 36D PMK 119/2023 & Pasal 21 PP 128/2015',
  },
  pernyataan_tutup_berkas_ukur: {
    title: '[UKUR-2026] Surat Pernyataan Penutupan Berkas & Tidak Menuntut Pengembalian PNBP',
    reg: 'Surat Dirjen SPPR No. B/UK.01.01/40-300.14/III/2026 (3 Maret 2026)',
  },
  pernyataan_kurang_bayar_bphtb: {
    title: '[BPHTB-16] Surat Pernyataan Kesediaan Membayar Kekurangan Bayar BPHTB (8 Butir Resmi)',
    reg: 'Lampiran SEB ATR/BPN No. 16/SE-HR.01/VIII/2026 & Mendagri No. 900.1.13.1/5782/SJ',
  },
};
