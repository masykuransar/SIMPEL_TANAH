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
} from 'lucide-react';
import type { AppState, FormDataState, ResolvedServiceConfig } from '../types';
import { BITUNG_WILAYAH } from '../data/bitungWilayah';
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
  const [expandedAlerts, setExpandedAlerts] = useState<Record<number, boolean>>({});
  const [wnaBidangCount, setWnaBidangCount] = useState(1);

  const f = state.form;
  const srv = resolved.service;
  const schemeDef = SERVICE_SCHEMES[srv.id];
  const mapEnabled = isMapEnabledService(srv.id);
  const mapProfile = MAP_SERVICE_PROFILES[srv.id];
  const isTakService = TAK_FIELD_SERVICES.includes(srv.id);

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

  // Cascading Kelurahan list
  const kelurahanList = useMemo(() => {
    return f.kec ? BITUNG_WILAYAH[f.kec] || [] : [];
  }, [f.kec]);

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

          {/* 6-Field Readiness Progress Bar */}
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 hc-muted">
                Kelengkapan Data Inti Formulir
              </span>
              <span className="font-mono-num font-semibold text-slate-900">
                {filledCore}/6 ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all duration-200 ${
                  filledCore === 6 ? 'bg-emerald-600' : 'bg-[#183a63]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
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

        {/* Regulatory Alerts (Collapsible by default for long text so form stays accessible) */}
        {showSyarat && resolved.alerts.length > 0 && (() => {
          const longAlertIndices = resolved.alerts
            .map((al, i) => (al.text.length > 140 ? i : -1))
            .filter((i) => i >= 0);
          const allLongExpanded =
            longAlertIndices.length > 0 &&
            longAlertIndices.every((i) => Boolean(expandedAlerts[i]));

          return (
            <div className="space-y-1.5">
              {longAlertIndices.length > 1 && (
                <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-600 hc-muted">
                  <span className="font-semibold">
                    Catatan Regulasi ({resolved.alerts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (allLongExpanded) {
                        setExpandedAlerts({});
                      } else {
                        const next: Record<number, boolean> = {};
                        longAlertIndices.forEach((i) => {
                          next[i] = true;
                        });
                        setExpandedAlerts(next);
                      }
                    }}
                    className="font-semibold text-[#183a63] hover:underline"
                  >
                    {allLongExpanded ? 'Ringkas semua' : 'Buka semua'}
                  </button>
                </div>
              )}

              {resolved.alerts.map((al, idx) => {
                const Icon = ALERT_ICONS[al.level];
                const isLong = al.text.length > 140;
                const isOpen = !isLong || Boolean(expandedAlerts[idx]);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3 py-2 text-xs leading-relaxed hc-alert ${
                      ALERT_STYLES[al.level]
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                          <span className="font-bold">{al.title}</span>
                          {isLong && (
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() =>
                                setExpandedAlerts((prev) => ({ ...prev, [idx]: !prev[idx] }))
                              }
                              className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold underline decoration-current/40 underline-offset-2 opacity-90 hover:opacity-100"
                            >
                              <span>{isOpen ? 'Ringkas' : 'Selengkapnya'}</span>
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        <div
                          className={`mt-0.5 opacity-95 ${
                            isOpen ? '' : 'line-clamp-2'
                          }`}
                        >
                          {al.text}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Dynamic Condition Toggles */}
        {showSyarat && resolved.toggles.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 hc-muted">
              Kondisi Khusus &amp; Opsi Berkas Otomatis
            </h3>
            <div className="space-y-2">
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

        {/* Active Companion Documents List */}
        {showSyarat && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
              Surat Pendamping Aktif ({companions.length})
            </h3>
            <span className="text-[11px] text-slate-500 hc-muted">Terisi otomatis dari formulir</span>
          </div>
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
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

        {/* SECTION A: Identitas Pemohon */}
        {showData && (
        <>
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold uppercase tracking-wider text-[#183a63]">
            A. Identitas Pemohon / Kuasa
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                placeholder="7172xxxxxxxxxxxx"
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

        {/* SECTION B: Data Bidang Tanah */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#183a63]">
              B. Data Bidang Tanah &amp; Objek
            </h3>
            <span className="text-[11px] text-slate-500">8 Kecamatan · 69 Kelurahan Kota Bitung</span>
          </div>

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
                Kecamatan (Kota Bitung) <span className="text-red-600">*</span>
              </label>
              <select
                value={f.kec}
                onChange={(e) => {
                  const nextKec = e.target.value;
                  onFormChange('kec', nextKec);
                  if (f.kel && !(BITUNG_WILAYAH[nextKec] || []).includes(f.kel)) {
                    onFormChange('kel', '');
                  }
                }}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63]"
              >
                <option value="">-- Pilih Kecamatan --</option>
                {Object.keys(BITUNG_WILAYAH).map((kec) => (
                  <option key={kec} value={kec}>
                    {kec}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kelurahan <span className="text-red-600">*</span>
              </label>
              <select
                value={f.kel}
                disabled={!f.kec}
                onChange={(e) => onFormChange('kel', e.target.value)}
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#183a63] disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {f.kec ? '-- Pilih Kelurahan --' : '-- Pilih Kecamatan Dahulu --'}
                </option>
                {kelurahanList.map((kel) => (
                  <option key={kel} value={kel}>
                    {kel}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Letak / Jalan / Lingkungan Tanah
              </label>
              <input
                type="text"
                value={f.letak}
                onChange={(e) => onFormChange('letak', e.target.value)}
                placeholder="Contoh: Jl. Wolter Monginsidi, Lingkungan II"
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
                placeholder="Contoh: SHM No. 00123 / Girian"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                NIB / Nomor SU / GS
              </label>
              <input
                type="text"
                value={f.nib}
                onChange={(e) => onFormChange('nib', e.target.value)}
                placeholder="Contoh: NIB 18.02.01.01.00456"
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
                Penggunaan Tanah Saat Ini
              </label>
              <input
                type="text"
                value={f.penggunaan}
                onChange={(e) => onFormChange('penggunaan', e.target.value)}
                placeholder="Rumah Tinggal / Kebun / Usaha / Ruko"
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
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tahun Mulai Menguasai &amp; Tanggal Surat
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={f.tahunKuasai}
                  onChange={(e) => onFormChange('tahunKuasai', e.target.value)}
                  placeholder="Tahun (mis. 2002)"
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

        {/* SECTION C: Batas Bidang & Saksi */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold uppercase tracking-wider text-[#183a63]">
            C. Batas-Batas Bidang &amp; Saksi (Pasal 19A / Lampiran III)
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                placeholder="Maria Lengkong / 46 Tahun / Ibu Rumah Tangga"
                className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
              />
            </div>
          </div>
        </div>

        {/* Collapsible: Badan Hukum / Instansi / Pihak Khusus */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <button
            type="button"
            onClick={() => setShowAdvancedParty((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#183a63]" />
              <span>Data Tambahan: Badan Hukum / Kuasa / Bank / Nomor Akta</span>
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
                  placeholder="PT / Yayasan / Pemkot / BUMN"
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
                  placeholder="Direktur Utama / Ketua / Kepala Dinas"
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
                  Pihak Lain (Kreditur / Penerima Kuasa / Nazhir)
                </label>
                <input
                  type="text"
                  value={f.pihakLain}
                  onChange={(e) => onFormChange('pihakLain', e.target.value)}
                  placeholder="Nama penerima kuasa / kreditur bank / nazhir"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Nomor Dokumen Pendukung (Akta / SK / Putusan / Laporan Polisi / AIW)
                </label>
                <input
                  type="text"
                  value={f.noDokPendukung}
                  onChange={(e) => onFormChange('noDokPendukung', e.target.value)}
                  placeholder="Contoh: AJB No. 12/2026 tanggal 10 Maret 2026"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#183a63]"
                />
              </div>
            </div>
          )}
        </div>
        </>
        )}

        {/* SECTION D: Ceklis Mandiri Persyaratan Loket */}
        {showSyarat && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[#183a63]">
              <FileCheck2 className="h-4 w-4" />
              <span>D. Ceklis Mandiri Persyaratan Loket ({resolved.requirements.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500">Tersinkron ke Ceklis Loket</span>
          </div>

          <div className="space-y-1.5">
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

          {/* Automatic companion documents summary inside Section D */}
          <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-950 hc-alert">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              <span>Dokumen Otomatis yang Dicetak Sistem:</span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed">
              Surat Permohonan Resmi + Ceklis Loket +{' '}
              {companions
                .map((k) => COMPANION_CATALOG[k]?.title || k)
                .join(' · ')}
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
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-md bg-[#183a63] px-5 text-sm font-bold text-white transition-colors hover:bg-[#122c4d] hc-active"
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
