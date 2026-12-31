import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileCheck2,
  Info,
  MapPin,
  PanelLeftOpen,
  PanelRightOpen,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type { AppState, FormDataState, ResolvedServiceConfig } from '../types';
import { BITUNG_WILAYAH } from '../data/bitungWilayah';
import { findProvince, INDONESIA_PROVINCES } from '../data/indonesiaWilayah';
import { resolveLocationLabels } from '../logic/locationHelper';
import { COMPANION_CATALOG } from '../data/companionCatalog';
import {
  isMapEnabledService,
  MAP_SERVICE_PROFILES,
  SERVICE_SCHEMES,
  TAK_FIELD_SERVICES,
} from '../data/services';
import {
  parseLuasToM2,
  validateWnaHunian,
} from '../logic/serviceResolver';
import { computeSketchStats } from '../logic/geometry';

interface SmartFormPaneProps {
  state: AppState;
  resolved: ResolvedServiceConfig;
  companions: string[];
  onFormChange: <K extends keyof FormDataState>(field: K, value: FormDataState[K]) => void;
  onToggleDyn: (key: string) => void;
  onSelectScheme: (serviceId: string, schemeId: string) => void;
  onToggleManualCheck: (reqKey: string) => void;
  onOpenCompanion: (key: string) => void;
  onOpenMap: () => void;
  onOpenTakCalc: () => void;
  showServiceSidebar?: boolean;
  onOpenServiceSidebar?: () => void;
  showPreviewPane?: boolean;
  onTogglePreviewPane?: () => void;
  section?: 'data' | 'syarat' | 'all';
  onBackStep?: () => void;
  onNextStep?: () => void;
  backStepLabel?: string;
  nextStepLabel?: string;
}

const ALERT_STYLES: Record<'info' | 'warning' | 'danger' | 'success', string> = {
  info: 'border-sky-200 bg-sky-50/70 text-sky-950',
  warning: 'border-amber-300 bg-amber-50/75 text-amber-950',
  danger: 'border-red-300 bg-red-50/80 text-red-950',
  success: 'border-emerald-300 bg-emerald-50/75 text-emerald-950',
};

const ALERT_ICONS: Record<'info' | 'warning' | 'danger' | 'success', React.ComponentType<{ className?: string }>> = {
  info: Info,
  warning: AlertTriangle,
  danger: ShieldAlert,
  success: CheckCircle2,
};

