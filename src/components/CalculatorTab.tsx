import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AppState, TakSnapshot } from '../types';
import { BITUNG_KEC_CENTERS, isPointInLembeh } from '../data/bitungWilayah';
import { resolveLocationLabels } from '../logic/locationHelper';
import {
  getInstantKantahOrigin,
  resolveKantahByKabKota,
  resolveNearestKantah,
  type KantahOriginMode,
  type ResolvedKantahOrigin,
} from '../logic/kantahLookup';
import { PNBP_PASAL10_NOTE, PNBP_PERMEN25_RULES } from '../data/services';
import {
  buildTakSummaryText,
  calculateKeringananPnbp13,
  calculatePnbpAndTax,
  calculateTakAndPpat,
  formatRp,
  type Pnbp13Alasan,
  type Pnbp13Bentuk,
  type Pnbp13Frekuensi,
  type Pnbp13Kategori,
  type PnbpJenisKey,
  type PnbpPeruntukanKey,
  type PphTarifMode,
  type TakCalcInput,
} from '../logic/calculators';
import { computeSketchStats, haversineM } from '../logic/geometry';
import { copyTextReliable } from '../logic/exporters';
import { parseLuasToM2 } from '../logic/serviceResolver';

export interface Pnbp13PrefillPayload {
  nominal: number;
  bentuk: Pnbp13Bentuk;
  alasan: Pnbp13Alasan;
  kategori: Pnbp13Kategori;
  isPsn: boolean;
  durasiBulan: number;
  frekuensi: Pnbp13Frekuensi;
  layananTerkait?: string;
}

