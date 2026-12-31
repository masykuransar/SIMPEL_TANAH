import type { PnbpRule, TakSnapshot } from '../types';
import { isProvinceOnPulauJawa } from '../data/indonesiaWilayah';
import { PNBP_PERMEN25_RULES } from '../data/services';

export function formatRp(n: number): string {
  return 'Rp ' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export type PnbpJenisKey =
  | 'ukur'
  | 'ukur_massal'
  | 'pengembalian_batas'
  | 'legalisasi_gu'
  | 'panitia_a'
  | 'konstatasi'
  | 'daftar_pertama'
  | 'daftar_pertama_bh'
  | 'balik_nama'
  | 'perpanjangan'
  | 'apht_perumahan_sederhana'
  | 'ganti_nazhir';

export type PnbpPeruntukanKey = 'rumah_tinggal' | 'pertanian' | 'perkebunan' | 'pedesaan';
export type PphTarifMode = 'normal_25' | 'rumah_sederhana_1' | 'pengadaan_0' | 'skb_bebas';

export interface PnbpCalcInput {
  jenis: PnbpJenisKey;
  luas: number;
  hsbku: number;
  hsbkpa: number;
  keringananKey: string;
  npop: number;
  npoptkp: number;
  provinsi?: string;
  peruntukan?: PnbpPeruntukanKey;
  pphMode?: PphTarifMode;
}

export interface PnbpCalcOutput {
  pnbp: number;
  pnbpBase: number;
  effectiveMult: number;
  effectiveMaxM2: number | null;
  note: string;
  displayNote: string;
  bphtb: number;
  pph: number;
  pphRateLabel: string;
  rule: PnbpRule;
  scopeMismatch: boolean;
  overLimit: boolean;
}

export function calculatePnbpAndTax(input: PnbpCalcInput): PnbpCalcOutput {
  const luas = Math.max(1, Number(input.luas) || 0);
  const hsbku = Math.max(1000, Number(input.hsbku) || 80000);
  const hsbkpa = Math.max(1000, Number(input.hsbkpa) || 67000);
  const katKey = input.keringananKey || 'normal';
  const rule = PNBP_PERMEN25_RULES[katKey] || PNBP_PERMEN25_RULES.normal;
  const npop = Math.max(0, Number(input.npop) || 0);
  const npoptkp = Math.max(0, Number(input.npoptkp) || 0);
  const onPulauJawa = isProvinceOnPulauJawa(input.provinsi);
  const peruntukan: PnbpPeruntukanKey = input.peruntukan || 'rumah_tinggal';
  const pphMode: PphTarifMode = input.pphMode || 'normal_25';

  const calcTu = (l: number, h: number) => {
    if (l <= 100000) return (l / 500) * h + 100000;
    if (l <= 10000000) return (l / 4000) * h + 14000000;
    return (l / 10000) * h + 134000000;
  };

  const calcHtBase = (nilaiHt: number) => {
    if (nilaiHt <= 250_000_000) return 50_000;
    if (nilaiHt <= 1_000_000_000) return 200_000;
    if (nilaiHt <= 10_000_000_000) return 2_500_000;
    if (nilaiHt <= 1_000_000_000_000) return 25_000_000;
    return 50_000_000;
  };

  let pnbpBase = 0;
  let note = '';

  switch (input.jenis) {
    case 'ukur':
      pnbpBase = calcTu(luas, hsbku);
      if (luas <= 100000) {
        note = 'Rumus Tu ≤10 Ha (Pasal 4 ayat (1) PP 128/2015): (L / 500 × HSBKu) + Rp100.000';
      } else if (luas <= 10000000) {
        note = 'Rumus Tu >10 Ha s.d. 1.000 Ha (Pasal 4 ayat (1) PP 128/2015): (L / 4.000 × HSBKu) + Rp14.000.000';
      } else {
        note = 'Rumus Tu >1.000 Ha (Pasal 4 ayat (1) PP 128/2015): (L / 10.000 × HSBKu) + Rp134.000.000';
      }
      break;
    case 'ukur_massal':
      pnbpBase = 0.75 * calcTu(luas, hsbku);
      note = 'Rumus Pengukuran Secara Massal min. 10 bidang dalam 1 kelurahan/desa (Pasal 4 ayat (2) PP 128/2015): 75% × Tu';
      break;
    case 'pengembalian_batas':
      pnbpBase = 1.5 * calcTu(luas, hsbku);
      note = 'Rumus Tpb Pengembalian Batas (Pasal 4 ayat (3) PP 128/2015): 150% × Tu';
      break;
    case 'legalisasi_gu':
      pnbpBase = 0.3 * calcTu(luas, hsbku);
      note = 'Rumus Tsl Legalisasi Gambar Ukur Surveyor Berlisensi / KJSB (Pasal 4 ayat (4) PP 128/2015): 30% × Tu';
      break;
    case 'panitia_a':
      pnbpBase = (luas / 500) * hsbkpa + 350000;
      note = 'Rumus Tpa Panitia A (Pasal 7 PP 128/2015): (L / 500 × HSBKpa) + Rp350.000';
      break;
    case 'konstatasi':
      pnbpBase = 0.5 * ((luas / 500) * hsbkpa + 350000);
      note = 'Rumus Tpk Petugas Konstatasi (PP 128/2015): 50% × [(L / 500 × HSBKpa) + Rp350.000]';
      break;
    case 'daftar_pertama':
      pnbpBase = 50000;
      note =
        'Tarif Tetap Pendaftaran Pertama Kali Perorangan / Konversi / Perubahan Hak / Perpanjangan HGB-HP di atas HPL (Lampiran II.A PP 128/2015): Rp50.000 / bidang';
      break;
    case 'daftar_pertama_bh':
      pnbpBase = 100000;
      note =
        'Tarif Tetap Pendaftaran SK Pemberian Hak Badan Hukum / HMSRS Non-Subsidi (Lampiran II.A.2.b & II.A.5.b PP 128/2015): Rp100.000 / bidang atau unit';
      break;
    case 'perpanjangan':
      pnbpBase = (2 * npop) / 1000 + 100000;
      note =
        'Rumus Perpanjangan / Pembaruan HGU, HGB, HP di atas Tanah Negara — Pendaftaran Pertama Kali (Pasal 15 huruf a jo. Pasal 16 ayat (1) PP 128/2015): (2‰ × Nilai Tanah) + Rp100.000 · Catatan: di atas HPL Rp50.000/bidang';
      break;
    case 'apht_perumahan_sederhana':
      pnbpBase = calcHtBase(npop);
      note =
        'Tarif Pelayanan Pendaftaran Hak Tanggungan / APHT (Lampiran II.B PP 128/2015; Rp0 s.d. nilai HT Rp250.000.000 bagi Peserta Program Perumahan Sederhana — Pasal 3 ayat (3) Permen 25/2016)';
      break;
    case 'ganti_nazhir':
      pnbpBase = 0;
      note = 'Tarif Pelayanan Pendaftaran Penggantian Nazhir Tanah Wakaf (Pasal 23 PP 128/2015): Rp0,00 (nol rupiah)';
      break;
    default:
      pnbpBase = npop / 1000 + 50000;
      note = 'Rumus Peralihan / Balik Nama Hak (Pasal 16 ayat (2) PP 128/2015): (1‰ × Nilai Tanah) + Rp50.000';
      break;
  }

  // Pasal 2 & Pasal 6 Permen 25/2016 jo. Pasal 15 huruf a PP 128/2015:
  // Berlaku untuk Pengukuran & Pemetaan Batas, Pemeriksaan Tanah (Panitia A / Konstatasi), dan Pendaftaran Tanah Pertama Kali (termasuk Perpanjangan Hak).
  // Pengukuran Massal (sudah diskon 75%) dan Legalisasi GU KJSB (30% Tu) tidak termasuk objek pembebasan Pasal 2/6.
  const isFirstTimeOps = [
    'ukur',
    'panitia_a',
    'konstatasi',
    'daftar_pertama',
    'daftar_pertama_bh',
    'perpanjangan',
  ].includes(input.jenis);

  let scopeMismatch = false;
  if (input.jenis === 'ganti_nazhir') {
    scopeMismatch = false;
  } else if (input.jenis === 'apht_perumahan_sederhana') {
    scopeMismatch =
      katKey !== 'normal' && !(katKey === 'perumahan_sederhana' && npop <= 250_000_000);
  } else if (katKey === 'instansi_pasal8') {
    // Pasal 8 Permen 25/2016 hanya membebaskan Pemeliharaan Data Pendaftaran Tanah, Informasi Pertanahan, & P3MB/Prk.5
    scopeMismatch = !['balik_nama', 'ganti_nazhir'].includes(input.jenis);
  } else if (katKey !== 'normal') {
    scopeMismatch = !isFirstTimeOps;
  }

  // Batas maksimum luas dinamis sesuai Pasal 4 Permen ATR/BPN 25/2016:
  // Pasal 4 huruf a membedakan "di Pulau Jawa" vs "di luar Pulau Jawa" (Provinsi Bali berada di luar Pulau Jawa -> 600 m²!).
  let effectiveMaxM2: number | null = rule.maxM2;
  if (katKey === 'tidak_mampu') {
    if (peruntukan === 'pertanian') {
      effectiveMaxM2 = onPulauJawa ? 10_000 : 20_000;
    } else if (peruntukan === 'perkebunan') {
      effectiveMaxM2 = onPulauJawa ? 20_000 : 40_000;
    } else {
      effectiveMaxM2 = onPulauJawa ? 200 : 600;
    }
  } else if (katKey === 'veteran_pensiunan') {
    effectiveMaxM2 = peruntukan === 'pedesaan' ? 2_000 : 600;
  }

  const effectiveMult = scopeMismatch ? 1 : rule.mult;
  const pnbp = input.jenis === 'ganti_nazhir' ? 0 : pnbpBase * effectiveMult;
  const bphtb = Math.max(0, (npop - npoptkp) * 0.05);

  let pph = npop * 0.025;
  let pphRateLabel = '2,5% (Umum — PP 34/2016)';
  if (pphMode === 'rumah_sederhana_1') {
    pph = npop * 0.01;
    pphRateLabel = '1% (Rumah Sederhana / Rusun Sederhana — PP 34/2016)';
  } else if (pphMode === 'pengadaan_0') {
    pph = 0;
    pphRateLabel = '0% (Pengadaan Tanah Kepentingan Umum — PP 34/2016)';
  } else if (pphMode === 'skb_bebas') {
    pph = 0;
    pphRateLabel = 'Rp0 / Dikecualikan (Waris / Hibah Sedarah / SKB — PP 34/2016)';
  }

  const overLimit = Boolean(effectiveMaxM2 && luas > effectiveMaxM2);
  const displayNote =
    effectiveMult < 1 && input.jenis !== 'ganti_nazhir'
      ? `${note} × ${Math.round(effectiveMult * 100)}% (Normal: ${formatRp(pnbpBase)})`
      : note;

  return {
    pnbp,
    pnbpBase,
    effectiveMult,
    effectiveMaxM2,
    note,
    displayNote,
    bphtb,
    pph,
    pphRateLabel,
    rule,
    scopeMismatch,
    overLimit,
  };
}

export type Pnbp13Bentuk = 'pengangsuran' | 'penundaan' | 'pengurangan' | 'pembebasan';
export type Pnbp13Alasan = 'kahar_13_2026' | 'likuiditas_13_2026' | 'kebijakan_13_2026';
export type Pnbp13Kategori = 'perorangan_umkm' | 'badan_usaha' | 'bumn_bumd';
export type Pnbp13Frekuensi = 'bulanan' | 'triwulanan' | 'semesteran' | 'tahunan';

export interface Pnbp13CalcInput {
  nominal: number;
  bentuk: Pnbp13Bentuk;
  alasan: Pnbp13Alasan;
  kategori: Pnbp13Kategori;
  isPsn: boolean;
  durasiBulan: number;
  frekuensi: Pnbp13Frekuensi;
}

export interface Pnbp13ScheduleRow {
  periode: number;
  label: string;
  nominal: number;
  sisaPokok: number;
  catatan: string;
}

export interface Pnbp13CalcOutput {
  nominal: number;
  bentuk: Pnbp13Bentuk;
  maxBulan: number;
  effectiveBulan: number;
  isClamped: boolean;
  jumlahCicilan: number;
  nominalPerPeriode: number;
  uangKomitmenTahunan: number;
  totalUangKomitmen: number;
  sisaSetelahKomitmen: number;
  needsMenkeuApproval: boolean;
  exemptAuditLapkeu: boolean;
  statusNote: string;
  kewenanganLabel: string;
  schedule: Pnbp13ScheduleRow[];
}

export function calculateKeringananPnbp13(input: Pnbp13CalcInput): Pnbp13CalcOutput {
  const nominal = Math.max(0, Math.round(Number(input.nominal) || 0));
  const isPsn = Boolean(input.isPsn);
  const exemptAuditLapkeu = input.kategori === 'perorangan_umkm';
  const needsMenkeuApproval = input.bentuk === 'pengurangan' || input.bentuk === 'pembebasan';

  // Pasal 18 ayat (2)–(4) & Pasal 5 ayat (1) huruf b Permen ATR/BPN Nomor 13 Tahun 2026
  const maxBulan =
    input.bentuk === 'penundaan'
      ? isPsn
        ? 216
        : 24
      : input.bentuk === 'pengangsuran'
      ? isPsn
        ? 216
        : 60
      : 0;

  const rawDurasi = Math.max(1, Math.round(Number(input.durasiBulan) || 12));
  const effectiveBulan = maxBulan > 0 ? Math.min(rawDurasi, maxBulan) : 0;
  const isClamped = maxBulan > 0 && rawDurasi > maxBulan;

  const stepMonths =
    input.frekuensi === 'bulanan'
      ? 1
      : input.frekuensi === 'triwulanan'
      ? 3
      : input.frekuensi === 'semesteran'
      ? 6
      : 12;

  const schedule: Pnbp13ScheduleRow[] = [];
  let jumlahCicilan = 0;
  let nominalPerPeriode = 0;
  let uangKomitmenTahunan = 0;
  let totalUangKomitmen = 0;
  let sisaSetelahKomitmen = nominal;

  if (input.bentuk === 'penundaan') {
    uangKomitmenTahunan = 100_000;
    const totalTahun = Math.max(1, Math.ceil(effectiveBulan / 12));
    totalUangKomitmen = Math.min(nominal, uangKomitmenTahunan * totalTahun);
    sisaSetelahKomitmen = Math.max(0, nominal - totalUangKomitmen);
    jumlahCicilan = totalTahun;
    nominalPerPeriode = uangKomitmenTahunan;

    let sisa = nominal;
    for (let yr = 1; yr <= totalTahun; yr++) {
      const bayarKomitmen = Math.min(sisa, uangKomitmenTahunan);
      sisa = Math.max(0, sisa - bayarKomitmen);
      schedule.push({
        periode: yr,
        label: `Tahun ke-${yr} (Bulan ke-${Math.min(yr * 12, effectiveBulan)})`,
        nominal: bayarKomitmen,
        sisaPokok: sisa,
        catatan: 'Uang komitmen penundaan (Pasal 19 ayat (3)–(4)) — pengurang pokok PNBP Terutang + laporan keuangan',
      });
    }
    if (sisa > 0) {
      schedule.push({
        periode: totalTahun + 1,
        label: `Pelunasan Akhir (Bulan ke-${effectiveBulan})`,
        nominal: sisa,
        sisaPokok: 0,
        catatan: 'Pelunasan sisa pokok PNBP Terutang setelah masa penundaan berakhir',
      });
    }
  } else if (input.bentuk === 'pengangsuran') {
    jumlahCicilan = Math.max(1, Math.ceil(effectiveBulan / stepMonths));
    const basePart = Math.floor(nominal / jumlahCicilan);
    let sisa = nominal;
    nominalPerPeriode = basePart;
    const maxPreviewRows = Math.min(jumlahCicilan, 60);
    for (let i = 1; i <= maxPreviewRows; i++) {
      const isLast = i === jumlahCicilan;
      const amt = isLast ? sisa : Math.min(sisa, basePart);
      sisa = Math.max(0, sisa - amt);
      schedule.push({
        periode: i,
        label: `Angsuran ke-${i} (Bulan ke-${Math.min(i * stepMonths, effectiveBulan)})`,
        nominal: amt,
        sisaPokok: sisa,
        catatan:
          input.frekuensi === 'tahunan'
            ? 'Cicilan tahunan (memenuhi batas min. 1×/tahun Pasal 20 ayat (4))'
            : `Cicilan ${input.frekuensi} (tanpa bunga / sanksi selama tepat waktu)`,
      });
    }
    if (jumlahCicilan === 1) nominalPerPeriode = nominal;
  }

  const kewenanganLabel = needsMenkeuApproval
    ? 'Menteri ATR/Kepala BPN setelah pertimbangan APIP & PERSETUJUAN Menteri Keuangan (Pasal 21 ayat (1))'
    : 'Menteri ATR/Kepala BPN c.q. Sekretaris Jenderal setelah penelitian substansi & pertimbangan APIP (Pasal 17)';

  const statusNote = needsMenkeuApproval
    ? 'Pengurangan atau pembebasan memerlukan persetujuan Menteri Keuangan terlebih dahulu. Wajib rekomendasi instansi pemeriksa bila beralasan kesulitan likuiditas (Pasal 12 ayat (5)–(6)).'
    : input.bentuk === 'penundaan'
    ? `Penundaan maks. ${isPsn ? '18 tahun (PSN/program nasional)' : '24 bulan (2 tahun)'}. Wajib bayar uang komitmen Rp100.000/tahun (otomatis mengurangi pokok PNBP Terutang) & menyampaikan laporan perkembangan keuangan.`
    : `Pengangsuran maks. ${isPsn ? '18 tahun (PSN)' : '5 tahun (60 bulan)'}, dibayarkan minimal 1 kali dalam 1 tahun. Layanan pertanahan TETAP DIPROSES setelah surat persetujuan terbit (Pasal 23 ayat (1)).`;

  return {
    nominal,
    bentuk: input.bentuk,
    maxBulan,
    effectiveBulan,
    isClamped,
    jumlahCicilan,
    nominalPerPeriode,
    uangKomitmenTahunan,
    totalUangKomitmen,
    sisaSetelahKomitmen,
    needsMenkeuApproval,
    exemptAuditLapkeu,
    statusNote,
    kewenanganLabel,
    schedule,
  };
}

export interface TakCalcInput {
  mode: 'dalam_kota_le8' | 'dalam_kota_gt8' | 'luar_kota_mdo_btg' | 'medan_khusus';
  transMode: 'sbm' | 'disediakan' | 'sewa_r4';
  petugas: number;
  hari: number;
  malam: number;
  inapMode: 'tidak' | 'lumpsum30' | 'riil';
  hotelCap: number;
  uangHarianLuarKota?: number;
  rapatOrang: number;
  diminta: number;
  pakaiSimpul: boolean;
  npop: number;
  bebasJasaPpatSktm?: boolean;
}

export interface TakCalcOutput {
  snapshot: TakSnapshot;
  breakdownText: string;
  statusLevel: 'info' | 'success' | 'warning' | 'danger';
  statusTitle: string;
  statusText: string;
  ppatCap: number;
  ppatNote: string;
}

export function calculateTakAndPpat(input: TakCalcInput): TakCalcOutput {
  const petugas = Math.max(1, Math.floor(Number(input.petugas) || 1));
  const hari = Math.max(1, Math.floor(Number(input.hari) || 1));
  const malam = Math.max(0, Math.floor(Number(input.malam) || 0));
  const hotelCap = Math.max(0, Number(input.hotelCap) || 750000);
  const uhLuarKota = Math.max(0, Number(input.uangHarianLuarKota) || 380000);
  const rapatOrang = Math.max(0, Math.floor(Number(input.rapatOrang) || 0));
  const diminta = Math.max(0, Number(input.diminta) || 0);
  const npop = Math.max(0, Number(input.npop) || 0);

  let transpor = 0;
  if (input.transMode === 'sbm') {
    transpor = input.mode === 'luar_kota_mdo_btg' ? 175000 * 2 * petugas : 170000 * petugas * hari;
  } else if (input.transMode === 'sewa_r4') {
    transpor = 1195000 * hari;
  }
  if (input.pakaiSimpul) transpor += 134000 * 2 * petugas;

  let uangHarian = 0;
  if (input.mode === 'dalam_kota_gt8' || input.mode === 'medan_khusus') {
    uangHarian = 150000 * petugas * hari;
  } else if (input.mode === 'luar_kota_mdo_btg') {
    uangHarian = uhLuarKota * petugas * hari;
  }

  let penginapan = 0;
  if (input.inapMode === 'lumpsum30') {
    penginapan = Math.round(0.3 * hotelCap * petugas * malam);
  } else if (input.inapMode === 'riil') {
    penginapan = hotelCap * petugas * malam;
  }

  const konsumsiRapat = (59000 + 27000) * rapatOrang;
  const totalPlafon = transpor + uangHarian + penginapan + konsumsiRapat;

  const snapshot: TakSnapshot = {
    mode: input.mode,
    transMode: input.transMode,
    petugas,
    hari,
    malam,
    inapMode: input.inapMode,
    hotelCap,
    rapatOrang,
    transpor,
    uangHarian,
    penginapan,
    konsumsiRapat,
    total: totalPlafon,
    diminta,
  };

  const breakdownText = `Transpor: ${formatRp(transpor)} · Uang Harian: ${formatRp(uangHarian)} · Penginapan: ${formatRp(
    penginapan
  )} · Konsumsi Rapat: ${formatRp(konsumsiRapat)}`;

  let statusLevel: 'info' | 'success' | 'warning' | 'danger' = 'info';
  let statusTitle = 'Acuan Siap';
  let statusText =
    'Isi kolom "Nominal TAK Diminta/Disepakati" jika ingin menguji kewajaran biaya lapangan terhadap plafon SBM TA 2026.';

  if (diminta > 0 && diminta <= totalPlafon) {
    statusLevel = 'success';
    statusTitle = 'Dalam Batas Pembanding SBM';
    statusText = `Nominal ${formatRp(diminta)} ≤ plafon acuan ${formatRp(totalPlafon)} (selisih ${formatRp(
      totalPlafon - diminta
    )}). Tetap wajib bukti kuitansi riil / Daftar Pengeluaran Riil.`;
  } else if (diminta > totalPlafon && input.mode === 'medan_khusus') {
    statusLevel = 'warning';
    statusTitle = `Di Atas Plafon — Medan Laut/Khusus (+${formatRp(diminta - totalPlafon)})`;
    statusText =
      'Karena lokasi kepulauan / medan khusus, selisih wajib didukung kuitansi riil (sewa perahu/moda laut), geotagging, dan Daftar Pengeluaran Riil (PMK 113/2012 jo. PMK 119/2023).';
  } else if (diminta > totalPlafon) {
    statusLevel = 'danger';
    statusTitle = `Waspada — Melebihi Plafon SBM (+${formatRp(diminta - totalPlafon)})`;
    statusText =
      'TAK bukan PNBP resmi. Sarankan menyediakan transportasi langsung atau meminta rincian kuitansi/Daftar Pengeluaran Riil; bila terindikasi pungli, laporkan via WA 0811-1068-0000 / SP4N-LAPOR! / WBS.';
  }

  let ppatCap = 0;
  let ppatNote = '';
  if (input.bebasJasaPpatSktm) {
    ppatCap = 0;
    ppatNote =
      'Rp0 — Wajib dibebaskan tanpa memungut biaya jasa PPAT bagi orang tidak mampu (SKTM) sesuai Pasal 2 Permen ATR/BPN 33/2021';
  } else {
    let rate = 0.01;
    let rateLabel = '1% (≤ Rp500 juta)';
    if (npop > 2500000000) {
      rate = 0.0025;
      rateLabel = '0,25% (> Rp2,5 miliar)';
    } else if (npop > 1000000000) {
      rate = 0.005;
      rateLabel = '0,5% (> Rp1 miliar s.d. Rp2,5 miliar)';
    } else if (npop > 500000000) {
      rate = 0.0075;
      rateLabel = '0,75% (> Rp500 juta s.d. Rp1 miliar)';
    }
    ppatCap = npop * rate;
    ppatNote = `Tarif maks. ${rateLabel} × ${formatRp(npop)} (sudah termasuk honorarium saksi — Pasal 1 Permen 33/2021)`;
  }

  return {
    snapshot,
    breakdownText,
    statusLevel,
    statusTitle,
    statusText,
    ppatCap,
    ppatNote,
  };
}

export function buildTakSummaryText(out: TakCalcOutput): string {
  const s = out.snapshot;
  return [
    'RINGKASAN UJI KEWAJARAN TAK (BUKAN PNBP · PASAL 21 PP 128/2015 · ACUAN SBM TA 2026 PMK 32/2025)',
    `Mode Lokasi: ${s.mode} | Moda: ${s.transMode}`,
    `Petugas: ${s.petugas} orang | Hari: ${s.hari} hari | Inap: ${s.malam} malam (${s.inapMode})`,
    `Plafon Acuan SBM TA 2026: ${formatRp(s.total)}`,
    out.breakdownText,
    s.diminta > 0 ? `Nominal Diminta/Disepakati: ${formatRp(s.diminta)} (${out.statusTitle})` : '',
    `Pembanding Plafon Jasa PPAT (Permen 33/2021): ${formatRp(out.ppatCap)} (${out.ppatNote})`,
  ]
    .filter(Boolean)
    .join('\n');
}
