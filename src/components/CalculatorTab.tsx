import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  MapPin,
  Navigation,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import type { AppState, TakSnapshot } from '../types';
import {
  BITUNG_KEC_CENTERS,
  isPointInLembeh,
  KANTAH_BITUNG_COORDS,
} from '../data/bitungWilayah';
import { PNBP_PASAL10_NOTE, PNBP_PERMEN25_RULES } from '../data/services';
import {
  buildTakSummaryText,
  calculatePnbpAndTax,
  calculateTakAndPpat,
  formatRp,
  type PnbpJenisKey,
  type TakCalcInput,
} from '../logic/calculators';
import { computeSketchStats, haversineM } from '../logic/geometry';
import { copyTextReliable } from '../logic/exporters';
import { parseLuasToM2 } from '../logic/serviceResolver';

interface CalculatorTabProps {
  state: AppState;
  onUpdateTakSnapshot: (snap: TakSnapshot) => void;
  onOpenPnbpService: (keringananKey: string) => void;
  onCreateTakDocument: (snap: TakSnapshot) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const PNBP_OPTIONS: Array<{ value: PnbpJenisKey; label: string }> = [
  { value: 'ukur', label: 'Pengukuran & Pemetaan Kadastral (Tu — Pasal 4(1))' },
  { value: 'ukur_massal', label: 'Pengukuran Massal ≥10 Bidang (75% × Tu — Pasal 4(2))' },
  { value: 'pengembalian_batas', label: 'Pengembalian Batas (150% × Tu — Pasal 4(3))' },
  { value: 'legalisasi_gu', label: 'Legalisasi Gambar Ukur KJSB (30% × Tu — Pasal 4(4))' },
  { value: 'panitia_a', label: 'Pemeriksaan Tanah Panitia A (Tpa — Pasal 7)' },
  { value: 'konstatasi', label: 'Petugas Konstatasi (50% × Tpa)' },
  { value: 'daftar_pertama', label: 'Pendaftaran Pertama Kali Perorangan / HPL (Rp50.000)' },
  { value: 'daftar_pertama_bh', label: 'Pendaftaran SK Badan Hukum / HMSRS Non-Subsidi (Rp100.000)' },
  { value: 'balik_nama', label: 'Peralihan / Balik Nama Hak (1‰ × Nilai + Rp50.000)' },
  { value: 'perpanjangan', label: 'Perpanjangan / Pembaruan Hak di atas TN (2‰ × Nilai + Rp100.000)' },
];

export const CalculatorTab: React.FC<CalculatorTabProps> = ({
  state,
  onUpdateTakSnapshot,
  onOpenPnbpService,
  onCreateTakDocument,
  onNotify,
}) => {
  const initialLuas = parseLuasToM2(state.form.luas) || 300;
  const [jenis, setJenis] = useState<PnbpJenisKey>('ukur');
  const [luas, setLuas] = useState<number>(initialLuas);
  const [hsbku, setHsbku] = useState<number>(80000);
  const [hsbkpa, setHsbkpa] = useState<number>(67000);
  const [keringananKey, setKeringananKey] = useState<string>('normal');
  const [npop, setNpop] = useState<number>(350000000);
  const [npoptkp, setNpoptkp] = useState<number>(80000000);

  // TAK Benchmark inputs (SBM TA 2026 PMK 32/2025)
  const [takMode, setTakMode] = useState<TakCalcInput['mode']>('dalam_kota_le8');
  const [transMode, setTransMode] = useState<TakCalcInput['transMode']>('sbm');
  const [petugas, setPetugas] = useState<number>(2);
  const [hari, setHari] = useState<number>(1);
  const [malam, setMalam] = useState<number>(0);
  const [inapMode, setInapMode] = useState<TakCalcInput['inapMode']>('tidak');
  const [hotelCap, setHotelCap] = useState<number>(978000);
  const [rapatOrang, setRapatOrang] = useState<number>(0);
  const [diminta, setDiminta] = useState<number>(0);
  const [pakaiSimpul, setPakaiSimpul] = useState<boolean>(false);
  const [distanceNote, setDistanceNote] = useState<{
    km: number;
    lembeh: boolean;
    source: string;
    mapsUrl: string;
  } | null>(null);

  const pnbpResult = useMemo(
    () =>
      calculatePnbpAndTax({
        jenis,
        luas,
        hsbku,
        hsbkpa,
        keringananKey,
        npop,
        npoptkp,
      }),
    [jenis, luas, hsbku, hsbkpa, keringananKey, npop, npoptkp]
  );

  const takResult = useMemo(
    () =>
      calculateTakAndPpat({
        mode: takMode,
        transMode,
        petugas,
        hari,
        malam,
        inapMode,
        hotelCap,
        rapatOrang,
        diminta,
        pakaiSimpul,
        npop,
      }),
    [takMode, transMode, petugas, hari, malam, inapMode, hotelCap, rapatOrang, diminta, pakaiSimpul, npop]
  );

  useEffect(() => {
    onUpdateTakSnapshot(takResult.snapshot);
  }, [takResult.snapshot, onUpdateTakSnapshot]);

  const handleCheckDistanceFromKantah = () => {
    let lat: number | null = null;
    let lon: number | null = null;
    let source = '';

    if (state.sketch.mode === 'geo' && state.sketch.points.length >= 1) {
      const stats = computeSketchStats(state.sketch);
      if (stats.centroid) {
        lat = stats.centroid.lat;
        lon = stats.centroid.lon;
        source = 'Titik Tengah Poligon Tab Peta';
      }
    } else if (state.sketch.pinpoint) {
      lat = state.sketch.pinpoint.lat;
      lon = state.sketch.pinpoint.lon;
      source = 'Titik Pinpoint Tab Peta';
    } else if (state.form.kec && BITUNG_KEC_CENTERS[state.form.kec]) {
      const [cLat, cLon] = BITUNG_KEC_CENTERS[state.form.kec];
      lat = cLat;
      lon = cLon;
      source = `Pusat Kec. ${state.form.kec}`;
    }

    if (lat === null || lon === null) {
      onNotify(
        'Pilih Kecamatan di formulir atau tandai lokasi bidang di Tab Peta terlebih dahulu.',
        'warning'
      );
      return;
    }

    const meters = haversineM(KANTAH_BITUNG_COORDS.lat, KANTAH_BITUNG_COORDS.lon, lat, lon);
    const km = meters / 1000;
    const lembeh =
      isPointInLembeh(lat, lon) || /lembeh/i.test(state.form.kec || '');

    if (lembeh) {
      setTakMode('medan_khusus');
      onNotify(
        `Terdeteksi lokasi Pulau Lembeh (${km.toFixed(1)} km). Mode otomatis diarahkan ke Medan Khusus / Laut.`,
        'warning'
      );
    } else if (km > 12) {
      setTakMode('dalam_kota_gt8');
      onNotify(
        `Jarak garis lurus ${km.toFixed(1)} km dari Kantah Bitung. Mode disesuaikan ke Dalam Kota > 8 Jam.`,
        'info'
      );
    } else {
      setTakMode('dalam_kota_le8');
      onNotify(
        `Jarak garis lurus ${km.toFixed(1)} km dari Kantah Bitung. Mode Dalam Kota ≤ 8 Jam.`,
        'success'
      );
    }

    const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${KANTAH_BITUNG_COORDS.lat},${KANTAH_BITUNG_COORDS.lon}&destination=${lat.toFixed(
      6
    )},${lon.toFixed(6)}`;
    setDistanceNote({ km, lembeh, source, mapsUrl });
  };

  const handleCopyTakSummary = async () => {
    const ok = await copyTextReliable(buildTakSummaryText(takResult));
    onNotify(
      ok ? 'Ringkasan Uji Kewajaran TAK berhasil disalin.' : 'Gagal menyalin ringkasan TAK.',
      ok ? 'success' : 'warning'
    );
  };

  const statusTone = {
    info: 'border-sky-200 bg-sky-50 text-sky-950',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    danger: 'border-red-300 bg-red-50 text-red-950',
  }[takResult.statusLevel];

  return (
    <div className="workspace-scroll h-[calc(100vh-112px)] overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Page Heading */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Simulasi PNBP, Pajak (BPHTB &amp; PPh), TAK SBM TA 2026 &amp; Jasa PPAT
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 hc-muted">
              Mengacu PP 128/2015, Permen ATR/BPN 25/2016, PMK 32/2025 (SBM TA 2026 Prov. Sulawesi Utara), dan Permen ATR/BPN 33/2021.
            </p>
          </div>
          {parseLuasToM2(state.form.luas) > 0 && (
            <button
              type="button"
              onClick={() => {
                setLuas(parseLuasToM2(state.form.luas));
                onNotify('Luas tanah disinkronkan dari Formulir.', 'info');
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>Ambil Luas Formulir ({parseLuasToM2(state.form.luas).toLocaleString('id-ID')} m²)</span>
            </button>
          )}
        </div>

        {/* SECTION 1: PNBP & PAJAK */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Input Panel */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7 hc-card">
            <h2 className="mb-4 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-[#183a63]">
              1. Simulasi PNBP Resmi (PP 128/2015) &amp; Keringanan (Permen 25/2016)
            </h2>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jenis Layanan PNBP
                </label>
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as PnbpJenisKey)}
                  className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium outline-none focus:border-[#183a63]"
                >
                  {PNBP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Luas Bidang Tanah (m²)
                </label>
                <input
                  type="number"
                  min={1}
                  value={luas}
                  onChange={(e) => setLuas(Math.max(1, Number(e.target.value) || 1))}
                  className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs outline-none focus:border-[#183a63]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  HSBKu / HSBKpa Sulut (Rp)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={hsbku}
                    onChange={(e) => setHsbku(Number(e.target.value) || 80000)}
                    title="HSBKu (Pengukuran)"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs outline-none focus:border-[#183a63]"
                  />
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={hsbkpa}
                    onChange={(e) => setHsbkpa(Number(e.target.value) || 67000)}
                    title="HSBKpa (Panitia A)"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs outline-none focus:border-[#183a63]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori Keringanan / Pengenaan Tarif Rp0 (Permen ATR/BPN 25/2016)
                </label>
                <select
                  value={keringananKey}
                  onChange={(e) => setKeringananKey(e.target.value)}
                  className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#183a63]"
                >
                  {Object.entries(PNBP_PERMEN25_RULES).map(([k, rule]) => (
                    <option key={k} value={k}>
                      {rule.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 hc-muted">
                  Batas: <strong>{pnbpResult.rule.batas}</strong> · Syarat: {pnbpResult.rule.syarat}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nilai Transaksi / NPOP / Zona Nilai Tanah (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000000}
                  value={npop}
                  onChange={(e) => setNpop(Math.max(0, Number(e.target.value) || 0))}
                  className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs outline-none focus:border-[#183a63]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  NPOPTKP Kota Bitung (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000000}
                  value={npoptkp}
                  onChange={(e) => setNpoptkp(Math.max(0, Number(e.target.value) || 0))}
                  className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs outline-none focus:border-[#183a63]"
                />
              </div>
            </div>

            {pnbpResult.scopeMismatch && (
              <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 hc-alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  Kategori keringanan ini khusus Pendaftaran Tanah Pertama Kali (Pasal 2 Permen 25/2016). Untuk layanan pemeliharaan data ini, simulasi tetap menggunakan tarif normal 100%.
                </div>
              </div>
            )}

            {pnbpResult.overLimit && (
              <div className="mt-3 flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-2.5 text-xs text-red-950 hc-alert">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  Luas bidang ({luas.toLocaleString('id-ID')} m²) melebihi batas maksimum kategori ini ({pnbpResult.rule.maxM2?.toLocaleString('id-ID')} m²). Kelebihan luas dikenai tarif normal.
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="max-w-md text-[11px] text-slate-500 hc-muted">
                {PNBP_PASAL10_NOTE}
              </p>
              <button
                type="button"
                onClick={() => onOpenPnbpService(keringananKey)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#183a63] px-3 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Buat Surat Permohonan PNBP (s68)</span>
              </button>
            </div>
          </div>

          {/* Output KPI Cards */}
          <div className="space-y-3 lg:col-span-5">
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 hc-muted">
                Estimasi PNBP Resmi ATR/BPN
              </div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold text-[#183a63]">
                {formatRp(pnbpResult.pnbp)}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 hc-muted">
                {pnbpResult.displayNote}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 hc-muted">
                  Estimasi BPHTB (5%)
                </div>
                <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                  {formatRp(pnbpResult.bphtb)}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 hc-muted">
                  5% × (NPOP − NPOPTKP) · Disetor ke Pemkot Bitung (NTPD).
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 hc-muted">
                  Estimasi PPh Final (2,5%)
                </div>
                <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                  {formatRp(pnbpResult.pph)}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 hc-muted">
                  2,5% × Nilai Pengalihan · Ditanggung penjual (PP 34/2016).
                </p>
              </div>
            </div>

            {/* PPAT Fee Cap Card */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 hc-muted">
                <Scale className="h-3.5 w-3.5 text-[#b5851d]" />
                <span>Plafon Maks. Jasa PPAT (Permen 33/2021)</span>
              </div>
              <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                {formatRp(takResult.ppatCap)}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 hc-muted">{takResult.ppatNote}</p>
            </div>
          </div>
        </div>

        {/* SECTION 2: TAK BENCHMARK (SBM TA 2026 PMK 32/2025) */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 hc-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                2. Uji Kewajaran Biaya Transportasi, Akomodasi &amp; Konsumsi / TAK (Bukan PNBP · Pasal 21 PP 128/2015)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 hc-muted">
                Menggunakan acuan SBM TA 2026 Provinsi Sulawesi Utara (PMK 32/2025) untuk transparansi biaya lapangan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckDistanceFromKantah}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#183a63] bg-white px-3 text-xs font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Cek Jarak dari Kantah Bitung (Peta)</span>
            </button>
          </div>

          {distanceNote && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs hc-alert">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#183a63]" />
                <span>
                  Sumber: <strong>{distanceNote.source}</strong> · Jarak garis lurus:{' '}
                  <strong className="font-mono-num">{distanceNote.km.toFixed(2)} km</strong>
                  {distanceNote.lembeh ? ' · Terdeteksi Wilayah Pulau Lembeh (Moda Laut)' : ''}
                </span>
              </div>
              <a
                href={distanceNote.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#183a63] underline"
              >
                <span>Lihat Rute Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* TAK Form Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mode Jarak / Lokasi Lapangan
                </label>
                <select
                  value={takMode}
                  onChange={(e) => setTakMode(e.target.value as TakCalcInput['mode'])}
                  className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#183a63]"
                >
                  <option value="dalam_kota_le8">Dalam Kota ≤ 8 Jam (Transpor Rp170rb/OH)</option>
                  <option value="dalam_kota_gt8">Dalam Kota &gt; 8 Jam (UH Rp150rb + Transpor)</option>
                  <option value="luar_kota_mdo_btg">Luar Kota / Tim Kanwil Manado–Bitung</option>
                  <option value="medan_khusus">Medan Khusus / Pulau Lembeh (Moda Laut)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Skema Transportasi
                </label>
                <select
                  value={transMode}
                  onChange={(e) => setTransMode(e.target.value as TakCalcInput['transMode'])}
                  className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#183a63]"
                >
                  <option value="sbm">Acuan Transpor SBM (Rp170.000/OH)</option>
                  <option value="disediakan">Kendaraan Disediakan Pemohon (Rp0)</option>
                  <option value="sewa_r4">Sewa Kendaraan Roda 4 Sulut (Rp1.195.000/hari)</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Petugas</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={petugas}
                    onChange={(e) => setPetugas(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Hari</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={hari}
                    onChange={(e) => setHari(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Malam</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={malam}
                    onChange={(e) => setMalam(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Skema Penginapan &amp; Plafon Hotel Sulut
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={inapMode}
                    onChange={(e) => setInapMode(e.target.value as TakCalcInput['inapMode'])}
                    className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                  >
                    <option value="tidak">Tidak Menginap</option>
                    <option value="lumpsum30">Lumpsum 30%</option>
                    <option value="riil">At Cost (Kuitansi)</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={hotelCap}
                    onChange={(e) => setHotelCap(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Konsumsi Rapat Panitia (Jumlah Orang)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={rapatOrang}
                  onChange={(e) => setRapatOrang(Math.max(0, Number(e.target.value) || 0))}
                  className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal TAK Diminta / Disepakati (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={diminta}
                  onChange={(e) => setDiminta(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Isi untuk menguji kewajaran"
                  className="font-mono-num h-9 w-full rounded-md border border-slate-300 px-2.5 text-xs"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={pakaiSimpul}
                  onChange={(e) => setPakaiSimpul(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#183a63]"
                />
                <span>
                  Tambahkan Transpor dari/ke Pelabuhan/Terminal Simpul Sulut (Rp134.000 × 2 PP/petugas)
                </span>
              </label>
            </div>

            {/* TAK Result Card */}
            <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5 hc-card">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 hc-muted">
                  Plafon Acuan SBM TA 2026
                </div>
                <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900">
                  {formatRp(takResult.snapshot.total)}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 hc-muted">
                  {takResult.breakdownText}
                </p>

                <div className={`mt-3 rounded-md border p-3 text-xs hc-alert ${statusTone}`}>
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{takResult.statusTitle}</span>
                  </div>
                  <p className="mt-1 leading-relaxed">{takResult.statusText}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => onCreateTakDocument(takResult.snapshot)}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#183a63] px-3 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>Buat Daftar Pengeluaran Riil ([TAK-1])</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyTakSummary}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