interface CalculatorTabProps {
  state: AppState;
  onUpdateTakSnapshot: (snap: TakSnapshot) => void;
  onOpenPnbpService: (keringananKey: string) => void;
  onOpenPnbp13?: (prefill?: Pnbp13PrefillPayload) => void;
  onCreateTakDocument: (snap: TakSnapshot) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const PNBP_OPTIONS: Array<{ value: PnbpJenisKey; label: string }> = [
  { value: 'ukur', label: 'Pengukuran & Pemetaan Kadastral (Tu, Pasal 4 ayat 1)' },
  { value: 'ukur_massal', label: 'Pengukuran Massal min. 10 Bidang (75% x Tu, Pasal 4 ayat 2)' },
  { value: 'pengembalian_batas', label: 'Pengembalian Batas (150% x Tu, Pasal 4 ayat 3)' },
  { value: 'legalisasi_gu', label: 'Legalisasi Gambar Ukur KJSB (30% x Tu, Pasal 4 ayat 4)' },
  { value: 'panitia_a', label: 'Pemeriksaan Tanah Panitia A (Tpa, Pasal 7)' },
  { value: 'konstatasi', label: 'Petugas Konstatasi (50% x Tpa)' },
  { value: 'daftar_pertama', label: 'Pendaftaran Pertama Kali Perorangan / HPL (Rp50.000)' },
  { value: 'daftar_pertama_bh', label: 'Pendaftaran SK Badan Hukum / HMSRS Non-Subsidi (Rp100.000)' },
  { value: 'perpanjangan', label: 'Perpanjangan / Pembaruan Hak di atas TN (2 permil x Nilai + Rp100.000)' },
  { value: 'balik_nama', label: 'Peralihan / Balik Nama Hak (1 permil x Nilai + Rp50.000)' },
  { value: 'apht_perumahan_sederhana', label: 'Pendaftaran APHT / HT (Rp0 s.d. Rp250 Juta Program Perumahan Sederhana)' },
  { value: 'ganti_nazhir', label: 'Pendaftaran Penggantian Nazhir Tanah Wakaf (Rp0 — Pasal 23 PP 128/2015)' },
];

export const CalculatorTab: React.FC<CalculatorTabProps> = ({
  state,
  onUpdateTakSnapshot,
  onOpenPnbpService,
  onOpenPnbp13,
  onCreateTakDocument,
  onNotify,
}) => {
  const initialLuas = parseLuasToM2(state.form.luas) || 300;
  const [jenis, setJenis] = useState<PnbpJenisKey>('ukur');
  const [luas, setLuas] = useState<number>(initialLuas);
  const [hsbku, setHsbku] = useState<number>(80000);
  const [hsbkpa, setHsbkpa] = useState<number>(67000);
  const [keringananKey, setKeringananKey] = useState<string>('normal');
  const [peruntukan, setPeruntukan] = useState<PnbpPeruntukanKey>('rumah_tinggal');
  const [pphMode, setPphMode] = useState<PphTarifMode>('normal_25');
  const [bebasJasaPpatSktm, setBebasJasaPpatSktm] = useState<boolean>(false);
  const [npop, setNpop] = useState<number>(350000000);
  const [npoptkp, setNpoptkp] = useState<number>(80000000);

  // Permen ATR/BPN Nomor 13 Tahun 2026 simulator state
  const [pnbp13Nominal, setPnbp13Nominal] = useState<number>(() => {
    const parsed = parseInt(String(state.form.pnbpNominalTerutang || '').replace(/\D/g, ''), 10);
    return parsed > 0 ? parsed : 6_000_000;
  });
  const [pnbp13Bentuk, setPnbp13Bentuk] = useState<Pnbp13Bentuk>('pengangsuran');
  const [pnbp13Alasan, setPnbp13Alasan] = useState<Pnbp13Alasan>('likuiditas_13_2026');
  const [pnbp13Kategori, setPnbp13Kategori] = useState<Pnbp13Kategori>('perorangan_umkm');
  const [pnbp13IsPsn, setPnbp13IsPsn] = useState<boolean>(false);
  const [pnbp13DurasiBulan, setPnbp13DurasiBulan] = useState<number>(12);
  const [pnbp13Frekuensi, setPnbp13Frekuensi] = useState<Pnbp13Frekuensi>('bulanan');

  // TAK Benchmark inputs (SBM TA 2026 PMK 32/2025)
  const [takMode, setTakMode] = useState<TakCalcInput['mode']>('dalam_kota_le8');
  const [transMode, setTransMode] = useState<TakCalcInput['transMode']>('sbm');
  const [petugas, setPetugas] = useState<number>(2);
  const [hari, setHari] = useState<number>(1);
  const [malam, setMalam] = useState<number>(0);
  const [inapMode, setInapMode] = useState<TakCalcInput['inapMode']>('tidak');
  const loc = useMemo(() => resolveLocationLabels(state.form), [state.form]);
  const [hotelCap, setHotelCap] = useState<number>(loc.sbmHotelCap);
  const [rapatOrang, setRapatOrang] = useState<number>(0);
  const [diminta, setDiminta] = useState<number>(0);
  const [pakaiSimpul, setPakaiSimpul] = useState<boolean>(false);

  const isBitung = /bitung/i.test(state.form.kabKota || '');
  const targetCoord = useMemo<{ lat: number; lon: number; source: string } | null>(() => {
    if (state.sketch.mode === 'geo' && state.sketch.points.length >= 1) {
      const stats = computeSketchStats(state.sketch);
      if (stats.centroid) {
        return {
          lat: stats.centroid.lat,
          lon: stats.centroid.lon,
          source: 'Titik Tengah Poligon Tab Peta',
        };
      }
    }
    if (state.sketch.pinpoint) {
      return {
        lat: state.sketch.pinpoint.lat,
        lon: state.sketch.pinpoint.lon,
        source: 'Titik Pinpoint Tab Peta',
      };
    }
    if (isBitung && state.form.kec && BITUNG_KEC_CENTERS[state.form.kec]) {
      const [cLat, cLon] = BITUNG_KEC_CENTERS[state.form.kec];
      return {
        lat: cLat,
        lon: cLon,
        source: `Pusat Kec. ${state.form.kec}`,
      };
    }
    return null;
  }, [state.sketch, state.form.kec, isBitung]);

  const [originMode, setOriginMode] = useState<KantahOriginMode>(
    state.form.kabKota ? 'by_kabkota' : 'nearest'
  );
  const [resolvedOrigin, setResolvedOrigin] = useState<ResolvedKantahOrigin>(() =>
    getInstantKantahOrigin({
      mode: state.form.kabKota ? 'by_kabkota' : 'nearest',
      kabKota: state.form.kabKota || '',
      provinsi: state.form.provinsi || '',
      targetLat: targetCoord?.lat ?? null,
      targetLon: targetCoord?.lon ?? null,
      fallbackCenter: loc.center,
      fallbackName: loc.kabKota ? loc.kantahName : 'Kantor Pertanahan Setempat',
    })
  );
  const [isResolvingKantah, setIsResolvingKantah] = useState<boolean>(false);
  const [distanceNote, setDistanceNote] = useState<{
    km: number;
    lembeh: boolean;
    source: string;
    mapsUrl: string;
    originName: string;
    originLat: number;
    originLon: number;
    originSourceLabel: string;
  } | null>(null);

  useEffect(() => {
    setHotelCap(loc.sbmHotelCap);
  }, [loc.sbmHotelCap]);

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
        provinsi: state.form.provinsi,
        peruntukan,
        pphMode,
      }),
    [jenis, luas, hsbku, hsbkpa, keringananKey, npop, npoptkp, state.form.provinsi, peruntukan, pphMode]
  );

  const pnbp13Result = useMemo(
    () =>
      calculateKeringananPnbp13({
        nominal: pnbp13Nominal,
        bentuk: pnbp13Bentuk,
        alasan: pnbp13Alasan,
        kategori: pnbp13Kategori,
        isPsn: pnbp13IsPsn,
        durasiBulan: pnbp13DurasiBulan,
        frekuensi: pnbp13Frekuensi,
      }),
    [
      pnbp13Nominal,
      pnbp13Bentuk,
      pnbp13Alasan,
      pnbp13Kategori,
      pnbp13IsPsn,
      pnbp13DurasiBulan,
      pnbp13Frekuensi,
    ]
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
        uangHarianLuarKota: loc.sbmUangHarianLuarKota,
        rapatOrang,
        diminta,
        pakaiSimpul,
        npop,
        bebasJasaPpatSktm,
      }),
    [
      takMode,
      transMode,
      petugas,
      hari,
      malam,
      inapMode,
      hotelCap,
      loc.sbmUangHarianLuarKota,
      rapatOrang,
      diminta,
      pakaiSimpul,
      npop,
      bebasJasaPpatSktm,
    ]
  );

  useEffect(() => {
    onUpdateTakSnapshot(takResult.snapshot);
  }, [takResult.snapshot, onUpdateTakSnapshot]);

  // Transparent total cost breakdown & Permen 25/2016 savings (UX Movement §7.1 + §3.2)
  const pnbpSavings = Math.max(0, pnbpResult.pnbpBase - pnbpResult.pnbp);
  const pnbpSavingsPct =
    pnbpResult.pnbpBase > 0 ? Math.round((pnbpSavings / pnbpResult.pnbpBase) * 100) : 0;

  const totalResmi = pnbpResult.pnbp + pnbpResult.bphtb + pnbpResult.pph;
  const shareDenom = totalResmi > 0 ? totalResmi : 1;
  const pctPnbp = totalResmi > 0 ? (pnbpResult.pnbp / shareDenom) * 100 : 0;
  const pctBphtb = totalResmi > 0 ? (pnbpResult.bphtb / shareDenom) * 100 : 0;
  const pctPph = totalResmi > 0 ? (pnbpResult.pph / shareDenom) * 100 : 0;

  // Dynamic TAK Threshold Progress Bar (UX Movement §3.3)
  const takPlafon = takResult.snapshot.total;
  const takRatio = takPlafon > 0 ? (diminta / takPlafon) * 100 : 0;
  const takBarWidth = Math.min(100, Math.max(0, takRatio));
  const takBarMeta =
    diminta <= 0
      ? {
          color: 'bg-[var(--state-neutral)]',
          badge:
            'border-[var(--state-neutral-border)] bg-[var(--state-neutral-bg)] text-[var(--state-neutral)]',
          label: 'Belum diuji',
          Icon: Info,
        }
      : takRatio > 100
      ? takMode === 'medan_khusus'
        ? {
            color: 'bg-[var(--state-warning)]',
            badge:
              'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)]',
            label: 'Di atas plafon (Medan laut)',
            Icon: AlertTriangle,
          }
        : {
            color: 'bg-[var(--state-critical)]',
            badge:
              'border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] text-[var(--state-critical)]',
            label: 'Melebihi plafon SBM',
            Icon: ShieldAlert,
          }
      : takRatio >= 85
      ? {
          color: 'bg-[var(--state-warning)]',
          badge:
            'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)]',
          label: 'Mendekati plafon',
          Icon: AlertTriangle,
        }
      : {
          color: 'bg-[var(--state-healthy)]',
          badge:
            'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-[var(--state-healthy)]',
          label: 'Dalam plafon SBM',
          Icon: CheckCircle2,
        };
  const TakStatusIcon = takBarMeta.Icon;

  const buildDistanceSummary = useCallback(
    (origin: ResolvedKantahOrigin, target: { lat: number; lon: number; source: string }) => {
      const meters = haversineM(origin.lat, origin.lon, target.lat, target.lon);
      const km = meters / 1000;
      const isIsland =
        (isBitung && isPointInLembeh(target.lat, target.lon)) ||
        /pulau|kepulauan|lembeh/i.test(`${state.form.kabKota || ''} ${state.form.kec || ''}`);
      const recommendedMode: TakCalcInput['mode'] = isIsland
        ? 'medan_khusus'
        : km > 12
        ? 'dalam_kota_gt8'
        : 'dalam_kota_le8';
      const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat.toFixed(
        6
      )},${origin.lon.toFixed(6)}&destination=${target.lat.toFixed(6)},${target.lon.toFixed(6)}`;
      return {
        km,
        isIsland,
        recommendedMode,
        note: {
          km,
          lembeh: isIsland,
          source: target.source,
          mapsUrl,
          originName: origin.name,
          originLat: origin.lat,
          originLon: origin.lon,
          originSourceLabel: origin.sourceLabel,
        },
      };
    },
    [isBitung, state.form.kabKota, state.form.kec]
  );

  // Otomatis ambil titik Kantor Pertanahan (sesuai Kab/Kota atau terdekat dari bidang) & hitung jarak
  useEffect(() => {
    let cancelled = false;
    const kabKota = state.form.kabKota || '';
    const provinsi = state.form.provinsi || '';

    const instant = getInstantKantahOrigin({
      mode: originMode,
      kabKota,
      provinsi,
      targetLat: targetCoord?.lat ?? null,
      targetLon: targetCoord?.lon ?? null,
      fallbackCenter: loc.center,
      fallbackName: loc.kabKota ? loc.kantahName : 'Kantor Pertanahan Setempat',
    });
    setResolvedOrigin(instant);

    if (targetCoord) {
      const instantSummary = buildDistanceSummary(instant, targetCoord);
      setDistanceNote(instantSummary.note);
      setTakMode(instantSummary.recommendedMode);
    } else {
      setDistanceNote(null);
    }

    const needsLiveLookup =
      (originMode === 'nearest' && targetCoord !== null) ||
      (originMode === 'by_kabkota' && Boolean(kabKota) && instant.source !== 'directory_exact');

    if (!needsLiveLookup) {
      setIsResolvingKantah(false);
      return;
    }

    setIsResolvingKantah(true);
    const run = async () => {
      try {
        const liveOrigin =
          originMode === 'nearest' && targetCoord
            ? (await resolveNearestKantah(targetCoord.lat, targetCoord.lon)).origin
            : await resolveKantahByKabKota({
                kabKota,
                provinsi,
                fallbackCenter: loc.center,
                fallbackName: loc.kabKota ? loc.kantahName : 'Kantor Pertanahan Setempat',
              });
        if (cancelled) return;
        setResolvedOrigin(liveOrigin);
        if (targetCoord) {
          const summary = buildDistanceSummary(liveOrigin, targetCoord);
          setDistanceNote(summary.note);
          setTakMode(summary.recommendedMode);
        }
      } finally {
        if (!cancelled) setIsResolvingKantah(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    originMode,
    state.form.kabKota,
    state.form.provinsi,
    loc.center,
    loc.kabKota,
    loc.kantahName,
    targetCoord,
    buildDistanceSummary,
  ]);

  const handleCheckDistanceFromKantah = async () => {
    if (!targetCoord) {
      onNotify(
        'Tandai lokasi bidang di Tab Peta terlebih dahulu untuk mengukur jarak dari Kantor Pertanahan.',
        'warning'
      );
      return;
    }

    setIsResolvingKantah(true);
    try {
      const origin =
        originMode === 'nearest'
          ? (await resolveNearestKantah(targetCoord.lat, targetCoord.lon)).origin
          : await resolveKantahByKabKota({
              kabKota: state.form.kabKota || '',
              provinsi: state.form.provinsi || '',
              fallbackCenter: loc.center,
              fallbackName: loc.kabKota ? loc.kantahName : 'Kantor Pertanahan Setempat',
            });

      setResolvedOrigin(origin);
      const summary = buildDistanceSummary(origin, targetCoord);
      setTakMode(summary.recommendedMode);
      setDistanceNote(summary.note);

      if (summary.isIsland) {
        onNotify(
          `Terdeteksi wilayah kepulauan / medan khusus (${summary.km.toFixed(1)} km dari ${origin.name}). Mode diarahkan ke Medan Khusus / Laut.`,
          'warning'
        );
      } else if (summary.km > 12) {
        onNotify(
          `Jarak garis lurus ${summary.km.toFixed(1)} km dari ${origin.name}. Mode disesuaikan ke Dalam Kota > 8 Jam.`,
          'info'
        );
      } else {
        onNotify(
          `Jarak garis lurus ${summary.km.toFixed(1)} km dari ${origin.name}. Mode Dalam Kota <= 8 Jam.`,
          'success'
        );
      }
    } finally {
      setIsResolvingKantah(false);
    }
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
    success:
      'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-emerald-950',
    warning:
      'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-amber-950',
    danger:
      'border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] text-red-950',
  }[takResult.statusLevel];

  const formLuasM2 = parseLuasToM2(state.form.luas);

  return (
    <div className="workspace-scroll h-[calc(100dvh-112px)] overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Page Heading */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Simulasi PNBP, Pajak (BPHTB &amp; PPh), TAK &amp; Jasa PPAT
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 hc-muted">
              Acuan PP 128/2015, Permen ATR/BPN 25/2016, PP 34/2016, PMK 32/2025 (SBM TA 2026 Indonesia), dan Permen ATR/BPN 33/2021.
            </p>
          </div>
          {formLuasM2 > 0 && (
            <button
              type="button"
              onClick={() => {
                setLuas(formLuasM2);
                onNotify('Luas tanah disinkronkan dari Formulir.', 'info');
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[var(--action-primary)] hover:bg-slate-50 hc-card"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Ambil Luas Formulir ({formLuasM2.toLocaleString('id-ID')} m²)</span>
            </button>
          )}
        </div>

        {/* SECTION 1: PNBP & PAJAK */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Input Panel (3-zone card) */}
          <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7 hc-card">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 hc-surface">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
                1. Simulasi PNBP Resmi &amp; Keringanan (Permen 25/2016)
              </h2>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Jenis Layanan PNBP
                </label>
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as PnbpJenisKey)}
                  className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[var(--action-primary)]"
                >
                  {PNBP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Luas Bidang Tanah (m²)
                </label>
                <input
                  type="number"
                  min={1}
                  value={luas}
                  onChange={(e) => setLuas(Math.max(1, Number(e.target.value) || 1))}
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  HSBKu / HSBKpa Setempat (Rp)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={hsbku}
                    onChange={(e) => setHsbku(Number(e.target.value) || 80000)}
                    title="HSBKu (Pengukuran)"
                    aria-label="HSBKu Pengukuran"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-[var(--action-primary)]"
                  />
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={hsbkpa}
                    onChange={(e) => setHsbkpa(Number(e.target.value) || 67000)}
                    title="HSBKpa (Panitia A)"
                    aria-label="HSBKpa Panitia A"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-[var(--action-primary)]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Kategori Keringanan / Tarif Rp0 (Permen ATR/BPN 25/2016)
                </label>
                <select
                  value={keringananKey}
                  onChange={(e) => setKeringananKey(e.target.value)}
                  className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--action-primary)]"
                >
                  {Object.entries(PNBP_PERMEN25_RULES).map(([k, rule]) => (
                    <option key={k} value={k}>
                      {rule.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-600 hc-muted">
                  Batas: <strong>{pnbpResult.rule.batas}</strong>. Syarat: {pnbpResult.rule.syarat}
                </p>
              </div>

              {(keringananKey === 'tidak_mampu' || keringananKey === 'veteran_pensiunan') && (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Peruntukan / Lokasi Lahan Keringanan ({loc.isPulauJawa ? 'Pulau Jawa' : 'Luar Pulau Jawa'}{loc.provinsi ? ` — ${loc.provinsi}` : ''})
                  </label>
                  <select
                    value={peruntukan}
                    onChange={(e) => setPeruntukan(e.target.value as PnbpPeruntukanKey)}
                    className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--action-primary)]"
                  >
                    <option value="rumah_tinggal">
                      Rumah Tinggal / Perkotaan (Maks. {keringananKey === 'tidak_mampu' ? (loc.isPulauJawa ? '200 m²' : '600 m²') : '600 m²'})
                    </option>
                    {keringananKey === 'tidak_mampu' && (
                      <>
                        <option value="pertanian">
                          Pertanian (Maks. {loc.isPulauJawa ? '1 Ha / 10.000 m²' : '2 Ha / 20.000 m²'})
                        </option>
                        <option value="perkebunan">
                          Perkebunan (Maks. {loc.isPulauJawa ? '2 Ha / 20.000 m²' : '4 Ha / 40.000 m²'})
                        </option>
                      </>
                    )}
                    {keringananKey === 'veteran_pensiunan' && (
                      <option value="pedesaan">Pedesaan (Maks. 2.000 m² — Pasal 4 huruf d)</option>
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nilai Transaksi / NPOP / ZNT (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000000}
                  value={npop}
                  onChange={(e) => setNpop(Math.max(0, Number(e.target.value) || 0))}
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  NPOPTKP {loc.kabKota || 'Kab./Kota'} (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000000}
                  value={npoptkp}
                  onChange={(e) => setNpoptkp(Math.max(0, Number(e.target.value) || 0))}
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Skema Tarif PPh Final Pengalihan Hak (PP 34/2016)
                </label>
                <select
                  value={pphMode}
                  onChange={(e) => setPphMode(e.target.value as PphTarifMode)}
                  className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--action-primary)]"
                >
                  <option value="normal_25">2,5% — Pengalihan Hak Umum (PP 34/2016 Pasal 2 ayat 1 huruf a)</option>
                  <option value="rumah_sederhana_1">1,0% — Rumah Sederhana &amp; Rusun Sederhana oleh Pengembang (Pasal 2 ayat 1 huruf b)</option>
                  <option value="pengadaan_0">0,0% — Pengadaan Tanah bagi Pembangunan untuk Kepentingan Umum (Pasal 2 ayat 1 huruf c)</option>
                  <option value="skb_bebas">Rp0 — Dikecualikan / SKB (Waris, Hibah Keluarga Sedarah/Keagamaan/Sosial — Pasal 6)</option>
                </select>
              </div>

              {pnbpResult.scopeMismatch && (
                <div className="flex items-start gap-2 rounded-md border border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] p-3 text-xs text-amber-950 sm:col-span-2 hc-alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--state-warning)]" aria-hidden="true" />
                  <div>
                    {keringananKey === 'instansi_pasal8'
                      ? 'Kategori Pasal 8 Permen 25/2016 hanya membebaskan layanan Pemeliharaan Data Pendaftaran Tanah, Informasi Pertanahan, & P3MB/Prk.5. Untuk layanan pengukuran/pendaftaran pertama kali, gunakan kategori Instansi Non-Profit (Pasal 3) atau tarif normal.'
                      : 'Kategori keringanan ini khusus Pengukuran, Pemeriksaan Tanah, & Pendaftaran Tanah Pertama Kali termasuk Perpanjangan Hak (Pasal 2 & 6 Permen 25/2016 jo. Pasal 15(a) PP 128/2015). Untuk jenis layanan yang dipilih, simulasi memakai tarif normal 100%.'}
                  </div>
                </div>
              )}

              {pnbpResult.overLimit && (
                <div className="flex items-start gap-2 rounded-md border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] p-3 text-xs text-red-950 sm:col-span-2 hc-alert">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--state-critical)]" aria-hidden="true" />
                  <div>
                    Luas bidang ({luas.toLocaleString('id-ID')} m²) melebihi batas maksimum kategori ini di{' '}
                    {loc.isPulauJawa ? 'Pulau Jawa' : 'Luar Pulau Jawa'} ({pnbpResult.effectiveMaxM2?.toLocaleString('id-ID')} m²). Kelebihan luas dikenai tarif normal.
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3 hc-surface">
              <p className="max-w-md text-xs text-slate-600 hc-muted">
                {PNBP_PASAL10_NOTE}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (pnbpResult.pnbp > 0) setPnbp13Nominal(Math.round(pnbpResult.pnbp));
                    document.getElementById('simulasi-pnbp13')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-emerald-700 bg-emerald-50 px-3.5 text-sm font-bold text-emerald-900 hover:bg-emerald-100 hc-card"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>Cicil / Tunda (s75)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPnbpService(keringananKey)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Surat PNBP (s68)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Transparent Pricing & Visual Proportion Panel (UX Movement §3.1, §3.2, §7.1) */}
          <div className="space-y-3 lg:col-span-5">
            {/* Total Estimasi Hero KPI + Stacked Proportion Bar */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  Total Estimasi Kewajiban Resmi (PNBP + Pajak)
                </div>
                <div className="font-mono-num mt-1 text-2xl font-extrabold text-[var(--action-primary)] sm:text-3xl">
                  {formatRp(totalResmi)}
                </div>
                <p className="mt-1 text-xs text-slate-600 hc-muted">
                  Tidak termasuk jasa PPAT opsional dan biaya lapangan TAK (bukan PNBP).
                </p>
              </div>

              <div className="space-y-2.5 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Komposisi Biaya Resmi</span>
                  <span className="font-mono-num text-slate-600">100%</span>
                </div>
                {/* Horizontal Stacked Proportion Bar */}
                <div
                  className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200"
                  role="img"
                  aria-label={`Proporsi biaya: PNBP ${pctPnbp.toFixed(0)}%, BPHTB ${pctBphtb.toFixed(0)}%, PPh ${pctPph.toFixed(0)}%`}
                >
                  {pctPnbp > 0 && (
                    <div
                      className="h-full bg-[var(--action-primary)]"
                      style={{ width: `${pctPnbp}%` }}
                      title={`PNBP: ${pctPnbp.toFixed(1)}%`}
                    />
                  )}
                  {pctBphtb > 0 && (
                    <div
                      className="h-full bg-[#b5851d]"
                      style={{ width: `${pctBphtb}%` }}
                      title={`BPHTB: ${pctBphtb.toFixed(1)}%`}
                    />
                  )}
                  {pctPph > 0 && (
                    <div
                      className="h-full bg-slate-500"
                      style={{ width: `${pctPph}%` }}
                      title={`PPh Final: ${pctPph.toFixed(1)}%`}
                    />
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[var(--action-primary)]" />
                      <span>PNBP</span>
                    </span>
                    <div className="font-mono-num mt-0.5 text-slate-600">
                      {pctPnbp.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#b5851d]" />
                      <span>BPHTB</span>
                    </span>
                    <div className="font-mono-num mt-0.5 text-slate-600">
                      {pctBphtb.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-slate-500" />
                      <span>PPh</span>
                    </span>
                    <div className="font-mono-num mt-0.5 text-slate-600">
                      {pctPph.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* PNBP Detail KPI Card with Explicit Savings */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  PNBP Resmi ATR/BPN
                </span>
                {pnbpSavings > 0 && (
                  <span className="font-mono-num inline-flex items-center gap-1 rounded border border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--state-healthy)] hc-card">
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      Hemat {formatRp(pnbpSavings)} ({pnbpSavingsPct}%)
                    </span>
                  </span>
                )}
              </div>
              <div className="font-mono-num mt-1 text-xl font-extrabold text-[var(--action-primary)]">
                {formatRp(pnbpResult.pnbp)}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
                {pnbpResult.displayNote}
              </p>
            </div>

            {/* Tax Pair KPI Cards (explicit payer & empty state) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  BPHTB (5%)
                </div>
                <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                  {npop > 0 ? formatRp(pnbpResult.bphtb) : '-'}
                </div>
                <p className="mt-1 text-xs text-slate-600 hc-muted">
                  {npop > 0
                    ? `Ditanggung penerima hak. Setor ke ${loc.pemdaName}. Waris/hibah wasiat keluarga: NPOPTKP minimal Rp300 juta, ubah isian NPOPTKP sesuai Perda.`
                    : 'Isi nilai NPOP untuk menghitung.'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  PPh Final
                </div>
                <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                  {npop > 0 ? formatRp(pnbpResult.pph) : '-'}
                </div>
                <p className="mt-1 text-xs text-slate-600 hc-muted">
                  {npop > 0
                    ? `${pnbpResult.pphRateLabel} · Warisan dikecualikan dari PPh (urus SKB).`
                    : 'Isi nilai NPOP untuk menghitung.'}
                </p>
              </div>
            </div>

            {/* PPAT Fee Cap Card */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                <Scale className="h-4 w-4 text-[#b5851d]" aria-hidden="true" />
                <span>Plafon Maks. Jasa PPAT (Permen 33/2021)</span>
              </div>
              <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                {bebasJasaPpatSktm ? formatRp(0) : npop > 0 ? formatRp(takResult.ppatCap) : '-'}
              </div>
              <p className="mt-1 text-xs text-slate-600 hc-muted">
                {bebasJasaPpatSktm || npop > 0
                  ? takResult.ppatNote
                  : 'Isi nilai transaksi / NPOP untuk melihat plafon PPAT.'}
              </p>
              <label className="mt-2.5 flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 hc-card">
                <input
                  type="checkbox"
                  checked={bebasJasaPpatSktm}
                  onChange={(e) => setBebasJasaPpatSktm(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded accent-[var(--action-primary)]"
                />
                <span>Pemohon Tidak Mampu / SKTM — Wajib Bebas Biaya Jasa PPAT Rp0 (Pasal 2 Permen 33/2021)</span>
              </label>
            </div>
          </div>
        </div>

        {/* SECTION 1B: SIMULASI CICILAN & PENUNDAAN PNBP TERUTANG (PERMEN ATR/BPN 13/2026) */}
        <div
          id="simulasi-pnbp13"
          className="scroll-mt-20 overflow-hidden rounded-lg border-2 border-emerald-300 bg-white shadow-sm hc-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-[var(--state-healthy-bg)] px-5 py-3.5 hc-alert">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--state-healthy)]" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--state-healthy)]">
                  1B. Simulasi Cicilan, Penundaan &amp; Keringanan PNBP Terutang (BARU)
                </h2>
                <span className="font-mono-num rounded bg-[var(--action-primary)] px-2 py-0.5 text-[11px] font-bold text-[#f3d17c]">
                  Permen 13/2026 · s75
                </span>
              </div>
              <p className="mt-0.5 text-xs text-emerald-950/85">
                Khusus jika <strong>SPS / SK Kurang Bayar sudah terbit</strong> dan terasa berat dibayar sekaligus. Layanan tanah tetap diproses setelah disetujui (Pasal 23).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const rounded = Math.round(pnbpResult.pnbp);
                if (rounded > 0) {
                  setPnbp13Nominal(rounded);
                  onNotify(`Nominal PNBP ${formatRp(rounded)} disalin dari Bagian 1.`, 'info');
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-emerald-700 bg-white px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 hc-card"
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Pakai Nominal Bagian 1 ({formatRp(pnbpResult.pnbp)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
            <div className="space-y-3.5 lg:col-span-7">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sim13-nominal" className="mb-1 block text-xs font-bold text-slate-800">
                    Nominal PNBP Terutang / SPS (Rp)
                  </label>
                  <input
                    id="sim13-nominal"
                    type="number"
                    min={0}
                    step={50000}
                    value={pnbp13Nominal}
                    onChange={(e) => setPnbp13Nominal(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm font-semibold focus:border-[var(--action-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="sim13-kategori" className="mb-1 block text-xs font-bold text-slate-800">
                    Status Pemohon (Wajib Bayar)
                  </label>
                  <select
                    id="sim13-kategori"
                    value={pnbp13Kategori}
                    onChange={(e) => setPnbp13Kategori(e.target.value as Pnbp13Kategori)}
                    className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium focus:border-[var(--action-primary)]"
                  >
                    <option value="perorangan_umkm">Perorangan / UMKM (Ringan)</option>
                    <option value="badan_usaha">Badan Usaha (PT / CV)</option>
                    <option value="bumn_bumd">BUMN / BUMD / Penugasan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sim13-alasan" className="mb-1 block text-xs font-bold text-slate-800">
                    Alasan Pengajuan (Pasal 2 ayat (2))
                  </label>
                  <select
                    id="sim13-alasan"
                    value={pnbp13Alasan}
                    onChange={(e) => setPnbp13Alasan(e.target.value as Pnbp13Alasan)}
                    className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium focus:border-[var(--action-primary)]"
                  >
                    <option value="likuiditas_13_2026">Kesulitan Likuiditas (Ps. 4)</option>
                    <option value="kahar_13_2026">Bencana / Terpencil / Kahar (Ps. 3)</option>
                    <option value="kebijakan_13_2026">Kebijakan Pemerintah / PSN (Ps. 5)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sim13-bentuk" className="mb-1 block text-xs font-bold text-slate-800">
                    Bentuk Keringanan
                  </label>
                  <select
                    id="sim13-bentuk"
                    value={pnbp13Bentuk}
                    onChange={(e) => {
                      const next = e.target.value as Pnbp13Bentuk;
                      setPnbp13Bentuk(next);
                      if (next === 'penundaan' && !pnbp13IsPsn && pnbp13DurasiBulan > 24) {
                        setPnbp13DurasiBulan(24);
                      }
                    }}
                    className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium focus:border-[var(--action-primary)]"
                  >
                    <option value="pengangsuran">Cicilan (s.d. 5 Thn / PSN 18 Thn)</option>
                    <option value="penundaan">Tunda Bayar (s.d. 24 Bln)</option>
                    <option value="pengurangan">Pengurangan (Izin Menkeu)</option>
                    <option value="pembebasan">Pembebasan (Izin Menkeu)</option>
                  </select>
                </div>
                {(pnbp13Bentuk === 'pengangsuran' || pnbp13Bentuk === 'penundaan') && (
                  <>
                    <div>
                      <label htmlFor="sim13-durasi" className="mb-1 block text-xs font-bold text-slate-800">
                        Usulan Jangka Waktu (Bulan) · Maks. {pnbp13Result.maxBulan} bln
                      </label>
                      <input
                        id="sim13-durasi"
                        type="number"
                        min={1}
                        max={pnbp13Result.maxBulan}
                        value={pnbp13DurasiBulan}
                        onChange={(e) => setPnbp13DurasiBulan(Math.max(1, Number(e.target.value) || 1))}
                        className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm font-semibold focus:border-[var(--action-primary)]"
                      />
                      {pnbp13Result.isClamped && (
                        <p className="mt-1 text-[11px] font-semibold text-amber-800">
                          Otomatis disesuaikan ke batas maksimum hukum {pnbp13Result.maxBulan} bulan.
                        </p>
                      )}
                    </div>
                    {pnbp13Bentuk === 'pengangsuran' && (
                      <div>
                        <label htmlFor="sim13-frek" className="mb-1 block text-xs font-bold text-slate-800">
                          Frekuensi Pembayaran (Min. 1×/Tahun)
                        </label>
                        <select
                          id="sim13-frek"
                          value={pnbp13Frekuensi}
                          onChange={(e) => setPnbp13Frekuensi(e.target.value as Pnbp13Frekuensi)}
                          className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium focus:border-[var(--action-primary)]"
                        >
                          <option value="bulanan">Setiap Bulan (Bulanan)</option>
                          <option value="triwulanan">Setiap 3 Bulan (Triwulanan)</option>
                          <option value="semesteran">Setiap 6 Bulan (Semesteran)</option>
                          <option value="tahunan">Setiap Tahun (Tahunan)</option>
                        </select>
                      </div>
                    )}
                  </>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-800 hc-card">
                <input
                  type="checkbox"
                  checked={pnbp13IsPsn}
                  onChange={(e) => setPnbp13IsPsn(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded accent-[var(--action-primary)]"
                />
                <span>Pelaksana Proyek Strategis Nasional (PSN) / Program Nasional — batas khusus s.d. 18 tahun (Pasal 5 ayat (1) huruf b &amp; Pasal 18)</span>
              </label>

              {pnbp13Result.exemptAuditLapkeu && (
                <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 text-xs text-emerald-950 hc-alert">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--state-healthy)]" aria-hidden="true" />
                  <span>
                    <strong>Kemudahan Warga &amp; UMKM (Lampiran I Huruf e):</strong> Anda <strong>tidak wajib</strong> melampirkan Laporan Keuangan teraudit maupun RKAP — cukup tulis <em>Penjelasan Kemampuan Keuangan</em> sederhana.
                  </span>
                </div>
              )}

              {pnbp13Result.schedule.length > 0 && (
                <details className="rounded-md border border-slate-200 bg-slate-50/60 hc-card">
                  <summary className="cursor-pointer px-3 py-2.5 text-xs font-bold text-[var(--action-primary)] hover:bg-slate-100">
                    Lihat Pratinjau Jadwal Pembayaran ({pnbp13Result.schedule.length} baris)
                  </summary>
                  <div className="max-h-60 overflow-auto border-t border-slate-200 bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-slate-100 text-slate-700">
                        <tr>
                          <th className="px-2.5 py-1.5">Periode</th>
                          <th className="px-2.5 py-1.5 text-right">Nominal</th>
                          <th className="px-2.5 py-1.5 text-right">Sisa Pokok</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pnbp13Result.schedule.map((row) => (
                          <tr key={row.periode}>
                            <td className="px-2.5 py-1.5 text-slate-800">{row.label}</td>
                            <td className="font-mono-num px-2.5 py-1.5 text-right font-semibold text-slate-900">
                              {formatRp(row.nominal)}
                            </td>
                            <td className="font-mono-num px-2.5 py-1.5 text-right text-slate-600">
                              {formatRp(row.sisaPokok)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 lg:col-span-5">
              <div className="space-y-3">
                <div className="rounded-lg border border-emerald-200 bg-[var(--state-healthy-bg)] p-4 hc-alert">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--state-healthy)]">
                    {pnbp13Bentuk === 'penundaan'
                      ? 'Uang Komitmen Wajib per Tahun (Pengurang Pokok)'
                      : pnbp13Bentuk === 'pengangsuran'
                      ? `Estimasi Cicilan (${pnbp13Frekuensi})`
                      : 'Status Kewenangan Pengurangan / Pembebasan'}
                  </div>
                  <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900">
                    {pnbp13Bentuk === 'penundaan'
                      ? `${formatRp(pnbp13Result.uangKomitmenTahunan)} / thn`
                      : pnbp13Bentuk === 'pengangsuran'
                      ? formatRp(pnbp13Result.nominalPerPeriode)
                      : 'Wajib Izin Menkeu'}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                    {pnbp13Bentuk === 'penundaan' && (
                      <>
                        Total uang komitmen ({pnbp13Result.jumlahCicilan} thn):{' '}
                        <strong className="font-mono-num">{formatRp(pnbp13Result.totalUangKomitmen)}</strong>{' '}
                        &rarr; sisa pelunasan akhir:{' '}
                        <strong className="font-mono-num">{formatRp(pnbp13Result.sisaSetelahKomitmen)}</strong>.
                      </>
                    )}
                    {pnbp13Bentuk === 'pengangsuran' && (
                      <>
                        Sebanyak <strong className="font-mono-num">{pnbp13Result.jumlahCicilan}×</strong> pembayaran dalam{' '}
                        <strong className="font-mono-num">{pnbp13Result.effectiveBulan} bulan</strong> (total{' '}
                        <strong className="font-mono-num">{formatRp(pnbp13Result.nominal)}</strong>).
                      </>
                    )}
                    {pnbp13Result.needsMenkeuApproval && pnbp13Result.statusNote}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 hc-surface">
                  <div className="font-bold text-slate-900">Kewenangan &amp; SLA 7-7-7 Hari Kerja:</div>
                  <p className="mt-1">{pnbp13Result.kewenanganLabel}</p>
                  <p className="mt-1 text-slate-600 hc-muted">
                    Uji kelengkapan maks. <strong>7 HK</strong> &middot; Perbaikan berkas maks. <strong>7 HK</strong> sejak diterima &middot; Lewat tenggat ditolak maks. <strong>7 HK</strong> (Pasal 11).
                  </p>
                </div>
              </div>

              {onOpenPnbp13 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPnbp13({
                      nominal: pnbp13Nominal,
                      bentuk: pnbp13Bentuk,
                      alasan: pnbp13Alasan,
                      kategori: pnbp13Kategori,
                      isPsn: pnbp13IsPsn,
                      durasiBulan: pnbp13Result.effectiveBulan || pnbp13DurasiBulan,
                      frekuensi: pnbp13Frekuensi,
                      layananTerkait: PNBP_OPTIONS.find((o) => o.value === jenis)?.label,
                    })
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--action-primary-hover)] hc-active"
                >
                  <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Isi &amp; Cetak Paket Permohonan (s75)</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 2: TAK BENCHMARK (SBM TA 2026 PMK 32/2025) */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          {/* Header Zone */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 hc-surface">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
                2. Uji Kewajaran TAK (Bukan PNBP, Pasal 21 PP 128/2015)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 hc-muted">
                Acuan SBM TA 2026 {loc.provinsi ? `Provinsi ${loc.provinsi}` : 'Nasional'} (PMK 32/2025 · UH Luar Kota {formatRp(loc.sbmUangHarianLuarKota)}/OH). Titik asal otomatis dari Kantor Pertanahan pilihan atau terdekat.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckDistanceFromKantah}
              disabled={isResolvingKantah}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--action-primary)] bg-white px-3.5 text-sm font-semibold text-[var(--action-primary)] hover:bg-slate-100 disabled:opacity-60 hc-card"
            >
              {isResolvingKantah ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Navigation className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isResolvingKantah ? 'Mencari Titik Kantah...' : 'Hitung Ulang Jarak & Mode TAK'}</span>
            </button>
          </div>

          <div className="space-y-4 p-5">
            {/* Automatic Kantah Origin Selector & Live Coordinate Info */}
            <div className="rounded-md border border-slate-200 bg-slate-50/90 p-3.5 hc-card">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Building2 className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>Titik Asal Kantor Pertanahan (Otomatis)</span>
                </div>
                <div
                  className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-xs font-semibold hc-card"
                  role="group"
                  aria-label="Pilih sumber titik asal Kantor Pertanahan"
                >
                  <button
                    type="button"
                    onClick={() => setOriginMode('by_kabkota')}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors ${
                      originMode === 'by_kabkota'
                        ? 'bg-[var(--action-primary)] text-white hc-active'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sesuai Kab/Kota</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginMode('nearest')}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors ${
                      originMode === 'nearest'
                        ? 'bg-[var(--action-primary)] text-white hc-active'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kantah Terdekat</span>
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-xs text-slate-700">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{resolvedOrigin.name}</span>
                    <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hc-card">
                      {resolvedOrigin.sourceLabel}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-600 hc-muted">
                    Koordinat asal: {resolvedOrigin.lat.toFixed(5)}, {resolvedOrigin.lon.toFixed(5)}
                    {originMode === 'nearest' && !targetCoord
                      ? ' · Tandai titik bidang di Tab Peta agar Kantah terdekat terdeteksi otomatis.'
                      : ''}
                  </div>
                </div>
                {!targetCoord && (
                  <span className="text-[11px] font-medium text-amber-800">
                    Belum ada titik bidang di Tab Peta
                  </span>
                )}
              </div>
            </div>

            {distanceNote && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs hc-alert">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>
                    Dari <strong>{distanceNote.originName}</strong> ke{' '}
                    <strong>{distanceNote.source}</strong> · Jarak garis lurus:{' '}
                    <strong className="font-mono-num">{distanceNote.km.toFixed(2)} km</strong>
                    {distanceNote.lembeh ? ' (Terdeteksi Wilayah Kepulauan / Medan Laut)' : ''}
                  </span>
                </div>
                <a
                  href={distanceNote.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--action-primary)] underline"
                >
                  <span>Rute Google Maps</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}

            <div className="mb-3.5 flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50/80 p-3 text-xs text-sky-950 hc-alert">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
              <span>
                Acuan SBM TA 2026 menyesuaikan otomatis dengan provinsi pilihan formulir:{' '}
                <strong>{loc.provinsi ? `Provinsi ${loc.provinsi}` : 'Default Nasional'}</strong> (Uang Harian Luar Kota{' '}
                <strong>{formatRp(loc.sbmUangHarianLuarKota)}/OH</strong>, Plafon Penginapan{' '}
                <strong>{formatRp(loc.sbmHotelCap)}/malam</strong> sesuai PMK 32/2025).
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* TAK Form Controls */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Mode Jarak / Lokasi Lapangan
                  </label>
                  <select
                    value={takMode}
                    onChange={(e) => setTakMode(e.target.value as TakCalcInput['mode'])}
                    className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[var(--action-primary)]"
                  >
                    <option value="dalam_kota_le8">Dalam Kota s.d. 8 Jam (Transpor Rp170rb/OH)</option>
                    <option value="dalam_kota_gt8">Dalam Kota &gt; 8 Jam (UH Rp150rb + Transpor)</option>
                    <option value="luar_kota_mdo_btg">
                      Luar Kota / Perjalanan Dinas Kanwil (UH {formatRp(loc.sbmUangHarianLuarKota)}/OH)
                    </option>
                    <option value="medan_khusus">Medan Khusus / Kepulauan / Moda Laut</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Skema Transportasi
                  </label>
                  <select
                    value={transMode}
                    onChange={(e) => setTransMode(e.target.value as TakCalcInput['transMode'])}
                    className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[var(--action-primary)]"
                  >
                    <option value="sbm">Acuan Transpor SBM (Rp170.000/OH)</option>
                    <option value="disediakan">Kendaraan Disediakan Pemohon (Rp0)</option>
                    <option value="sewa_r4">Sewa Kendaraan Roda 4 (Rp1.195.000/hari, editable acuan)</option>
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-800">Petugas</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={petugas}
                      onChange={(e) => setPetugas(Math.max(1, Number(e.target.value) || 1))}
                      className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-800">Hari</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={hari}
                      onChange={(e) => setHari(Math.max(1, Number(e.target.value) || 1))}
                      className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-800">Malam</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={malam}
                      onChange={(e) => setMalam(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Penginapan &amp; Plafon Hotel {loc.provinsi || 'Provinsi'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={inapMode}
                      onChange={(e) => setInapMode(e.target.value as TakCalcInput['inapMode'])}
                      className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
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
                      aria-label={`Plafon Hotel ${loc.provinsi || 'Provinsi'} per malam`}
                      className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Konsumsi Rapat Panitia (Orang)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={rapatOrang}
                    onChange={(e) => setRapatOrang(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Nominal TAK Diminta / Disepakati (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={diminta}
                    onChange={(e) => setDiminta(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Isi untuk menguji kewajaran"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm"
                  />
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 sm:col-span-2 hc-card">
                  <input
                    type="checkbox"
                    checked={pakaiSimpul}
                    onChange={(e) => setPakaiSimpul(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[var(--action-primary)]"
                  />
                  <span>
                    Tambahkan Transpor dari/ke Pelabuhan atau Terminal Simpul {loc.provinsi || 'Setempat'} (Rp134.000 x 2 PP/petugas)
                  </span>
                </label>
              </div>

              {/* TAK Result Card with Dynamic Threshold Bar */}
              <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70 lg:col-span-5 hc-card">
                <div className="flex-1 space-y-3 p-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                      Plafon Acuan SBM TA 2026
                    </div>
                    <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900">
                      {formatRp(takPlafon)}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
                      {takResult.breakdownText}
                    </p>
                  </div>

                  {/* Dynamic Threshold Progress Bar (Diminta vs Plafon SBM) */}
                  <div className="rounded-md border border-slate-200 bg-white p-3 hc-card">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">
                        Diminta vs Plafon SBM
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold hc-card ${takBarMeta.badge}`}
                      >
                        <TakStatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{takBarMeta.label}</span>
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                      role="progressbar"
                      aria-valuenow={Math.round(Math.min(100, takRatio))}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Rasio nominal TAK diminta terhadap plafon SBM"
                    >
                      <div
                        className={`h-full transition-all duration-200 ${takBarMeta.color}`}
                        style={{ width: `${takBarWidth}%` }}
                      />
                    </div>
                    <div className="font-mono-num mt-1.5 flex items-center justify-between text-[11px] text-slate-600">
                      <span>{diminta > 0 ? formatRp(diminta) : 'Rp 0'}</span>
                      <span>
                        {diminta > 0 ? `${takRatio.toFixed(0)}% dari plafon` : 'Isi nominal diminta'}
                      </span>
                    </div>
                  </div>

                  <div className={`rounded-md border p-3 text-xs hc-alert ${statusTone}`}>
                    <div className="flex items-center gap-1.5 font-bold">
                      <TakStatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{takResult.statusTitle.replace(/—/g, ':')}</span>
                    </div>
                    <p className="mt-1 leading-relaxed">{takResult.statusText}</p>
                  </div>
                </div>

                {/* Footer Zone */}
                <div className="flex flex-wrap gap-2 border-t border-slate-200 bg-white px-4 py-3 hc-surface">
                  <button
                    type="button"
                    onClick={() => onCreateTakDocument(takResult.snapshot)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                  >
                    <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Buat Daftar Riil ([TAK-1])</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyTakSummary}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                  >
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Salin</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
