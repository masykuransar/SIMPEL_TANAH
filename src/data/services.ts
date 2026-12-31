import { MapServiceProfile, PnbpRule, ServiceDef, ServiceGroup, ServiceSchemeDef } from '../types';

export const SERVICE_GROUPS: ServiceGroup[] = [
  { id: 'g1', name: '1. Peralihan Hak (Balik Nama)' },
  { id: 'g2', name: '2. Mutasi Bidang Tanah' },
  { id: 'g3', name: '3. Konversi, Pengakuan, Wakaf & PTSL' },
  { id: 'g4', name: '4. Pemberian Hak Atas Tanah' },
  { id: 'g5', name: '5. Perpanjangan & Pembaruan Hak' },
  { id: 'g6', name: '6. Perubahan Hak Atas Tanah' },
  { id: 'g7', name: '7. Hak Tanggungan & Roya' },
  { id: 'g8', name: '8. Penggantian Sertipikat (el)' },
  { id: 'g9', name: '9. Pengukuran & Pemetaan' },
  { id: 'g10', name: '10. Informasi, Pengecekan & Pengaduan' },
  { id: 'g11', name: '11. Blokir, Sita, PPJB & Catatan' },
  { id: 'g12', name: '12. Pertimbangan Teknis (PTP), LSD & KKPR' },
  { id: 'g13', name: '13. Rumah Susun (HMSRS)' },
  { id: 'g14', name: '14. PERINTIS, Ulayat, Musnah & PNBP' },
];

export const POPULAR_SERVICE_IDS = ['s1', 's45', 's12', 's35', 's49', 's64b'];