export const SmartFormPane: React.FC<SmartFormPaneProps> = ({
  state,
  resolved,
  companions,
  onFormChange,
  onToggleDyn,
  onSelectScheme,
  onToggleManualCheck,
  onOpenCompanion,
  onOpenMap,
  onOpenTakCalc,
  showServiceSidebar = true,
  onOpenServiceSidebar,
  showPreviewPane = true,
  onTogglePreviewPane,
  section = 'all',
  onBackStep,
  onNextStep,
  backStepLabel = 'Kembali',
  nextStepLabel = 'Lanjut',
}) => {
  const showData = section === 'all' || section === 'data';
  const showSyarat = section === 'all' || section === 'syarat';
  const stepNumber = section === 'data' ? 2 : section === 'syarat' ? 3 : null;
  const stepTitle =
    section === 'data'
      ? 'Isi Data Pemohon & Bidang'
      : section === 'syarat'
      ? 'Cek Syarat & Kondisi Khusus'
      : resolved.service.name;
  const stepSubtitle =
    section === 'data'
      ? 'Lengkapi identitas, lokasi tanah, luas, dan batas bidang.'
      : section === 'syarat'
      ? 'Centang kondisi yang berlaku dan periksa daftar syarat loket.'
      : '';
  const [showAdvancedParty, setShowAdvancedParty] = useState(false);
  const [showContextualFields, setShowContextualFields] = useState(true);
  const [expandedAlerts, setExpandedAlerts] = useState<Record<number, boolean>>({});
  const [wnaBidangCount, setWnaBidangCount] = useState(1);

  const f = state.form;
  const srv = resolved.service;
  const schemeDef = SERVICE_SCHEMES[srv.id];
  const mapEnabled = isMapEnabledService(srv.id);
  const mapProfile = MAP_SERVICE_PROFILES[srv.id];
  const isTakService = TAK_FIELD_SERVICES.includes(srv.id);
  const isHmsrsService = ['s62', 's63', 's64', 's64b'].includes(srv.id);

  // Contextual companion field groups (only shown when relevant companion templates are active)
  const compSet = useMemo(() => new Set(companions), [companions]);
  const ctxKuasaOrPihak1 = useMemo(
    () =>
      [
        'pernyataan_perkara_126',
        'kesediaan_pelepasan_ptp',
        'nazhir_sementara_tora',
        'blokir13',
        'pernyataan_ganti_nama',
      ].some((k) => compSet.has(k)),
    [compSet]
  );
  const ctxWakaf = compSet.has('pernyataan_wakaf_nazhir') || compSet.has('persetujuan_ganti_nazhir');
  const ctxBoAfiliasi = compSet.has('pernyataan_bo_hgu');
  const ctxHplInduk = compSet.has('pelepasan_sebagian_hpl');
  const ctxPpatElektronik = compSet.has('pernyataan_htel_lamp1') || compSet.has('sppkd_perintis_1803');
  const ctxKbli = compSet.has('rencana_ptp') || compSet.has('permohonan_lsd_lamp6');
  const ctxKronologi =
    compSet.has('formulir_pengaduan_4') ||
    compSet.has('keberatan_znt_2026') ||
    compSet.has('formulir_ppid_32');
  const ctxRekonstruksi = compSet.has('pernyataan_rekonstruksi_17');
  const ctxBphtb16 = compSet.has('pernyataan_kurang_bayar_bphtb');
  const ctxPnbp13 =
    srv.id === 's75' || compSet.has('permohonan_keringanan_pnbp_13_2026');
  const hasAnyContextualGroup =
    ctxKuasaOrPihak1 ||
    ctxWakaf ||
    ctxBoAfiliasi ||
    ctxHplInduk ||
    ctxPpatElektronik ||
    ctxKbli ||
    ctxKronologi ||
    ctxRekonstruksi ||
    ctxBphtb16 ||
    ctxPnbp13;

  // Age check per SE Menteri ATR/BPN No. 4/SE/I/2015
  const umurMatch = f.umur.trim().match(/\d+/);
  const umurNum = umurMatch ? parseInt(umurMatch[0], 10) : null;
  const isUnderageApplicant = umurNum !== null && umurNum > 0 && umurNum < 18 && !f.namaBH.trim();

  // Core 6-field readiness progress
  const coreFields = [f.nama, f.nik, f.alamat, f.kec, f.kel, f.luas];
  const filledCore = coreFields.filter((v) => String(v || '').trim().length > 0).length;
  const progressPct = Math.round((filledCore / 6) * 100);

  // Live NIK & HP validation
  const nikClean = f.nik.replace(/\D/g, '');
  const nikStatus =
    f.nik.trim().length === 0
      ? null
      : nikClean.length === 16
      ? { ok: true, msg: 'NIK 16 digit valid' }
      : { ok: false, msg: `Terdeteksi ${nikClean.length} digit (standar KTP-el: 16 digit)` };

  const hpClean = f.hp.replace(/\D/g, '');
  const hpStatus =
    f.hp.trim().length === 0
      ? null
      : hpClean.length >= 10 && hpClean.length <= 15
      ? { ok: true, msg: 'Nomor WA/HP valid' }
      : { ok: false, msg: 'Format nomor belum lengkap (10–15 digit)' };

  // Dynamic location labels & autocomplete options (38 Provinsi Indonesia)
  const loc = useMemo(() => resolveLocationLabels(f), [f]);
  const selectedProv = useMemo(() => findProvince(f.provinsi), [f.provinsi]);
  const kabKotaOptions = useMemo(() => selectedProv?.kabKota || [], [selectedProv]);
  const isBitungSelected = /bitung/i.test(f.kabKota || '');
  const kelurahanList = useMemo(() => {
    return isBitungSelected && f.kec ? BITUNG_WILAYAH[f.kec] || [] : [];
  }, [isBitungSelected, f.kec]);

  // Live Luas vs Peta comparison
  const sketchStats = useMemo(() => computeSketchStats(state.sketch), [state.sketch]);
  const formLuasM2 = parseLuasToM2(f.luas);
  const luasDiffInfo = useMemo(() => {
    if (sketchStats.area <= 0 || formLuasM2 <= 0) return null;
    const diff = Math.abs(formLuasM2 - sketchStats.area);
    const pct = (diff / formLuasM2) * 100;
    return {
      pct,
      ok: pct <= 5,
      sketchArea: sketchStats.area,
    };
  }, [sketchStats.area, formLuasM2]);

  // WNA live validation (s22)
  const wnaValidation = useMemo(() => {
    if (srv.id !== 's22') return null;
    return validateWnaHunian(formLuasM2, wnaBidangCount, Boolean(state.dynState.cond_wna_perwakilan));
  }, [srv.id, formLuasM2, wnaBidangCount, state.dynState.cond_wna_perwakilan]);

  // Validation Rule: Batas Usia Dewasa (SE Menteri ATR/BPN No. 4/SE/I/2015)
  const detectedAge = useMemo(() => {
    const now = new Date();
    if (f.tanggalLahir) {
      const dob = new Date(f.tanggalLahir);
      if (!Number.isNaN(dob.getTime())) {
        let age = now.getFullYear() - dob.getFullYear();
        const m = now.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
        return age >= 0 && age <= 120 ? age : null;
      }
    }
    if (nikClean.length === 16) {
      let dd = parseInt(nikClean.slice(6, 8), 10);
      const mm = parseInt(nikClean.slice(8, 10), 10);
      const yy = parseInt(nikClean.slice(10, 12), 10);
      if (dd > 40) dd -= 40;
      if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) {
        const currentTwoDigit = now.getFullYear() % 100;
        const fullYear = yy <= currentTwoDigit ? 2000 + yy : 1900 + yy;
        let age = now.getFullYear() - fullYear;
        const mDiff = now.getMonth() + 1 - mm;
        if (mDiff < 0 || (mDiff === 0 && now.getDate() < dd)) age -= 1;
        if (age >= 0 && age <= 120) return age;
      }
    }
    const umurNum = parseInt(String(f.umur || '').replace(/\D/g, ''), 10);
    if (Number.isFinite(umurNum) && umurNum > 0 && umurNum <= 120) return umurNum;
    return null;
  }, [f.tanggalLahir, nikClean, f.umur]);

  const showUnderageWarning =
    detectedAge !== null && detectedAge < 18 && f.statusPerkawinan !== 'Kawin';
  const showSps3HariBanner = ['s49', 's50', 's51'].includes(srv.id);
  const showPtslTarifBanner = srv.id === 's74';

  return (
    <section className="workspace-scroll h-full overflow-y-auto bg-[#f8f9fb] p-4 pb-24 lg:pb-6 hc-surface">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Active Service Summary Header */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          {stepNumber !== null && (
            <div className="mb-3 flex items-center gap-3 border-b border-slate-100 pb-3">
              <span
                aria-hidden="true"
                className="font-mono-num flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#183a63] text-base font-bold text-[#f3d17c]"
              >
                {stepNumber}
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-base font-bold leading-tight text-slate-900 sm:text-lg">
                  {stepTitle}
                </h1>
                <p className="text-sm text-slate-600 hc-muted">{stepSubtitle}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono-num font-bold uppercase text-[#183a63]">
                  {srv.id}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-600 hc-muted">
                  SLA: <strong className="text-slate-900">{resolved.sla}</strong>
                </span>
                {resolved.outputBadge && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="font-semibold text-emerald-700">{resolved.outputBadge}</span>
                  </>
                )}
              </div>
              {stepNumber === null ? (
                <h1 className="mt-1 text-base font-bold leading-snug text-slate-900">
                  {srv.name}
                </h1>
              ) : (
                <p className="mt-1 text-sm font-bold leading-snug text-slate-900">
                  {srv.name}
                </p>
              )}
              {stepNumber === null && (
                <>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
                    Dasar Hukum: {srv.dasar}
                  </p>
                  <p className="mt-1 text-xs text-slate-700 hc-muted">
                    Tujuan Surat: <strong className="text-slate-900">{resolved.tujuanSurat}</strong>
                  </p>
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {!showServiceSidebar && onOpenServiceSidebar && (
                <button
                  type="button"
                  onClick={onOpenServiceSidebar}
                  className="hidden h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#183a63]/40 bg-[#183a63]/5 px-2.5 text-xs font-semibold text-[#183a63] hover:bg-[#183a63]/10 lg:inline-flex hc-card"
                  title="Tampilkan kembali panel Menu Layanan di sebelah kiri"
                >
                  <PanelLeftOpen className="h-3.5 w-3.5" />
                  <span>Menu Layanan</span>
                </button>
              )}
              {!showPreviewPane && onTogglePreviewPane && (
                <button
                  type="button"
                  onClick={onTogglePreviewPane}
                  className="hidden h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#183a63]/40 bg-[#183a63]/5 px-2.5 text-xs font-semibold text-[#183a63] hover:bg-[#183a63]/10 lg:inline-flex hc-card"
                  title="Tampilkan kembali panel Pratinjau Surat di sebelah kanan"
                >
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  <span>Pratinjau Surat</span>
                </button>
              )}
              {isTakService && (
                <button
                  type="button"
                  onClick={onOpenTakCalc}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Cek Plafon TAK</span>
                </button>
              )}
            </div>
          </div>

          {/* 6-Field Readiness Progress Bar (UX Movement dynamic data state tokens) */}
          {(() => {
            const stateMeta =
              filledCore === 6
                ? {
                    bar: 'bg-[var(--state-healthy)]',
                    badge:
                      'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-[var(--state-healthy)]',
                    label: 'Siap cetak',
                    Icon: CheckCircle2,
                  }
                : filledCore >= 3
                ? {
                    bar: 'bg-[var(--state-warning)]',
                    badge:
                      'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)]',
                    label: 'Hampir lengkap',
                    Icon: AlertTriangle,
                  }
                : {
                    bar: 'bg-[var(--state-neutral)]',
                    badge:
                      'border-[var(--state-neutral-border)] bg-[var(--state-neutral-bg)] text-[var(--state-neutral)]',
                    label: 'Perlu dilengkapi',
                    Icon: Info,
                  };
            const StatusIcon = stateMeta.Icon;
            return (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 hc-muted">
                    Kelengkapan Data Inti Formulir
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold hc-card ${stateMeta.badge}`}
                    >
                      <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{stateMeta.label}</span>
                    </span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {filledCore}/6 ({progressPct}%)
                    </span>
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Kelengkapan data inti formulir"
                >
                  <div
                    className={`h-full transition-all duration-200 ${stateMeta.bar}`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </div>

        {/* Interactive Service Scheme Selector (shown in 'all' mode; moved to Step 1 in 4-step flow) */}
        {section === 'all' && schemeDef && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <label
              htmlFor="scheme-select"
              className="block text-xs font-bold uppercase tracking-wide text-[#183a63]"
            >
              {schemeDef.title}
            </label>
            <select
              id="scheme-select"
              value={resolved.scheme?.id || schemeDef.items[0].id}
              onChange={(e) => onSelectScheme(srv.id, e.target.value)}
              className="mt-1.5 h-9 w-full min-w-0 max-w-full truncate rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-[#183a63]"
            >
              {schemeDef.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {resolved.scheme?.note && (
              <p className="mt-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs leading-relaxed text-slate-700 hc-alert">
                {resolved.scheme.note}
              </p>
            )}
          </div>
        )}

        {/* WNA Live Validator (s22) */}
        {showSyarat && wnaValidation && (
          <div
            className={`rounded-lg border p-3.5 text-xs hc-alert ${ALERT_STYLES[wnaValidation.level]}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-bold">{wnaValidation.title}</strong>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                <span>Jumlah Bidang WNA:</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={wnaBidangCount}
                  onChange={(e) => setWnaBidangCount(Math.max(1, Number(e.target.value) || 1))}
                  className="font-mono-num h-7 w-14 rounded border border-slate-300 bg-white px-2 text-center text-xs text-slate-900"
                />
              </label>
            </div>
            <p className="mt-1 leading-relaxed">{wnaValidation.message}</p>
          </div>
        )}

        {/* Validation Rule Banners: SE 4/2015, Juknis 3/2022 SPS 3 HK, SKB 25/2017 PTSL */}
        {showUnderageWarning && (
          <div className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-xs hc-alert ${ALERT_STYLES.warning}`}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <strong className="font-bold">
                Peringatan Usia Dewasa Pemohon ({detectedAge} Tahun · SE Menteri ATR/BPN No. 4/SE/I/2015)
              </strong>
              <p className="mt-0.5 leading-relaxed">
                Berdasarkan SE Menteri ATR/BPN No. 4/SE/I/2015, batas usia dewasa pelayanan pertanahan adalah minimal 18 tahun atau sudah kawin. Pemohon di bawah umur wajib diwakili wali/orang tua yang sah.
              </p>
            </div>
          </div>
        )}

        {showSps3HariBanner && (
          <div className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-xs hc-alert ${ALERT_STYLES.info}`}>
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <strong className="font-bold">
                Masa Berlaku SPS Layanan Elektronik Maks. 3 Hari Kalender (Juknis No. 3/Juknis-HK.02/IV/2022)
              </strong>
              <p className="mt-0.5 leading-relaxed">
                Surat Perintah Setor (SPS) layanan elektronik wajib dibayar maksimal 3 (tiga) hari kalender sejak terbit; jika melewati batas waktu, berkas dibatalkan otomatis oleh sistem.
              </p>
            </div>
          </div>
        )}

        {showPtslTarifBanner && (
          <div className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-xs hc-alert ${ALERT_STYLES.info}`}>
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <strong className="font-bold">
                Biaya Persiapan PTSL Kategori III — Sulawesi Utara / Kota Bitung (SKB 3 Menteri No. 25/SKB/V/2017)
              </strong>
              <p className="mt-0.5 leading-relaxed">
                Tarif persiapan PTSL wilayah Sulawesi Utara (Kota Bitung) masuk Kategori III: maksimal Rp200.000 (untuk patok, meterai, penggandaan, dan operasional kelurahan; bukan PNBP BPN).
              </p>
            </div>
          </div>
        )}

        {/* Dashboard Action Card: Perlu Perhatian Sebelum Cetak (UX Movement §2.2) */}
        {showSyarat && resolved.alerts.length > 0 && (() => {
          const severityRank: Record<'danger' | 'warning' | 'info' | 'success', number> = {
            danger: 0,
            warning: 1,
            info: 2,
            success: 3,
          };
          const urgencyLabel: Record<'danger' | 'warning' | 'info' | 'success', string> = {
            danger: 'Wajib',
            warning: 'Perhatian',
            info: 'Info',
            success: 'Terpenuhi',
          };
          const badgeTone: Record<'danger' | 'warning' | 'info' | 'success', string> = {
            danger:
              'border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] text-[var(--state-critical)]',
            warning:
              'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)]',
            info: 'border-sky-200 bg-sky-50 text-sky-800',
            success:
              'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-[var(--state-healthy)]',
          };

          const sortedAlerts = resolved.alerts
            .map((al, origIdx) => ({ al, origIdx }))
            .sort((a, b) => severityRank[a.al.level] - severityRank[b.al.level]);

          const pickAction = (title: string, text: string) => {
            const hay = `${title} ${text}`.toLowerCase();
            if (isTakService && (hay.includes('tak') || hay.includes('sbm') || hay.includes('lembeh') || hay.includes('transport'))) {
              return { label: 'Cek Plafon TAK', onClick: onOpenTakCalc };
            }
            if (mapEnabled && (hay.includes('peta') || hay.includes('sketsa') || hay.includes('patok') || hay.includes('koordinat') || hay.includes('batas'))) {
              return { label: 'Buka Peta', onClick: onOpenMap };
            }
            return {
              label: 'Cek Daftar Syarat',
              onClick: () => {
                document.getElementById('section-d-ceklis')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              },
            };
          };

          const urgentCount = sortedAlerts.filter(
            ({ al }) => al.level === 'danger' || al.level === 'warning'
          ).length;

          return (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
              {/* Header Zone */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Perlu Perhatian Sebelum Cetak
                    </h3>
                    {urgentCount > 0 && (
                      <span className="font-mono-num rounded border border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--state-warning)] hc-card">
                        {urgentCount} prioritas
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 hc-muted">
                    Urutan prioritas: Wajib, Perhatian, Info, lalu Terpenuhi.
                  </p>
                </div>
              </div>

              {/* Body Zone */}
              <div className="divide-y divide-slate-100">
                {sortedAlerts.map(({ al, origIdx }, rankIdx) => {
                  const Icon = ALERT_ICONS[al.level];
                  const isLong = al.text.length > 140;
                  const isOpen = !isLong || Boolean(expandedAlerts[origIdx]);
                  const action = pickAction(al.title, al.text);
                  const isPrimaryCta =
                    rankIdx === 0 && (al.level === 'danger' || al.level === 'warning');

                  return (
                    <div
                      key={origIdx}
                      className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold hc-card ${badgeTone[al.level]}`}
                          >
                            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{urgencyLabel[al.level]}</span>
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {al.title}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed text-slate-700 hc-muted ${
                            isOpen ? '' : 'line-clamp-2'
                          }`}
                        >
                          {al.text}
                        </p>
                        {isLong && (
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() =>
                              setExpandedAlerts((prev) => ({
                                ...prev,
                                [origIdx]: !prev[origIdx],
                              }))
                            }
                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--action-primary)] hover:underline"
                          >
                            <span>{isOpen ? 'Ringkas' : 'Selengkapnya'}</span>
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="shrink-0 sm:pt-0.5">
                        <button
                          type="button"
                          onClick={action.onClick}
                          className={`inline-flex min-h-[38px] items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors ${
                            isPrimaryCta
                              ? 'bg-[var(--action-primary)] text-white hover:bg-[var(--action-primary-hover)] hc-active'
                              : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                          }`}
                        >
                          {action.label}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer Zone */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600 hc-surface hc-muted">
                <span className="font-mono-num">
                  Menampilkan {sortedAlerts.length} dari {resolved.alerts.length} catatan
                </span>
                <span>Tindakan di atas membantu melengkapi berkas sebelum cetak.</span>
              </div>
            </div>
          );
        })()}

        {/* Dynamic Condition Toggles (3-zone card) */}
        {showSyarat && resolved.toggles.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 hc-surface">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--action-primary)]">
                Kondisi Khusus &amp; Opsi Berkas Otomatis
              </h3>
            </div>
            <div className="space-y-2 p-4">
              {resolved.toggles.map((tg) => {
                const checked = Boolean(state.dynState[tg.key]);
                return (
                  <label
                    key={tg.key}
                    className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors ${
                      checked
                        ? 'border-[#183a63]/40 bg-[#183a63]/[0.04]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    } hc-card`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDyn(tg.key)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#183a63]"
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-semibold text-slate-900">{tg.label}</span>
                      {tg.note && (
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 hc-muted">
                          {tg.note}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Companion Documents List (3-zone card) */}
        {showSyarat && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 hc-surface">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--action-primary)]">
              Surat Pendamping Aktif ({companions.length})
            </h3>
            <span className="text-[11px] text-slate-600 hc-muted">Terisi otomatis dari formulir</span>
          </div>
          <div className="divide-y divide-slate-100">
            {companions.map((key) => {
              const meta = COMPANION_CATALOG[key];
              if (!meta) return null;
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-900">{meta.title}</div>
                    <div className="truncate text-[11px] text-slate-500 hc-muted">{meta.reg}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCompanion(key)}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
                  >
                    <Eye className="h-3 w-3" />
                    <span>Lihat</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* SECTION A: Identitas Pemohon (3-zone card) */}
        {showData && (
        <>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
              A. Identitas Pemohon / Pemberi Kuasa
            </h3>
            <button
              type="button"
              onClick={() => onToggleDyn('pakaiKuasa')}
              aria-pressed={Boolean(state.dynState.pakaiKuasa)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                state.dynState.pakaiKuasa
                  ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {state.dynState.pakaiKuasa ? 'Permohonan Dikuasakan (Aktif)' : 'Permohonan Dikuasakan'}
              </span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Nama Lengkap <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={f.nama}
                onChange={(e) => onFormChange('nama', e.target.value)}
                placeholder="Sesuai KTP-el"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                NIK (16 Digit) <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={f.nik}
                onChange={(e) => onFormChange('nik', e.target.value)}
                placeholder="3273xxxxxxxxxxxx"
                className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
              {nikStatus && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    nikStatus.ok ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {nikStatus.msg}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Umur</label>
              <input
                type="text"
                value={f.umur}
                onChange={(e) => onFormChange('umur', e.target.value)}
                placeholder="Contoh: 42 Tahun"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
              {isUnderageApplicant && (
                <p className="mt-1 text-[11px] font-medium text-amber-700">
                  Pemohon perorangan wajib dewasa ≥18 tahun atau sudah kawin; di bawah umur wajib diwakili wali sah (SE 4/SE/I/2015).
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tanggal Lahir &amp; Status Perkawinan (Cek Usia SE 4/2015)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={f.tanggalLahir || ''}
                  onChange={(e) => onFormChange('tanggalLahir', e.target.value)}
                  aria-label="Tanggal lahir pemohon"
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-[#183a63]"
                />
                <select
                  value={f.statusPerkawinan || ''}
                  onChange={(e) => onFormChange('statusPerkawinan', e.target.value)}
                  aria-label="Status perkawinan pemohon"
                  className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm focus:border-[#183a63]"
                >
                  <option value="">Status...</option>
                  <option value="Belum Kawin">Belum Kawin</option>
                  <option value="Kawin">Kawin</option>
                  <option value="Cerai Hidup">Cerai Hidup</option>
                  <option value="Cerai Mati">Cerai Mati</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Agama</label>
              <select
                value={f.agama}
                onChange={(e) => onFormChange('agama', e.target.value)}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63]"
              >
                <option value="">-- Pilih Agama --</option>
                <option value="Kristen Protestan">Kristen Protestan</option>
                <option value="Islam">Islam</option>
                <option value="Katolik">Katolik</option>
                <option value="Hindu">Hindu</option>
                <option value="Buddha">Buddha</option>
                <option value="Khonghucu">Khonghucu</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tempat / Tanggal Lahir
              </label>
              <input
                type="text"
                value={f.ttl}
                onChange={(e) => onFormChange('ttl', e.target.value)}
                placeholder="Contoh: Bandung, 14 Mei 1984"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kewarganegaraan
              </label>
              <select
                value={f.kewarganegaraan || 'WNI'}
                onChange={(e) => onFormChange('kewarganegaraan', e.target.value)}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63]"
              >
                <option value="WNI">Warga Negara Indonesia (WNI)</option>
                <option value="WNA">Warga Negara Asing (WNA)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Pekerjaan</label>
              <input
                type="text"
                value={f.pekerjaan}
                onChange={(e) => onFormChange('pekerjaan', e.target.value)}
                placeholder="Wiraswasta / ASN / Nelayan / Petani"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Nomor HP / WhatsApp
              </label>
              <input
                type="tel"
                value={f.hp}
                onChange={(e) => onFormChange('hp', e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
              {hpStatus && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    hpStatus.ok ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {hpStatus.msg}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Alamat E-mail (Domisili Elektronik)
              </label>
              <input
                type="email"
                value={f.email}
                onChange={(e) => onFormChange('email', e.target.value)}
                placeholder="pemohon@contoh.id (opsional, wajib untuk HT-el / PERINTIS / PPID)"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Alamat Domisili Lengkap <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={2}
                value={f.alamat}
                onChange={(e) => onFormChange('alamat', e.target.value)}
                placeholder="Jalan, Lingkungan/RT/RW, Kelurahan, Kecamatan, Kota"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#183a63]"
              />
            </div>
          </div>
        </div>

        {/* SECTION A2: Data Penerima Kuasa & Surat Kuasa Khusus (Kondisional) */}
        {(Boolean(state.dynState.pakaiKuasa) || state.activeCompanionKey === 'kuasa') && (() => {
          const isBadanHukumMode = Boolean(f.namaBH && f.namaBH.trim().length > 0);
          const cleanedPihakLain = (f.pihakLain || '')
            .replace(/\s*\(Penerima Kuasa\)\s*/gi, '')
            .trim();
          const kuasaNikDigits = (f.kuasaNik || '').replace(/\D/g, '');
          return (
            <div className="overflow-hidden rounded-lg border border-[#183a63]/35 bg-white hc-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#183a63]/20 bg-[#183a63]/[0.05] px-4 py-3 hc-surface">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
                    A2. Data Penerima Kuasa &amp; Surat Kuasa Khusus
                  </h3>
                  {isBadanHukumMode && (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-900 hc-card">
                      <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Mode Badan Hukum Aktif</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {cleanedPihakLain && cleanedPihakLain !== (f.kuasaNama || '').trim() && (
                    <button
                      type="button"
                      onClick={() => onFormChange('kuasaNama', cleanedPihakLain)}
                      className="inline-flex min-h-[32px] items-center rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                    >
                      Salin Nama dari Pihak Lain
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenCompanion('kuasa')}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--action-primary)] bg-white px-2.5 text-xs font-semibold text-[var(--action-primary)] hover:bg-[#183a63]/5 hc-card"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pratinjau Surat Kuasa</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Nama Lengkap Penerima Kuasa <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={f.kuasaNama || ''}
                    onChange={(e) => onFormChange('kuasaNama', e.target.value)}
                    placeholder="Nama sesuai KTP penerima kuasa"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    NIK Penerima Kuasa (16 Digit)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={f.kuasaNik || ''}
                    onChange={(e) => onFormChange('kuasaNik', e.target.value)}
                    placeholder="16 digit NIK sesuai KTP"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                  {kuasaNikDigits.length > 0 && (
                    <p
                      className={`mt-1 text-[11px] font-medium ${
                        kuasaNikDigits.length === 16 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {kuasaNikDigits.length === 16
                        ? 'Format NIK penerima kuasa 16 digit valid.'
                        : `NIK saat ini ${kuasaNikDigits.length} digit (seharusnya 16 digit).`}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Tempat, Tanggal Lahir Penerima Kuasa
                  </label>
                  <input
                    type="text"
                    value={f.kuasaTtl || ''}
                    onChange={(e) => onFormChange('kuasaTtl', e.target.value)}
                    placeholder="Contoh: Bitung, 14 Mei 1988"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Pekerjaan / Jabatan Penerima Kuasa
                  </label>
                  <input
                    type="text"
                    value={f.kuasaPekerjaan || ''}
                    onChange={(e) => onFormChange('kuasaPekerjaan', e.target.value)}
                    placeholder="Contoh: Staf PPAT / Karyawan Swasta"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    No. HP / WhatsApp Penerima Kuasa
                  </label>
                  <input
                    type="tel"
                    value={f.kuasaHp || ''}
                    onChange={(e) => onFormChange('kuasaHp', e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Hubungan / Status
                  </label>
                  <input
                    type="text"
                    value={f.kuasaHubungan || ''}
                    onChange={(e) => onFormChange('kuasaHubungan', e.target.value)}
                    placeholder="Keluarga / Staf PPAT / Karyawan / Kuasa Khusus"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Alamat Lengkap Penerima Kuasa
                  </label>
                  <textarea
                    rows={2}
                    value={f.kuasaAlamat || ''}
                    onChange={(e) => onFormChange('kuasaAlamat', e.target.value)}
                    placeholder="Jalan, RT/RW, Kelurahan/Desa, Kecamatan, Kab/Kota"
                    className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#183a63]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Nomor Surat Kuasa (Opsional / Wajib BH)
                  </label>
                  <input
                    type="text"
                    value={f.noSuratKuasa || ''}
                    onChange={(e) => onFormChange('noSuratKuasa', e.target.value)}
                    placeholder="Contoh: 012/SK-DIR/IV/2026"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Tanggal Surat Kuasa
                  </label>
                  <input
                    type="date"
                    value={f.tglSuratKuasa || ''}
                    onChange={(e) => onFormChange('tglSuratKuasa', e.target.value)}
                    aria-label="Tanggal surat kuasa"
                    className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 hc-muted">
                    Kosongkan untuk mengikuti tanggal berkas utama.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Klausul Hak Substitusi
                  </label>
                  <select
                    value={f.kuasaHakSubstitusi === 'dengan' ? 'dengan' : 'tanpa'}
                    onChange={(e) =>
                      onFormChange(
                        'kuasaHakSubstitusi',
                        e.target.value === 'dengan' ? 'dengan' : 'tanpa'
                      )
                    }
                    className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63]"
                  >
                    <option value="tanpa">Tanpa Hak Substitusi (Standar Loket)</option>
                    <option value="dengan">Dengan Hak Substitusi Terbatas</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                    Masa Berlaku Kuasa (Opsional)
                  </label>
                  <input
                    type="text"
                    value={f.kuasaMasaBerlaku || ''}
                    onChange={(e) => onFormChange('kuasaMasaBerlaku', e.target.value)}
                    placeholder="Default: s.d. produk layanan diterima"
                    className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                  />
                </div>

                {isBadanHukumMode && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                      Dasar Kewenangan Pengurus Badan Hukum (No. &amp; Tgl Akta Pendirian/Perubahan)
                    </label>
                    <input
                      type="text"
                      value={f.kuasaDasarBH || ''}
                      onChange={(e) => onFormChange('kuasaDasarBH', e.target.value)}
                      placeholder="Contoh: Akta Perubahan No. 15 tgl 10-02-2025 Notaris ..., SK AHU-..."
                      className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* SECTION B: Data Bidang Tanah (3-zone card) */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
              B. Data Bidang Tanah &amp; Objek
            </h3>
            <span className="text-xs text-slate-600 hc-muted">
              {loc.isSelected ? `${loc.displaySummary} (${loc.regionLabel})` : '38 Provinsi, Seluruh Indonesia'}
            </span>
          </div>
          <div className="p-4">

          {/* Map Context Bar */}
          {mapEnabled && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs hc-alert">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-800">
                  {mapProfile ? mapProfile.label : 'Sketsa Peta & Koordinat Bidang Aktif'}
                </div>
                <div className="font-mono-num text-[11px] text-slate-500 hc-muted">
                  {state.sketch.points.length >= 3
                    ? `Poligon siap: ${state.sketch.points.length} titik · ~${sketchStats.area.toLocaleString(
                        'id-ID',
                        { maximumFractionDigits: 1 }
                      )} m²`
                    : 'Belum ada poligon di Tab Peta & Sketsa.'}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="inline-flex h-8 items-center gap-1 rounded bg-[#183a63] px-2.5 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Buka Peta</span>
                </button>
                <a
                  href="https://bhumi.atrbpn.go.id/peta"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hc-card"
                >
                  <span>Bhumi</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Provinsi
              </label>
              <select
                value={f.provinsi}
                onChange={(e) => {
                  const nextProv = e.target.value;
                  onFormChange('provinsi', nextProv);
                  const entry = findProvince(nextProv);
                  if (entry && f.kabKota && !entry.kabKota.includes(f.kabKota)) {
                    onFormChange('kabKota', '');
                  }
                }}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[var(--action-primary)]"
              >
                <option value="">-- Pilih Provinsi (38) --</option>
                {INDONESIA_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kabupaten / Kota
              </label>
              <input
                type="text"
                list="sahabat-kabkota-list"
                value={f.kabKota}
                onChange={(e) => onFormChange('kabKota', e.target.value)}
                placeholder={f.provinsi ? 'Pilih atau ketik Kab./Kota' : 'Contoh: Kota Bandung / Kab. Sleman'}
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
              />
              <datalist id="sahabat-kabkota-list">
                {kabKotaOptions.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kecamatan <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                list={isBitungSelected ? 'sahabat-kec-list' : undefined}
                value={f.kec}
                onChange={(e) => onFormChange('kec', e.target.value)}
                placeholder="Ketik nama Kecamatan"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
              />
              {isBitungSelected && (
                <datalist id="sahabat-kec-list">
                  {Object.keys(BITUNG_WILAYAH).map((kec) => (
                    <option key={kec} value={kec} />
                  ))}
                </datalist>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kelurahan / Desa <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                list={kelurahanList.length > 0 ? 'sahabat-kel-list' : undefined}
                value={f.kel}
                onChange={(e) => onFormChange('kel', e.target.value)}
                placeholder="Ketik nama Kelurahan / Desa"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[var(--action-primary)]"
              />
              {kelurahanList.length > 0 && (
                <datalist id="sahabat-kel-list">
                  {kelurahanList.map((kel) => (
                    <option key={kel} value={kel} />
                  ))}
                </datalist>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Letak / Jalan / Lingkungan Tanah
              </label>
              <input
                type="text"
                value={f.letak}
                onChange={(e) => onFormChange('letak', e.target.value)}
                placeholder="Contoh: Jl. Merdeka No. 12, RT 001 / RW 002"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Luas Tanah (m² atau Ha) <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={f.luas}
                onChange={(e) => onFormChange('luas', e.target.value)}
                placeholder="Contoh: 350 m2 atau 1,5 Ha"
                className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
              {luasDiffInfo && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    luasDiffInfo.ok ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {luasDiffInfo.ok
                    ? `Selaras dengan Peta (~${luasDiffInfo.sketchArea.toFixed(1)} m², selisih ${luasDiffInfo.pct.toFixed(1)}%)`
                    : `Selisih ${luasDiffInfo.pct.toFixed(1)}% dari Peta (~${luasDiffInfo.sketchArea.toFixed(1)} m²)`}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Nomor Sertipikat / Hak (jika ada)
              </label>
              <input
                type="text"
                value={f.noHak}
                onChange={(e) => onFormChange('noHak', e.target.value)}
                placeholder="Contoh: SHM No. 00123 / Dago"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                NIB Bidang Tanah
              </label>
              <input
                type="text"
                value={f.nib}
                onChange={(e) => onFormChange('nib', e.target.value)}
                placeholder="Contoh: 18.02.01.01.00456"
                className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Jenis Hak Dimohon / Terdaftar
              </label>
              <select
                value={f.jenisHak}
                onChange={(e) => onFormChange('jenisHak', e.target.value)}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63]"
              >
                <option value="">-- Pilih / Opsional --</option>
                <option value="Hak Milik (HM)">Hak Milik (HM)</option>
                <option value="Hak Guna Bangunan (HGB)">Hak Guna Bangunan (HGB)</option>
                <option value="Hak Guna Usaha (HGU)">Hak Guna Usaha (HGU)</option>
                <option value="Hak Pakai (HP)">Hak Pakai (HP)</option>
                <option value="Hak Pengelolaan (HPL)">Hak Pengelolaan (HPL)</option>
                <option value="Hak Milik Satuan Rumah Susun (HMSRS)">HMSRS</option>
                <option value="Tanah Wakaf">Tanah Wakaf</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Nomor PBT / Surat Ukur (opsional)
              </label>
              <input
                type="text"
                value={f.noPbt}
                onChange={(e) => onFormChange('noPbt', e.target.value)}
                placeholder="Contoh: PBT No. 45/2026"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tanggal PBT / Surat Ukur (opsional)
              </label>
              <input
                type="date"
                value={f.tglPbt}
                onChange={(e) => onFormChange('tglPbt', e.target.value)}
                className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            {(isHmsrsService || Boolean(f.unitLantaiHmsrs)) && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nomor Unit, Lantai &amp; Tower Satuan Rumah Susun (HMSRS)
                </label>
                <input
                  type="text"
                  value={f.unitLantaiHmsrs}
                  onChange={(e) => onFormChange('unitLantaiHmsrs', e.target.value)}
                  placeholder="Contoh: Tower A, Lantai 12, Unit 1208 (NPP / Pertelaan)"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Penggunaan Tanah Saat Ini
              </label>
              <input
                type="text"
                value={f.penggunaan}
                onChange={(e) => onFormChange('penggunaan', e.target.value)}
                placeholder="Rumah Tinggal / Sawah / Kebun / Ruko"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Rencana Penggunaan / Pemanfaatan
              </label>
              <input
                type="text"
                value={f.rencanaPenggunaan}
                onChange={(e) => onFormChange('rencanaPenggunaan', e.target.value)}
                placeholder="Kosongkan bila sama dengan penggunaan saat ini"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Dasar Perolehan / Alas Hak
              </label>
              <input
                type="text"
                value={f.dasarPerolehan}
                onChange={(e) => onFormChange('dasarPerolehan', e.target.value)}
                placeholder="AJB / Waris / Hibah / Register Lurah / SK"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Diperoleh Dari (Pemilik Sebelumnya)
              </label>
              <input
                type="text"
                value={f.perolehDari}
                onChange={(e) => onFormChange('perolehDari', e.target.value)}
                placeholder="Nama penjual / pewaris / pemberi hibah"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tahun Mulai Menguasai &amp; Tanggal Surat Permohonan
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={f.tahunKuasai}
                  onChange={(e) => onFormChange('tahunKuasai', e.target.value)}
                  placeholder="Tahun mulai kuasai (mis. 2002)"
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
                <input
                  type="date"
                  value={f.tanggal}
                  onChange={(e) => onFormChange('tanggal', e.target.value)}
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-[#183a63]"
                />
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* SECTION C: Batas Bidang & Saksi (3-zone card) */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
              C. Batas-Batas Bidang &amp; Saksi (Pasal 19A / Lampiran III)
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Batas Utara</label>
              <input
                type="text"
                value={f.batasU}
                onChange={(e) => onFormChange('batasU', e.target.value)}
                placeholder="Nama tetangga / Jalan / Sungai"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Batas Timur</label>
              <input
                type="text"
                value={f.batasT}
                onChange={(e) => onFormChange('batasT', e.target.value)}
                placeholder="Nama tetangga / Jalan / Sungai"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Batas Selatan</label>
              <input
                type="text"
                value={f.batasS}
                onChange={(e) => onFormChange('batasS', e.target.value)}
                placeholder="Nama tetangga / Jalan / Sungai"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Batas Barat</label>
              <input
                type="text"
                value={f.batasB}
                onChange={(e) => onFormChange('batasB', e.target.value)}
                placeholder="Nama tetangga / Jalan / Sungai"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Saksi 1 (Nama / Umur / Pekerjaan)
              </label>
              <input
                type="text"
                value={f.saksi1}
                onChange={(e) => onFormChange('saksi1', e.target.value)}
                placeholder="Budi Santoso / 50 Tahun / Wiraswasta"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Saksi 2 (Nama / Umur / Pekerjaan)
              </label>
              <input
                type="text"
                value={f.saksi2}
                onChange={(e) => onFormChange('saksi2', e.target.value)}
                placeholder="Siti Aminah / 46 Tahun / Ibu Rumah Tangga"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
          </div>
        </div>

        {/* Collapsible: Badan Hukum / Instansi / Pihak Khusus (Bebas Tabrakan Alias NPWP / AHU / NIP) */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <button
            type="button"
            onClick={() => setShowAdvancedParty((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#183a63]" />
              <span>Data Tambahan: Badan Hukum / Instansi / Kuasa / Nomor Akta (Terpisah NPWP · AHU · NIP)</span>
            </span>
            {showAdvancedParty ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showAdvancedParty && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nama Badan Hukum / Instansi / MHA
                </label>
                <input
                  type="text"
                  value={f.namaBH}
                  onChange={(e) => onFormChange('namaBH', e.target.value)}
                  placeholder="PT / Yayasan / Pemda / BUMN / Kesatuan MHA"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Jabatan Penandatangan
                </label>
                <input
                  type="text"
                  value={f.jabatan}
                  onChange={(e) => onFormChange('jabatan', e.target.value)}
                  placeholder="Direktur Utama / Ketua Adat / Kepala Dinas"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">NPWP</label>
                <input
                  type="text"
                  value={f.npwp}
                  onChange={(e) => onFormChange('npwp', e.target.value)}
                  placeholder="xx.xxx.xxx.x-xxx.xxx"
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nomor SK Pengesahan BH / AHU
                </label>
                <input
                  type="text"
                  value={f.noAhu}
                  onChange={(e) => onFormChange('noAhu', e.target.value)}
                  placeholder="AHU-xxxxx.AH.01.01.Tahun xxxx"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Akta Pendirian / Perubahan BH (No. &amp; Tgl.)
                </label>
                <input
                  type="text"
                  value={f.aktaBh}
                  onChange={(e) => onFormChange('aktaBh', e.target.value)}
                  placeholder="Akta No. 08 tgl. 12 Januari 2020"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  NIP / NRP / Karpeg (ASN / Pejabat Aset)
                </label>
                <input
                  type="text"
                  value={f.nipKarpeg}
                  onChange={(e) => onFormChange('nipKarpeg', e.target.value)}
                  placeholder="1980xxxxxxxxxxxxxx"
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nama Pihak Lain (Penerima Kuasa / Pemilik Asal / Wakif / Pemegang HPL / Debitur)
                </label>
                <input
                  type="text"
                  value={f.pihakLain}
                  onChange={(e) => onFormChange('pihakLain', e.target.value)}
                  placeholder="Nama lengkap pihak kedua / penerima kuasa / pemegang HPL"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nomor Dokumen Pendukung (Akta / SK / Putusan / Laporan Polisi / AIW / KKPR)
                </label>
                <input
                  type="text"
                  value={f.noDokPendukung}
                  onChange={(e) => onFormChange('noDokPendukung', e.target.value)}
                  placeholder="Contoh: AJB No. 12/2026 atau KKPR No. 0123/2025"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Tanggal Dokumen Pendukung
                </label>
                <input
                  type="date"
                  value={f.tglDokPendukung}
                  onChange={(e) => onFormChange('tglDokPendukung', e.target.value)}
                  className="font-mono-num h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  No. &amp; Tgl KKPRL / Izin Ruang Laut KKP (SE HT.03/757/VI/2022)
                </label>
                <input
                  type="text"
                  value={f.noKkprl || ''}
                  onChange={(e) => onFormChange('noKkprl', e.target.value)}
                  placeholder="Contoh: KKPRL No. B.123/KKP/2026 tgl 12 Jan 2026"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
            </div>
          )}
        </div>
        </>
        )}

        {/* Collapsible: Detail Kontekstual Surat Pendamping Aktif (bebas tabrakan alias) */}
        {(showData || showSyarat) && hasAnyContextualGroup && (
          <div className="overflow-hidden rounded-lg border border-[#183a63]/30 bg-white hc-card">
            <button
              type="button"
              onClick={() => setShowContextualFields((v) => !v)}
              className="flex w-full items-center justify-between bg-[#183a63]/[0.04] px-4 py-3 text-left text-xs font-bold text-[#183a63] hover:bg-[#183a63]/[0.08]"
            >
              <span className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 shrink-0 text-[#183a63]" />
                <span>Detail Kontekstual Surat Pendamping Aktif (Otomatis Menyesuaikan Formulir)</span>
              </span>
              {showContextualFields ? (
                <ChevronDown className="h-4 w-4 text-[#183a63]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#183a63]" />
              )}
            </button>

            {showContextualFields && (
              <div className="space-y-4 border-t border-slate-200 p-4">
                {ctxKuasaOrPihak1 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Identitas Penerima Kuasa / Pihak Pertama / Pemilik Asal
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Lengkap Pihak Terkait
                      </label>
                      <input
                        type="text"
                        value={f.pihakLain}
                        onChange={(e) => onFormChange('pihakLain', e.target.value)}
                        placeholder="Nama Penerima Kuasa / Pemilik Asal / Debitur"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        NIK Pihak Terkait
                      </label>
                      <input
                        type="text"
                        value={f.pihak1Nik}
                        onChange={(e) => onFormChange('pihak1Nik', e.target.value)}
                        placeholder="16 digit NIK"
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Pekerjaan / Hubungan Kuasa
                      </label>
                      <input
                        type="text"
                        value={f.pihak1Pekerjaan}
                        onChange={(e) => onFormChange('pihak1Pekerjaan', e.target.value)}
                        placeholder="Advokat / Staf / Keluarga Derajat Ke-2"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Alamat Pihak Terkait
                      </label>
                      <input
                        type="text"
                        value={f.pihak1Alamat}
                        onChange={(e) => onFormChange('pihak1Alamat', e.target.value)}
                        placeholder="Alamat lengkap sesuai KTP"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {ctxWakaf && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Data Wakaf, AIW/APAIW, Pengesahan Nazhir &amp; BWI (Permen 2/2017)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor AIW / APAIW / SK Tukar Ganti
                      </label>
                      <input
                        type="text"
                        value={f.noAiw}
                        onChange={(e) => onFormChange('noAiw', e.target.value)}
                        placeholder="Nomor AIW / APAIW PPAIW"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tanggal AIW / APAIW
                      </label>
                      <input
                        type="date"
                        value={f.tglAiw}
                        onChange={(e) => onFormChange('tglAiw', e.target.value)}
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor SK Pengesahan Nazhir
                      </label>
                      <input
                        type="text"
                        value={f.noSkNazhir}
                        onChange={(e) => onFormChange('noSkNazhir', e.target.value)}
                        placeholder="Nomor SK Pengesahan KUA / BWI"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tanggal SK Pengesahan Nazhir
                      </label>
                      <input
                        type="date"
                        value={f.tglSkNazhir}
                        onChange={(e) => onFormChange('tglSkNazhir', e.target.value)}
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    {compSet.has('persetujuan_ganti_nazhir') && (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Nama Nazhir Sebelumnya (Berhenti/Diganti)
                          </label>
                          <input
                            type="text"
                            value={f.nazhirLama}
                            onChange={(e) => onFormChange('nazhirLama', e.target.value)}
                            placeholder="Nama Nazhir lama"
                            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Nama Wakif / Ahli Waris Wakif
                          </label>
                          <input
                            type="text"
                            value={f.pihakLain}
                            onChange={(e) => onFormChange('pihakLain', e.target.value)}
                            placeholder="Nama Wakif / Ahli Waris"
                            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            NIK &amp; Alamat Wakif / Ahli Waris
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={f.nikWakif}
                              onChange={(e) => onFormChange('nikWakif', e.target.value)}
                              placeholder="NIK Wakif"
                              className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                            />
                            <input
                              type="text"
                              value={f.alamatWakif}
                              onChange={(e) => onFormChange('alamatWakif', e.target.value)}
                              placeholder="Alamat Wakif"
                              className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            No. &amp; Tgl. SK Penetapan BWI
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={f.noSkBwi}
                              onChange={(e) => onFormChange('noSkBwi', e.target.value)}
                              placeholder="No. SK BWI"
                              className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                            />
                            <input
                              type="date"
                              value={f.tglSkBwi}
                              onChange={(e) => onFormChange('tglSkBwi', e.target.value)}
                              className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2 text-sm"
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {ctxBoAfiliasi && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Pemilik Manfaat (Beneficial Owner) &amp; Afiliasi Grup Usaha (SE 6/SE-HM.01/IX/2019)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Lengkap Beneficial Owner (BO)
                      </label>
                      <input
                        type="text"
                        value={f.boNama}
                        onChange={(e) => onFormChange('boNama', e.target.value)}
                        placeholder="Nama perseorangan pengendali akhir"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        NIK / Paspor &amp; NPWP BO
                      </label>
                      <input
                        type="text"
                        value={f.boNik}
                        onChange={(e) => onFormChange('boNik', e.target.value)}
                        placeholder="NIK & NPWP Pemilik Manfaat"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Kewarganegaraan &amp; Alamat BO
                      </label>
                      <input
                        type="text"
                        value={f.boAlamat}
                        onChange={(e) => onFormChange('boAlamat', e.target.value)}
                        placeholder="WNI — Alamat lengkap BO"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Kriteria Hubungan Pemilik Manfaat
                      </label>
                      <input
                        type="text"
                        value={f.boKriteria}
                        onChange={(e) => onFormChange('boKriteria', e.target.value)}
                        placeholder="Pemegang Saham >25% / Pengendali Akhir"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Perusahaan Terafiliasi (1 Grup)
                      </label>
                      <input
                        type="text"
                        value={f.afiliasiNama}
                        onChange={(e) => onFormChange('afiliasiNama', e.target.value)}
                        placeholder="Tidak Ada / PT ..."
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Akta &amp; Bidang Usaha Afiliasi
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.afiliasiAkta}
                          onChange={(e) => onFormChange('afiliasiAkta', e.target.value)}
                          placeholder="Akta / AHU"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={f.afiliasiBidangUsaha}
                          onChange={(e) => onFormChange('afiliasiBidangUsaha', e.target.value)}
                          placeholder="Perkebunan / dll."
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Ringkasan Tanah Terdaftar &amp; Belum Terdaftar Perusahaan Afiliasi
                      </label>
                      <input
                        type="text"
                        value={f.afiliasiTanah}
                        onChange={(e) => onFormChange('afiliasiTanah', e.target.value)}
                        placeholder="Contoh: HGU No. 05 Kab. X seluas 120 Ha"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {ctxHplInduk && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Data HPL Induk &amp; Perjanjian Pemanfaatan Tanah (Lampiran II.B Permen 18/2021)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Instansi / Badan Pemegang HPL
                      </label>
                      <input
                        type="text"
                        value={f.pihakLain}
                        onChange={(e) => onFormChange('pihakLain', e.target.value)}
                        placeholder="Contoh: Pemerintah Daerah / Perumnas"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama &amp; Jabatan Pejabat Penandatangan HPL
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.pejabatHpl}
                          onChange={(e) => onFormChange('pejabatHpl', e.target.value)}
                          placeholder="Nama Pejabat"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={f.jabatanHpl}
                          onChange={(e) => onFormChange('jabatanHpl', e.target.value)}
                          placeholder="Jabatan"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor HPL Induk &amp; Luas Induk (m²)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.noHpl}
                          onChange={(e) => onFormChange('noHpl', e.target.value)}
                          placeholder="No. HPL"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={f.luasHplInduk}
                          onChange={(e) => onFormChange('luasHplInduk', e.target.value)}
                          placeholder="Luas Induk"
                          className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        No. PBT/SU Induk, Tgl. &amp; NIB Induk
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={f.noPbtInduk}
                          onChange={(e) => onFormChange('noPbtInduk', e.target.value)}
                          placeholder="No. SU/PBT"
                          className="h-10 w-full rounded-md border border-slate-300 px-2 text-xs"
                        />
                        <input
                          type="date"
                          value={f.tglPbtInduk}
                          onChange={(e) => onFormChange('tglPbtInduk', e.target.value)}
                          className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={f.nibInduk}
                          onChange={(e) => onFormChange('nibInduk', e.target.value)}
                          placeholder="NIB Induk"
                          className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor &amp; Tanggal Perjanjian Pemanfaatan Tanah
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.noPpt}
                          onChange={(e) => onFormChange('noPpt', e.target.value)}
                          placeholder="No. Perjanjian"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                        <input
                          type="date"
                          value={f.tglPpt}
                          onChange={(e) => onFormChange('tglPpt', e.target.value)}
                          className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Notaris &amp; Kota Kedudukan Notaris
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.notarisPpt}
                          onChange={(e) => onFormChange('notarisPpt', e.target.value)}
                          placeholder="Nama Notaris"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={f.kotaNotaris}
                          onChange={(e) => onFormChange('kotaNotaris', e.target.value)}
                          placeholder="Kota Notaris"
                          className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {ctxPpatElektronik && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Identitas PPAT Mitra &amp; Akta Elektronik (HT-el / PERINTIS)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Lengkap PPAT
                      </label>
                      <input
                        type="text"
                        value={f.namaPpat}
                        onChange={(e) => onFormChange('namaPpat', e.target.value)}
                        placeholder="Nama PPAT Pengguna Terdaftar"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor SK Pengangkatan PPAT
                      </label>
                      <input
                        type="text"
                        value={f.noSkPpat}
                        onChange={(e) => onFormChange('noSkPpat', e.target.value)}
                        placeholder="Nomor SK Menteri ATR/BPN"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor Akta PPAT (APHT / AJB / Hibah / APHB)
                      </label>
                      <input
                        type="text"
                        value={f.noDokPendukung}
                        onChange={(e) => onFormChange('noDokPendukung', e.target.value)}
                        placeholder="Contoh: 24/2026"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tanggal Akta PPAT
                      </label>
                      <input
                        type="date"
                        value={f.tglDokPendukung}
                        onChange={(e) => onFormChange('tglDokPendukung', e.target.value)}
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {(ctxKbli || ctxRekonstruksi || ctxKronologi) && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    {ctxKbli && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Kode &amp; Nama KBLI Usaha (Khusus Pelaku Usaha OSS — PTP / LSD)
                        </label>
                        <input
                          type="text"
                          value={f.kbli}
                          onChange={(e) => onFormChange('kbli', e.target.value)}
                          placeholder="Contoh: 68111 - Real Estat yang Dimiliki Sendiri atau Disewa"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                        />
                      </div>
                    )}
                    {ctxRekonstruksi && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Luas Bidang yang Akan Direkonstruksi / Direklamasi (m²) &amp; No./Tgl. Pengumuman
                        </label>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={f.luasDimohonRekonstruksi}
                            onChange={(e) => onFormChange('luasDimohonRekonstruksi', e.target.value)}
                            placeholder="Luas rekonstruksi (m²)"
                            className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                          />
                          <input
                            type="text"
                            value={f.noDokPendukung}
                            onChange={(e) => onFormChange('noDokPendukung', e.target.value)}
                            placeholder="No. Pengumuman Kantah"
                            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                          />
                          <input
                            type="date"
                            value={f.tglDokPendukung}
                            onChange={(e) => onFormChange('tglDokPendukung', e.target.value)}
                            className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                          />
                        </div>
                      </div>
                    )}
                    {ctxKronologi && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Uraian Kronologis Pengaduan / Alasan Keberatan ZNT / Rincian Informasi PPID
                        </label>
                        <textarea
                          rows={3}
                          value={f.kronologiPengaduan}
                          onChange={(e) => onFormChange('kronologiPengaduan', e.target.value)}
                          placeholder="Tuliskan uraian singkat kronologis, perbandingan nilai pasar wajar, atau rincian dokumen informasi publik yang dibutuhkan..."
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}

                {ctxBphtb16 && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Data SSPD BPHTB &amp; Persetujuan UU PDP (Lampiran SEB 16/SE-HR.01/VIII/2026)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nilai Perolehan / Transaksi (NPOP)
                      </label>
                      <input
                        type="text"
                        value={f.nilaiTransaksi}
                        onChange={(e) => onFormChange('nilaiTransaksi', e.target.value)}
                        placeholder="Contoh: Rp 450.000.000"
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nominal BPHTB yang Telah Dibayar
                      </label>
                      <input
                        type="text"
                        value={f.nominalBphtbBayar}
                        onChange={(e) => onFormChange('nominalBphtbBayar', e.target.value)}
                        placeholder="Contoh: Rp 18.500.000 / Nihil"
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Kanal Pembayaran Pajak Daerah
                      </label>
                      <input
                        type="text"
                        value={f.kanalBphtb}
                        onChange={(e) => onFormChange('kanalBphtb', e.target.value)}
                        placeholder="Bank Pembangunan Daerah / QRIS Pemda"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tanggal Pembayaran SSPD BPHTB
                      </label>
                      <input
                        type="date"
                        value={f.tglBayarBphtb}
                        onChange={(e) => onFormChange('tglBayarBphtb', e.target.value)}
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {ctxPnbp13 && (
                  <div className="grid grid-cols-1 gap-3 border-t border-emerald-200 pt-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                        Data Permohonan Keringanan PNBP Terutang (Permen ATR/BPN 13/2026)
                      </span>
                      <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        Perorangan/UMKM Bebas Lapkeu Teraudit
                      </span>
                    </div>
                    <div>
                      <label htmlFor="pnbp13-kategori" className="mb-1 block text-xs font-semibold text-slate-700">
                        Kategori Wajib Bayar
                      </label>
                      <select
                        id="pnbp13-kategori"
                        value={f.pnbpKategoriWajibBayar || 'perorangan_umkm'}
                        onChange={(e) => onFormChange('pnbpKategoriWajibBayar', e.target.value)}
                        className="h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm"
                      >
                        <option value="perorangan_umkm">Perorangan / UMKM (Non-BUMN/BUMD)</option>
                        <option value="badan_usaha">Badan Usaha / Badan Hukum Swasta</option>
                        <option value="bumn_bumd">BUMN / BUMD / Badan Penugasan</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pnbp13-bentuk" className="mb-1 block text-xs font-semibold text-slate-700">
                        Bentuk Keringanan Dimohon
                      </label>
                      <select
                        id="pnbp13-bentuk"
                        value={f.pnbpBentukKeringanan || 'pengangsuran'}
                        onChange={(e) => onFormChange('pnbpBentukKeringanan', e.target.value)}
                        className="h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm"
                      >
                        <option value="pengangsuran">Pengangsuran / Cicilan (s.d. 5 Thn / PSN 18 Thn)</option>
                        <option value="penundaan">Penundaan Bayar (s.d. 24 Bln + Komitmen Rp100rb/thn)</option>
                        <option value="pengurangan">Pengurangan (Persetujuan Menkeu — Ps. 21)</option>
                        <option value="pembebasan">Pembebasan (Persetujuan Menkeu — Ps. 21)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pnbp13-sumber" className="mb-1 block text-xs font-semibold text-slate-700">
                        Sumber Tagihan PNBP Terutang
                      </label>
                      <select
                        id="pnbp13-sumber"
                        value={f.pnbpSumberTagihan || 'sps'}
                        onChange={(e) => onFormChange('pnbpSumberTagihan', e.target.value)}
                        className="h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm"
                      >
                        <option value="sps">Surat Perintah Setor (SPS)</option>
                        <option value="sk_kurang_bayar">SK PNBP Kurang Bayar (Hasil Pemeriksaan)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pnbp13-nominal" className="mb-1 block text-xs font-semibold text-slate-700">
                        Nominal PNBP Terutang (Rp)
                      </label>
                      <input
                        id="pnbp13-nominal"
                        type="text"
                        inputMode="numeric"
                        value={f.pnbpNominalTerutang || ''}
                        onChange={(e) => onFormChange('pnbpNominalTerutang', e.target.value)}
                        placeholder="Contoh: 6000000"
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="pnbp13-nosps" className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor SPS / SK PNBP Kurang Bayar
                      </label>
                      <input
                        id="pnbp13-nosps"
                        type="text"
                        value={f.pnbpNoSps || ''}
                        onChange={(e) => onFormChange('pnbpNoSps', e.target.value)}
                        placeholder="Contoh: SPS-2026/08412"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="pnbp13-jatuhtempo" className="mb-1 block text-xs font-semibold text-slate-700">
                        Tanggal Jatuh Tempo SPS / SK
                      </label>
                      <input
                        id="pnbp13-jatuhtempo"
                        type="date"
                        value={f.pnbpTglJatuhTempo || ''}
                        onChange={(e) => onFormChange('pnbpTglJatuhTempo', e.target.value)}
                        className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="pnbp13-layanan" className="mb-1 block text-xs font-semibold text-slate-700">
                        Jenis Layanan Pertanahan Asal
                      </label>
                      <input
                        id="pnbp13-layanan"
                        type="text"
                        value={f.pnbpLayananTerkait || ''}
                        onChange={(e) => onFormChange('pnbpLayananTerkait', e.target.value)}
                        placeholder="Contoh: Pengukuran & Pendaftaran Pertama Kali"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="pnbp13-durasi" className="mb-1 block text-xs font-semibold text-slate-700">
                          Durasi (Bulan)
                        </label>
                        <input
                          id="pnbp13-durasi"
                          type="number"
                          min={1}
                          max={216}
                          value={f.pnbpDurasiBulan || '12'}
                          onChange={(e) => onFormChange('pnbpDurasiBulan', e.target.value)}
                          className="font-mono-num h-10 w-full rounded-md border border-slate-300 px-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="pnbp13-frek" className="mb-1 block text-xs font-semibold text-slate-700">
                          Frekuensi Bayar
                        </label>
                        <select
                          id="pnbp13-frek"
                          value={f.pnbpFrekuensiCicilan || 'bulanan'}
                          onChange={(e) => onFormChange('pnbpFrekuensiCicilan', e.target.value)}
                          className="h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                        >
                          <option value="bulanan">Bulanan</option>
                          <option value="triwulanan">Triwulanan</option>
                          <option value="semesteran">Semesteran</option>
                          <option value="tahunan">Tahunan (Min. 1×/thn)</option>
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="pnbp13-uraian" className="mb-1 block text-xs font-semibold text-slate-700">
                        Penjelasan Kemampuan Keuangan / Alasan Kesulitan (Masuk ke [PNBP-13A, 13B, 13D])
                      </label>
                      <textarea
                        id="pnbp13-uraian"
                        rows={3}
                        value={f.pnbpUraianKesulitan || ''}
                        onChange={(e) => onFormChange('pnbpUraianKesulitan', e.target.value)}
                        placeholder="Tuliskan dengan bahasa sederhana kondisi keuangan/bencana/daerah terpencil/penurunan usaha Anda..."
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SECTION D: Ceklis Mandiri Persyaratan Loket (3-zone card) */}
        {showSyarat && (
        <div
          id="section-d-ceklis"
          className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 hc-surface">
            <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[var(--action-primary)]">
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>D. Ceklis Mandiri Persyaratan Loket ({resolved.requirements.length})</span>
            </h3>
            <span className="text-xs text-slate-600 hc-muted">Tersinkron ke Ceklis Loket</span>
          </div>

          <div className="space-y-1.5 p-4">
            {resolved.requirements.map((req, idx) => {
              const key = `${srv.id}_req_${idx}`;
              const checked = Boolean(state.manualChecks[key]);
              return (
                <label
                  key={key}
                  className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/50 text-slate-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  } hc-card`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleManualCheck(key)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-700"
                  />
                  <span className="leading-relaxed">
                    <span className="font-mono-num mr-1.5 text-[11px] text-slate-500">
                      {idx + 1}.
                    </span>
                    {req}
                  </span>
                </label>
              );
            })}
          </div>

          {/* Footer Zone: Automatic companion documents summary */}
          <div className="border-t border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] px-4 py-3 text-xs text-emerald-950 hc-alert">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--state-healthy)]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Dokumen Otomatis yang Dicetak Sistem:</span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed">
              Surat Permohonan Resmi + Ceklis Loket +{' '}
              {companions
                .map((k) => COMPANION_CATALOG[k]?.title || k)
                .join(', ')}
            </p>
          </div>
        </div>
        )}

        {/* Step Navigation Footer */}
        {(onBackStep || onNextStep) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            {onBackStep ? (
              <button
                type="button"
                onClick={onBackStep}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 hc-card"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{backStepLabel}</span>
              </button>
            ) : (
              <span />
            )}
            {onNextStep && (
              <button
                type="button"
                onClick={onNextStep}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-md bg-[var(--action-primary)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--action-primary-hover)] hc-active"
              >
                <span>{nextStepLabel}</span>
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
