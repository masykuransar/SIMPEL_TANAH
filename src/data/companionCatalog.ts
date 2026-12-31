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
    title: 'Surat Kuasa Khusus Pengurusan Berkas Pertanahan',
    reg: 'KUHPerdata Pasal 1792–1819 jo. PMNA/Ka.BPN No. 3/1997, SE Ka.BPN No. 500-1731 (2011) & Inmendagri No. 14/1982',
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

  // Upgrade Syarat Khusus Berkas Pendamping (v3.0.0-companion-upgrade: +14 Templat -> 55 Total)
  daftar_perolehan_18: {
    title: '[DPT-IA] Daftar Perolehan Tanah (> 5 Bidang)',
    reg: 'Format Resmi Lampiran I.A Permen ATR/BPN No. 18 Tahun 2021 (Pasal 18 ayat (1))',
  },
  pelepasan_hak_ixf: {
    title: '[PH-IXF] Surat Pernyataan Pelepasan Hak Atas Tanah / Hak Pengelolaan kepada Negara',
    reg: 'Format Resmi Lampiran IX.F Permen ATR/BPN No. 18 Tahun 2021 (Pasal 183 ayat (4) jo. Pasal 20 ayat (1) huruf b Permen 5/2025 jo. 9/2025)',
  },
  ubah_poligon_ptp_20: {
    title: '[PTP-20] Surat Permohonan Perubahan Data Poligon Permohonan PTP',
    reg: 'Format Resmi Lampiran 20 Juknis Layanan Pertimbangan Teknis Pertanahan TA 2025/2026',
  },
  kesediaan_rrr_sempadan: {
    title: '[TORA-RRR] Surat Pernyataan Kesediaan Mematuhi Ketentuan RRR Kawasan Lindung Sempadan',
    reg: 'Juklak Kegiatan Redistribusi Tanah Tahun 2026 (hal. 61 & 68–69)',
  },
  persetujuan_kreditur_ht: {
    title: '[HT-104A] Draft Surat Persetujuan Tertulis Pemegang Hak Tanggungan (Kreditur)',
    reg: 'Pasal 104A Permen ATR/BPN No. 16/2021, Pasal 48–50 PP No. 24/1997, & Perkaban No. 1/2010',
  },
  persetujuan_roya_parsial: {
    title: '[HT-ROYA] Draft Surat Persetujuan Roya Parsial & Daftar Bidang/Unit Dihapus dari HT',
    reg: 'Pasal 2 ayat (2) UU No. 4/1996 (UUHT) jo. Juknis PMNA/KBPN No. 3/1997 Buku III hal. 239–251',
  },
  akta_pembagian_waris_111: {
    title: '[WRS-111] Akta Pembagian Waris di Bawah Tangan (Ahli Waris > 1 Orang)',
    reg: 'Pasal 111 ayat (2)–(5) Permen ATR/BPN No. 16 Tahun 2021',
  },
  pernyataan_ahli_waris_111: {
    title: '[WRS-SKW] Surat Pernyataan Ahli Waris di Bawah Tangan (2 Saksi, Diketahui Lurah & Camat)',
    reg: 'Pasal 111 ayat (1) huruf c angka 4 Permen ATR/BPN No. 16/2021 jo. Pasal 150 & 154–155 Permen 18/2021',
  },
  pemberitahuan_persetujuan_hpl: {
    title: '[HPL-49] Surat Permohonan Rekomendasi/Persetujuan atau Pemberitahuan Lelang kepada Pemegang HPL',
    reg: 'Pasal 49 ayat (1)–(3) & Pasal 125 ayat (2) huruf c Permen ATR/BPN No. 18/2021 jo. Pasal 3 ayat (3) & Pasal 9 Permen 2/2017',
  },
  kesediaan_serah_20persen_hgu: {
    title: '[HGU-165] Surat Pernyataan Kesediaan Menyerahkan Paling Sedikit 20% Luas HGU kepada Negara (Revisi RTR)',
    reg: 'Pasal 165 Permen ATR/BPN No. 18 Tahun 2021',
  },
  surat_keterangan_mbr_lurah: {
    title: '[MBR-13] Draft Surat Keterangan Masyarakat Berpenghasilan Rendah (MBR) dari Kepala Desa / Lurah',
    reg: 'SEB Menteri ATR/BPN No. 13/SE-HR.01/VII/2026 (Bagian V.A.2.c) jo. Permen PKP 5/2025, Permen PKP 1/2026 & Inpres 4/2025',
  },
  permohonan_ubah_batal_pbt: {
    title: '[PBT-35B] Surat Permohonan Perubahan dan/atau Pembatalan Peta Bidang Tanah (PBT)',
    reg: 'Pasal 35B ayat (1) huruf b Permen ATR/BPN No. 16 Tahun 2021',
  },
  permohonan_izin_menteri_wna: {
    title: '[WNA-186] Surat Permohonan Izin Menteri ATR/BPN atas Hunian Rumah Tapak WNA (> 1 Bidang / > 2.000 m²)',
    reg: 'Pasal 186 ayat (2) Permen ATR/BPN No. 18 Tahun 2021',
  },
  permohonan_izin_wakaf_pasal5: {
    title: '[WKF-05] Surat Permohonan Izin Tertulis Pejabat Berwenang untuk Mewakafkan Tanah',
    reg: 'Pasal 5 Permen ATR/BPN No. 2 Tahun 2017',
  },

  // Upgrade Gelombang 2 (v2.13.0-wave2-addon: +4 Templat -> 61 Total)
  pernyataan_csr_tjsl: {
    title: '[CSR-74] Surat Pernyataan Kesanggupan / Ringkasan Pelaksanaan CSR (TJSL) Badan Hukum SDA',
    reg: 'Pasal 74 UU No. 40/2007 (UU PT), Pasal 73 ayat (1) huruf h & Lampiran VIII Permen ATR/BPN No. 18/2021',
  },
  pernyataan_pulau_kecil_17: {
    title: '[PKS-17] Surat Pernyataan Kepatuhan Batas Penguasaan Pulau Kecil (≤70%) & Kawasan Lindung (≥30%)',
    reg: 'Pasal 9 ayat (2) Permen ATR/BPN No. 17/2016 tentang Penataan Pertanahan di Wilayah Pesisir dan Pulau-Pulau Kecil',
  },
  permohonan_ubah_komoditas_hgu: {
    title: '[HGU-KMD] Draft Surat Permohonan Persetujuan Perubahan Komoditas Usaha HGU (ke Instansi Teknis)',
    reg: 'Pasal 73 ayat (1) huruf c angka 2 Permen ATR/BPN No. 18/2021',
  },
  pernyataan_hgb_mbr_bh: {
    title: '[MBR-BH] Surat Pernyataan Peruntukan Pembangunan Rumah bagi MBR (Badan Hukum / Pengembang)',
    reg: 'PP No. 64/2016 jo. Pasal 12 ayat (1) huruf c Permen ATR/BPN No. 9/2025 (Kewenangan Kepala Kantah tanpa batas luas)',
  },

  // Upgrade Juknis & SE Aktif (v3.0.0-juknis-se-upgrade: +11 Templat -> 72 Total)
  permohonan_kkpr_nonberusaha: {
    title: '[KKPR-13] Surat Permohonan KKPR untuk Kegiatan Nonberusaha (Kewenangan Daerah/Pusat)',
    reg: 'Lampiran I Petunjuk Teknis No. 13/Juknis-PF.01/XII/2023 (hal. 116-117)',
  },
  permohonan_perpanjangan_pemutakhiran_kkpr: {
    title: '[KKPR-03A] Surat Permohonan Perpanjangan / Pemutakhiran KKPR Secara Non-Elektronik',
    reg: 'Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28-33)',
  },
  sptjm_kkpr_3_2025: {
    title: '[KKPR-03B] SPTJM Kebenaran Data & Informasi Usulan Perpanjangan/Pemutakhiran KKPR',
    reg: 'Lampiran II SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 28-33)',
  },
  daftar_bukti_tanah_kkpr_vi: {
    title: '[KKPR-03C] Tabel Daftar Bukti Pemilikan/Penguasaan Tanah & Spesifikasi Atribut SHP KKPR',
    reg: 'Lampiran VI SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (hal. 44-45)',
  },
  sla_kjsb_17_2022: {
    title: '[KJSB-17] Service Level Agreement (SLA) Surveyor Berlisensi dan Pemohon',
    reg: 'Lampiran I SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022 (hal. 5)',
  },
  surat_ket_psr_non_hgu: {
    title: '[PSR-02] Permohonan & Konsep Surat Keterangan Tidak Berada di Lahan HGU (Program PSR)',
    reg: 'Lampiran I SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023 (hal. 2-3)',
  },
  formulir_pendaftaran_ptsl: {
    title: '[PTSL-01] Formulir Pendaftaran PTSL (Konversi/Penegasan/Pengakuan/Pemberian Hak)',
    reg: 'Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 95)',
  },
  ba_tandabatas_gemapatas: {
    title: '[PTSL-02] Berita Acara Pemasangan dan Persetujuan Tanda Batas (GEMAPATAS)',
    reg: 'Lampiran 5 Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 86)',
  },
  sanggahan_pengumuman_ptsl: {
    title: '[PTSL-03] Surat Sanggahan / Keberatan atas Pengumuman Data Fisik & Yuridis',
    reg: 'Petunjuk Teknis No. 3/Juknis-HK.02/III/2023 (hal. 103)',
  },
  pernyataan_penggunaan_info_el: {
    title: '[INFO-05] Surat Pernyataan Penggunaan Informasi Pertanahan / Nilai Tanah Elektronik',
    reg: 'Petunjuk Teknis No. 5/Juknis-100.HK.02/VIII/2021 (hal. 27)',
  },
  ba_alih_media_warkah: {
    title: '[WRK-05] Berita Acara Alih Media Warkah & Daftar Arsip Alih Media (Internal Kantah)',
    reg: 'Lampiran III & IV SE No. 5/SE-100.TU.02.01/VIII/2019 (hal. 10-11)',
  },

  // Upgrade Permen ATR/BPN Nomor 13 Tahun 2026 (+4 Templat -> 80 Total)
  permohonan_keringanan_pnbp_13_2026: {
    title: '[PNBP-13A] Surat Permohonan Keringanan PNBP Terutang (Kepada Menteri ATR/Kepala BPN)',
    reg: 'Lampiran I Huruf a Permen ATR/BPN No. 13 Tahun 2026 (hal. 18-20)',
  },
  pernyataan_kesulitan_pnbp_13_2026: {
    title: '[PNBP-13B] Surat Pernyataan Kesulitan Pembayaran / Likuiditas / Dampak Kebijakan Pemerintah',
    reg: 'Lampiran I Huruf b Permen ATR/BPN No. 13 Tahun 2026 (hal. 21-22)',
  },
  pernyataan_non_peradilan_pnbp_13_2026: {
    title: '[PNBP-13C] Surat Pernyataan Tidak Dalam Proses Peradilan & SPTJM Kebenaran Data/Dokumen',
    reg: 'Lampiran I Huruf c & Pasal 7 Permen ATR/BPN No. 13 Tahun 2026 (hal. 23)',
  },
  usulan_skema_angsuran_pnbp_13_2026: {
    title: '[PNBP-13D] Lampiran Usulan Skema Angsuran / Penundaan & Penjelasan Kemampuan Keuangan (UMKM/Perorangan)',
    reg: 'Pasal 7, 18–20 & Lampiran I Huruf e Permen ATR/BPN No. 13 Tahun 2026',
  },
};