export const SERVICES: ServiceDef[] = [
  // G1: Peralihan Hak (s1-s8)
  { id: 's1', group: 'g1', name: 'Peralihan Hak: Jual Beli', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023 Pasal 23–28; SEB 16/SE-HR.01/VIII/2026 (BPHTB)', baseReqs: ['Formulir Permohonan ditandatangani pemohon/kuasa', 'Fotokopi KTP & KK Penjual dan Pembeli (atau Akta & Pengesahan BH)', 'Sertipikat Asli (atau cetakan blangko kertas pengaman Sertipikat-el bila memegang edisi cetak — Pasal 28(3) Permen 3/2023)', 'Akta Jual Beli (AJB) dari PPAT', 'Bukti lunas SSB BPHTB & SSP PPh Final', 'SPPT PBB tahun berjalan'] },
  { id: 's2', group: 'g1', name: 'Peralihan Hak: Pewarisan', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021 Pasal 111; Permen ATR/BPN 3/2023 Pasal 23(4); SEB 16/SE-HR.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK para Ahli Waris', 'Sertipikat Asli atas nama Pewaris (atau alat bukti pemilikan tanah lainnya)', 'Surat Kematian dari Lurah/Kades/RS/petugas kesehatan/instansi berwenang', 'Surat Tanda Bukti Ahli Waris (salah satu dari 6 bentuk sah Pasal 111 ayat (1) huruf c: wasiat; putusan pengadilan; penetapan hakim/ketua PN; surat pernyataan ahli waris + 2 saksi diketahui lurah & camat; akta keterangan hak mewaris Notaris; atau SKW Balai Harta Peninggalan)', 'Bukti lunas BPHTB Waris (jika terutang)', 'SPPT PBB tahun berjalan'] },
  { id: 's3', group: 'g1', name: 'Peralihan Hak: Hibah', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023 Pasal 25–28; SEB 16/SE-HR.01/VIII/2026 (BPHTB)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemberi & Penerima Hibah', 'Sertipikat Asli', 'Akta Hibah dari PPAT', 'Bukti lunas BPHTB & PPh Final / SKB (jika terutang)', 'SPPT PBB tahun berjalan'] },
  { id: 's4', group: 'g1', name: 'Peralihan Hak: Tukar Menukar', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023 Pasal 25–28; SEB 16/SE-HR.01/VIII/2026 (BPHTB)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK para pihak', 'Sertipikat Asli kedua bidang', 'Akta Tukar Menukar PPAT', 'Bukti lunas BPHTB & PPh Final', 'SPPT PBB tahun berjalan'] },
  { id: 's5', group: 'g1', name: 'Peralihan Hak: Pembagian Hak Bersama (APHB)', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023 Pasal 25–28; SEB 16/SE-HR.01/VIII/2026 (BPHTB)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK seluruh pemegang hak bersama', 'Sertipikat Asli', 'Akta Pembagian Hak Bersama (APHB) PPAT', 'Bukti lunas BPHTB & PPh Final (atas nilai lebih bagian yang diterima)', 'SPPT PBB tahun berjalan'] },
  { id: 's6', group: 'g1', name: 'Peralihan Hak: Pemasukan ke Dalam Perusahaan (Inbreng)', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023 Pasal 25–28; SE 6/SE-HM.01/IX/2019 (BO); SEB 16/SE-HR.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Akta Inbreng PPAT', 'Akta Pendirian & Pengesahan Badan Hukum beserta NIB OSS', 'Sertipikat Asli', 'Bukti lunas BPHTB & PPh Final', 'SPPT PBB tahun berjalan'] },
  { id: 's7', group: 'g1', name: 'Peralihan Hak: Lelang', sla: '5 Hari Kerja', dasar: 'PP 24/1997 jo. Permen ATR/BPN 16/2021; Permen ATR/BPN 3/2023; Lamp. II Perkaban 1/2010; SEB 16/SE-HR.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Kutipan Risalah Lelang dari KPKNL', 'Sertipikat Asli (atau Surat Keterangan Kepala KPKNL alasan tidak diserahkannya sertipikat)', 'Bukti lunas BPHTB, PPh Final Lelang, & Kwitansi Pelunasan Lelang', 'SPPT PBB tahun berjalan', 'Putusan Pengadilan yang telah berkekuatan hukum tetap / Inkracht (khusus lelang eksekusi pengadilan)'] },
  { id: 's8', group: 'g1', name: 'Peralihan Hak karena Penggabungan (Merger), Peleburan, atau Pemisahan (Spin-off) Perseroan/Koperasi', sla: '5 Hari Kerja', dasar: 'PP 24/1997; Permen ATR/BPN 16/2021 Pasal 113; Permen ATR/BPN 3/2023; SE 6/SE-HM.01/IX/2019 (BO); SEB 16/SE-HR.01/VIII/2026', baseReqs: ['Formulir Permohonan ditandatangani Direksi/Pengurus atau kuasanya', 'Sertipikat asli Hak Atas Tanah, HMSRS, atau Hak Pengelolaan yang akan dialihkan', 'Akta Penggabungan, Peleburan, atau Pemisahan Perseroan atau Koperasi', 'Surat Pernyataan dari Direksi Perseroan atau Pengurus Koperasi hasil penggabungan/peleburan/pemisahan bahwa perbuatan hukum dilaksanakan TIDAK dengan likuidasi', 'Anggaran Dasar dari Perseroan atau Koperasi hasil penggabungan, peleburan, atau penerima pemisahan yang telah disahkan oleh pejabat yang berwenang', 'Anggaran Dasar dari MASING-MASING Perseroan atau Koperasi yang bergabung, melebur, atau melakukan pemisahan', 'Bukti pelunasan BPHTB (apabila terutang) & SPPT PBB tahun berjalan'] },

  // G2: Mutasi Bidang Tanah (s9-s11)
  { id: 's9', group: 'g2', name: 'Pemecahan Bidang Tanah', sla: '15 Hari Kerja', dasar: 'PP 24/1997 Pasal 48 jo. Permen ATR/BPN 16/2021 Pasal 42; Permen ATR/BPN 3/2023 Pasal 29', baseReqs: ['Formulir Permohonan (memuat alasan pemecahan)', 'Fotokopi KTP & KK Pemohon', 'Sertipikat Asli (ditarik/dinonaktifkan untuk diterbitkan Sertipikat-el bidang hasil pemecahan)', 'Rencana Tapak / Sketsa Pemecahan & SPPT PBB tahun berjalan'] },
  { id: 's10', group: 'g2', name: 'Pemisahan Bidang Tanah', sla: '15 Hari Kerja', dasar: 'PP 24/1997 Pasal 49 jo. Permen ATR/BPN 16/2021 Pasal 42; Permen ATR/BPN 3/2023 Pasal 29', baseReqs: ['Formulir Permohonan (memuat alasan pemisahan)', 'Fotokopi KTP & KK Pemohon', 'Sertipikat Asli (diterbitkan Sertipikat-el bidang terpisah & Sertipikat-el sisa induk edisi baru)', 'Sketsa Bidang yang Dipisahkan & SPPT PBB tahun berjalan'] },
  { id: 's11', group: 'g2', name: 'Penggabungan Bidang Tanah', sla: '15 Hari Kerja', dasar: 'PP 24/1997 Pasal 50 jo. Permen ATR/BPN 16/2021 Pasal 42; Permen ATR/BPN 3/2023 Pasal 29', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Seluruh Sertipikat Asli yang akan digabung (jenis hak sama, pemegang hak sama, sisa jangka waktu sama, tidak dibebani HT berbeda & berbatasan langsung — Pasal 50 PP 24/1997)'] },

  // G3: Konversi, Pengakuan & Wakaf (s12-s13b)
  { id: 's12', group: 'g3', name: 'Konversi / Pengakuan / Penegasan Hak Tanah Bekas Milik Adat (Sporadik)', sla: '98 Hari Kerja', dasar: 'PP 24/1997; PP 18/2021 Pasal 96–97; Permen ATR/BPN 16/2021 Pasal 76A & 86; SEB 13/SE-HR.01/VII/2026 (MBR)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Alat bukti tertulis tanah bekas milik adat sebagai PETUNJUK (Register Desa/Girik/Petuk/AJB lama)', 'SPPT PBB tahun berjalan', 'Fotokopi KTP 2 orang Saksi (non-keluarga s.d. derajat ke-2) & Tetangga Berbatasan'] },
  { id: 's13', group: 'g3', name: 'Pendaftaran Tanah Wakaf Belum Bersertipikat (Tanah Milik Adat / Tanah Negara)', sla: '57–98 Hari Kerja (Adat 98h / Negara 57h — Lamp. II Perkaban 1/2010)', dasar: 'UU 41/2004; PP 42/2006; Permen ATR/BPN 2/2017 Pasal 2, 7, 11 & 15', baseReqs: ['Surat Permohonan Pendaftaran / Penegasan Tanah Wakaf oleh PPAIW atas nama Nazhir (paling lama 30 hari sejak AIW/APAIW — Pasal 2 ayat (2))', 'Peta Bidang Tanah / Surat Ukur', 'Akta Ikrar Wakaf (AIW) atau Akta Pengganti Akta Ikrar Wakaf (APAIW)', 'Surat Pengesahan Nazhir dari instansi penyelenggara urusan agama tingkat kecamatan (KUA)', 'Surat Pernyataan dari Nazhir/Wakif ATAU Surat Keterangan Kepala Desa/Lurah/Tokoh Masyarakat bahwa tanah tidak dalam sengketa, perkara, sita, dan tidak dijaminkan'] },
  { id: 's13b', group: 'g3', name: 'Pendaftaran Wakaf Tanah Bersertipikat, Wakaf HMSRS, Tukar Ganti, & Penggantian Nazhir', sla: '5 Hari Kerja (Wakaf Terdaftar / HMSRS / Ganti Nazhir — Lamp. II Perkaban 1/2010) / 15 HK (Tukar Ganti)', dasar: 'UU 41/2004; PP 42/2006; Permen ATR/BPN 2/2017 Pasal 4, 6, 8, 9, 10, 12, & 13; Lamp. II Perkaban 1/2010', baseReqs: ['Identitas Pemohon / PPAIW / Nazhir (KTP)'] },

  // G4: Pemberian Hak Atas Tanah (s14-s28)
  { id: 's14', group: 'g4', name: 'Pemberian Hak Milik (HM) Perorangan', sla: '38 Hari Kerja (≤2,5 Ha) / 57 HK (Kanwil) / 97 HK (>2,5 Ha)', dasar: 'Permen ATR/BPN 18/2021 jo. Permen ATR/BPN 2/2025 Pasal 5; Permen ATR/BPN 5/2025 Pasal 5 & 10; SEB 13/SE-HR.01/VII/2026 (MBR)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon WNI', 'Alas hak / Surat Keterangan Penguasaan Tanah', 'Peta Bidang Tanah (PBT) jika sudah ada', 'SPPT PBB tahun berjalan'] },
  { id: 's15', group: 'g4', name: 'Pemberian Hak Milik (HM) Badan Hukum Khusus', sla: '38 Hari Kerja (≤50.000 m² Kanwil) / 97 HK (>50.000 m² Menteri)', dasar: 'PP 38/1963; Permen ATR/BPN 18/2021 Pasal 52 jo. Permen ATR/BPN 2/2025 Pasal 5(1)c; Permen 5/2025 Pasal 5 & 10', baseReqs: ['Formulir Permohonan', 'Akta Pendirian & Pengesahan Badan Hukum', 'Alas hak perolehan tanah', 'Peta Bidang Tanah (PBT)'] },
  { id: 's16', group: 'g4', name: 'Pemberian HGB Perorangan', sla: '38 Hari Kerja (Kantah) / 57 HK (Kanwil)', dasar: 'Permen ATR/BPN 18/2021 Pasal 85–88 jo. Permen 2/2025; Permen 9/2025 Pasal 7 & 12; SE 2/SE-HT.02.01/VI/2019 (CV)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK', 'Alas hak / KKPR (eks Izin Lokasi)', 'Peta Bidang Tanah (PBT)'] },
  { id: 's17', group: 'g4', name: 'Pemberian HGB Badan Hukum', sla: '38–97 Hari Kerja (Kantah 38h / Kanwil 57h / Pusat 97h)', dasar: 'Permen ATR/BPN 18/2021 Pasal 88, 89, 96, & 102 jo. Permen 2/2025; Permen 9/2025 Pasal 4B, 7 & 12; SE 6/SE-HM.01/IX/2019', baseReqs: ['Formulir Permohonan', 'Akta Pendirian, NIB OSS, & Pengesahan BH', 'KKPR (eks Izin Lokasi)', 'Bukti Perolehan Tanah / Pelepasan Hak', 'Peta Bidang Tanah (PBT)'] },
  { id: 's18', group: 'g4', name: 'Pemberian HGB di Atas HPL', sla: '38 Hari Kerja (5 HK pendaftaran SK di atas HPL)', dasar: 'Permen ATR/BPN 18/2021 Pasal 88–90 jo. Permen 2/2025; Permen 9/2025 Pasal 4B, 7 & 12 (termasuk kekhususan Batam & IKN)', baseReqs: ['Formulir Permohonan', 'Perjanjian Pemanfaatan Tanah (PPT) dengan Pemegang HPL', 'Rekomendasi Tertulis Pemegang HPL', 'Identitas Pemohon / Akta & Pengesahan Badan Hukum', 'Peta Bidang Tanah (PBT) / Surat Ukur'] },
  { id: 's19', group: 'g4', name: 'Pemberian HGU Perorangan', sla: '57 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 61–66; Permen ATR/BPN 5/2025 Pasal 11; Permen 15/2016 (Lahan Terbakar)', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & NPWP', 'Izin Usaha Perkebunan/Pertanian & KKPR', 'Peta Bidang Tanah (PBT)'] },
  { id: 's20', group: 'g4', name: 'Pemberian HGU Badan Hukum', sla: '57–97 Hari Kerja (Kanwil 57h / Dirjen & Menteri 97h)', dasar: 'Permen ATR/BPN 18/2021 Pasal 64 jo. Permen 2/2025; Permen 9/2025 Pasal 4A & 6; Perpres 13/2018; SE 6/SE-HM.01/IX/2019; Permen 15/2016; UU 10/2026 Pasal 48(1)', baseReqs: ['Formulir Permohonan', 'Akta Pendirian, NIB OSS, & Pengesahan BH', 'IUP / KKPR & Persetujuan Lingkungan (AMDAL/UKL-UPL)', 'Daftar Perolehan Tanah & Peta Bidang Tanah'] },
  { id: 's21', group: 'g4', name: 'Pemberian Hak Pakai (HP) Perorangan WNI', sla: '38 Hari Kerja (Kantah) / 57 HK (Kanwil)', dasar: 'Permen ATR/BPN 18/2021 Pasal 111–115 jo. Permen 2/2025; Permen 9/2025 Pasal 8 & 13', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK', 'Alas hak tanah', 'Peta Bidang Tanah (PBT)'] },
  { id: 's22', group: 'g4', name: 'Pemberian Hak Pakai (HP) Orang Asing / WNA', sla: '38 Hari Kerja', dasar: 'PP 18/2021; Permen ATR/BPN 18/2021 Pasal 185–188; Kepmen ATR/BPN 1241/SK-HK.02/IX/2022 (Batas Harga Minimal WNA)', baseReqs: ['Formulir Permohonan', 'Paspor, Visa, atau Izin Tinggal (KITAS/KITAP) yang masih berlaku', 'Bukti Perolehan Tanah (kategori rumah mewah memenuhi batasan harga minimal Kepmen 1241/2022)', 'Peta Bidang Tanah (PBT)'] },
  { id: 's23', group: 'g4', name: 'Pemberian Hak Pakai (HP) Instansi Pemerintah / Pemda', sla: '38 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 111(3) & 115; Permen 9/2025 Pasal 13(1)d; SE 1855/15.1/IV/2016 (Pernyataan Penguasaan Aset)', baseReqs: ['Formulir Permohonan oleh Penanggung Jawab Pengelola Aset', 'Surat Tugas / Identitas Pejabat & Dasar Pembentukan Lembaga', 'KIB / Daftar Inventaris Kekayaan Aset / Bukti Perolehan', 'Peta Bidang Tanah (PBT)'] },
  { id: 's24', group: 'g4', name: 'Pemberian Hak Pakai (HP) Badan Hukum', sla: '38–97 Hari Kerja (Kantah 38h / Kanwil 57h / Pusat 97h)', dasar: 'Permen ATR/BPN 18/2021 Pasal 114 & 125 jo. Permen 2/2025; Permen 9/2025 Pasal 4C, 8 & 13; SE 6/SE-HM.01/IX/2019', baseReqs: ['Formulir Permohonan', 'Akta Pendirian, Pengesahan BH & NIB OSS', 'Alas hak tanah & KKPR', 'Peta Bidang Tanah (PBT)'] },
  { id: 's25', group: 'g4', name: 'Pemberian Hak Pakai di Atas HPL', sla: '38 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 114–116 jo. Permen 2/2025; Permen 9/2025 Pasal 4C, 8 & 13 (termasuk kekhususan Batam & IKN)', baseReqs: ['Formulir Permohonan', 'Perjanjian Pemanfaatan Tanah (PPT) & Rekomendasi Pemegang HPL', 'Identitas Pemohon / Akta BH', 'Peta Bidang Tanah (PBT) / Surat Ukur'] },
  { id: 's26', group: 'g4', name: 'Pemberian Hak Pengelolaan (HPL) Instansi / Pemda', sla: '57 Hari Kerja', dasar: 'PP 18/2021 jo. Permen ATR/BPN 18/2021 Pasal 31–35; SE 1855/15.1/IV/2016 (Pernyataan Penguasaan Aset)', baseReqs: ['Formulir Permohonan ditujukan kepada Menteri melalui Kepala Kantah', 'Dasar Pembentukan Instansi/Pemda & Daftar Inventaris Kekayaan Aset', 'Rencana Peruntukan & Pemanfaatan Tanah (DP3T)', 'Peta Bidang Tanah (PBT)'] },
  { id: 's27', group: 'g4', name: 'Pemberian Hak Pengelolaan (HPL) BUMN / BUMD / Bank Tanah', sla: '57 Hari Kerja', dasar: 'PP 18/2021 jo. Permen ATR/BPN 18/2021 Pasal 31–35; SE 1855/15.1/IV/2016', baseReqs: ['Formulir Permohonan ditujukan kepada Menteri melalui Kepala Kantah', 'Akta & Pengesahan BUMN/BUMD (penyesuaian AD/ART Pasal 31)', 'Bukti Perolehan / Pelepasan Kawasan & DP3T', 'Peta Bidang Tanah (PBT)'] },
  { id: 's28', group: 'g4', name: 'Pemberian Hak Eks Tanah Terlantar / Redistribusi (TORA)', sla: '38 Hari Kerja', dasar: 'UU 10/2026 Pasal 27, 36(4) & 45 (Reforma Agraria); Perpres 62/2023; Juklak Redistribusi Tanah & Penetapan TORA 2026 (Surat Menteri No. B/LR.03.01/48/I/2026)', baseReqs: ['Formulir Permohonan & Identitas (KTP & KK) Calon Subjek Penerima', 'SK Penetapan Objek/Subjek Redistribusi Tanah (atau Berita Acara Sidang GTRA)', 'Bukti pelunasan BPHTB (atau Surat Pernyataan BPHTB Terutang apabila belum mampu)'] },

  // G5: Perpanjangan & Pembaruan Hak (s29-s34)
  { id: 's29', group: 'g5', name: 'Perpanjangan Jangka Waktu HGB', sla: '18 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 98 & 100 jo. Permen 2/2025; Permen 9/2025 Pasal 22(1)b; Juknis 1/Juknis-HK.02.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Sertipikat HGB Asli', 'Fotokopi KTP / Akta & Pengesahan BH', 'SPPT PBB tahun berjalan', 'IMB / PBG / SLF'] },
  { id: 's30', group: 'g5', name: 'Pembaruan Hak Guna Bangunan (HGB)', sla: '38 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 98 & 100 jo. Permen 2/2025; Permen 9/2025 Pasal 22(1)b; Juknis 1/Juknis-HK.02.01/VIII/2026', baseReqs: ['Formulir Permohonan (diajukan maks. 2 tahun setelah hak berakhir)', 'Sertipikat HGB Asli', 'Fotokopi KTP / Akta & Pengesahan BH', 'KKPR & SPPT PBB tahun berjalan'] },
  { id: 's31', group: 'g5', name: 'Perpanjangan Jangka Waktu HGU', sla: '49 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 73, 82, & 100 jo. Permen 9/2025 Pasal 4A, 6 & 22(1)b; Perpres 13/2018; SE 6/SE-HM.01/IX/2019; Juknis 1/2026', baseReqs: ['Formulir Permohonan', 'Sertipikat HGU Asli', 'Akta BH & IUP', 'Laporan Pelaksanaan Kewajiban Fasilitasi Kebun Masyarakat 20%'] },
  { id: 's32', group: 'g5', name: 'Pembaruan Hak Guna Usaha (HGU)', sla: '57 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 73, 82, & 100 jo. Permen 9/2025 Pasal 4A, 6 & 22(1)b; Perpres 13/2018; SE 6/SE-HM.01/IX/2019; Juknis 1/2026', baseReqs: ['Formulir Permohonan', 'Sertipikat HGU Asli', 'Akta BH, KKPR, & IUP'] },
  { id: 's33', group: 'g5', name: 'Perpanjangan Jangka Waktu Hak Pakai', sla: '18 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 125 & 100 jo. Permen 2/2025; Permen 9/2025 Pasal 22(1)b; Juknis 1/Juknis-HK.02.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Sertipikat HP Asli', 'Identitas Pemohon / Akta BH', 'SPPT PBB tahun berjalan'] },
  { id: 's34', group: 'g5', name: 'Pembaruan Hak Pakai', sla: '38 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 125 & 100 jo. Permen 2/2025; Permen 9/2025 Pasal 22(1)b; Juknis 1/Juknis-HK.02.01/VIII/2026', baseReqs: ['Formulir Permohonan', 'Sertipikat HP Asli', 'Identitas Pemohon / Akta BH', 'SPPT PBB tahun berjalan'] },

  // G6: Perubahan Hak (s35-s37b)
  { id: 's35', group: 'g6', name: 'Peningkatan Hak HGB ke HM (Rumah Tinggal / Ruko / Rumah Negara Gol. III)', sla: '5 Hari Kerja', dasar: 'PP 18/2021; Permen ATR/BPN 18/2021 Pasal 149–157 & Lamp. VIII; Kepmen 1339/SK-HK.02/X/2022; Kepmen 440/SK-HR.02/III/2023', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon WNI', 'SPPT PBB tahun berjalan'] },
  { id: 's36', group: 'g6', name: 'Peningkatan Hak Pakai ke HM (Rumah Tinggal / Ruko / Rumah Negara Gol. III)', sla: '5 Hari Kerja', dasar: 'PP 18/2021; Permen ATR/BPN 18/2021 Pasal 149–157 & Lamp. VIII; Kepmen 1339/SK-HK.02/X/2022; Kepmen 440/SK-HR.02/III/2023', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon WNI', 'SPPT PBB tahun berjalan'] },
  { id: 's37', group: 'g6', name: 'Perubahan Hak Silang (HM ke HGB/HP, HGB ke HP, atau HP ke HGB)', sla: '5 Hari Kerja (non-pelepasan) / sesuai Pemberian Hak (HM ke HGB/HP non-lelang)', dasar: 'Permen ATR/BPN 18/2021 Pasal 158–162 & Lamp. VIII.A.3 jo. Permen ATR/BPN 2/2025 Pasal 19A & Permen ATR/BPN 5/2025 Pasal 20', baseReqs: ['Formulir Permohonan Perubahan Hak sesuai Lampiran VIII.A.3 Permen ATR/BPN 18/2021', 'Sertipikat asli hak atas tanah yang dimohonkan perubahan', 'Dokumen keimigrasian (visa, paspor, atau izin tinggal): khusus Pemohon Orang Asing (WNA)', 'Akta pendirian & perubahan terakhir beserta pengesahan serta NIB OSS (eks TDP): khusus Badan Hukum'] },
  { id: 's37b', group: 'g6', name: 'Perubahan Hak Guna Usaha (HGU) menjadi HGB atau Hak Pakai', sla: '30 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 163–168; Kepmen ATR/BPN 1339/SK-HK.02/X/2022 Diktum KETUJUH (Pemberian Hak Secara Umum ≤ 25 Ha)', baseReqs: ['Identitas pemohon; bagi Badan Hukum wajib Akta Pendirian/Perubahan + Pengesahan serta NIB OSS (eks TDP) (Pasal 166)', 'Sertipikat HGU asli (jika diubah sebagian, WAJIB diterbitkan Sertipikat Pemisahan Hak terlebih dahulu: Pasal 163 ayat (2))', 'Persetujuan/rekomendasi instansi teknis terkait (emplasemen, pabrik, gudang, perumahan karyawan) atau dasar hukum Revisi RTR'] },

  // G7: Hak Tanggungan & Roya (s38-s41)
  { id: 's38', group: 'g7', name: 'Pelayanan Hak Tanggungan Elektronik (HT-el: Baru, Perbaikan, & Alih Media)', sla: '7 Hari Kalender', dasar: 'UU 4/1996; Permen ATR/BPN 5/2020 Pasal 9, 10, 13, 19, 26, 35, & Lampiran I; Permen ATR/BPN 22/2017 (SKMHT Kredit Program/Mikro)', baseReqs: ['Akun Terdaftar Kreditor / PPAT pada Sistem HT-el ATR/BPN', 'Data Sertipikat Hak Atas Tanah / HMSRS tervalidasi'] },
  { id: 's39', group: 'g7', name: 'Penghapusan Hak Tanggungan (Roya — Sistem HT-el)', sla: '1 Hari Kerja (Elektronik) / 3 Hari Kerja (Manual)', dasar: 'UU 4/1996; Permen ATR/BPN 5/2020 Pasal 9 ayat (3) & 18; Kepmen ATR/BPN 440/SK-HR.02/III/2023', baseReqs: ['Permohonan elektronik oleh Kreditor melalui Sistem HT-el (dokumen kelengkapan disampaikan oleh Kreditor)', 'Surat Keterangan Lunas / Surat Roya dari Kreditor (format dokumen elektronik)', 'Data Sertipikat HT-el & Sertipikat Hak Atas Tanah (untuk HT analog lama, serahkan Sertipikat HT asli/konsen roya bila hilang)'] },
  { id: 's40', group: 'g7', name: 'Peralihan Hak Tanggungan (Cessie / Subrogasi — Sistem HT-el)', sla: '7 Hari Kalender', dasar: 'UU 4/1996; Permen ATR/BPN 5/2020 Pasal 9 ayat (2), Pasal 10, & Lampiran I', baseReqs: ['Permohonan oleh Kreditor pada Sistem HT-el dengan dokumen kelengkapan disampaikan secara elektronik oleh PPAT (Pasal 9 ayat (2))', 'Akta Cessie / Subrogasi atau bukti peralihan piutang/pewarisan yang sah', 'Data Sertipikat HT-el & Sertipikat Hak Atas Tanah', 'Surat Pernyataan Pertanggungjawaban Keabsahan & Kebenaran Data Dokumen Elektronik yang ditandatangani PPAT (Lampiran I Permen 5/2020)'] },
  { id: 's41', group: 'g7', name: 'Perubahan Nama Kreditor Hak Tanggungan (Sistem HT-el)', sla: '5 Hari Kerja', dasar: 'UU 4/1996; Permen ATR/BPN 5/2020 Pasal 9 ayat (3)', baseReqs: ['Permohonan elektronik oleh Kreditor melalui Sistem HT-el (dokumen kelengkapan disampaikan oleh Kreditor)', 'Akta Perubahan Nama Bank/Kreditor beserta pengesahan instansi berwenang (format dokumen elektronik)', 'Data Sertipikat HT-el (atau Sertipikat HT asli jika masih analog)'] },

  // G8: Penggantian Sertipikat (s42-s43)
  { id: 's42', group: 'g8', name: 'Penggantian Sertipikat Karena Hilang (Terbit Sertipikat-el)', sla: '40 Hari Kerja', dasar: 'PP 24/1997 Pasal 57–60; Permen ATR/BPN 16/2021 Pasal 139; Perkaban 1/2010; Permen ATR/BPN 3/2023', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Surat Tanda Laporan Kehilangan dari Kepolisian', 'Berita Acara Pengambilan Sumpah di hadapan Kepala Kantah/pejabat ditunjuk', 'Bukti Pengumuman 30 hari kalender di media massa/website Kementerian atas biaya pemohon', 'Fotokopi Sertipikat (jika ada)'] },
  { id: 's43', group: 'g8', name: 'Penggantian Sertipikat Karena Rusak / Blangko Lama (Terbit Sertipikat-el)', sla: '19 Hari Kerja', dasar: 'PP 24/1997 Pasal 57–60; Permen ATR/BPN 16/2021 Pasal 139; Perkaban 1/2010; Permen ATR/BPN 3/2023', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Sertipikat analog asli yang rusak / blangko lama (wajib diserahkan untuk validasi Buku Tanah & penarikan)'] },

  // G9: Pengukuran & Pemetaan (s44-s48)
  { id: 's44', group: 'g9', name: 'Pengukuran Pengembalian Batas', sla: '12 HK (≤40 Ha) / 30 HK (>40 Ha)', dasar: 'Permen 16/2021; Juknis Pengukuran 2021; Lamp. II Perkaban 1/2010; B/UK.01.01/40-300.14/III/2026; SE 1/SE-UK.01.01/I/2026', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Sertipikat Asli / Surat Ukur', 'Foto tanda batas/patok/tugu yang telah terpasang (geotagging/koordinat) sesuai Pasal 19A ayat (2) & (5) Permen 16/2021', 'Fotokopi KTP tetangga berbatasan (atau diketahui Kepala Desa/Lurah)'] },
  { id: 's45', group: 'g9', name: 'Pengukuran untuk Mengetahui Luas & Pengukuran Khusus (Hakim / Eksekusi / >1.000 Ha)', sla: '18 Hari Kerja (Lamp. II Perkaban 1/2010)', dasar: 'Permen 16/2021; Juknis Pengukuran Mitigasi Risiko 2021; Lamp. II Perkaban 1/2010; B/UK.01.01/40-300.14/III/2026; SE 1/SE-UK.01.01/I/2026', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP & KK Pemohon', 'Alas hak / Bukti kepemilikan atau penguasaan tanah', 'Foto tanda batas/patok/tugu yang telah terpasang (geotagging/koordinat) sesuai Pasal 19A ayat (2) & (5) Permen 16/2021', 'Fotokopi KTP tetangga berbatasan (atau diketahui Kepala Desa/Lurah)'] },
  { id: 's46', group: 'g9', name: 'Pembuatan Peta Bidang Tanah (PBT) Perorangan/BH', sla: '18 Hari Kerja (Lamp. II Perkaban 1/2010)', dasar: 'Permen 16/2021 Pasal 35A & 35B; Lamp. II Perkaban 1/2010; B/UK.01.01/40-300.14/III/2026; SE 1/SE-UK.01.01/I/2026', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP / Akta BH', 'Alas hak tanah', 'Foto tanda batas geotagging'] },
  { id: 's47', group: 'g9', name: 'Legalisasi Gambar Ukur & Pemetaan Kadastral Surveyor Berlisensi (SKB/KJSB)', sla: '12 Hari Kerja', dasar: 'Permen ATR/BPN 9/2021; Juknis Pengukuran 2021 hal. 10 & 61; PP 128/2015 Pasal 4 ayat (4); Permen ATR/BPN 9/2026 Pasal 24', baseReqs: ['Formulir Permohonan Legalisasi Gambar Ukur Surveyor Berlisensi (KJSB)', 'Hasil Koordinasi / Cek Plot Peta Kerja & Berkas Gambar Ukur beserta metadata lengkap dari KJSB', 'Surat Pernyataan Pemasangan Tanda Batas (Lampiran I Permen 16/2021) & Foto Geotagging', 'Identitas Pemohon & Bukti Setor PNBP Legalisasi GU (Tsl = 30% × Tu)', 'Khusus Pengembalian Batas oleh KJSB: Lampirkan Berita Acara Pengembalian Batas'] },
  { id: 's48', group: 'g9', name: 'Plotting / Validasi Bidang Tanah Elektronik', sla: '3 Hari Kerja', dasar: 'Permen ATR/BPN 3/2023; Permen ATR/BPN 16/2021 Pasal 41A & Pasal 43; Permen 5/2020 Pasal 28; Kepmen 1803/SK-HR.01/VIII/2026 Bab VI.B', baseReqs: ['Formulir Permohonan', 'Sertipikat Asli / Surat Ukur', 'Fotokopi KTP Pemohon', 'Koordinat / Foto Lokasi Bidang (radius maks. 10 meter untuk pengecekan)'] },

  // G10: Informasi, Pengecekan & Pengaduan (s49-s53)
  { id: 's49', group: 'g10', name: 'Pengecekan Sertipikat', sla: '1 Hari Kerja', dasar: 'Permen ATR/BPN 19/2020 Pasal 4, 5, & 11; Juknis 3/Juknis-HK.02/IV/2022', baseReqs: ['Formulir Permohonan', 'Sertipikat Asli / Sertipikat-el', 'Fotokopi KTP Pemohon / Surat Kuasa PPAT'] },
  { id: 's50', group: 'g10', name: 'Surat Keterangan Pendaftaran Tanah (SKPT)', sla: '1 Hari Kerja (Prioritas Kepmen 440/2023)', dasar: 'Permen ATR/BPN 19/2020 Pasal 4, 5, & 11; Kepmen ATR/BPN 440/SK-HR.02/III/2023; Juknis 3/Juknis-HK.02/IV/2022', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP Pemohon', 'Surat Permintaan Lelang KPKNL / Data Sertipikat'] },
  { id: 's51', group: 'g10', name: 'Informasi ZNT, Keberatan Nilai Tanah, PPID, & Pengaduan Pertanahan/Tata Ruang', sla: '1–3 HK (ZNT) / Periodik 3 Bln (Keberatan ZNT) / 10+7 HK (PPID) / 10–150 HK (Pengaduan)', dasar: 'PP 128/2015; Permen ATR/BPN 3/2026 (Penilaian Tanah); Permen 32/2021 (PPID); Permen 4/2022; Permen 15/2024 (Pencegahan Kasus); Permen 3/2025', baseReqs: ['Formulir Permohonan / Formulir Pengaduan'] },
  { id: 's52', group: 'g10', name: 'Informasi Peta Tematik Pertanahan & Informasi Bidang Tata Ruang', sla: '3 Hari Kerja (Peta Tematik) / 12 Hari Kerja (Informasi Tata Ruang)', dasar: 'PP 34/2026 (Penyelenggaraan Penataan Ruang); PP 128/2015; Permen ATR/BPN 1/2023 (IGT Pertanahan dan Ruang); Permen 3/2025; Permen 32/2021', baseReqs: ['Formulir Permohonan', 'Fotokopi KTP / Identitas Pemohon / Surat Instansi'] },
  { id: 's53', group: 'g10', name: 'Alih Media Sertipikat Analog ke Elektronik (Sertipikat-el)', sla: '3 Hari Kerja', dasar: 'PP 24/1997; Permen ATR/BPN 3/2023', baseReqs: ['Formulir Permohonan', 'Sertipikat Analog Asli (diserahkan untuk validasi Buku Tanah & penarikan)', 'Fotokopi KTP & Akun Sentuh Tanahku'] },

  // G11: Blokir, Sita, PPJB & Catatan (s54-s58)
  { id: 's54', group: 'g11', name: 'Pencatatan Blokir Sertipikat', sla: '3 Hari Kerja (Pengkajian & Pencatatan: Pasal 9 ayat (2) Permen 13/2017)', dasar: 'Permen ATR/BPN 13/2017 Pasal 3, 4(2), 6–15; Permen ATR/BPN 3/2023 Pasal 31(4)', baseReqs: ['Formulir Permohonan Pencatatan Blokir memuat persetujuan pemeriksaan & hapus otomatis setelah 30 hari kalender (Pasal 4 ayat (2) & Pasal 6 angka 1)', 'Fotokopi KTP Pemohon / Identitas Badan Hukum (+ Akta Pendirian BH) / Surat Tugas Instansi', 'Bukti setor PNBP pencatatan blokir (untuk perorangan/badan hukum)'] },
  { id: 's55', group: 'g11', name: 'Pengangkatan / Penghapusan Blokir', sla: '1 Hari Kerja', dasar: 'Permen ATR/BPN 13/2017 Pasal 15–18 & Pasal 23; Permen ATR/BPN 3/2023 Pasal 31(4)', baseReqs: ['Surat Permohonan Tertulis Penghapusan Catatan Blokir kepada Kepala Kantor Pertanahan', 'Fotokopi Identitas Pemohon / Kuasa (+ Surat Kuasa bila dikuasakan)', 'Bukti dasar penghapusan sesuai jalur blokir (pilih skema di bawah)'] },
  { id: 's56', group: 'g11', name: 'Pencatatan Sita (Perdata / Pidana / Pajak)', sla: '1 Hari Kerja', dasar: 'Permen ATR/BPN 13/2017 Pasal 26–29; Permen ATR/BPN 16/2021 Pasal 127; Permen ATR/BPN 3/2023 Pasal 31(4)', baseReqs: ['Surat Permintaan Pencatatan Sita dari Instansi Berwenang'] },
  { id: 's57', group: 'g11', name: 'Pengangkatan Sita (Perdata / Pidana / Pajak)', sla: '3 Hari Kerja (Lamp. II Perkaban 1/2010; percepatan elektronik 1 HK)', dasar: 'Permen ATR/BPN 13/2017 Pasal 38–41 & Pasal 43 ayat (3); Lamp. II Perkaban 1/2010; Permen ATR/BPN 3/2023 Pasal 31(4)', baseReqs: ['Surat Permohonan / Permintaan Pengangkatan Sita'] },
  { id: 's57b', group: 'g11', name: 'Pencatatan / Penghapusan Catatan PPJB atau Perjanjian Sewa', sla: '3 Hari Kerja', dasar: 'Permen ATR/BPN 16/2021 Pasal 127B; Permen ATR/BPN 3/2023 Pasal 31(4)', baseReqs: ['Formulir permohonan pencatatan / penghapusan catatan PPJB atau Perjanjian Sewa', 'Identitas para pihak (KTP/KK/Akta Badan Hukum) dan Surat Kuasa apabila dikuasakan', 'Sertipikat Hak Atas Tanah atau HMSRS asli (dicatat pada Buku Tanah Elektronik tanpa menerbitkan edisi Sertipikat-el baru — Pasal 31 ayat (4) Permen 3/2023)', 'Salinan Akta Perjanjian Pengikatan Jual Beli (PPJB) atau Akta Perjanjian Sewa yang dibuat oleh Notaris', 'Khusus Penghapusan Catatan: Akta Pembatalan PPJB/Sewa, bukti berakhirnya jangka waktu sewa, atau Putusan Pengadilan Inkracht'] },
  { id: 's58', group: 'g11', name: 'Perubahan Nama Pemegang Hak (Ganti Nama: Terbit Sertipikat-el)', sla: '7 Hari Kerja (Lamp. II Perkaban 1/2010; percepatan elektronik 5 HK)', dasar: 'PP 24/1997; Lamp. II Perkaban 1/2010; Permen ATR/BPN 3/2023', baseReqs: ['Formulir Permohonan', 'Sertipikat Asli', 'Penetapan Pengadilan / Akta Perubahan Nama', 'Fotokopi KTP & KK'] },

  // G12: Pertimbangan Teknis Pertanahan (PTP) & LSD (s59-s61)
  { id: 's59', group: 'g12', name: 'Pertimbangan Teknis Pertanahan (PTP): 5 Jenis Layanan (PTP.01 s.d. PTP.05)', sla: 'Maks. 10 Hari Kerja sejak pendaftaran / pelunasan PNBP', dasar: 'PP 34/2026; Permen ATR/BPN 12/2021 Pasal 12 & Lamp. II; Permen 35/2021 (PNBP KKPR); SE 4/SE-PF.01/III/2021; Juknis Layanan PTP TA 2025', baseReqs: ['Formulir Permohonan PTP sesuai Lampiran II Permen ATR/BPN 12/2021 jo. Lampiran 2 Juknis PTP TA 2025', 'Peta atau Sketsa Lokasi yang dimohon DISERTAI TABEL KOORDINAT setiap sudut bidang tanah dan luas (m²)', 'Fotokopi KTP Pemohon (dan KTP Penerima Kuasa + Surat Kuasa bermeterai apabila dikuasakan)', 'Fotokopi Nomor Pokok Wajib Pajak (NPWP) Pemohon (wajib seluruh jenis PTP.01 s.d. PTP.05)', 'Fotokopi Akta Pendirian & Pengesahan Badan Hukum beserta Akta Perubahan terakhir + pengesahannya (khusus Badan Hukum)', 'Keterangan Rencana Penggunaan dan Pemanfaatan Tanah'] },
  { id: 's60', group: 'g12', name: 'PTP Penegasan Status & Rekomendasi Penguasaan Tanah Timbul (PTP.04)', sla: 'Maks. 10 Hari Kerja sejak pelunasan PNBP', dasar: 'Permen ATR/BPN 12/2021; Permen ATR/BPN 17/2016 Pasal 15 (Tanah Timbul); Permen 35/2021; Juknis Layanan PTP TA 2025', baseReqs: ['Formulir Permohonan PTP sesuai Lampiran II Permen ATR/BPN 12/2021 jo. Lampiran 2 Juknis PTP TA 2025', 'Peta atau Sketsa Lokasi yang dimohon DISERTAI TABEL KOORDINAT setiap sudut bidang tanah dan luas (m²)', 'Fotokopi KTP Pemohon & Fotokopi NPWP Pemohon (wajib)', 'Keterangan/bukti penguasaan fisik dan sejarah terbentuknya tanah timbul secara alami', 'Keterangan Rencana Penggunaan dan Pemanfaatan Tanah'] },
  { id: 's61', group: 'g12', name: 'Rekomendasi Perubahan Penggunaan Tanah Sawah Dilindungi (LSD)', sla: 'Paling lama 14 Hari Kerja (Pasal 14 ayat (10) Permen 2/2024)', dasar: 'Permen ATR/BPN 2/2024 Pasal 13–14 & Lamp. VI; Perpres 4/2026; Permenko Pangan 2/2026', baseReqs: [] },

  // G13: Rumah Susun (s62-s64)
  { id: 's62', group: 'g13', name: 'Pendaftaran Hak Milik Atas Satuan Rumah Susun (HMSRS)', sla: '30 HK (≤200 unit) / 60 HK (201–500 unit) / 90 HK (>500 unit)', dasar: 'UU 20/2011; PP 13/2021; PP 18/2021 Pasal 68; Permen ATR/BPN 18/2021 Pasal 87(2), 96 & 188; Kepmen 1241/SK-HK.02/IX/2022; Perkaban 1/2010', baseReqs: ['Formulir Permohonan', 'Akta Pemisahan Rumah Susun beserta Gambar & Uraian Pertelaan (vertikal/horizontal) dan Nilai Perbandingan Proporsional (NPP) yang disahkan Wali Kota/Bupati', 'Sertifikat Laik Fungsi (SLF) & PBG', 'Sertipikat Hak Atas Tanah Bersama asli'] },
  { id: 's63', group: 'g13', name: 'Peralihan HMSRS', sla: '5 Hari Kerja', dasar: 'UU 20/2011; PP 13/2021 Pasal 71(2); Permen ATR/BPN 16/2021; Permen 18/2021 Pasal 188; Permen 3/2023 Pasal 25–28; Kepmen 1241/2022; SEB 16/SE-HR.01/VIII/2026', baseReqs: ['Formulir Permohonan ditandatangani pemohon/kuasa', 'Fotokopi KTP & KK Para Pihak (atau Paspor & KITAS/KITAP khusus WNA pada Sarusun Komersial) / Akta & Pengesahan Badan Hukum', 'Sertipikat HMSRS Asli (cantumkan Nomor Unit & Lantai)', 'Akta PPAT (AJB / Akta Hibah / Tukar Menukar / APHB / Inbreng), Surat Tanda Bukti Ahli Waris, atau Kutipan Risalah Lelang KPKNL', 'Bukti lunas SSB BPHTB & SSP PPh Final (jika terutang)', 'SPPT PBB tahun berjalan'] },
  { id: 's64', group: 'g13', name: 'Perpanjangan HMSRS', sla: '20 HK (≤200 unit) / 40 HK (201–500 unit) / 90 HK (>500 unit)', dasar: 'UU 20/2011; PP 13/2021; Permen ATR/BPN 18/2021 Pasal 96 & 105; Lamp. II Perkaban 1/2010', baseReqs: ['Formulir Permohonan kolektif atas nama anggota PPPSRS', 'Fotokopi identitas para pemohon (KTP, KK), Akta/Bukti Kepengurusan PPPSRS yang sah, dan Surat Kuasa apabila dikuasakan', 'Sertipikat asli HGB/HP Tanah Bersama (di Kantor Pertanahan) & Sertipikat HMSRS', 'Sertifikat Laik Fungsi (SLF) bangunan rumah susun yang masih berlaku (Pasal 105 Permen 18/2021)', 'Fotokopi SPPT PBB tahun berjalan'] },

  // G14: PERINTIS, Tanah Ulayat, Musnah & PNBP (s64b-s68)
  { id: 's64b', group: 'g14', name: 'PERINTIS 10 Hari: Peralihan Hak Elektronik Berbasis Akta PPAT (FIFO & Fiktif Positif)', sla: '10 Hari Kerja (FIFO & Fiktif Positif)', dasar: 'Kepmen ATR/BPN Nomor 1803/SK-HR.01/VIII/2026 (Lampiran I); SEB 16/SE-HR.01/VIII/2026 (BPHTB)', baseReqs: ['Akta PPAT Elektronik: HANYA untuk 5 jenis peralihan hak (Jual Beli/AJB, Hibah, Tukar Menukar, APHB, atau Pemasukan ke Dalam Perusahaan/Inbreng) disertai unggahan dokumen elektronik PDF berwarna minimal 150 DPI', 'Bukti Penandaan Lokasi (Pinpoint) pada titik bidang tanah dengan radius maksimal 10 (sepuluh) meter; khusus HMSRS wajib mencantumkan Nomor Unit dan Lantai', 'Hasil Pengecekan Sertipikat Elektronik berstatus "tidak perlu peningkatan kualitas data bidang tanah" (apabila berstatus perlu peningkatan kualitas data bidang tanah, wajib pra-layanan pemetaan/validasi terlebih dahulu)', 'Surat Pernyataan Pertanggungjawaban Keabsahan dan Kebenaran Data (SPPKD) & Pernyataan Kesesuaian Dokumen dari PPAT (Kepmen 1803/2026 Bab IV.A.5 & VIII.A.12)', 'Identitas para pihak (KTP/KK/Akta BH), Sertipikat Asli (diserahkan fisik maks. 1 HK pasca bayar SPS untuk diterbitkan STTDF), SPPT PBB tahun berjalan, & bukti pelunasan SSB BPHTB + SSP PPh Final'] },
  { id: 's65', group: 'g14', name: 'Pelepasan Hak & Pencatatan Hapusnya Hak (Pengadaan Tanah Kepentingan Umum)', sla: '5 Hari Kerja (Penyerahan Hasil Pengadaan maks. 14 HK; Pendaftaran Sertipikat maks. 30 HK)', dasar: 'PP 19/2021 jo. PP 39/2023 Pasal 41 ayat (2) & 126; Permen ATR/BPN 19/2021 Pasal 130(3), 132, 134, 136, 137, 140–141 & Lamp. LXIII/LXV; Permen ATR/BPN 11/2026 (Penilai)', baseReqs: ['Surat Pernyataan Pelepasan / Penyerahan Hak Atas Tanah (Format Resmi Angka LXIII Lampiran — Pasal 130 ayat (3) Permen ATR/BPN 19/2021)', 'Berita Acara Pelepasan Hak Objek Pengadaan Tanah di hadapan Kepala Kantah / Pejabat Ditunjuk (atau Penetapan PN Penitipan Ganti Kerugian / Konsinyasi & BA Angka LXV — Pasal 132 ayat (5)–(7) & Pasal 137)', 'Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) Pihak yang Berhak atas kebenaran & keabsahan bukti penguasaan/kepemilikan (Pasal 132 ayat (1) huruf b)', 'Sertipikat Asli / Alat Bukti Kepemilikan Asli & Fotokopi Identitas Pihak yang Berhak (atau Kuasa yang sah terbatas s.d. hubungan darah derajat ke-2 / suami-istri / advokat — Pasal 132 ayat (2) huruf a)'] },
  { id: 's65b', group: 'g14', name: 'Izin Peralihan Hak & Pelepasan Hak Atas Tanah / HPL', sla: '15 Hari Kerja', dasar: 'Permen ATR/BPN 18/2021 Pasal 170–184 & Lampiran IX (A, C, D, F) jo. Permen 5/2025 & Permen 9/2025', baseReqs: ['Formulir Permohonan Izin Peralihan Hak (Lampiran IX.A Permen 18/2021) — ditujukan sesuai kewenangan melalui Kepala Kantah', 'Surat Pernyataan Reputasi Baik Calon Penerima Hak (5 Butir Wajib Pasal 175 huruf c jo. Pasal 184 huruf c Permen 18/2021; fotokopi syarat wajib dilegalisir pejabat berwenang — Pasal 170 ayat (2))', 'Sertipikat Hak Atas Tanah / HPL asli, Dokumen Penggunaan & Pemanfaatan Tanah, serta Identitas Para Pihak'] },
  { id: 's66', group: 'g14', name: 'Pendaftaran HPL Tanah Ulayat / HM Kelompok Masyarakat Hukum Adat (MHA)', sla: '57 Hari Kerja', dasar: 'Permen ATR/BPN 14/2024 Pasal 1–34 & Lampiran I, III, V', baseReqs: ['Perda / SK Pengakuan & Penetapan Keberadaan MHA dari Pemerintah Daerah', 'Identitas Ketua Adat / Pengurus / Pemohon MHA (dan Surat Kuasa bila dikuasakan)', 'Peta Bidang Tanah (PBT) / Peta Wilayah Tanah Ulayat'] },
  { id: 's67', group: 'g14', name: 'Penetapan Tanah Musnah & Pernyataan Rekonstruksi / Reklamasi', sla: '30 Hari Kerja (Rekonstruksi maks. 1 Tahun)', dasar: 'Permen ATR/BPN 17/2021 Pasal 11–18 & Lamp. VI jo. Permen ATR/BPN 3/2024; Permen ATR/BPN 11/2026 (Penilai Kerohiman)', baseReqs: ['Formulir Permohonan / Tanggapan Pengumuman Tanah Musnah', 'Fotokopi KTP & Bukti Hak / Sertipikat Asli', 'Surat Pernyataan Melaksanakan Rekonstruksi atau Reklamasi sesuai format Lampiran VI Permen ATR/BPN 17/2021: WAJIB disampaikan selama masa pengumuman 14 (empat belas) hari kalender', 'Rencana pelaksanaan rekonstruksi/reklamasi (jangka waktu penyelesaian paling lama 1 tahun; jika belum selesai ditetapkan sebagai Tanah Musnah)'] },
  { id: 's68', group: 'g14', name: 'Permohonan Keringanan / Pembebasan Tarif PNBP Pihak Tertentu (Rp 0 / 50%)', sla: '5 Hari Kerja', dasar: 'PP 44/2025 Pasal 17 & 25; PP 128/2015 Pasal 21, 22, 24, 25 jo. Permen ATR/BPN 25/2016 & Permen ATR/BPN 25/2025', baseReqs: ['Surat Permohonan Pengenaan Tarif PNBP Terhadap Pihak Tertentu (Format Tabel Resmi Lampiran Permen 25/2016)', 'Fotokopi KTP Pemohon (dan Salinan Akta Pendirian Badan Hukum dilegalisir apabila Badan Hukum)'] },

  // Upgrade Juknis & SE Aktif (v3.0.0-juknis-se-upgrade: +6 Sub-Layanan s69-s74 -> 79 Total)
  {
    id: 's69',
    group: 'g12',
    name: 'Perpanjangan & Pemutakhiran KKPR Secara Non-Elektronik',
    sla: '20 Hari Kerja (sejak berkas lengkap & PNBP terbayar)',
    dasar: 'SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025 (mencabut SE 5/2024); PP 34/2026',
    baseReqs: [
      'Surat Permohonan Perpanjangan / Pemutakhiran KKPR Secara Non-Elektronik (Otomatis dibuat — [KKPR-03A])',
      'Dokumen KKPR (KKKPR / PKKPR / RKKPR) yang dimohonkan perpanjangan atau pemutakhiran',
      'Tabel Daftar Bukti Pemilikan/Penguasaan Tanah dilampiri peta (Otomatis dibuat — [KKPR-03C] Lampiran VI SE 3/2025)',
      'Koordinat lokasi poligon tanah yang sudah dimiliki/dikuasai format .shp dengan standar atribut Lampiran VI',
      'SPTJM Kebenaran Data & Informasi bermeterai Rp10.000 (Otomatis dibuat — [KKPR-03B])',
      'Dokumen rencana pengadaan tanah (khusus kegiatan Nonberusaha/PSN apabila tersedia)',
    ],
  },
  {
    id: 's70',
    group: 'g12',
    name: 'Permohonan KKPR Kegiatan Nonberusaha Secara Non-Elektronik',
    sla: '20 Hari Kerja (Kewenangan Daerah / Pusat)',
    dasar: 'Petunjuk Teknis No. 13/Juknis-PF.01/XII/2023 jo. SE No. 4/SE-PF.01/III/2021; PP 34/2026',
    baseReqs: [
      'Surat Permohonan KKPR untuk Kegiatan Nonberusaha sesuai Lampiran I Juknis 13/2023 (Otomatis dibuat — [KKPR-13])',
      '1. Koordinat lokasi poligon rencana kegiatan (format .shp / polygon)',
      '2. Kebutuhan luas lahan kegiatan pemanfaatan ruang (m² atau ha)',
      '3. Informasi penguasaan tanah beserta bukti kepemilikan/penguasaan',
      '4. Informasi jenis kegiatan pemanfaatan ruang (rumah tinggal, sosial, ibadah, infrastruktur pemerintah)',
      '5. Rencana jumlah lantai bangunan',
      '6. Rencana luas lantai bangunan',
      '7. Rencana teknis bangunan dan/atau rencana induk kawasan (RIK)',
    ],
  },
  {
    id: 's71',
    group: 'g9',
    name: 'Pelayanan Permohonan Langsung Pengukuran Kadaster oleh KJSB',
    sla: 'Sesuai Kesepakatan SLA KJSB & Pemohon',
    dasar: 'SE Dirjen SPPR No. 17/SE-PU.04.01/VIII/2022 jo. Permen ATR/BPN No. 9/2021 & No. 8/2022',
    baseReqs: [
      'Service Level Agreement (SLA) ditandatangani Surveyor Berlisensi dan Pemohon memuat waktu, biaya, & ketelitian (Otomatis dibuat — [KJSB-17])',
      'Identitas Pemohon (KTP/KK atau Akta Pendirian & NIB jika Badan Hukum)',
      'Alas hak / bukti kepemilikan atau penguasaan tanah yang sah',
      'SPPT PBB tahun berjalan dan/atau bukti BPHTB',
      'Foto tanda batas/patok terpasang ber-geotagging & Surat Pernyataan Pemasangan Tanda Batas (Otomatis dibuat)',
      'Siteplan / rencana tapak (wajib apabila pemohon Badan Hukum / pengembang)',
    ],
  },
  {
    id: 's72',
    group: 'g10',
    name: 'Surat Keterangan Tidak Berada di Lahan HGU (Program PSR)',
    sla: '5 Hari Kerja (Klarifikasi / Penerbitan Surat Keterangan)',
    dasar: 'SE Dirjen SPPR No. 2/SE-300.UK.05/III/2023 (mencabut SE 396/2022)',
    baseReqs: [
      'Surat Permohonan dari Ketua Kelembagaan Pekebun (Koperasi / Poktan / Gapoktan) kepada Kepala Kantah (Otomatis dibuat — [PSR-02])',
      'File data titik koordinat / poligon lahan calon PSR dalam format .shp',
      'Bukti hasil pengecekan mandiri pada laman bhumi.atrbpn.go.id (mencantumkan tanggal & pukul pengecekan)',
      'Daftar nama anggota pekebun, identitas (KTP), dan bukti penguasaan/kepemilikan lahan calon PSR',
    ],
  },
  {
    id: 's73',
    group: 'g4',
    name: 'Pemberian HGB untuk Persekutuan Komanditer (CV)',
    sla: '49 Hari Kerja',
    dasar: 'SE Menteri ATR/BPN No. 2/SE-HT.02.01/VI/2019; Permen ATR/BPN 18/2021; Permen 9/2025',
    baseReqs: [
      'Formulir Permohonan Pemberian HGB atas nama seluruh pesero komplementer / pesero yang ditunjuk bertindak untuk & atas nama CV',
      'Akta Pendirian CV & perubahannya yang telah didaftarkan di Sistem Administrasi Badan Usaha (SABU) Kemenkumham (Kementerian Hukum)',
      'Surat Keterangan Terdaftar (SKT) SABU, NPWP CV, NIB OSS, & KTP seluruh pesero komplementer (pengurus)',
      'KKPR / Persetujuan Kesesuaian Kegiatan Pemanfaatan Ruang & DP3T',
      'Bukti perolehan tanah / pelepasan hak & Peta Bidang Tanah (PBT)',
    ],
  },
  {
    id: 's74',
    group: 'g3',
    name: 'Pendaftaran Tanah Sistematis Lengkap (PTSL) & Lintas Sektor',
    sla: 'Sesuai Jadwal Panitia Ajudikasi PTSL Tahun Berjalan',
    dasar: 'Petunjuk Teknis No. 3/Juknis-HK.02/III/2023; Juknis No. 6/Juknis-HR.01/XI/2022; SKB 3 Menteri No. 25/SKB/V/2017',
    baseReqs: [
      'Formulir Pendaftaran PTSL (Konversi / Penegasan / Pengakuan / Pemberian Hak) (Otomatis dibuat — [PTSL-01])',
      'Fotokopi KTP dan Fotokopi Kartu Keluarga (KK) Pemohon',
      'Alas hak (Akta/Surat Jual Beli, Surat Keterangan, atau bukti penguasaan tanah lainnya)',
      'SPPT PBB tahun berjalan',
      'Bukti Pembayaran BPHTB/PPh ATAU Surat Pernyataan BPHTB/PPh Terutang (Otomatis dibuat — [TORA-2])',
      'Berita Acara Pemasangan & Persetujuan Tanda Batas GEMAPATAS (Otomatis dibuat — [PTSL-02])',
      'Surat Pernyataan Penguasaan Fisik Bidang Tanah Mode PTSL (Otomatis dibuat — SPPFBT Juknis 3/2023)',
    ],
  },
  {
    id: 's75',
    group: 'g14',
    name: 'Keringanan PNBP Terutang: Cicilan, Penundaan, Pengurangan & Pembebasan (Permen 13/2026)',
    sla: 'Uji Kelengkapan Maks. 7 HK (Tunda s.d. 24 Bln / Cicil s.d. 5 Thn / PSN 18 Thn)',
    dasar: 'Permen ATR/BPN Nomor 13 Tahun 2026 (BNRI 2026 No. 1016); PP Nomor 44 Tahun 2025 Pasal 85(2) & 86(1); PMK Nomor 96 Tahun 2026',
    baseReqs: [
      'Surat Permohonan Keringanan PNBP Terutang tertulis dalam Bahasa Indonesia kepada Menteri ATR/Kepala BPN di Jakarta (Otomatis dibuat — [PNBP-13A])',
      'Identitas Wajib Bayar (KTP & NPWP) / Akta Pendirian & Pengesahan jika Badan Hukum (serta Surat Kuasa bermeterai apabila dikuasakan)',
      'Salinan Surat Perintah Setor (SPS) atau Surat Ketetapan PNBP Kurang Bayar yang belum dilimpahkan ke PUPN/pengurusan piutang negara',
      'Surat Pernyataan Kesulitan Pembayaran / Kesulitan Likuiditas / Dampak Kebijakan Pemerintah bermeterai Rp10.000 (Otomatis dibuat — [PNBP-13B])',
      'Surat Pernyataan PNBP Terutang Tidak Sedang Dalam Proses Peradilan & SPTJM Kebenaran Data/Dokumen (Otomatis dibuat — [PNBP-13C])',
      'Lampiran Usulan Skema Angsuran dan/atau Penundaan serta Penjelasan Kemampuan Keuangan (Otomatis dibuat — [PNBP-13D])',
    ],
  },
];

export const PNBP_PERMEN25_RULES: Record<string, PnbpRule> = {
  normal: {
    label: 'Tarif Normal (100%: PP 128/2015)',
    mult: 1,
    batas: 'Berlaku umum tanpa batasan luasan khusus.',
    syarat: 'Tidak memerlukan surat keterangan pihak tertentu.',
    maxM2: null,
  },
  tidak_mampu: {
    label: 'Masyarakat Tidak Mampu (Penghasilan di bawah UMK setempat)',
    mult: 0,
    batas: 'Luar Pulau Jawa (termasuk Provinsi Bali): Pertanian maks. 2 Ha | Perkebunan maks. 4 Ha | Rumah Tinggal maks. 600 m² (Pulau Jawa: Pertanian 1 Ha | Perkebunan 2 Ha | Rumah Tinggal 200 m² — Pasal 4 huruf a Permen 25/2016).',
    syarat: 'Surat Keterangan dari Ketua RT/RW setempat dan diketahui oleh Lurah/Kepala Desa.',
    maxM2: 600,
  },
  perumahan_sederhana: {
    label: 'Peserta Program Pemerintah Bidang Perumahan Sederhana',
    mult: 0,
    batas: 'Tidak dibatasi luasan; termasuk Rp0 untuk APHT/Pendaftaran HT s.d. nilai Rp250.000.000 (Pasal 3 ayat (3)).',
    syarat: 'Keterangan/keputusan kepesertaan Program Pemerintah Bidang Perumahan Sederhana dari Kementerian yang membidangi Perumahan.',
    maxM2: null,
  },
  sosial_keagamaan: {
    label: 'Badan Hukum Keagamaan & Sosial (Ibadah, Pesantren, Panti, Cagar Budaya, Situs Ziarah)',
    mult: 0,
    batas: 'Paling luas 500 m² termasuk penunjangnya.',
    syarat: 'Fotokopi Anggaran Dasar (tunjukkan asli) DAN Surat Keterangan dari instansi penyelenggara urusan agama/sosial.',
    maxM2: 500,
  },
  veteran_pensiunan: {
    label: 'Veteran, Pensiunan PNS, Purnawirawan TNI/POLRI & Suami/Istri/Janda/Dudanya',
    mult: 0,
    batas: 'Perkotaan maks. 600 m² | Pedesaan maks. 2.000 m² (Pemilikan Pertama Kali — Pasal 4 huruf d Permen 25/2016).',
    syarat: 'Fotokopi SK Penetapan/Pengangkatan (tunjukkan asli) DAN/ATAU Fotokopi Akta Perkawinan/Surat Nikah bagi Suami/Istri/Janda/Duda.',
    maxM2: 600,
  },
  instansi_nonprofit: {
    label: 'Instansi Pemerintah & Pemda (Tugas & Fungsi Non-Profit / Penyusunan RTR)',
    mult: 0,
    batas: 'Tidak dibatasi luasan (termasuk Rp0 Informasi Pertanahan untuk penyusunan RTR: Pasal 3 ayat (4)).',
    syarat: 'Surat Keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk.',
    maxM2: null,
  },
  wakif: {
    label: 'Wakif (Pendaftaran Tanah Wakaf)',
    mult: 0,
    batas: 'Tidak dibatasi luasan.',
    syarat: 'Fotokopi Akta Ikrar Wakaf (AIW).',
    maxM2: null,
  },
  mha: {
    label: 'Masyarakat Hukum Adat (MHA)',
    mult: 0,
    batas: 'Tidak dibatasi luasan.',
    syarat: 'Penetapan keberadaan Masyarakat Hukum Adat dari Pemerintah Daerah.',
    maxM2: null,
  },
  instansi_pasal8: {
    label: 'Instansi Pemerintah: Pemeliharaan Data, Informasi Pertanahan, & P3MB/Prk.5 (Pasal 8)',
    mult: 0,
    batas: 'Tidak dibatasi luasan (HANYA untuk Pemeliharaan Data Pendaftaran Tanah, Informasi Pertanahan, & Penetapan Objek P3MB/Prk.5 Tahun 1965 — tidak mencakup pengukuran/pendaftaran pertama kali).',
    syarat: 'Surat Keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk.',
    maxM2: null,
  },
  pns_tni_polri: {
    label: 'PNS, Prajurit TNI, Anggota POLRI & Suami/Istri (Tarif 50%: Pasal 6)',
    mult: 0.5,
    batas: 'Berlaku untuk Pengukuran & Pemetaan Batas, Pemeriksaan Tanah Panitia A/Konstatasi, dan Pendaftaran Tanah Pertama Kali (termasuk perpanjangan hak — PP 128/2015 Pasal 15(a)).',
    syarat: 'Fotokopi keputusan penetapan/pengangkatan dengan menunjukkan aslinya; dan/atau fotokopi akta perkawinan atau surat nikah (Pasal 7 ayat (1) huruf a Permen 25/2016).',
    maxM2: null,
  },
  bumn_bumd: {
    label: 'BUMN / BUMD / Badan Penugasan Khusus Pemerintah (Tarif 50%: Pasal 6)',
    mult: 0.5,
    batas: 'Berlaku untuk Pengukuran & Pemetaan Batas, Pemeriksaan Tanah Panitia A/Konstatasi, dan Pendaftaran Tanah Pertama Kali (termasuk perpanjangan hak — PP 128/2015 Pasal 15(a)).',
    syarat: 'Surat keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk (Pasal 7 ayat (1) huruf b/c) + salinan akta pendirian badan hukum dilegalisir.',
    maxM2: null,
  },
  kek_bitung: {
    label: 'Badan Hukum Pengelola / Pengguna Kawasan Industri atau KEK (Tarif 50%: Pasal 6)',
    mult: 0.5,
    batas: 'Berlaku untuk Pengukuran & Pemetaan Batas, Pemeriksaan Tanah Panitia A/Konstatasi, dan Pendaftaran Tanah Pertama Kali (termasuk perpanjangan hak — PP 128/2015 Pasal 15(a)).',
    syarat: 'Surat keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk (Pasal 7 ayat (1) huruf d) + salinan akta pendirian badan hukum dilegalisir.',
    maxM2: null,
  },
};

export const PNBP_PASAL10_NOTE =
  'Pasal 10 Permen 25/2016: Pengenaan tarif Rp0 atau 50% untuk Pengukuran dan Pemeriksaan Tanah TIDAK termasuk biaya transportasi, akomodasi, dan konsumsi petugas (tetap dibebankan kepada wajib bayar).';

export const SERVICE_SCHEMES: Record<string, ServiceSchemeDef> = {
  s13: {
    title: 'Pilih Asal Tanah Wakaf Belum Bersertipikat (Permen ATR/BPN 2/2017)',
    items: [
      {
        id: 'wakaf_adat_p7',
        label: 'Tanah Milik Adat / Belum Terdaftar (Pasal 7 Permen ATR/BPN 2/2017)',
        sla: '98 Hari Kerja (Lamp. II Perkaban 1/2010)',
        extraDocs: ['Bukti kepemilikan tanah yang sah (asal tanah bekas milik adat — Pasal 7 ayat (2) huruf c)'],
        note: 'Pasal 2 ayat (1)-(2) Permen 2/2017: Hak atas tanah hapus sejak tanggal Ikrar Wakaf dan PPAIW wajib menyampaikan berkas ke Kantah maks. 30 hari sejak AIW/APAIW. Kepala Kantah menerbitkan SK Penegasan sebagai Tanah Wakaf a.n. Nazhir (Lampiran I) lalu Sertipikat Tanah Wakaf.',
        autoCompanions: ['tandabatas16', 'sppfbt16', 'pernyataan_wakaf_nazhir'],
      },
      {
        id: 'wakaf_tanah_negara_p11',
        label: 'Tanah Wakaf atas Tanah Negara (Pasal 11 Permen ATR/BPN 2/2017)',
        sla: '57 Hari Kerja (Lamp. II Perkaban 1/2010)',
        extraDocs: ['Bukti perolehan tanah (asal Tanah Negara — Pasal 11 ayat (3) huruf d)'],
        note: 'Pasal 11 ayat (2) Permen 2/2017: Nazhir wajib mengajukan permohonan penegasan Tanah Negara sebagai Tanah Wakaf kepada Kepala Kantah. Bila lengkap, diterbitkan SK Penegasan sebagai Tanah Wakaf a.n. Nazhir lalu Sertipikat Tanah Wakaf.',
        autoCompanions: ['tandabatas16', 'pernyataan_wakaf_nazhir'],
      },
    ],
  },
  s13b: {
    title: 'Pilih Skenario Pendaftaran Wakaf (Permen ATR/BPN 2/2017)',
    items: [
      {
        id: 'wakaf_hat_terdaftar',
        label: 'Pendaftaran Wakaf dari HM / HGU / HGB / HP Terdaftar (Pasal 6, 8, & 9)',
        sla: '5 Hari Kerja (Lamp. II Perkaban 1/2010)',
        extraDocs: [
          'Surat Permohonan Pendaftaran Tanah Wakaf (disampaikan PPAIW a.n. Nazhir paling lama 30 hari sejak AIW/APAIW)',
          'Sertipikat asli HM / HGU / HGB / HP beserta Surat Ukur',
          'Akta Ikrar Wakaf (AIW) atau Akta Pengganti Akta Ikrar Wakaf (APAIW)',
          'Surat Pengesahan Nazhir dari KUA Kecamatan setempat',
          'Surat Pernyataan dari Nazhir bahwa tanah tidak dalam sengketa, perkara, sita, dan tidak dijaminkan',
        ],
        toggles: [
          { key: 'cond_wakaf_diatas_hpl_hm', label: 'Objek berupa HGB atau Hak Pakai di atas tanah HPL atau HM (Pasal 3 ayat (3) & Pasal 9)', extraDocs: ['Surat Izin Tertulis / Pelepasan dari Pemegang Hak Pengelolaan (HPL) atau Pemegang Hak Milik (wajib jika diwakafkan untuk selama-lamanya) (Otomatis dibuat di Surat Pendamping — [HPL-49])'] },
          { key: 'cond_wakaf_sebagian', label: 'Hanya sebagian bidang tanah yang diwakafkan (Pasal 4 ayat (1))', extraDocs: ['Wajib dilakukan pengukuran untuk pemisahan sertipikat terlebih dahulu sebelum pendaftaran wakaf'] },
          { key: 'cond_wakaf_izin_alih', label: 'Sertipikat HGU/HGB/HP di atas Tanah Negara memuat catatan wajib izin bila dialihkan (Pasal 5 Permen 2/2017)', extraDocs: ['Surat Izin Tertulis dari Pejabat yang Berwenang untuk dapat diwakafkan (Pasal 5 Permen ATR/BPN 2/2017) (Otomatis dibuat di Surat Pendamping — [WKF-05])'] },
        ],
        autoCompanions: ['pernyataan_wakaf_nazhir'],
      },
      {
        id: 'wakaf_hmsrs',
        label: 'Pendaftaran Wakaf Hak Milik atas Satuan Rumah Susun / HMSRS (Pasal 10)',
        sla: '5 Hari Kerja (Lamp. II Perkaban 1/2010)',
        extraDocs: [
          'Surat Permohonan Pendaftaran Wakaf HMSRS',
          'Sertipikat Hak Milik atas Satuan Rumah Susun (HMSRS) asli',
          'Akta Ikrar Wakaf (AIW) atau Akta Pengganti Akta Ikrar Wakaf (APAIW)',
          'Surat Pengesahan Nazhir dari KUA Kecamatan setempat',
        ],
        note: 'Sesuai Pasal 10 ayat (2) Permen ATR/BPN 2/2017, Wakaf HMSRS hanya mensyaratkan 4 dokumen baku tersebut (templat keaslian di panel pendamping bersifat opsional/administratif loket).',
        autoCompanions: [],
      },
      {
        id: 'wakaf_tukar_ganti',
        label: 'Pendaftaran Tanah Pengganti karena Tukar Ganti Tanah Wakaf (Pasal 12)',
        sla: '15 Hari Kerja',
        extraDocs: [
          'Surat Permohonan Pendaftaran Tanah Pengganti menjadi Tanah Wakaf',
          'Sertipikat Hak atas Tanah pengganti asli',
          'Akta peralihan hak atas tanah dari pemilik tanah pengganti kepada Nazhir yang berhak untuk atas nama pemegang wakaf',
          'Surat Keputusan Persetujuan Tukar Ganti Benda Wakaf dari Menteri Agama',
          'Berita Acara mengenai Tukar Ganti Benda Wakaf',
          'Surat Pernyataan dari Nazhir/Wakif ATAU Surat Keterangan Kepala Desa/Lurah/Tokoh Masyarakat bahwa tanah pengganti tidak dalam sengketa, perkara, sita, dan tidak dijaminkan',
        ],
        note: 'Pasal 12 ayat (1) & (4): Tukar ganti hanya dapat dilaksanakan untuk kepentingan umum sesuai RTRW; tanah wakaf asal menjadi Tanah Negara sejak BA Pelepasan di hadapan Kepala Kantah.',
        autoCompanions: ['pernyataan_wakaf_nazhir'],
      },
      {
        id: 'wakaf_ganti_nazhir',
        label: 'Pendaftaran Perubahan / Penggantian Nazhir (Pasal 13)',
        sla: '5 Hari Kerja (Lamp. II Perkaban 1/2010)',
        extraDocs: [
          'Surat Permohonan Pendaftaran Perubahan/Penggantian Nazhir',
          'Penetapan Nazhir Pengganti dari Badan Wakaf Indonesia (BWI)',
          'Surat Persetujuan dari Wakif atau Ahli Waris Wakif (apabila Wakif sudah meninggal dunia)',
          'Anggaran Dasar Organisasi atau Badan Hukum berikut pengesahannya (apabila Nazhir berupa Organisasi/Badan Hukum)',
          'Sertipikat Tanah Wakaf asli',
        ],
        note: 'PP Nomor 128 Tahun 2015 Pasal 23: Tarif Pelayanan Pendaftaran Penggantian Nazhir ditetapkan sebesar Rp0,00 (nol rupiah).',
        autoCompanions: ['persetujuan_ganti_nazhir'],
      },
    ],
  },
  s35: {
    title: 'Pilih Skema Peningkatan HGB ke HM (Permen ATR/BPN 18/2021)',
    items: [
      {
        id: 'ubah_hm_rumah_tinggal',
        label: 'Rumah Tinggal, Ruko, & Rukan Perorangan WNI (Pasal 149–153 & Kepmen 1339/2022)',
        extraDocs: [
          'Sertipikat HGB (masih berlaku atau sudah berakhir) milik perorangan WNI',
          'IMB / PBG atau Surat Keterangan Kepala Desa/Lurah tentang penggunaan rumah tinggal/ruko/rukan',
          'Khusus HGB di atas HPL (rumah tinggal): Surat Persetujuan/Pelepasan sebagian HPL dari Pemegang HPL',
        ],
        toggles: [
          { key: 'cond_s41_ahli_waris', label: 'Pemegang HGB telah meninggal dunia: sekaligus balik nama Ahli Waris (Pasal 150)', extraDocs: ['Surat Kematian Pemegang Hak dan Surat Keterangan / Pernyataan Ahli Waris (SKW) yang sah (Otomatis dibuat di Surat Pendamping — [WRS-SKW])', 'Bukti pelunasan BPHTB Waris / biaya sesuai ketentuan peraturan perundang-undangan'] },
        ],
        autoCompanions: ['kepmen1339'],
      },
      {
        id: 'ubah_hm_rumah_negara_asn',
        label: 'Rumah Tinggal Dibeli Pegawai Negeri / Rumah Negara Gol. III (Pasal 154–157)',
        extraDocs: [
          'Fotokopi Kartu Pegawai Negeri (Karpeg) atau kartu identitas ASN/TNI/POLRI yang sejenis',
          'Sertipikat HGB atau dasar penguasaan/perolehan rumah dan tanah Rumah Negara Golongan III',
          'Bukti pelunasan pembelian rumah negara dari Pemerintah / SK Pelepasan/Penghapusan dari instansi terkait',
          'Surat Pernyataan dari Pemohon bahwa tanah BUKAN aset BMN/BMD atau BUMN/BUMD (Lampiran VIII Permen 18/2021)',
        ],
        toggles: [
          { key: 'cond_s41_asn_wafat', label: 'Pegawai Negeri telah meninggal dunia: langsung atas nama Ahli Waris (Pasal 154–155)', extraDocs: ['Surat Kematian Pegawai Negeri dan Surat Keterangan / Pernyataan Ahli Waris (SKW) (Otomatis dibuat di Surat Pendamping — [WRS-SKW])'] },
        ],
        autoCompanions: ['pernyataan_bukan_aset_bmn'],
      },
    ],
  },
  s36: {
    title: 'Pilih Skema Peningkatan Hak Pakai ke HM (Permen ATR/BPN 18/2021)',
    items: [
      {
        id: 'ubah_hm_rumah_tinggal',
        label: 'Rumah Tinggal, Ruko, & Rukan Perorangan WNI (Pasal 149–153 & Kepmen 1339/2022)',
        extraDocs: [
          'Sertipikat Hak Pakai (masih berlaku atau sudah berakhir) milik perorangan WNI',
          'IMB / PBG atau Surat Keterangan Kepala Desa/Lurah tentang penggunaan rumah tinggal/ruko/rukan',
          'Khusus Hak Pakai di atas HPL (rumah tinggal): Surat Persetujuan/Pelepasan sebagian HPL dari Pemegang HPL',
        ],
        toggles: [
          { key: 'cond_s41_ahli_waris', label: 'Pemegang Hak Pakai telah meninggal dunia: sekaligus balik nama Ahli Waris (Pasal 150)', extraDocs: ['Surat Kematian Pemegang Hak dan Surat Keterangan / Pernyataan Ahli Waris (SKW) yang sah (Otomatis dibuat di Surat Pendamping — [WRS-SKW])', 'Bukti pelunasan BPHTB Waris / biaya sesuai ketentuan'] },
        ],
        autoCompanions: ['kepmen1339'],
      },
      {
        id: 'ubah_hm_rumah_negara_asn',
        label: 'Rumah Tinggal Dibeli Pegawai Negeri / Rumah Negara Gol. III (Pasal 154–157)',
        extraDocs: [
          'Fotokopi Kartu Pegawai Negeri (Karpeg) atau kartu identitas ASN/TNI/POLRI yang sejenis',
          'Sertipikat Hak Pakai atau dasar penguasaan/perolehan rumah dan tanah Rumah Negara Golongan III',
          'Bukti pelunasan pembelian rumah negara dari Pemerintah / SK Pelepasan/Penghapusan dari instansi terkait',
          'Surat Pernyataan dari Pemohon bahwa tanah BUKAN aset BMN/BMD atau BUMN/BUMD (Lampiran VIII Permen 18/2021)',
        ],
        toggles: [
          { key: 'cond_s41_asn_wafat', label: 'Pegawai Negeri telah meninggal dunia: langsung atas nama Ahli Waris (Pasal 154–155)', extraDocs: ['Surat Kematian Pegawai Negeri dan Surat Keterangan / Pernyataan Ahli Waris (SKW) (Otomatis dibuat di Surat Pendamping — [WRS-SKW])'] },
        ],
        autoCompanions: ['pernyataan_bukan_aset_bmn'],
      },
    ],
  },
  s38: {
    title: 'Pilih Jalur Pelayanan HT-el (Permen ATR/BPN 5/2020)',
    items: [
      {
        id: 'htel_baru',
        label: 'Pendaftaran Hak Tanggungan Elektronik Baru (Disampaikan PPAT — Pasal 9 ayat (2) & Pasal 10)',
        extraDocs: [
          'Akta Pemberian Hak Tanggungan (APHT) elektronik & dokumen kelengkapan disampaikan oleh PPAT melalui Sistem Mitra terintegrasi HT-el',
          'Surat Pengantar Kreditor / Bank & bukti pelunasan PNBP HT-el',
          'Surat Pernyataan Pertanggungjawaban Keabsahan dan Kebenaran Data Dokumen Elektronik yang ditandatangani PPAT (Lampiran I Permen ATR/BPN 5/2020)',
        ],
        note: 'Pasal 9 ayat (2) & Pasal 10 Permen 5/2020: Pendaftaran HT baru disampaikan oleh PPAT wajib dilampiri Surat Pernyataan Lampiran I. Seluruh dokumen fisik asli wajib disimpan oleh PPAT.',
        autoCompanions: ['pernyataan_htel_lamp1'],
      },
      {
        id: 'htel_perbaikan_30h',
        label: 'Perbaikan Sertipikat HT-el karena Kesalahan Pengisian Data (Disampaikan Kreditor — Pasal 9 ayat (3) & Pasal 19)',
        extraDocs: [
          'Permohonan perbaikan melalui Sistem HT-el disampaikan langsung oleh KREDITOR (bukan PPAT) paling lama 30 (tiga puluh) hari kalender sejak tanggal terbit Sertipikat HT-el',
          'Bukti data dukung (APHT/dokumen asli) yang menunjukkan kesalahan pengisian data',
          'Bukti pelunasan PNBP penggantian sertipikat sesuai ketentuan (Pasal 19 ayat (3) Permen 5/2020)',
        ],
        note: 'Pasal 9 ayat (3) & Pasal 19 Permen 5/2020: Perbaikan data diajukan oleh Kreditor paling lama 30 hari kalender sejak terbit Sertipikat HT-el dan dikenakan biaya PNBP penggantian sertipikat.',
        autoCompanions: ['keaslian'],
      },
      {
        id: 'htel_alih_media',
        label: 'Alih Media Sertipikat HT Manual menjadi HT-el (Disampaikan Kreditor — Pasal 35)',
        extraDocs: [
          'Permohonan alih media HT-el diajukan oleh KREDITOR terverifikasi pada Sistem HT-el',
          'Sertipikat HT analog asli diserahkan ke Kantor Pertanahan untuk divalidasi dan ditarik dari peredaran',
          'Bukti pelunasan PNBP alih media sesuai PP 128/2015 (Pasal 35 ayat (2))',
        ],
        note: 'Pasal 35 Permen 5/2020: HT manual yang terbit sebelum Permen 5/2020 dapat dialihmediakan menjadi HT-el oleh Kreditor.',
        autoCompanions: ['keaslian'],
      },
    ],
  },
  s45: {
    title: 'Pilih Jenis Pengukuran Bidang Tanah (Permen 16/2021 & Juknis 2021)',
    items: [
      { id: 'ukur_umum', label: 'Pengukuran Umum / Mengetahui Luas / Inventarisasi (Default)', extraDocs: [], autoCompanions: [] },
      {
        id: 'ukur_permintaan_hakim',
        label: 'Pengukuran atas Permintaan Hakim: Tanah Berperkara (Permen 16/2021)',
        extraDocs: ['Salinan Resmi Surat Permintaan Pengukuran dari Hakim / Pengadilan Negeri yang memeriksa perkara'],
        note: 'Produk akhir berupa Peta Bidang Tanah (PBT) dengan Nomor Identifikasi Sementara (NIS): bukan NIB definitif: khusus untuk kepentingan pemeriksaan perkara.',
        autoCompanions: [],
      },
      {
        id: 'ukur_eksekusi_inkracht',
        label: 'Pengukuran dalam rangka Eksekusi Putusan Pengadilan Inkracht (Permen 16/2021)',
        extraDocs: [
          'Salinan Resmi Putusan Pengadilan yang telah berkekuatan hukum tetap (inkracht van gewijsde)',
          'Surat Permohonan / Penetapan Eksekusi dari Pengadilan',
          'Kehadiran para pihak berbatasan di lapangan (wajib dihadirkan oleh pemenang perkara)',
        ],
        note: 'Permen 16/2021: Penunjukan batas WAJIB dilakukan oleh Juru Sita Pengadilan, pemenang perkara wajib menghadirkan pihak berbatasan & menanggung biaya ukur. Produk akhir berupa Peta Bidang Tanah dengan NIB disertai catatan pelaksanaan eksekusi putusan pengadilan.',
        autoCompanions: [],
      },
      {
        id: 'ukur_skala_besar_1000ha',
        label: 'Pengukuran Bidang Tanah Luas Lebih dari 1.000 Ha (Lampiran VI Juknis 2021)',
        extraDocs: [
          'Surat Pernyataan Tidak Sengketa Skala Besar (Lampiran VI Juknis Pengukuran Mitigasi Risiko 2021)',
          'Daftar dan Peta Rekapitulasi Perolehan Lahan yang disahkan oleh Pimpinan Perusahaan',
          'Daftar Koordinat Tugu Batas Bidang Tanah',
          'Bukti pengiriman file spasial poligon (.shp atau .dwg) ke Direktorat Pengukuran dan Pemetaan Kadastral (dit.pengukurankdast@atrbpn.go.id)',
        ],
        note: 'Khusus luas > 1.000 Ha: Persetujuan batas dapat diketahui Camat/Lurah/Aparat Pemerintahan terkait.',
        autoCompanions: ['tidaksengketa_besar'],
      },
    ],
  },
  s51: {
    title: 'Pilih Layanan ZNT, PPID, atau Pengaduan (Permen 3/2026, 32/2021, 4/2022, 3/2025)',
    items: [
      {
        id: 'mode_znt_nbt',
        label: 'Permintaan Informasi Nilai Tanah (Peta ZNT / NBT, Permen ATR/BPN 3/2026)',
        sla: '1–3 Hari Kerja',
        extraDocs: [
          'Surat permohonan informasi ZNT disertai sketsa/koordinat lokasi bidang tanah',
          'Identitas pemohon (WNI/WNA/Badan Hukum) dan bukti pembayaran PNBP (Rp50.000/bidang atau Rp1.000/Ha min. 50 Ha, atau Rp0 bagi Instansi Pemerintah penyusun RTR sesuai Permen 25/2016)',
        ],
        note: 'Permen ATR/BPN 3/2026 Pasal 12(2) & 55(2) jo. Juknis ZNT 2026: Masa guna Peta Nilai Tanah 5 tahun; bila tersedia Peta ZNT dan Peta NBT sekaligus di lokasi sama, layanan menggunakan Peta NBT skala lebih besar.',
        autoCompanions: ['keaslian'],
      },
      {
        id: 'mode_keberatan_znt',
        label: 'Pengaduan Keberatan Informasi Nilai Tanah (7 Syarat Baku — Pasal 58–60 Permen ATR/BPN 3/2026)',
        sla: 'Periodik Triwulanan (batas tgl 15 akhir periode — Pasal 59 Permen 3/2026)',
        extraDocs: [
          '1. Surat permohonan tertulis kepada Kepala Kantor Pertanahan (Otomatis dibuat — Templat ZNT)',
          '2. Salinan identitas diri pengadu / akta pendirian badan hukum / badan usaha / lembaga tidak berbadan hukum / yang dikuasakannya',
          '3. Salinan sertipikat hak atas tanah atau bukti penguasaan lainnya (Pasal 58 ayat (1) huruf c)',
          '4. Nomor berkas layanan informasi Nilai Tanah (Pasal 58 ayat (1) huruf d)',
          '5. Kutipan Nilai Tanah / Kutipan ZNT (Pasal 58 ayat (1) huruf e)',
          '6. Bukti transaksi jual beli; dan/atau',
          '7. Bukti lainnya yang menerangkan Nilai Tanah (Pasal 58 ayat (1) huruf f–g)',
        ],
        note: 'Permen ATR/BPN 3/2026 Pasal 59–62: Ditangani periodik 3 bulan sekali (Jan–Mar, Apr–Jun, Jul–Sep, Okt–Des; berkas masuk setelah tgl 15 akhir periode diproses periode berikutnya). Alur: Pengkajian → Gelar Awal di Kantah → Usulan ke Kepala Kanwil → Gelar Akhir & Rekomendasi Kepala Kanwil → SK Perubahan Pemanfaatan Peta Nilai Tanah (ditetapkan & diintegrasikan pada hari kerja pertama bulan berikutnya pasca periodisasi — Pasal 62 ayat (7)).',
        autoCompanions: ['keberatan_znt_2026'],
      },
      {
        id: 'mode_ppid_informasi_publik',
        label: 'Permohonan Informasi Publik — PPID (Permen ATR/BPN 32/2021 Pasal 22–27 & Lampiran III)',
        sla: 'Maks. 10 Hari Kerja (perpanjangan 1×7 HK — Pasal 26 Permen 32/2021)',
        extraDocs: [
          'Formulir Permohonan Informasi Publik (Otomatis dibuat — Lampiran III Permen ATR/BPN 32/2021)',
          'Bukti identitas diri WNI yang sah atau bukti pengesahan organisasi berbadan hukum (Pasal 22 ayat (4))',
          'Pernyataan bersedia diminta pertanggungjawaban apabila informasi disalahgunakan (Pasal 22 ayat (5) huruf a)',
          'Data pendukung atau bukti penguasaan/kepemilikan tanah pemohon apabila informasi yang diminta terkait bidang tanah (Pasal 22 ayat (5) huruf b)',
        ],
        note: 'Permen ATR/BPN 32/2021 Pasal 26–27: PPID memberi jawaban tertulis maks. 10 HK (dapat diperpanjang 1×7 HK). Keberatan ke Atasan PPID maks. 30 HK; sengketa ke Komisi Informasi maks. 14 HK.',
        autoCompanions: ['formulir_ppid_32'],
      },
      {
        id: 'mode_pengaduan_tata_ruang',
        label: 'Pengaduan / Pelaporan Indikasi Pelanggaran Pemanfaatan Ruang (Permen ATR/BPN 3/2025)',
        sla: '15 HK Validasi/Tanggapan (Permen 3/2025) / Plafon 150 HK (Permen 4/2022)',
        extraDocs: [
          'Formulir Pengaduan / Pelaporan (Otomatis dibuat — Templat PGD)',
          'Identitas Pelapor/Pengadu (KTP/institusi, alamat, nomor telepon/HP) + Surat Kuasa jika dikuasakan',
          'Lokasi / titik koordinat peta open source, foto/video (unggah maks. 2 MB), & uraian kronologis formula apa, kapan, siapa, dan bagaimana (dit.penertiban@atrbpn.go.id)',
        ],
        note: 'Penyelarasan Permen ATR/BPN 3/2025 & Permen 4/2022: Distribusi laporan maks. 5 HK; tanggapan hasil validasi 15 HK sejak dokumen lengkap (Rp0); plafon penyelesaian pengaduan maks. 150 HK.',
        autoCompanions: ['formulir_pengaduan_4'],
      },
      {
        id: 'mode_pengaduan_non_pengawasan',
        label: 'Pengaduan Saran / Kritik Konstruktif (Tidak Berkadar Pengawasan — Pasal 2 ayat (3) Permen 4/2022)',
        sla: 'Distribusi maks. 5 HK; Tindak Lanjut maks. 10 Hari Kerja (Pasal 9 ayat (7) huruf c)',
        extraDocs: [
          'Identitas Pengadu/kuasa (nama/institusi, NIK, alamat, nomor telepon/HP) + Surat Kuasa jika dikuasakan',
          'Uraian kronologis pengaduan / saran secara jelas',
          'Data hubungan hukum antara Pengadu dan objek (apabila menyangkut hak atas tanah)',
        ],
        note: 'Kanal resmi Pasal 4 ayat (1): Tatap Muka Loket, Surat/Email (surat@atrbpn.go.id), SP4N-LAPOR! (lapor.go.id), WA Pengaduan (0811-1068-0000), Call Center, Media Sosial, atau WBS.',
        autoCompanions: ['formulir_pengaduan_4'],
      },
      {
        id: 'mode_pengaduan_pelayanan_publik',
        label: 'Pengaduan Penyimpangan Pelayanan Publik (Berkadar Pengawasan — Pasal 2 ayat (2) huruf b Permen 4/2022)',
        sla: 'Distribusi maks. 5 HK; Tindak Lanjut sesuai SOP Layanan (Pasal 9 ayat (7) huruf b)',
        extraDocs: [
          'Identitas Pengadu/kuasa (nama/institusi, NIK, alamat, nomor telepon/HP) + Surat Kuasa jika dikuasakan',
          'Nomor berkas / tanda terima layanan pertanahan terkait & uraian kronologis penyimpangan layanan',
          'Data hubungan hukum antara Pengadu dan objek hak atas tanah',
        ],
        note: 'Info perkembangan awal disampaikan unit teknis paling lama 5 HK sejak berkas diterima. Perbaikan kekurangan berkas oleh Pengadu paling lama 20 HK (Pasal 9 ayat (5)).',
        autoCompanions: ['formulir_pengaduan_4'],
      },
      {
        id: 'mode_pengaduan_kasus',
        label: 'Pengaduan Kasus Pertanahan / Aparatur (Berkadar Pengawasan — Pasal 2 ayat (2) huruf a, c Permen 4/2022)',
        sla: 'Distribusi maks. 5 HK; Tindak Lanjut maks. 150 Hari Kerja (Pasal 9 ayat (7) huruf a)',
        extraDocs: [
          'Identitas Pengadu/kuasa (nama/institusi, NIK, alamat, nomor telepon/HP) + Surat Kuasa jika dikuasakan',
          'Data pendukung atau bukti penguasaan/kepemilikan tanah Pengadu (Pasal 4 ayat (3) huruf a)',
          'Data pendukung lainnya atas tanah objek sengketa atau konflik (Pasal 4 ayat (3) huruf b)',
          'Uraian singkat kronologis kasus secara jelas (Pasal 4 ayat (3) huruf c)',
        ],
        note: 'Perbaikan kekurangan berkas maks. 20 HK; info perkembangan awal maks. 5 HK. Pengaduan ditutup bila objek sedang diperiksa di pengadilan atau bukan kewenangan Kementerian (Pasal 9 ayat (3)).',
        autoCompanions: ['formulir_pengaduan_4'],
      },
    ],
  },
  s52: {
    title: 'Pilih Jenis Informasi Spasial / Tata Ruang (PP 128/2015 & Permen ATR/BPN 3/2025)',
    items: [
      {
        id: 'peta_tematik_pertanahan',
        label: 'Informasi Peta Tematik Pertanahan (3 Hari Kerja — PP 128/2015)',
        sla: '3 Hari Kerja',
        extraDocs: [
          'Area of Interest (AoI) / batas wilayah kajian dan tema peta pertanahan yang dimohon',
          'Bukti pembayaran PNBP sesuai skala/format PP 128/2015 (atau Rp0 bagi Instansi Pemerintah penyusun RTR sesuai Permen 25/2016)',
        ],
        autoCompanions: ['keaslian'],
      },
      {
        id: 'informasi_tata_ruang',
        label: 'Penyediaan Informasi Bidang Tata Ruang (12 Hari Kerja — Permen ATR/BPN 3/2025 Lamp. I Angka 10)',
        sla: '12 Hari Kerja (Permen ATR/BPN 3/2025)',
        extraDocs: [
          'Formulir permohonan informasi secara tertulis / elektronik memuat keterangan diri pemohon dan tujuan permohonan informasi tata ruang (Otomatis dibuat — Templat PPID)',
          'Rincian dokumen/produk hukum bidang tata ruang yang dimohon sesuai daftar informasi Permen ATR/BPN 32/2021',
          'Bukti pembayaran PNBP sesuai ketentuan (jika dikenakan tarif)',
        ],
        note: 'Permen ATR/BPN 3/2025 (12 HK, daring via ppid.atrbpn.go.id): Produk berupa dokumen informasi tata ruang (softcopy/hardcopy) termasuk produk hukum bidang tata ruang sesuai daftar informasi Permen ATR/BPN 32/2021.',
        autoCompanions: ['formulir_ppid_32'],
      },
    ],
  },
  s54: {
    title: 'Pilih Jalur Hubungan Hukum Pencatatan Blokir (Permen ATR/BPN 13/2017)',
    items: [
      { id: 'blokir_gugatan', label: 'Perorangan / Badan Hukum: Gugatan Pengadilan / Skorsing PTUN', extraDocs: ['Bukti Gugatan terdaftar di Pengadilan Negeri / PTUN (Nomor Register Perkara) atau Penetapan Penundaan/Skorsing PTUN'], note: 'Masa berlaku catatan blokir oleh perorangan/badan hukum adalah 30 hari kalender dan hapus dengan sendirinya apabila tidak diperpanjang dengan penetapan/perintah pengadilan.' },
      { id: 'blokir_keluarga_waris', label: 'Perorangan: Sengketa Harta Bersama (Gono-Gini) atau Waris', extraDocs: ['Akta Perkawinan / Buku Nikah (harta bersama) atau Surat Keterangan Ahli Waris / Silsilah keluarga (waris) yang membuktikan hubungan hukum'], note: 'Masa berlaku catatan blokir oleh perorangan adalah 30 hari kalender dan hapus otomatis tanpa penetapan pengadilan.' },
      { id: 'blokir_perbuatan_hukum', label: 'Perorangan / Badan Hukum: PPJB / Perjanjian Utang Piutang / Perbuatan Hukum', extraDocs: ['Salinan Akta PPJB, Perjanjian Utang Piutang, atau bukti perbuatan hukum lainnya yang telah dilegalisir oleh pejabat berwenang'], note: 'Masa berlaku catatan blokir oleh perorangan/badan hukum adalah 30 hari kalender.' },
      { id: 'blokir_penegak_hukum', label: 'Aparat Penegak Hukum (Kepolisian / Kejaksaan / KPK)', extraDocs: ['Surat Permintaan Pencatatan Blokir resmi dari pimpinan instansi penegak hukum', 'Salinan Surat Perintah Penyidikan (Sprindik)'], note: 'Blokir atas permintaan Aparat Penegak Hukum berlaku sampai dengan pencabutan atau penyelesaian proses penyidikan/peradilan.' },
    ],
  },
  s55: {
    title: 'Pilih Jalur Penghapusan Catatan Blokir (Permen ATR/BPN 13/2017 Pasal 15, 16, & 23)',
    items: [
      { id: 'hapus_blokir_perorangan', label: 'Blokir Perorangan / Badan Hukum (Pasal 15 Permen 13/2017)', extraDocs: ['Salah satu dasar penghapusan (Pasal 15 ayat (1)): (a) Jangka waktu 30 hari kalender berakhir & tidak diperpanjang pengadilan; (b) Surat pencabutan tertulis oleh pemohon blokir sebelum 30 hari; (c) Penghapusan oleh Kepala Kantor sebelum jangka waktu berakhir; atau (d) Putusan/Penetapan Pengadilan (wajib bila blokir pernah diperpanjang pengadilan — Pasal 15 ayat (2))'], note: 'Pasal 18 ayat (3) Permen 13/2017: Penghapusan catatan blokir wajib diberitahukan secara tertulis melalui surat resmi kepada pemohon blokir dan/atau para pihak terkait secara patut.' },
      { id: 'hapus_blokir_penegak_hukum', label: 'Blokir Aparat Penegak Hukum (Pasal 16 Permen 13/2017)', extraDocs: ['Surat penghentian penyidikan/penuntutan (SP3/SKP2) ATAU Surat Permohonan Penghapusan catatan blokir tertulis dari penyidik kepada Kepala Kantor Pertanahan'], note: 'Pasal 16 ayat (2): Permohonan penghapusan blokir penegak hukum disampaikan tertulis kepada Kepala Kantor Pertanahan.' },
      { id: 'hapus_blokir_kementerian', label: 'Blokir Inisiatif Kementerian / Tanah Telantar (Pasal 23 Permen 13/2017)', extraDocs: ['Surat perintah pengangkatan blokir dari Menteri / Kepala Kanwil BPN, ATAU penetapan/pengeluaran dari daftar tanah terindikasi telantar'], note: 'Pasal 23 angka 3: Khusus blokir karena keadaan mendesak dapat dihapus oleh Kepala Kantor sesuai keyakinannya.' },
    ],
  },
  s57b: {
    title: 'Pilih Jenis Layanan Catatan PPJB / Perjanjian Sewa (Pasal 127B Permen ATR/BPN 16/2021)',
    items: [
      { id: 'catat_ppjb_sewa', label: 'Pencatatan PPJB atau Perjanjian Sewa Baru (Pasal 127B ayat (1)–(3))', extraDocs: ['Salinan Akta PPJB atau Akta Perjanjian Sewa yang dibuat oleh Notaris', 'Sertipikat asli HAT / HMSRS untuk dicatat pada daftar umum & halaman sebab perubahan'], note: 'PERINGATAN Pasal 127B ayat (6): Selama terdapat catatan PPJB pada Buku Tanah/Sertipikat, Hak Atas Tanah atau HMSRS TIDAK DAPAT dilakukan peralihan hak selain kepada pihak yang tercantum dalam perjanjian.' },
      { id: 'hapus_ppjb_sewa', label: 'Penghapusan Catatan PPJB atau Perjanjian Sewa (Pasal 127B ayat (4))', extraDocs: ['Surat permohonan penghapusan catatan oleh pemohon pencatatan', 'Akta Pembatalan PPJB/Sewa, bukti berakhirnya jangka waktu sewa, atau Putusan Pengadilan Inkracht'], note: 'Pasal 127B ayat (4)-(5): Penghapusan dicatat pada daftar umum & Sertipikat dan ditandatangani Kepala Kantah atau pejabat yang ditunjuk.' },
    ],
  },
  s56: {
    title: 'Pilih Jenis Sita (Permen 13/2017 & Pasal 127 Permen 16/2021)',
    items: [
      { id: 'sita_perkara', label: 'Sita Perkara Perdata / Sita Jaminan / Sita Eksekusi', extraDocs: ['Salinan resmi Penetapan Sita dari Ketua Pengadilan Negeri setempat', 'Berita Acara Penyitaan dari Juru Sita Pengadilan'] },
      { id: 'sita_pidana', label: 'Sita Pidana (Kepolisian / Kejaksaan / KPK)', extraDocs: ['Surat Permintaan Pencatatan Sita Pidana', 'Surat Perintah Penyitaan (Sprinsita) dan Surat Izin Penyitaan dari Ketua Pengadilan Negeri setempat', 'Berita Acara Penyitaan'], note: 'Pasal 127 Permen 16/2021: Dalam keadaan mendesak apabila Izin Ketua PN menyusul, Sita Pidana dapat dicatat SEMENTARA paling lama 60 (enam puluh) hari kalender.' },
      { id: 'sita_pajak', label: 'Sita Pajak / Penagihan Pajak dengan Surat Paksa', extraDocs: ['Surat Permintaan Pencatatan Sita dari Pejabat Pajak', 'Surat Perintah Melaksanakan Penyitaan (SPMP) dan Berita Acara Pelaksanaan Sita oleh Juru Sita Pajak'] },
    ],
  },
  s57: {
    title: 'Pilih Jenis Pengangkatan Sita (Permen ATR/BPN 13/2017 Pasal 38–41)',
    items: [
      { id: 'angkat_sita_perkara', label: 'Pengangkatan Sita Perkara / Perdata', extraDocs: ['Salinan resmi Putusan Pengadilan berkekuatan hukum tetap (Inkracht) atau Penetapan Pengangkatan Sita dari Ketua Pengadilan Negeri & Berita Acara Pengangkatan Sita'] },
      { id: 'angkat_sita_pidana', label: 'Pengangkatan Sita Pidana', extraDocs: ['Surat Perintah Penghentian Penyidikan (SP3), Surat Ketetapan Penghentian Penuntutan (SKP2), atau Putusan Pengadilan Inkracht beserta surat permintaan pengangkatan sita dari penyidik/penuntut umum'] },
      { id: 'angkat_sita_pajak', label: 'Pengangkatan Sita Pajak (Pasal 40 & Pasal 41 ayat (2) huruf c Permen 13/2017)', extraDocs: ['Surat Pencabutan Sita dari instansi berwenang (setelah pelunasan utang & biaya penagihan pajak), ATAU Putusan Pengadilan, Putusan Badan Penyelesaian Sengketa Pajak, atau surat penetapan menteri berwenang / kepala daerah'], note: 'Pasal 43 ayat (3) Permen 13/2017: Penghapusan catatan sita diberitahukan secara tertulis melalui surat resmi kepada pemohon sita dan/atau pihak-pihak bersangkutan secara patut.' },
    ],
  },
  s59: {
    title: 'Pilih Jenis Pertimbangan Teknis Pertanahan (Juknis PTP TA 2025)',
    items: [
      { id: 'PTP.01', label: 'PTP.01: PTP untuk PKKPR Kegiatan Berusaha', extraDocs: ['Nomor Induk Berusaha (NIB) jika telah terdaftar pada sistem OSS-RBA', 'Kode dan Nama KBLI yang diajukan', 'Proposal Rencana Kegiatan Berusaha (memuat Latar Belakang, Permodalan, Nilai Proyek, dan Penyerapan Tenaga Kerja)'], note: 'Pemegang PKKPR Berusaha wajib melaporkan kemajuan perolehan & penggunaan tanah secara berkala setiap 3 (tiga) bulan kepada Kepala Kantah (Lampiran 22 Juknis PTP 2025).' },
      { id: 'PTP.02', label: 'PTP.02: PTP untuk PKKPR Kegiatan Nonberusaha', extraDocs: ['Dokumen pengantar/persyaratan pendukung PKKPR Nonberusaha dari Dirjen Tata Ruang atau OPD Daerah sesuai kewenangan'] },
      { id: 'PTP.03', label: 'PTP.03: PTP untuk PKKPR / RKKPR Kegiatan Bersifat Strategis Nasional (PSN)', extraDocs: ['Surat tanggapan kelengkapan KKPR dari Direktorat Jenderal Tata Ruang'] },
      { id: 'PTP.04', label: 'PTP.04: PTP untuk Penegasan Status & Rekomendasi Penguasaan Tanah Timbul', extraDocs: ['Keterangan/bukti penguasaan fisik dan sejarah terbentuknya tanah timbul secara alami'] },
      { id: 'PTP.05', label: 'PTP.05: PTP untuk Penyelenggaraan Kebijakan Penggunaan & Pemanfaatan Tanah', extraDocs: ['Fotokopi Sertipikat Hak atas Tanah (untuk perubahan penggunaan tanah, pemecahan, peralihan/perpanjangan/pembaruan/perubahan hak)', 'Sketsa Rencana Tapak Kavling / Siteplan (khusus keperluan pemecahan bidang tanah)'] },
    ],
  },
  s61: {
    title: 'Pilih Kategori Pemohon Rekomendasi LSD (Permen ATR/BPN 2/2024 jo. Perpres 4/2026)',
    items: [
      {
        id: 'lsd_perorangan_bh',
        label: 'Pemohon Perorangan atau Badan Hukum (10 Syarat: Pasal 13 ayat (3))',
        extraDocs: [
          '1. Surat Permohonan Rekomendasi Perubahan Penggunaan Tanah pada LSD (Lampiran VI Permen 2/2024) ditujukan kepada Menteri ATR/BPN c.q. Dirjen PPTR',
          '2. Surat Pernyataan Komitmen pembangunan dalam jangka waktu paling lama 3 (tiga) tahun sejak rekomendasi terbit',
          '3. Peta atau sketsa lokasi bidang tanah yang dimohon (disertai koordinat/poligon)',
          '4. Bukti pemilikan tanah dan/atau penguasaan tanah yang sah',
          '5. Keterangan rencana penggunaan tanah dan pemanfaatan tanah',
          '6. Salinan identitas pemohon (KTP) dan Surat Kuasa jika dikuasakan',
          '7. Salinan Nomor Pokok Wajib Pajak (NPWP) pemohon',
          '8. Salinan Akta Pendirian dan Pengesahan Badan Hukum beserta perubahan terakhir (khusus Badan Hukum)',
          '9. Bukti permohonan Kesesuaian Kegiatan Pemanfaatan Ruang / KKPR (apabila ada)',
          '10. KKPR atau Pernyataan Mandiri Pelaku Usaha Mikro dan Kecil / UMK (apabila ada)',
        ],
        note: 'Tujuan permohonan otomatis ke Menteri ATR/BPN c.q. Dirjen PPTR di Jakarta. Keputusan Rekomendasi LSD berlaku selama 3 (tiga) tahun sejak tanggal ditetapkan (Diktum KETUJUH Permen 2/2024).',
        autoCompanions: ['permohonan_lsd_lamp6', 'komitmen_lsd_3tahun'],
      },
      {
        id: 'lsd_instansi_pemerintah',
        label: 'Pemohon Instansi Pemerintah Pusat / Daerah (9 Syarat: Pasal 13 ayat (4))',
        extraDocs: [
          '1. Surat Permohonan Rekomendasi Perubahan Penggunaan Tanah pada LSD (Lampiran VI Permen 2/2024) ditujukan kepada Menteri ATR/BPN c.q. Dirjen PPTR',
          '2. Surat Pernyataan Komitmen pembangunan dalam jangka waktu paling lama 3 (tiga) tahun',
          '3. Peta atau sketsa lokasi poligon rencana pembangunan yang dimohon',
          '4. Bukti pemilikan tanah dan/atau penguasaan tanah',
          '5. Keterangan rencana penggunaan tanah dan pemanfaatan tanah',
          '6. Bukti permohonan KKPR (apabila ada)',
          '7. KKPR (apabila ada)',
          '8. Dokumen alokasi pada Anggaran Pendapatan dan Belanja Negara (APBN) dan/atau Anggaran Pendapatan dan Belanja Daerah (APBD) (Pasal 13 ayat (4) huruf h)',
          '9. Penetapan Lokasi, apabila ada (Pasal 13 ayat (4) huruf i)',
        ],
        note: 'Tujuan permohonan otomatis ke Menteri ATR/BPN c.q. Dirjen PPTR di Jakarta. Keputusan Rekomendasi LSD berlaku selama 3 (tiga) tahun sejak tanggal ditetapkan (Diktum KETUJUH Permen 2/2024).',
        autoCompanions: ['permohonan_lsd_lamp6', 'komitmen_lsd_3tahun'],
      },
    ],
  },
  s66: {
    title: 'Pilih Skema Pendaftaran Tanah Ulayat MHA (Permen ATR/BPN 14/2024)',
    items: [
      {
        id: 'ulayat_hpl',
        label: 'Pendaftaran Hak Pengelolaan (HPL) Atas Tanah Ulayat (Lampiran I & Lampiran III)',
        extraDocs: [
          'Salinan Daftar Tanah Ulayat yang diterbitkan oleh Kementerian/Kanwil/Kantah (Pasal 14 ayat (5) & Pasal 15 ayat (1) Permen 14/2024)',
          'Surat Permohonan HPL Atas Tanah Ulayat (Lampiran III.A) ditujukan kepada Menteri ATR/Kepala BPN di Jakarta melalui Kepala Kantor Pertanahan setempat',
          'Dokumen Perencanaan Peruntukan, Penggunaan, dan Pemanfaatan Tanah (DP3T) Tanah Ulayat MHA sesuai format Lampiran III.B Permen 14/2024',
          'SPPFBT Kesatuan Masyarakat Hukum Adat 12 Butir Resmi (Pasal 18 ayat (3) huruf f & Lampiran III.C Permen 14/2024)',
          'Surat Pernyataan Pemasangan Tanda Batas dan Persetujuan Pemilik yang Berbatasan versi MHA (Lampiran I Permen 14/2024)',
        ],
        note: 'Sesuai Pasal 15–19 & Lampiran III Permen ATR/BPN 14/2024, permohonan HPL Atas Tanah Ulayat diajukan atas bidang yang telah tercatat dalam Daftar Tanah Ulayat kepada Menteri ATR/Kepala BPN melalui Kepala Kantor Pertanahan setempat, dilengkapi DP3T (Lamp. III.B) dan SPPFBT Kesatuan MHA 12 Butir (Lamp. III.C). Seluruh fotokopi kelengkapan wajib dilegalisir pejabat berwenang.',
        autoCompanions: ['permohonan_hpl_ulayat_14', 'sppfbt_kesatuan_mha_14', 'tandabatas_mha_14'],
      },
      {
        id: 'ulayat_hm_kelompok',
        label: 'Pendaftaran Hak Milik Kelompok Anggota MHA (Lampiran I & Lampiran V)',
        extraDocs: [
          'Formulir Permohonan Hak Milik Kelompok Anggota MHA (Lampiran V.A Permen 14/2024)',
          'Surat Pernyataan Pemasangan Tanda Batas dan Persetujuan Pemilik yang Berbatasan versi MHA (Lampiran I Permen 14/2024)',
          'SPPFBT Kelompok Anggota MHA 12 Butir Resmi (Lampiran V.B Permen 14/2024) memuat informasi Tanah Ulayat, sejarah penguasaan, hubungan hukum kelompok, tidak sengketa, pelepasan kepentingan umum, dan konservasi sempadan badan air',
          'Rekomendasi dari Pemerintah Daerah mengenai subjek hukum Kelompok Anggota MHA & nama pimpinan kelompok (Pasal 23 ayat (2) huruf b & Pasal 27 ayat (4))',
          'Dokumen / Surat Keterangan Silsilah yang menginformasikan nama-nama anggota kelompok & hubungan hukum sebagai satu satuan sosial sesuai hukum adat',
          'Bukti perpajakan yang berkaitan dengan tanah yang dimohon (apabila ada)',
        ],
        note: 'Pasal 14 Permen 14/2024 mengatur Daftar Tanah Ulayat (maks. 14 HK) & penetapan MHA; HPL Tanah Ulayat diatur Pasal 15–22; Hak Milik Kelompok Anggota MHA diatur Pasal 23–34 & Lampiran V.',
        autoCompanions: ['tandabatas_mha_14', 'sppfbt_mha_14'],
      },
    ],
  },
  s68: {
    title: 'Pilih Kategori Pihak Tertentu PNBP (Permen ATR/BPN 25/2016)',
    items: [
      { id: 'tidak_mampu', label: 'Rp 0: Masyarakat Tidak Mampu (Penghasilan < UMK setempat)', extraDocs: ['Surat Keterangan dari Ketua RT/RW setempat dan diketahui oleh Lurah/Kepala Desa'], note: 'Batas Luas Luar Pulau Jawa (termasuk Provinsi Bali): Pertanian maks. 2 Ha | Perkebunan maks. 4 Ha | Rumah Tinggal maks. 600 m² (Pulau Jawa: Pertanian 1 Ha | Perkebunan 2 Ha | Rumah Tinggal 200 m² — Pasal 4 huruf a Permen 25/2016).' },
      { id: 'perumahan_sederhana', label: 'Rp 0: Peserta Program Pemerintah Bidang Perumahan Sederhana', extraDocs: ['Keterangan/keputusan kepesertaan Program Pemerintah Bidang Perumahan Sederhana dari Kementerian yang membidangi Perumahan'], note: 'Tidak dibatasi luasan; termasuk Rp0 untuk APHT/Pendaftaran HT s.d. nilai Rp250.000.000 (Pasal 3 ayat (3)).' },
      { id: 'sosial_keagamaan', label: 'Rp 0: Badan Hukum Keagamaan & Sosial (Maks. 500 m²)', extraDocs: ['Fotokopi Anggaran Dasar (tunjukkan asli) DAN Surat Keterangan dari instansi penyelenggara urusan agama/sosial'], note: 'Batas luas paling luas 500 m² termasuk penunjangnya.' },
      { id: 'veteran_pensiunan', label: 'Rp 0: Veteran, Pensiunan PNS, Purnawirawan TNI/POLRI & Janda/Duda', extraDocs: ['Fotokopi SK Penetapan/Pengangkatan (tunjukkan asli) DAN/ATAU Fotokopi Akta Perkawinan/Surat Nikah'], note: 'Perkotaan maks. 600 m² | Pedesaan maks. 2.000 m² (Pemilikan Pertama Kali — Pasal 4 huruf d Permen 25/2016).' },
      { id: 'instansi_nonprofit', label: 'Rp 0: Instansi Pemerintah & Pemda (Tugas Non-Profit / Penyusunan RTR)', extraDocs: ['Surat Keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk'], note: 'Tidak dibatasi luasan; termasuk Rp0 Informasi Pertanahan untuk penyusunan RTR (Pasal 3 ayat (4)).' },
      { id: 'wakif', label: 'Rp 0: Wakif (Pendaftaran Tanah Wakaf)', extraDocs: ['Fotokopi Akta Ikrar Wakaf (AIW)'], note: 'Tidak dibatasi luasan.' },
      { id: 'mha', label: 'Rp 0: Masyarakat Hukum Adat (MHA)', extraDocs: ['Penetapan keberadaan Masyarakat Hukum Adat dari Pemerintah Daerah'], note: 'Tidak dibatasi luasan.' },
      { id: 'instansi_pasal8', label: 'Rp 0: Instansi Pemerintah: Pemeliharaan Data, Informasi, & P3MB/Prk.5 (Pasal 8)', extraDocs: ['Surat Keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk'], note: 'HANYA berlaku untuk Pemeliharaan Data Pendaftaran Tanah, Informasi Pertanahan, & Penetapan Objek P3MB/Prk.5 Tahun 1965 (tidak mencakup pengukuran/pendaftaran pertama kali).' },
      { id: 'pns_tni_polri', label: 'Tarif 50%: PNS, Prajurit TNI, Anggota POLRI & Suami/Istri (Pasal 6)', extraDocs: ['Fotokopi keputusan penetapan/pengangkatan dengan menunjukkan aslinya; dan/atau fotokopi akta perkawinan atau surat nikah (Pasal 7 ayat (1) huruf a Permen 25/2016)'], note: 'Tarif 50% berlaku untuk Pengukuran, Pemeriksaan Tanah Panitia A/Konstatasi, dan Pendaftaran Pertama Kali (termasuk perpanjangan hak — PP 128/2015 Pasal 15(a)).' },
      { id: 'bumn_bumd', label: 'Tarif 50%: BUMN / BUMD / Badan Penugasan Khusus Pemerintah (Pasal 6)', extraDocs: ['Surat keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk (Pasal 7 ayat (1) huruf b/c Permen 25/2016)', 'Salinan akta pendirian badan hukum yang dilegalisir (Lampiran C.2)'], note: 'Tarif 50% untuk Pengukuran, Pemeriksaan Tanah, dan Pendaftaran Pertama Kali (termasuk perpanjangan hak — Pasal 6 & 7 Permen 25/2016 jo. PP 128/2015 Pasal 15(a)).' },
      { id: 'kek_bitung', label: 'Tarif 50%: Pengelola / Pengguna Kawasan Industri atau KEK (Pasal 6)', extraDocs: ['Surat keterangan dari pimpinan instansi yang bersangkutan atau pejabat yang ditunjuk (Pasal 7 ayat (1) huruf d Permen 25/2016)', 'Salinan akta pendirian badan hukum yang dilegalisir (Lampiran C.2)'], note: 'Tarif 50% untuk Pengukuran, Pemeriksaan Tanah, dan Pendaftaran Pertama Kali (termasuk perpanjangan hak — Pasal 6 & 7 Permen 25/2016 jo. PP 128/2015 Pasal 15(a)).' },
    ],
  },
  s69: {
    title: 'Pilih Jenis & Kategori Usulan KKPR Non-Elektronik (SE 3/SE-PF.01/I/2025)',
    items: [
      {
        id: 'kkpr_perpanjangan',
        label: 'Perpanjangan Masa Berlaku KKPR (Berusaha / Nonberusaha / PSN)',
        extraDocs: ['Bukti perolehan tanah ≥ 30% dari total luas KKPR sebelumnya (sesuai kriteria SE 3/2025)'],
        note: 'Perbaikan berkas akibat Surat Tanggapan 1A hanya diperkenankan maksimal 1 (satu) kali sesuai SE Menteri ATR/BPN No. 3/SE-PF.01/I/2025.',
        autoCompanions: ['permohonan_perpanjangan_pemutakhiran_kkpr', 'sptjm_kkpr_3_2025', 'daftar_bukti_tanah_kkpr_vi'],
      },
      {
        id: 'kkpr_pemutakhiran',
        label: 'Pemutakhiran KKPR (Perubahan Luas / Koordinat / Data Pemegang)',
        extraDocs: ['Uraian alasan & rincian perubahan data/poligon pemutakhiran KKPR beserta file .shp terbaru'],
        note: 'Wajib menyertakan Tabel Daftar Bukti Pemilikan/Penguasaan Tanah dan spesifikasi atribut SHP sesuai Lampiran VI SE 3/2025.',
        autoCompanions: ['permohonan_perpanjangan_pemutakhiran_kkpr', 'sptjm_kkpr_3_2025', 'daftar_bukti_tanah_kkpr_vi'],
      },
    ],
  },
  s74: {
    title: 'Pilih Jalur Pelaksanaan PTSL (Juknis 3/2023 & Juknis 6/2022)',
    items: [
      {
        id: 'ptsl_reguler',
        label: 'PTSL Reguler (Konversi / Penegasan / Pengakuan / Pemberian Hak — Juknis 3/2023)',
        note: 'Biaya persiapan PTSL diatur SKB 3 Menteri No. 25/SKB/V/2017 (wilayah Sulawesi Utara masuk Kategori III maks. Rp200.000; bukan PNBP BPN).',
        autoCompanions: ['formulir_pendaftaran_ptsl', 'ba_tandabatas_gemapatas', 'sppfbt16'],
      },
      {
        id: 'ptsl_lintas_sektor',
        label: 'Pendaftaran Tanah Lintas Sektor (UMKM / Nelayan / Pertanian / Transmigrasi — Juknis 6/2022)',
        extraDocs: ['SK Penetapan Calon Peserta dan Calon Lokasi (CPCL) dari Dinas/OPD terkait (Lampiran I–II Juknis No. 6/Juknis-HR.01/XI/2022)'],
        note: 'Wajib melampirkan SK Penetapan CPCL dari OPD pembina (Dinas Koperasi/UMKM, Perikanan/Kelautan, Pertanian, atau Transmigrasi).',
        autoCompanions: ['formulir_pendaftaran_ptsl', 'ba_tandabatas_gemapatas', 'sppfbt16'],
      },
    ],
  },
  s75: {
    title: 'Pilih Alasan Keringanan PNBP Terutang (Pasal 2 ayat (2) & Pasal 7 Permen ATR/BPN 13/2026)',
    items: [
      {
        id: 'kahar_13_2026',
        label: '1. Keadaan di Luar Kemampuan Wajib Bayar / Kahar (Bencana, Daerah Terpencil, Tanpa Internet, Akuisisi)',
        extraDocs: [
          'Asli Surat Keterangan Kepolisian / BPBD / Instansi Terkait ATAU Salinan SK Kepala Daerah status bencana (bila bencana alam/non-alam/sosial — Pasal 3 ayat (2))',
          'Surat Pernyataan & bukti pendukung keadaan lain (lokasi daerah terpencil, tidak ada internet memadai, atau proses akuisisi — Pasal 3 ayat (3)–(5))',
        ],
        note: 'Mencakup bencana alam/non-alam/sosial maupun keadaan lain yang menyebabkan gagal bayar sebelum jatuh tempo SPS. Untuk Perorangan/UMKM tidak wajib melampirkan Laporan Keuangan teraudit/RKAP — cukup Penjelasan Kemampuan Keuangan (Lampiran I Huruf e).',
        autoCompanions: [
          'permohonan_keringanan_pnbp_13_2026',
          'pernyataan_kesulitan_pnbp_13_2026',
          'pernyataan_non_peradilan_pnbp_13_2026',
          'usulan_skema_angsuran_pnbp_13_2026',
        ],
      },
      {
        id: 'likuiditas_13_2026',
        label: '2. Kesulitan Likuiditas / Keuangan Jangka Pendek (Kemudahan Khusus Perorangan & UMKM)',
        extraDocs: [
          'Perorangan / UMKM: Penjelasan Kemampuan Keuangan sederhana (tanpa kewajiban Laporan Keuangan teraudit/RKAP — Lampiran I Huruf e)',
          'Badan Usaha: Laporan Keuangan / pembukuan min. tahun berjalan + 1 tahun sebelumnya (uji 4 rasio likuiditas: Current, Quick, Cash, Cash Turnover Ratio) & RKAP',
        ],
        note: 'Paling umum bagi warga perorangan, UMKM, maupun badan usaha yang kesulitan membayar PNBP Terutang sekaligus. Penetapan Penundaan (s.d. 24 bln) & Pengangsuran (s.d. 5 thn) ditetapkan Menteri ATR/BPN; Pengurangan/Pembebasan wajib persetujuan Menteri Keuangan (Pasal 21).',
        autoCompanions: [
          'permohonan_keringanan_pnbp_13_2026',
          'pernyataan_kesulitan_pnbp_13_2026',
          'pernyataan_non_peradilan_pnbp_13_2026',
          'usulan_skema_angsuran_pnbp_13_2026',
        ],
      },
      {
        id: 'kebijakan_13_2026',
        label: '3. Kebijakan Pemerintah (Perpres/Inpres/Keppres) — Masyarakat Kurang Mampu / UMK / Cegah PHK / PSN',
        extraDocs: [
          'Salinan / fotokopi dokumen tertulis kebijakan Pemerintah (Perpres, Inpres, atau Keppres — Pasal 5 ayat (2))',
          'Khusus Non-BUMN/BUMD pelaksana PSN: Surat Pernyataan keuntungan tidak optimum/kerugian + analisis keuangan & Surat Pernyataan K/L bahwa kegiatan merupakan PSN (Pasal 7 ayat (4) huruf i–j)',
        ],
        note: 'Meliputi kebijakan yang merugikan Wajib Bayar, mendukung program nasional/PSN (keringanan s.d. 18 tahun), atau kearifan lokal/keadilan sosial termasuk masyarakat kurang mampu, UMK, percepatan daerah, kelestarian alam, dan pencegahan PHK (Pasal 5 ayat (7)).',
        autoCompanions: [
          'permohonan_keringanan_pnbp_13_2026',
          'pernyataan_kesulitan_pnbp_13_2026',
          'pernyataan_non_peradilan_pnbp_13_2026',
          'usulan_skema_angsuran_pnbp_13_2026',
        ],
      },
    ],
  },
};

export const MAP_SERVICE_PROFILES: Record<string, MapServiceProfile> = {
  s9: { label: 'Hitung Pemecahan & Plot Bidang', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s10: { label: 'Hitung Pemisahan & Plot Sisa', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s11: { label: 'Hitung Penggabungan & Plot Total', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s13b: { label: 'Plot Bidang Wakaf / Tukar Ganti', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s29: { label: 'Verifikasi Batas & Luas HGB', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s30: { label: 'Verifikasi Batas & Luas HGB', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s31: { label: 'Verifikasi Peta & Luas HGU', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s32: { label: 'Verifikasi Peta & Luas HGU', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s33: { label: 'Verifikasi Batas & Luas Hak Pakai', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s34: { label: 'Verifikasi Batas & Luas Hak Pakai', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s35: { label: 'Cek Luas HGB→HM (≤ 600 m²)', tabPreset: { showSideLengths: true } },
  s36: { label: 'Cek Luas HP→HM (≤ 600 m²)', tabPreset: { showSideLengths: true } },
  s37: { label: 'Verifikasi Lokasi & Luas Perubahan Hak', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s37b: { label: 'Verifikasi Peta & Luas HGU→HGB/HP', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s49: { label: 'Cek Lokasi di Peta / Bhumi', tabPreset: { includeBasemap: true } },
  s50: { label: 'Cek Lokasi SKPT di Peta', tabPreset: { includeBasemap: true } },
  s53: { label: 'Plotting Lokasi Alih Media Sertipikat-el', tabPreset: { includeBasemap: true } },
  s65b: { label: 'Plot Lokasi Izin / Pelepasan Hak', tabPreset: { includeBasemap: true, showSideLengths: true } },
  s12: { label: 'Plot Bidang Adat & Cek Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s13: { label: 'Plot Bidang Wakaf & Batas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s14: { label: 'Plot Bidang & Cek Kewenangan Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s15: { label: 'Plot Bidang & Cek Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s16: { label: 'Plot Bidang & Cek Kewenangan Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s17: { label: 'Plot Bidang & Cek Kewenangan Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s18: { label: 'Plot Bidang di atas HPL', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s19: { label: 'Plot HGU (Cek 5–25 Ha)', tabPreset: { showEdgeBoundaries: true, showSideLengths: true, showCoordTable: true } },
  s20: { label: 'Plot HGU Badan Hukum', tabPreset: { showEdgeBoundaries: true, showSideLengths: true, showCoordTable: true } },
  s21: { label: 'Plot Bidang & Cek Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s22: { label: 'Plot & Cek Batas WNA ≤2.000 m²', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s23: { label: 'Plot Bidang Instansi', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s24: { label: 'Plot Bidang & Cek Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s25: { label: 'Plot Bidang di atas HPL', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s26: { label: 'Plot Wilayah HPL', tabPreset: { showCoordTable: true } },
  s27: { label: 'Plot Wilayah HPL', tabPreset: { showCoordTable: true } },
  s28: { label: 'Plot Objek TORA / Redistribusi', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s44: { label: 'Plot Patok Pengembalian Batas', tabPreset: { includeBasemap: true, showEdgeBoundaries: true, showSideLengths: true } },
  s45: { label: 'Plot Bidang & Hitung Luas', tabPreset: { includeBasemap: true, showEdgeBoundaries: true, showSideLengths: true } },
  s46: { label: 'Plot Bidang untuk PBT', tabPreset: { includeBasemap: true, showEdgeBoundaries: true, showSideLengths: true, showCoordTable: true } },
  s47: { label: 'Impor Koordinat / GeoJSON KJSB', tabPreset: { showCoordTable: true } },
  s48: { label: 'Uji Pinpoint Radius ≤10 m', focusPin: true },
  s51: { label: 'Tandai Lokasi ZNT / Pengaduan', tabPreset: { includeBasemap: true } },
  s52: { label: 'Tandai AoI Peta / Tata Ruang', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s59: { label: 'Plot & Tabel Koordinat PTP', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s60: { label: 'Plot Tanah Timbul (Cek >100 m²)', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s61: { label: 'Plot Poligon Rencana LSD', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s64b: { label: 'Uji Pinpoint PERINTIS ≤10 m', focusPin: true },
  s65: { label: 'Plot Lokasi Pengadaan Tanah', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s66: { label: 'Plot Wilayah Tanah Ulayat MHA', tabPreset: { showEdgeBoundaries: true, showCoordTable: true } },
  s67: { label: 'Plot Lokasi Tanah Musnah', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s69: { label: 'Plot Poligon & Atribut SHP KKPR', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s70: { label: 'Plot Poligon KKPR Nonberusaha', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s71: { label: 'Plot Bidang & Foto Patok KJSB', tabPreset: { includeBasemap: true, showEdgeBoundaries: true, showSideLengths: true } },
  s72: { label: 'Plot Poligon Lahan PSR (Cek HGU Bhumi)', tabPreset: { includeBasemap: true, showCoordTable: true } },
  s73: { label: 'Plot Bidang HGB CV & Cek Luas', tabPreset: { showEdgeBoundaries: true, showSideLengths: true } },
  s74: { label: 'Plot Patok GEMAPATAS & Bidang PTSL', tabPreset: { includeBasemap: true, showEdgeBoundaries: true, showSideLengths: true } },
};

export const TAK_FIELD_SERVICES = [
  's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18', 's19', 's20', 's21',
  's22', 's23', 's24', 's25', 's26', 's27', 's28', 's44', 's45', 's46',
  's59', 's60', 's68', 's73',
];

export interface GlossaryEntry {
  id: string;
  term: string;
  fullName: string;
  category: string;
  definition: string;
  legalBasis: string;
  relatedServices: string[];
  status: 'new' | 'updated';
}

export const GLOSSARY_CATEGORIES: string[] = [
  'Hak Atas Tanah',
  'Pendaftaran Tanah & PTSL',
  'Pengukuran & Pemetaan',
  'Peralihan & Pembebanan',
  'Tata Ruang, PTP & LSD',
  'Layanan Elektronik & Informasi',
  'Pajak, PNBP & Biaya',
  'Catatan Hukum & Kepatuhan',
];

export const GLOSSARY_STRUCTURED: GlossaryEntry[] = [
  {
    id: 'hm',
    term: 'HM',
    fullName: 'Hak Milik',
    category: 'Hak Atas Tanah',
    definition:
      'Hak turun-temurun, terkuat, dan terpenuh yang dapat dipunyai orang perorangan WNI atau badan hukum tertentu atas tanah (UU 5/1960 jo. Permen ATR/BPN 18/2021).',
    legalBasis: 'UU No. 5/1960; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s12', 's13', 's14', 's35'],
    status: 'new',
  },
  {
    id: 'hgb',
    term: 'HGB',
    fullName: 'Hak Guna Bangunan',
    category: 'Hak Atas Tanah',
    definition:
      'Hak untuk mendirikan dan mempunyai bangunan di atas tanah bukan miliknya sendiri (Tanah Negara, HPL, atau HM) untuk jangka waktu paling lama 30 tahun, dapat diperpanjang 20 tahun dan diperbarui 30 tahun (PP 18/2021; Permen 18/2021).',
    legalBasis: 'PP No. 18/2021; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s15', 's16', 's29', 's30', 's73'],
    status: 'new',
  },
  {
    id: 'hgu',
    term: 'HGU',
    fullName: 'Hak Guna Usaha',
    category: 'Hak Atas Tanah',
    definition:
      'Hak untuk mengusahakan tanah yang dikuasai langsung oleh Negara untuk usaha pertanian, perikanan, atau peternakan paling lama 35 tahun, dapat diperpanjang 25 tahun dan diperbarui 35 tahun (PP 18/2021; Permen 18/2021).',
    legalBasis: 'PP No. 18/2021; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s17', 's31', 's32'],
    status: 'new',
  },
  {
    id: 'hp',
    term: 'HP',
    fullName: 'Hak Pakai',
    category: 'Hak Atas Tanah',
    definition:
      'Hak untuk menggunakan dan/atau memungut hasil dari Tanah Negara, HPL, atau HM; terdiri atas Hak Pakai dengan jangka waktu (termasuk untuk WNA) dan Hak Pakai selama dipergunakan bagi instansi pemerintah/perwakilan negara asing (PP 18/2021).',
    legalBasis: 'PP No. 18/2021; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s18', 's19', 's20', 's33', 's34'],
    status: 'new',
  },
  {
    id: 'hpl',
    term: 'HPL',
    fullName: 'Hak Pengelolaan',
    category: 'Hak Atas Tanah',
    definition:
      'Hak menguasai dari Negara yang kewenangan pelaksanaannya sebagian dilimpahkan kepada pemegang HPL (instansi pemerintah, BUMN/BUMD, Badan Bank Tanah, atau badan hukum yang ditunjuk) untuk dikerjasamakan dengan pihak ketiga (PP 18/2021; Permen 18/2021).',
    legalBasis: 'PP No. 18/2021; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s21', 's22', 's23', 's24'],
    status: 'updated',
  },
  {
    id: 'hmsrs',
    term: 'HMSRS',
    fullName: 'Hak Milik atas Satuan Rumah Susun',
    category: 'Hak Atas Tanah',
    definition:
      'Hak kepemilikan atas satuan rumah susun yang bersifat perseorangan dan terpisah, meliputi hak bersama atas bagian bersama, benda bersama, dan tanah bersama (PP 18/2021).',
    legalBasis: 'PP No. 18/2021',
    relatedServices: ['s62', 's63', 's64'],
    status: 'new',
  },
  {
    id: 'tanah_ulayat',
    term: 'Tanah Ulayat / MHA',
    fullName: 'Tanah Ulayat Masyarakat Hukum Adat',
    category: 'Hak Atas Tanah',
    definition:
      'Tanah yang berada di wilayah penguasaan Masyarakat Hukum Adat (MHA) yang dalam kenyataannya masih ada dan tidak dilekati hak atas tanah lain, dapat diadministrasikan dan didaftarkan sebagai HPL atau Hak Komunal (Permen ATR/BPN 14/2024).',
    legalBasis: 'Permen ATR/BPN No. 14/2024',
    relatedServices: ['s65'],
    status: 'new',
  },
  {
    id: 'tanah_musnah',
    term: 'Tanah Musnah',
    fullName: 'Penetapan Tanah Musnah',
    category: 'Hak Atas Tanah',
    definition:
      'Tanah yang sudah berubah dari bentuk asalnya karena peristiwa alam sehingga tidak dapat diidentifikasi lagi dan tidak dapat difungsikan kembali; dapat dilakukan rekonstruksi/reklamasi atau ditetapkan hapus haknya (Permen ATR/BPN 17/2021).',
    legalBasis: 'Permen ATR/BPN No. 17/2021',
    relatedServices: ['s66'],
    status: 'new',
  },
  {
    id: 'tanah_telantar',
    term: 'Tanah Telantar',
    fullName: 'Penertiban Kawasan dan Tanah Telantar',
    category: 'Hak Atas Tanah',
    definition:
      'Tanah hak, HPL, atau tanah yang diperoleh berdasarkan dasar penguasaan yang sengaja tidak diusahakan, tidak dipergunakan, tidak dimanfaatkan, dan/atau tidak dipelihara sehingga dapat ditertibkan oleh Negara (PP 48/2025; Juknis 1/2026).',
    legalBasis: 'PP No. 48/2025; Juknis No. 1/2026',
    relatedServices: ['s29', 's31', 's33'],
    status: 'new',
  },
  {
    id: 'kkprl',
    term: 'Wilayah Perairan / KKPRL',
    fullName: 'Pemberian HAT Wilayah Perairan & KKPRL',
    category: 'Hak Atas Tanah',
    definition:
      'Pemberian hak atas tanah pada ruang perairan pesisir yang wajib disertai Kesesuaian Kegiatan Pemanfaatan Ruang Laut (KKPRL) / izin pemanfaatan ruang laut dari KKP serta syarat penguasaan turun-temurun min. 20 tahun bagi masyarakat (Pasal 198 Permen 18/2021 jo. SE HT.03/757/VI/2022).',
    legalBasis: 'Permen ATR/BPN No. 18/2021; SE No. HT.03/757/VI/2022',
    relatedServices: ['s14', 's15', 's18'],
    status: 'new',
  },
  {
    id: 'nib',
    term: 'NIB',
    fullName: 'Nomor Identifikasi Bidang Tanah',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Nomor unik permanen yang diberikan kepada setiap bidang tanah yang telah diukur dan dipetakan dalam sistem pendaftaran tanah ATR/BPN sebagai identitas tunggal bidang tanah.',
    legalBasis: 'PP No. 24/1997; Permen ATR/BPN No. 16/2021',
    relatedServices: ['s46', 's48', 's53'],
    status: 'updated',
  },
  {
    id: 'sppfbt',
    term: 'SPPFBT',
    fullName: 'Surat Pernyataan Penguasaan Fisik Bidang Tanah',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Surat pernyataan pemohon bermeterai dengan 2 saksi yang menyatakan penguasaan fisik tanah secara terus-menerus dan tidak sengketa (Lampiran III Permen 16/2021 untuk sporadik; Juknis 3/2023 hal. 96-97 untuk PTSL dengan 4 kondisi pengecualian meterai).',
    legalBasis: 'Permen ATR/BPN No. 16/2021; Juknis No. 3/Juknis-HK.02/III/2023',
    relatedServices: ['s12', 's13', 's74'],
    status: 'updated',
  },
  {
    id: 'ptsl',
    term: 'PTSL',
    fullName: 'Pendaftaran Tanah Sistematis Lengkap',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Kegiatan pendaftaran tanah pertama kali secara serentak bagi seluruh objek pendaftaran tanah yang belum didaftar dalam satu wilayah desa/kelurahan (Juknis 3/Juknis-HK.02/III/2023).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02/III/2023',
    relatedServices: ['s74'],
    status: 'new',
  },
  {
    id: 'gemapatas',
    term: 'GEMAPATAS',
    fullName: 'Gerakan Masyarakat Pemasangan Tanda Batas',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Gerakan bersama pemasangan patok tanda batas bidang tanah oleh pemilik dengan persetujuan tetangga berbatasan sebelum pengukuran PTSL, dituangkan dalam Berita Acara Lampiran 5 Juknis 3/2023.',
    legalBasis: 'Lampiran 5 Juknis No. 3/Juknis-HK.02/III/2023',
    relatedServices: ['s74'],
    status: 'new',
  },
  {
    id: 'klaster_ptsl',
    term: 'K1 / K2 / K3 / K4',
    fullName: 'Klaster Produk PTSL & Peningkatan Kualitas K4',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Klasifikasi hasil PTSL: K1 (terbit sertipikat), K2 (sengketa/perkara), K3 (subjek/objek belum memenuhi syarat penerbitan sertipikat), dan K4 (bidang sudah bersertipikat yang ditingkatkan kualitas data spasial/yuridisnya sesuai SE 12/SE-UK.01/VI/2022).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02/III/2023; SE No. 12/SE-UK.01/VI/2022',
    relatedServices: ['s48', 's74'],
    status: 'new',
  },
  {
    id: 'tora',
    term: 'TORA',
    fullName: 'Tanah Objek Reforma Agraria',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Tanah yang dikuasai oleh Negara dan/atau tanah yang telah dimiliki masyarakat untuk diredistribusi atau dilegalisasi dalam rangka penataan aset Reforma Agraria (Perpres 62/2023).',
    legalBasis: 'Perpres No. 62/2023',
    relatedServices: ['s28', 's64b'],
    status: 'new',
  },
  {
    id: 'perintis',
    term: 'PERINTIS',
    fullName: 'Pendaftaran Tanah Reforma Agraria / Perintis',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Skema fasilitasi pendaftaran dan redistribusi tanah bagi subjek penerima Reforma Agraria, termasuk pengelolaan surat pernyataan BPHTB terutang dan penunjukan nazhir sementara (Perpres 62/2023).',
    legalBasis: 'Perpres No. 62/2023',
    relatedServices: ['s64b', 's28'],
    status: 'new',
  },
  {
    id: 'bank_tanah',
    term: 'Badan Bank Tanah',
    fullName: 'Badan Khusus Pengelola Tanah (Bank Tanah)',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Badan khusus yang dibentuk Pemerintah Pusat dengan kewenangan mengelola tanah (HPL) untuk menjamin ketersediaan tanah bagi kepentingan umum, sosial, pembangunan nasional, pemerataan ekonomi, konsolidasi lahan, dan Reforma Agraria.',
    legalBasis: 'PP No. 64/2021; Juklak Penetapan TORA 2026',
    relatedServices: ['s21', 's28', 's69'],
    status: 'new',
  },
  {
    id: 'lintas_sektor',
    term: 'Lintas Sektor (CPCL)',
    fullName: 'Pendaftaran Tanah Lintas Sektor & Calon Penerima/Calon Lokasi',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Fasilitasi sertipikasi tanah bagi pelaku UMK, nelayan, petani, dan transmigran melalui kerja sama ATR/BPN dengan kementerian/OPD pembina berdasarkan SK Penetapan CPCL (Juknis 6/Juknis-HR.01/XI/2022; SEB 13/SE-HR.01/VII/2026).',
    legalBasis: 'Juknis No. 6/Juknis-HR.01/XI/2022; SE No. 13/SE-HR.01/VII/2026',
    relatedServices: ['s74'],
    status: 'new',
  },
  {
    id: 'skb_ptsl',
    term: 'SKB 3 Menteri (PTSL)',
    fullName: 'Pembiayaan Persiapan Pendaftaran Tanah Sistematis',
    category: 'Pendaftaran Tanah & PTSL',
    definition:
      'Keputusan Bersama Menteri ATR/BPN, Mendagri, dan Mendes PDTT No. 25/SKB/V/2017 tentang batas maksimal biaya persiapan PTSL (patok, meterai, penggandaan); Provinsi Sulawesi Utara / Kota Bitung masuk Kategori III maksimal Rp200.000.',
    legalBasis: 'SKB No. 25/SKB/V/2017',
    relatedServices: ['s74'],
    status: 'new',
  },
  {
    id: 'pbt',
    term: 'PBT',
    fullName: 'Peta Bidang Tanah',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Peta hasil pengukuran kadastral yang menggambarkan satu atau lebih bidang tanah beserta NIB, batas, dan luasnya; menjadi syarat pendaftaran pertama kali maupun mutasi bidang (Permen 16/2021; SE 11/SE-UK.01/VI/2022).',
    legalBasis: 'Permen ATR/BPN No. 16/2021; SE No. 11/SE-UK.01/VI/2022',
    relatedServices: ['s46', 's47', 's71'],
    status: 'updated',
  },
  {
    id: 'su_el',
    term: 'SU / SU-el',
    fullName: 'Surat Ukur / Surat Ukur Elektronik',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Dokumen yang memuat data fisik suatu bidang tanah dalam bentuk peta dan uraian batas serta luasnya yang menjadi bagian tak terpisahkan dari Sertipikat / Sertipikat-el (PP 24/1997; Permen 3/2023).',
    legalBasis: 'PP No. 24/1997; Permen ATR/BPN No. 3/2023',
    relatedServices: ['s46', 's53'],
    status: 'new',
  },
  {
    id: 'gu',
    term: 'GU',
    fullName: 'Gambar Ukur',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Dokumen tempat mencantumkan gambar suatu bidang tanah atau lebih dan situasi sekitarnya serta data hasil pengukuran di lapangan, baik analog maupun elektronik (DI 107).',
    legalBasis: 'Permen ATR/BPN No. 16/2021; SE No. 5/SE-100.TU.02.01/VIII/2019',
    relatedServices: ['s44', 's45', 's47'],
    status: 'new',
  },
  {
    id: 'kjsb',
    term: 'KJSB',
    fullName: 'Kantor Jasa Surveyor Berlisensi',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Badan usaha berbadan hukum atau perseorangan yang dikelola Surveyor Kadastral berlisensi untuk memberikan layanan survei dan pemetaan pertanahan, termasuk menerima permohonan langsung dari masyarakat (Permen 9/2021 jo. 8/2022; SE 17/2022).',
    legalBasis: 'Permen ATR/BPN No. 9/2021 jo. 8/2022; SE No. 17/SE-PU.04.01/VIII/2022',
    relatedServices: ['s47', 's71'],
    status: 'new',
  },
  {
    id: 'surveyor_berlisensi',
    term: 'Surveyor Berlisensi',
    fullName: 'Surveyor Kadastral & Asisten Surveyor Kadastral Berlisensi',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Tenaga profesional yang diangkat dan diberi lisensi oleh Menteri ATR/BPN untuk melaksanakan pekerjaan survei dan pemetaan kadastral di bawah KJSB serta membantu pengecekan koordinat (mis. PSR pada bhumi.atrbpn.go.id).',
    legalBasis: 'Permen ATR/BPN No. 9/2021 jo. 8/2022; SE No. 2/SE-300.UK.05/III/2023',
    relatedServices: ['s47', 's71', 's72'],
    status: 'new',
  },
  {
    id: 'sla_kjsb',
    term: 'SLA (KJSB)',
    fullName: 'Service Level Agreement Surveyor Berlisensi & Pemohon',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Perjanjian tingkat layanan tertulis antara pemohon dan Surveyor Berlisensi KJSB yang menyepakati waktu pekerjaan, biaya pengukuran, dan ketelitian hasil ukur (Lampiran I SE 17/SE-PU.04.01/VIII/2022).',
    legalBasis: 'Lampiran I SE No. 17/SE-PU.04.01/VIII/2022',
    relatedServices: ['s71'],
    status: 'new',
  },
  {
    id: 'plotting',
    term: 'Plotting / Validasi Bidang',
    fullName: 'Plotting Bidang Tanah & Validasi Spasial',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Proses memetakan posisi bidang tanah bersertipikat analog (KW4/5/6) ke dalam peta pendaftaran digital KKP agar data spasial dan tekstual valid sebagai syarat layanan elektronik (Juknis 3/2022; SE 12/2022).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02/IV/2022; SE No. 12/SE-UK.01/VI/2022',
    relatedServices: ['s48', 's49', 's50', 's53'],
    status: 'new',
  },
  {
    id: 'pengembalian_batas',
    term: 'Pengembalian Batas',
    fullName: 'Pengukuran Pengembalian Batas Bidang Tanah',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Layanan pengukuran untuk merekonstruksi dan menunjukkan kembali letak tanda batas bidang tanah bersertipikat di lapangan sesuai data Surat Ukur/Gambar Ukur yang tersimpan di Kantor Pertanahan.',
    legalBasis: 'Permen ATR/BPN No. 16/2021; SE No. 11/SE-UK.01/VI/2022',
    relatedServices: ['s44'],
    status: 'new',
  },
  {
    id: 'bhumi',
    term: 'BHUMI ATR/BPN',
    fullName: 'Portal Geospasial Terbuka bhumi.atrbpn.go.id',
    category: 'Pengukuran & Pemetaan',
    definition:
      'Platform peta interaktif resmi Kementerian ATR/BPN untuk menampilkan bidang tanah terdaftar, ZNT, RTRW/RDTR, dan pengecekan mandiri koordinat poligon (termasuk verifikasi non-HGU program PSR sesuai SE 2/2023).',
    legalBasis: 'SE No. 2/SE-300.UK.05/III/2023',
    relatedServices: ['s48', 's51', 's52', 's72'],
    status: 'new',
  },
  {
    id: 'ajb',
    term: 'AJB',
    fullName: 'Akta Jual Beli PPAT',
    category: 'Peralihan & Pembebanan',
    definition:
      'Akta autentik yang dibuat di hadapan Pejabat Pembuat Akta Tanah (PPAT) sebagai bukti sah terjadinya perbuatan hukum jual beli tanah untuk dasar pendaftaran balik nama sertipikat.',
    legalBasis: 'PP No. 24/1997; Permen ATR/BPN No. 16/2021',
    relatedServices: ['s1'],
    status: 'new',
  },
  {
    id: 'aphb',
    term: 'APHB',
    fullName: 'Akta Pembagian Hak Bersama',
    category: 'Peralihan & Pembebanan',
    definition:
      'Akta PPAT yang memuat kesepakatan para pemegang hak bersama (misalnya ahli waris) untuk mengakhiri kepemilikan bersama dan menyerahkan hak kepada satu atau beberapa orang tertentu tanpa jual beli.',
    legalBasis: 'PP No. 24/1997; Permen ATR/BPN No. 16/2021',
    relatedServices: ['s5'],
    status: 'new',
  },
  {
    id: 'inbreng',
    term: 'Inbreng',
    fullName: 'Pemasukan Tanah ke dalam Modal Perseroan',
    category: 'Peralihan & Pembebanan',
    definition:
      'Perbuatan hukum pengalihan hak atas tanah dari pemilik perorangan atau badan hukum sebagai setoran modal non-tunai ke dalam suatu Perseroan Terbatas berdasarkan akta PPAT.',
    legalBasis: 'PP No. 24/1997; Perkaban No. 1/2010',
    relatedServices: ['s6'],
    status: 'new',
  },
  {
    id: 'ht_el',
    term: 'HT-el',
    fullName: 'Hak Tanggungan Elektronik',
    category: 'Peralihan & Pembebanan',
    definition:
      'Pelayanan pembebanan hak jaminan atas tanah (Hak Tanggungan) secara terintegrasi elektronik oleh PPAT dan kreditur perbankan hingga terbit Sertipikat HT-el (UU 4/1996; Permen ATR/BPN 5/2020).',
    legalBasis: 'UU No. 4/1996; Permen ATR/BPN No. 5/2020',
    relatedServices: ['s38', 's39', 's40'],
    status: 'updated',
  },
  {
    id: 'roya',
    term: 'Roya',
    fullName: 'Penghapusan Hak Tanggungan',
    category: 'Peralihan & Pembebanan',
    definition:
      'Pencoretan/penghapusan catatan Hak Tanggungan pada buku tanah dan sertipikat setelah utang yang dijamin dilunasi berdasarkan surat keterangan lunas dari kreditur (UU 4/1996; Permen 5/2020).',
    legalBasis: 'UU No. 4/1996; Permen ATR/BPN No. 5/2020',
    relatedServices: ['s41'],
    status: 'updated',
  },
  {
    id: 'roya_parsial',
    term: 'Roya Parsial',
    fullName: 'Penghapusan Sebagian Objek Hak Tanggungan',
    category: 'Peralihan & Pembebanan',
    definition:
      'Penghapusan Hak Tanggungan hanya terhadap sebagian bidang tanah/unit (misalnya kavling perumahan/HMSRS) yang telah dilunasi sesuai kesepakatan tertulis kreditur dalam APHT (Pasal 2 ayat 2 UUHT).',
    legalBasis: 'UU No. 4/1996 Pasal 2 ayat (2)',
    relatedServices: ['s41'],
    status: 'new',
  },
  {
    id: 'ppjb',
    term: 'PPJB',
    fullName: 'Perjanjian Pengikatan Jual Beli',
    category: 'Peralihan & Pembebanan',
    definition:
      'Perjanjian pendahuluan antara penjual dan pembeli sebelum penandatanganan AJB yang dapat dicatatkan pada buku tanah/sertipikat untuk memberikan perlindungan hukum kepada calon pembeli (Permen 16/2021).',
    legalBasis: 'Permen ATR/BPN No. 16/2021',
    relatedServices: ['s57'],
    status: 'new',
  },
  {
    id: 'bo',
    term: 'Pemilik Manfaat (BO)',
    fullName: 'Beneficial Ownership & Perusahaan Terafiliasi',
    category: 'Peralihan & Pembebanan',
    definition:
      'Orang perseorangan yang secara langsung/tidak langsung mengendalikan korporasi atau menerima manfaat dari tanahnya; wajib dinyatakan beserta daftar perusahaan terafiliasi saat penetapan dan peralihan hak badan hukum (Perpres 13/2018; SE 6/SE-HM.01/IX/2019; Permen 18/2021).',
    legalBasis: 'Perpres No. 13/2018; SE No. 6/SE-HM.01/IX/2019; Permen No. 18/2021',
    relatedServices: ['s1', 's6', 's8', 's15', 's17', 's73'],
    status: 'new',
  },
  {
    id: 'cv',
    term: 'Persekutuan Komanditer (CV)',
    fullName: 'Pemberian HGB untuk CV',
    category: 'Peralihan & Pembebanan',
    definition:
      'Badan usaha bukan badan hukum yang dapat memperoleh HGB dengan pencatatan pemegang hak atas nama seluruh pesero komplementer (pengurus) atau pesero yang ditunjuk bertindak untuk dan atas nama CV yang terdaftar di SABU Kemenkumham (SE 2/SE-HT.02.01/VI/2019).',
    legalBasis: 'SE No. 2/SE-HT.02.01/VI/2019',
    relatedServices: ['s73'],
    status: 'new',
  },
  {
    id: 'kkpr',
    term: 'KKPR',
    fullName: 'Kesesuaian Kegiatan Pemanfaatan Ruang',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Kesesuaian antara rencana kegiatan pemanfaatan ruang dengan RTR sebagai dasar perizinan berusaha/nonberusaha dan perolehan tanah; meliputi KKKPR, PKKPR, dan RKKPR (PP 34/2026 mencabut PP 21/2021).',
    legalBasis: 'PP No. 34/2026; SE No. 3/SE-PF.01/I/2025',
    relatedServices: ['s59', 's69', 's70'],
    status: 'updated',
  },
  {
    id: 'kkkpr',
    term: 'KKKPR',
    fullName: 'Konfirmasi Kesesuaian Kegiatan Pemanfaatan Ruang',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Dokumen pernyataan kesesuaian rencana lokasi kegiatan dengan RDTR yang telah terintegrasi dengan sistem OSS, diterbitkan lebih cepat tanpa kajian mendalam FPR (PP 34/2026; Juknis 13/2023).',
    legalBasis: 'PP No. 34/2026; Juknis No. 13/Juknis-PF.01/XII/2023',
    relatedServices: ['s69', 's70'],
    status: 'new',
  },
  {
    id: 'pkkpr',
    term: 'PKKPR',
    fullName: 'Persetujuan Kesesuaian Kegiatan Pemanfaatan Ruang',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Dokumen kesesuaian ruang yang diterbitkan berdasarkan kajian RTRW (ketika RDTR belum tersedia/belum terintegrasi OSS) dengan pertimbangan PTP dan/atau Forum Penataan Ruang (Juknis 6/2023; Juknis 13/2023).',
    legalBasis: 'PP No. 34/2026; Juknis No. 6/Juknis-PF.01/VIII/2023',
    relatedServices: ['s59', 's69', 's70'],
    status: 'new',
  },
  {
    id: 'rkkpr',
    term: 'RKKPR',
    fullName: 'Rekomendasi Kesesuaian Kegiatan Pemanfaatan Ruang',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Dokumen kesesuaian ruang yang diterbitkan Menteri ATR/BPN khusus untuk kegiatan bersifat strategis nasional (PSN) atau belum dimuat dalam RTR (PP 34/2026; SE 3/SE-PF.01/I/2025).',
    legalBasis: 'PP No. 34/2026; SE No. 3/SE-PF.01/I/2025',
    relatedServices: ['s69'],
    status: 'new',
  },
  {
    id: 'perpanjangan_kkpr',
    term: 'Perpanjangan & Pemutakhiran KKPR',
    fullName: 'Perpanjangan & Pemutakhiran KKPR Non-Elektronik',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Mekanisme perpanjangan masa berlaku atau pemutakhiran data luas/pemegang KKPR secara non-elektronik dengan wajib melampirkan SPTJM bermeterai, daftar bukti penguasaan tanah (Lampiran VI), dan poligon .shp (SE 3/SE-PF.01/I/2025 mencabut SE 5/2024).',
    legalBasis: 'SE No. 3/SE-PF.01/I/2025',
    relatedServices: ['s69'],
    status: 'new',
  },
  {
    id: 'ptp',
    term: 'PTP',
    fullName: 'Pertimbangan Teknis Pertanahan',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Pertimbangan yang memuat hasil analisis teknis penatagunaan tanah meliputi ketentuan penguasaan, pemilikan, penggunaan, dan pemanfaatan tanah sebagai dasar penerbitan KKPR, penegasan status, dan pemberian hak (Permen 12/2021; Juknis PTP 2025/2026).',
    legalBasis: 'Permen ATR/BPN No. 12/2021; Juknis PTP TA 2025/2026',
    relatedServices: ['s59', 's60'],
    status: 'updated',
  },
  {
    id: 'lsd',
    term: 'LSD',
    fullName: 'Lahan Sawah yang Dilindungi',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Lahan sawah yang ditetapkan untuk dilindungi guna ketahanan pangan nasional; perubahan penggunaannya wajib memperoleh Rekomendasi Menteri ATR/BPN beserta komitmen pembangunan maks. 3 tahun (Permen 2/2024 jo. Perpres 4/2026; Juknis 5/2022).',
    legalBasis: 'Permen ATR/BPN No. 2/2024; Perpres No. 4/2026; Juknis No. 5/2022',
    relatedServices: ['s61'],
    status: 'updated',
  },
  {
    id: 'lp2b',
    term: 'LP2B',
    fullName: 'Lahan Pertanian Pangan Berkelanjutan',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Bidang lahan pertanian yang ditetapkan dalam RTRW/RDTR untuk dilindungi dan dikembangkan secara konsisten guna menghasilkan pangan pokok; dicantumkan sebagai batasan khusus dalam SKPT dan kajian PTP.',
    legalBasis: 'Juknis No. 5/Juknis-100.HK.02/VIII/2021; Perpres No. 4/2026',
    relatedServices: ['s50', 's59', 's61'],
    status: 'new',
  },
  {
    id: 'fpr',
    term: 'FPR Daerah',
    fullName: 'Forum Penataan Ruang Daerah',
    category: 'Tata Ruang, PTP & LSD',
    definition:
      'Wadah di tingkat provinsi/kabupaten/kota yang bertugas membantu kepala daerah memberikan pertimbangan dalam penyelenggaraan penataan ruang dan penerbitan KKPR (Juknis 3/Juknis-HK.02.02/VII/2025).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02.02/VII/2025',
    relatedServices: ['s69', 's70'],
    status: 'new',
  },
  {
    id: 'sertipikat_el',
    term: 'Sertipikat-el',
    fullName: 'Sertipikat Tanah Elektronik',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Sertipikat hak atas tanah yang diterbitkan melalui sistem elektronik dalam bentuk dokumen elektronik yang disahkan dengan Tanda Tangan Elektronik (TTE) tersertifikasi BSrE (Permen ATR/BPN 3/2023).',
    legalBasis: 'Permen ATR/BPN No. 3/2023',
    relatedServices: ['s42', 's43', 's53'],
    status: 'updated',
  },
  {
    id: 'alih_media',
    term: 'Alih Media',
    fullName: 'Alih Media Sertipikat Analog ke Sertipikat-el & Warkah',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Proses transformasi sertipikat analog (buku hijau) menjadi Sertipikat-el maupun digitalisasi warkah fisik (BT/SU/GU/SK/DI208) yang dituangkan dalam Berita Acara Alih Media (Permen 3/2023; SE 5/SE-100.TU.02.01/VIII/2019).',
    legalBasis: 'Permen ATR/BPN No. 3/2023; SE No. 5/SE-100.TU.02.01/VIII/2019',
    relatedServices: ['s53'],
    status: 'new',
  },
  {
    id: 'skpt',
    term: 'SKPT',
    fullName: 'Surat Keterangan Pendaftaran Tanah',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Informasi tertulis/elektronik dari Kantor Pertanahan mengenai data fisik dan yuridis suatu bidang tanah (status sertipikat, HT, blokir/sita, LP2B/RTRW) untuk keperluan lelang atau transaksi; bukan tanda bukti hak (Juknis 3/2022; Juknis 5/2021).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02/IV/2022; Juknis No. 5/Juknis-100.HK.02/VIII/2021',
    relatedServices: ['s50'],
    status: 'new',
  },
  {
    id: 'pengecekan',
    term: 'Pengecekan Sertipikat',
    fullName: 'Layanan Pengecekan Sertipikat Secara Elektronik',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Pemeriksaan kesesuaian data fisik dan yuridis pada sertipikat terhadap pangkalan data Kantor Pertanahan secara elektronik sebelum perbuatan hukum di PPAT; wajib validasi BT/SU/persil terlebih dahulu (Juknis 3/2022).',
    legalBasis: 'Permen ATR/BPN No. 19/2020; Juknis No. 3/Juknis-HK.02/IV/2022',
    relatedServices: ['s49'],
    status: 'new',
  },
  {
    id: 'znt',
    term: 'ZNT',
    fullName: 'Zona Nilai Tanah',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Poligon yang menggambarkan nilai tanah relatif sama dari sekumpulan bidang tanah di dalamnya sebagai referensi nilai pasar tanah; layanan Informasi Nilai Tanah elektronik diterbitkan maks. 3 hari kerja dan dapat diajukan keberatan (Permen 3/2026; Juknis 5/2021).',
    legalBasis: 'Permen ATR/BPN No. 3/2026; Juknis No. 5/Juknis-100.HK.02/VIII/2021',
    relatedServices: ['s51'],
    status: 'new',
  },
  {
    id: 'warkah',
    term: 'Warkah & DI 208',
    fullName: 'Warkah Pendaftaran Tanah & Daftar Isian 208',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Kumpulan dokumen asli/salinan yang merupakan alat pembuktian data fisik dan yuridis yang telah dipergunakan sebagai dasar pendaftaran bidang tanah, diarsipkan menurut nomor DI 208 dan didigitalisasi sesuai SE 5/2019.',
    legalBasis: 'PP No. 24/1997; SE No. 5/SE-100.TU.02.01/VIII/2019',
    relatedServices: ['s53'],
    status: 'new',
  },
  {
    id: 'ppid',
    term: 'PPID',
    fullName: 'Pejabat Pengelola Informasi dan Dokumentasi',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Unit layanan di Kantor Pertanahan yang menangani permohonan informasi publik dan informasi tata ruang secara transparan sesuai klasifikasi informasi terbuka/dikecualikan (Permen ATR/BPN 32/2021 jo. 3/2025).',
    legalBasis: 'Permen ATR/BPN No. 32/2021 jo. No. 3/2025',
    relatedServices: ['s51', 's52'],
    status: 'new',
  },
  {
    id: 'psr',
    term: 'PSR (Non-HGU)',
    fullName: 'Keterangan Tidak Berada di Lahan HGU untuk Program PSR',
    category: 'Layanan Elektronik & Informasi',
    definition:
      'Keterangan dari Kantor Pertanahan bagi Kelembagaan Pekebun bahwa poligon calon lahan Program Peremajaan Sawit Rakyat (PSR) berada di luar kawasan HGU berdasarkan telaah pada bhumi.atrbpn.go.id (SE 2/SE-300.UK.05/III/2023).',
    legalBasis: 'SE No. 2/SE-300.UK.05/III/2023',
    relatedServices: ['s72'],
    status: 'new',
  },
  {
    id: 'bphtb',
    term: 'BPHTB',
    fullName: 'Bea Perolehan Hak atas Tanah dan Bangunan',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Pajak daerah (maks. 5% di atas NPOPTKP) atas perolehan hak atas tanah/bangunan; dilengkapi mekanisme percepatan billing 1-3 HK dan pernyataan kesediaan kurang bayar (SEB ATR/BPN No. 16/SE-HR.01/VIII/2026 & Mendagri).',
    legalBasis: 'SEB No. 16/SE-HR.01/VIII/2026',
    relatedServices: ['s1', 's2', 's3', 's12', 's14', 's74'],
    status: 'updated',
  },
  {
    id: 'pph_final',
    term: 'PPh Final',
    fullName: 'Pajak Penghasilan Final Pengalihan Hak atas Tanah/Bangunan',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Pajak pusat (umumnya 2,5% dari nilai bruto pengalihan, atau 1% untuk rumah sederhana/RS) yang wajib dilunasi atau divalidasi (atau dibuatkan pernyataan terutang pada skema PTSL) sebelum pendaftaran peralihan hak.',
    legalBasis: 'PP No. 34/2016; Juknis No. 3/Juknis-HK.02/III/2023',
    relatedServices: ['s1', 's4', 's74'],
    status: 'new',
  },
  {
    id: 'pnbp',
    term: 'PNBP',
    fullName: 'Penerimaan Negara Bukan Pajak',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Tarif resmi layanan pertanahan yang disetorkan langsung ke kas negara melalui kode billing SPS (PP 128/2015; PP 44/2025; keringanan tarif pihak tertentu Rp0 pada Permen 25/2016).',
    legalBasis: 'PP No. 128/2015; PP No. 44/2025; Permen ATR/BPN No. 25/2016',
    relatedServices: ['s68'],
    status: 'updated',
  },
  {
    id: 'sps',
    term: 'SPS',
    fullName: 'Surat Perintah Setor',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Dokumen tagihan resmi PNBP dari Kantor Pertanahan yang memuat nomor berkas dan kode billing pembayaran bank persepsi; pada layanan elektronik (Pengecekan/SKPT) wajib dibayar maks. 3 hari kalender sebelum batal otomatis (Juknis 3/2022).',
    legalBasis: 'Juknis No. 3/Juknis-HK.02/IV/2022',
    relatedServices: ['s49', 's50', 's51', 's75'],
    status: 'updated',
  },
  {
    id: 'keringanan_pnbp_13_2026',
    term: 'Keringanan PNBP Terutang',
    fullName: 'Keringanan PNBP Terutang (Cicilan, Penundaan, Pengurangan & Pembebasan)',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Fasilitas penyelesaian tagihan PNBP Terutang (SPS / SK Kurang Bayar) berupa Penundaan (maks. 24 bulan), Pengangsuran/Cicilan (maks. 5 tahun; PSN 18 tahun), Pengurangan, atau Pembebasan karena kahar (termasuk daerah terpencil/tanpa internet), kesulitan likuiditas, atau kebijakan Pemerintah. Perorangan/UMKM tidak wajib melampirkan Laporan Keuangan teraudit/RKAP.',
    legalBasis: 'Permen ATR/BPN No. 13 Tahun 2026 (BNRI 2026 No. 1016)',
    relatedServices: ['s75', 's68'],
    status: 'new',
  },
  {
    id: 'uang_komitmen_pnbp',
    term: 'Uang Komitmen Penundaan',
    fullName: 'Uang Komitmen Penundaan PNBP Terutang',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Pembayaran komitmen Rp100.000,00 (seratus ribu rupiah) 1 kali dalam 1 tahun selama masa penundaan PNBP Terutang yang otomatis menjadi pengurang pokok PNBP Terutang (Pasal 19 ayat (3)–(4) Permen ATR/BPN 13/2026).',
    legalBasis: 'Permen ATR/BPN No. 13 Tahun 2026 Pasal 19',
    relatedServices: ['s75'],
    status: 'new',
  },
  {
    id: 'tak',
    term: 'TAK',
    fullName: 'Transportasi, Akomodasi, dan Konsumsi Petugas Lapangan',
    category: 'Pajak, PNBP & Biaya',
    definition:
      'Biaya riil dukungan lapangan (di luar PNBP) yang ditanggung pemohon apabila layanan pengukuran atau pemeriksaan panitia memerlukan peninjauan lapangan (Pasal 21 PP 128/2015 jo. Lampiran IX PMK 113/2012 & PMK 119/2023).',
    legalBasis: 'PP No. 128/2015 Pasal 21; PMK No. 119/2023',
    relatedServices: ['s44', 's45', 's46', 's59'],
    status: 'new',
  },
  {
    id: 'blokir',
    term: 'Blokir',
    fullName: 'Pencatatan Blokir Sertipikat',
    category: 'Catatan Hukum & Kepatuhan',
    definition:
      'Tindakan administrasi untuk menetapkan keadaan status quo (pembekuan sementara) pada buku tanah agar tidak terjadi peralihan/pembebanan hak; berlaku 30 hari kalender bagi pemohon perorangan/badan hukum dan hapus otomatis jika tidak dilanjutkan gugatan pengadilan (Permen 13/2017).',
    legalBasis: 'Permen ATR/BPN No. 13/2017',
    relatedServices: ['s54'],
    status: 'new',
  },
  {
    id: 'sita',
    term: 'Sita',
    fullName: 'Pencatatan Sita Jaminan / Eksekusi / Pidana',
    category: 'Catatan Hukum & Kepatuhan',
    definition:
      'Pencatatan pembatasan hukum pada buku tanah berdasarkan berita acara penyitaan dari pengadilan, kejaksaan, kepolisian, KPK, atau juru sita pajak sehingga bidang tanah tidak dapat dialihkan selama sita berlangsung (Permen 13/2017).',
    legalBasis: 'Permen ATR/BPN No. 13/2017',
    relatedServices: ['s55'],
    status: 'new',
  },
  {
    id: 'plasma_20',
    term: 'Plasma / Kemitraan 20%',
    fullName: 'Kewajiban Fasilitasi Kebun Masyarakat Sekitar 20%',
    category: 'Catatan Hukum & Kepatuhan',
    definition:
      'Kewajiban perusahaan pemegang HGU perkebunan untuk memfasilitasi pembangunan kebun masyarakat sekitar paling sedikit 20% dari total luas areal HGU melalui pola kemitraan (SE 11/SE-HK.02.02/VIII/2020; Permen 18/2021).',
    legalBasis: 'SE No. 11/SE-HK.02.02/VIII/2020; Permen ATR/BPN No. 18/2021',
    relatedServices: ['s17', 's31', 's32'],
    status: 'new',
  },
  {
    id: 'mbr',
    term: 'MBR',
    fullName: 'Masyarakat Berpenghasilan Rendah',
    category: 'Catatan Hukum & Kepatuhan',
    definition:
      'Masyarakat dengan keterbatasan daya beli yang memperoleh kemudahan dan keringanan biaya/BPHTB perolehan rumah subsidi berdasarkan Surat Keterangan MBR dari Kepala Desa/Lurah (SEB 13/SE-HR.01/VII/2026).',
    legalBasis: 'SEB No. 13/SE-HR.01/VII/2026',
    relatedServices: ['s1', 's35', 's74'],
    status: 'new',
  },
  {
    id: 'usia_dewasa',
    term: 'Usia Dewasa Pertanahan',
    fullName: 'Batas Usia Dewasa Pelayanan Pertanahan',
    category: 'Catatan Hukum & Kepatuhan',
    definition:
      'Batasan kecakapan bertindak sendiri dalam perbuatan hukum dan permohonan pelayanan pertanahan yaitu telah berumur paling sedikit 18 (delapan belas) tahun atau sudah kawin; di bawah itu wajib diwakili wali/orang tua sah (SE 4/SE/I/2015).',
    legalBasis: 'SE Menteri ATR/BPN No. 4/SE/I/2015',
    relatedServices: ['s1', 's2', 's3', 's12', 's14'],
    status: 'new',
  },
];

export const GLOSSARY: [string, string][] = GLOSSARY_STRUCTURED.map((g) => [g.term, g.definition]);

export function isMapEnabledService(id: string): boolean {
  return Boolean(MAP_SERVICE_PROFILES[id]);
}

export function getServiceById(id: string): ServiceDef {
  return SERVICES.find((s) => s.id === id) || SERVICES[0];
}
