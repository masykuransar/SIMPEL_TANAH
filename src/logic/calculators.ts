import type { PnbpRule, TakSnapshot } from '../types';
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
  | 'perpanjangan';

export interface PnbpCalcInput {
  jenis: PnbpJenisKey;
  luas: number;
  hsbku: number;
  hsbkpa: number;
  keringananKey: string;
  npop: number;
  npoptkp: number;
}

export interface PnbpCalcOutput {
  pnbp: number;
  pnbpBase: number;
  effectiveMult: number;
  note: string;
  displayNote: string;
  bphtb: number;
  pph: number;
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

  const calcTu = (l: number, h: number) => {
    if (l <= 100000) return (l / 500) * h + 100000;
    if (l <= 10000000) return (l / 4000) * h + 14000000;
    return (l / 10000) * h + 134000000;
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
        'Rumus Perpanjangan / Pembaruan HGU, HGB, HP di atas Tanah Negara (Pasal 16 ayat (1) PP 128/2015): (2‰ × Nilai Tanah) + Rp100.000 · Catatan: khusus HGB/HP di atas HPL tarif tetap Rp50.000/bidang (Lamp. II.A.3–4)';
      break;
    default:
      pnbpBase = npop / 1000 + 50000;
      note = 'Rumus Peralihan / Balik Nama Hak (Pasal 16 ayat (2) PP 128/2015): (1‰ × Nilai Tanah) + Rp50.000';
      break;
  }

  const isFirstTimeOps = [
    'ukur',
    'ukur_massal',
    'legalisasi_gu',
    'panitia_a',
    'konstatasi',
    'daftar_pertama',
    'daftar_pertama_bh',
  ].includes(input.jenis);
  const scopeMismatch = katKey !== 'normal' && katKey !== 'instansi_pasal8' && !isFirstTimeOps;
  const effectiveMult = scopeMismatch ? 1 : rule.mult;
  const pnbp = pnbpBase * effectiveMult;
  const bphtb = Math.max(0, (npop - npoptkp) * 0.05);
  const pph = npop * 0.025;
  const overLimit = Boolean(rule.maxM2 && luas > rule.maxM2);
  const displayNote =
    effectiveMult < 1
      ? `${note} × ${Math.round(effectiveMult * 100)}% (Normal: ${formatRp(pnbpBase)})`
      : note;

  return {
    pnbp,
    pnbpBase,
    effectiveMult,
    note,
    displayNote,
    bphtb,
    pph,
    rule,
    scopeMismatch,
    overLimit,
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
  rapatOrang: number;
  diminta: number;
  pakaiSimpul: boolean;
  npop: number;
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
  const hotelCap = Math.max(0, Number(input.hotelCap) || 978000);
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
    uangHarian = 370000 * petugas * hari;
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
      'Karena lokasi Pulau Lembeh / medan khusus, selisih wajib didukung kuitansi riil (sewa perahu/moda laut), geotagging, dan Daftar Pengeluaran Riil (PMK 113/2012 jo. PMK 119/2023).';
  } else if (diminta > totalPlafon) {
    statusLevel = 'danger';
    statusTitle = `Waspada — Melebihi Plafon SBM (+${formatRp(diminta - totalPlafon)})`;
    statusText =
      'TAK bukan PNBP resmi. Sarankan menyediakan transportasi langsung atau meminta rincian kuitansi/Daftar Pengeluaran Riil; bila terindikasi pungli, laporkan via WA 0811-1068-0000 / SP4N-LAPOR! / WBS.';
  }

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

  return {
    snapshot,
    breakdownText,
    statusLevel,
    statusTitle,
    statusText,
    ppatCap: npop * rate,
    ppatNote: `Tarif maks. ${rateLabel} × ${formatRp(npop)} (sudah termasuk honorarium saksi)`,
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
