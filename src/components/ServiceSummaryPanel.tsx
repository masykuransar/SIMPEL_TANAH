import React from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FlowStep, ResolvedServiceConfig } from '../types';
import { FLOW_STEPS } from '../data/flowSteps';
import { isMapEnabledService, SERVICE_SCHEMES, SERVICES } from '../data/services';

interface ServiceSummaryPanelProps {
  resolved: ResolvedServiceConfig;
  companionCount: number;
  coreFilled?: number;
  onSelectScheme: (serviceId: string, schemeId: string) => void;
  onOpenWizard: () => void;
  onNextStep: () => void;
  onOpenMobilePicker?: () => void;
  onOpenCalculator?: () => void;
  onOpenMap?: () => void;
  onSelectStep?: (step: FlowStep) => void;
  onOpenPnbp13?: () => void;
  onOpenCalcPnbp13?: () => void;
}

export const ServiceSummaryPanel: React.FC<ServiceSummaryPanelProps> = ({
  resolved,
  companionCount,
  coreFilled = 0,
  onSelectScheme,
  onOpenWizard,
  onNextStep,
  onOpenMobilePicker,
  onOpenCalculator,
  onOpenMap,
  onSelectStep,
  onOpenPnbp13,
  onOpenCalcPnbp13,
}) => {
  const srv = resolved.service;
  const schemeDef = SERVICE_SCHEMES[srv.id];
  const mapReady = isMapEnabledService(srv.id);
  const isPnbp13Active = srv.id === 's75';

  return (
    <section className="workspace-scroll h-full overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Step Heading */}
        <div className="flex items-start gap-3 sm:gap-4">
          <span
            aria-hidden="true"
            className="font-mono-num flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--action-primary)] text-xl font-bold text-[#f3d17c] shadow-sm"
          >
            1
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a6412] hc-muted">
              Langkah 1 dari 4
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              Pilih Layanan Pertanahan
            </h1>
            <p className="mt-1 text-sm text-slate-600 hc-muted sm:text-[15px]">
              Pastikan layanan dan skema sudah tepat sebelum mengisi formulir.
            </p>
          </div>
        </div>

        {/* 3-Zone Service Summary Card (UX Movement §5.1 + §8.2) */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          {/* Header Zone */}
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 hc-surface">
            {onOpenMobilePicker && (
              <button
                type="button"
                onClick={onOpenMobilePicker}
                className="mb-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[var(--action-primary)] bg-white px-4 text-sm font-semibold text-[var(--action-primary)] hover:bg-slate-50 lg:hidden hc-card"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Cari atau Ganti Layanan ({SERVICES.length})</span>
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono-num rounded bg-[var(--action-primary)] px-2 py-0.5 font-bold uppercase text-[#f3d17c]">
                {srv.id}
              </span>
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-800 hc-card">
                SLA: {resolved.sla}
              </span>
              {mapReady && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-semibold text-amber-900 hc-card">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>Mendukung Peta</span>
                </span>
              )}
              {resolved.outputBadge && (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-[var(--state-healthy-bg)] px-2 py-0.5 font-semibold text-[var(--state-healthy)] hc-card">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>{resolved.outputBadge}</span>
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-lg font-bold leading-snug text-slate-900 sm:text-xl">
              {srv.name}
            </h2>
          </div>

          {/* Body Zone */}
          <div className="space-y-4 p-5">
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex flex-col gap-0.5 pb-2.5 sm:flex-row sm:gap-3">
                <dt className="w-36 shrink-0 font-semibold text-slate-600 hc-muted">
                  Dasar Hukum
                </dt>
                <dd className="text-slate-800">{srv.dasar}</dd>
              </div>
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-3">
                <dt className="w-36 shrink-0 font-semibold text-slate-600 hc-muted">
                  Tujuan Surat
                </dt>
                <dd className="font-semibold text-slate-900">{resolved.tujuanSurat}</dd>
              </div>
            </dl>

            {/* Scheme Selector with Immediate Consequence Box (§8.3) */}
            {schemeDef && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 hc-surface">
                <label
                  htmlFor="step1-scheme-select"
                  className="block text-sm font-bold text-[var(--action-primary)]"
                >
                  {schemeDef.title}
                </label>
                <select
                  id="step1-scheme-select"
                  value={resolved.scheme?.id || schemeDef.items[0].id}
                  onChange={(e) => onSelectScheme(srv.id, e.target.value)}
                  className="mt-2 h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[var(--action-primary)]"
                >
                  {schemeDef.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {resolved.scheme?.note && (
                  <p className="mt-2.5 rounded border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 hc-alert">
                    <strong className="text-slate-900">Konsekuensi skema:</strong>{' '}
                    {resolved.scheme.note}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer Zone */}
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:items-center hc-surface">
            <span className="text-xs text-slate-600 hc-muted">
              {coreFilled > 0
                ? `Draf tersimpan: ${coreFilled}/6 data inti sudah terisi.`
                : 'Draf tersimpan otomatis di perangkat ini.'}
            </span>
            <button
              type="button"
              onClick={onNextStep}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--action-primary)] px-6 text-base font-bold text-white transition-colors hover:bg-[var(--action-primary-hover)] hc-active"
            >
              <span>{coreFilled > 0 ? 'Lanjutkan Isi Data' : 'Lanjut: Isi Data'}</span>
              <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Highlight Regulasi Baru: Permen ATR/BPN Nomor 13 Tahun 2026 */}
        {!isPnbp13Active ? (
          <div className="overflow-hidden rounded-lg border border-emerald-300 bg-white shadow-sm hc-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-[var(--state-healthy-bg)] px-4 py-2.5 hc-alert">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--state-healthy)]">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Fitur Baru · Permen ATR/BPN No. 13 Tahun 2026</span>
              </div>
              <span className="font-mono-num rounded bg-[var(--action-primary)] px-2 py-0.5 text-[11px] font-bold text-[#f3d17c]">
                s75
              </span>
            </div>
            <div className="space-y-3 p-4">
              <div>
                <h3 className="text-base font-extrabold leading-snug text-slate-900">
                  Biaya PNBP Terasa Berat? Kini Bisa Cicil s.d. 5 Tahun atau Tunda s.d. 24 Bulan
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-700 hc-muted">
                  Jika <strong>SPS</strong> atau <strong>SK Kurang Bayar</strong> sudah terbit dan sulit dibayar sekaligus karena bencana, daerah terpencil/tanpa internet, kondisi ekonomi, atau UMKM, Anda berhak mengajukan keringanan resmi.
                </p>
              </div>
              <ul className="flex flex-wrap gap-2 text-xs font-semibold text-slate-800">
                <li className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-950 hc-card">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--state-healthy)]" aria-hidden="true" />
                  <span>Perorangan / UMKM tanpa Lapkeu rumit</span>
                </li>
                <li className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-950 hc-card">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--state-healthy)]" aria-hidden="true" />
                  <span>Layanan tanah tetap diproses (Ps. 23)</span>
                </li>
                <li className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-sky-950 hc-card">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
                  <span>Tunda: Rp100rb/thn potong pokok</span>
                </li>
              </ul>
              <div className="flex flex-col gap-2 pt-0.5 sm:flex-row">
                {onOpenPnbp13 && (
                  <button
                    type="button"
                    onClick={onOpenPnbp13}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--action-primary-hover)] hc-active"
                  >
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Ajukan Keringanan / Cicilan (s75)</span>
                  </button>
                )}
                {(onOpenCalcPnbp13 || onOpenCalculator) && (
                  <button
                    type="button"
                    onClick={onOpenCalcPnbp13 || onOpenCalculator}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[var(--action-primary)] bg-white px-4 text-sm font-semibold text-[var(--action-primary)] transition-colors hover:bg-slate-50 hc-card"
                  >
                    <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Simulasi Cicilan &amp; Syarat</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-lg border border-emerald-300 bg-[var(--state-healthy-bg)] p-4 text-sm text-emerald-950 sm:flex-row sm:items-center sm:justify-between hc-alert">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-bold text-[var(--state-healthy)]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kemudahan Perorangan / UMKM Aktif (Permen 13/2026)</span>
              </div>
              <p className="text-xs leading-relaxed">
                Layanan tanah tetap berjalan setelah disetujui (Pasal 23). Tidak perlu Laporan Keuangan teraudit — cukup <strong>Penjelasan Kemampuan Keuangan</strong>.
              </p>
            </div>
            {(onOpenCalcPnbp13 || onOpenCalculator) && (
              <button
                type="button"
                onClick={onOpenCalcPnbp13 || onOpenCalculator}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-emerald-700 bg-white px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 hc-card"
              >
                <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Hitung Simulasi Cicilan</span>
              </button>
            )}
          </div>
        )}

        {/* Wizard Helper Card (tetap terlihat di atas ringkasan) */}
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between hc-card">
          <div>
            <div className="text-sm font-bold text-slate-900">
              Belum yakin layanan yang tepat?
            </div>
            <p className="text-sm text-slate-600 hc-muted">
              Jawab 2 pertanyaan singkat untuk mendapatkan rekomendasi layanan.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md border border-[var(--action-primary)] bg-white px-4 text-sm font-semibold text-[var(--action-primary)] transition-colors hover:bg-[#183a63]/5 hc-card"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pakai Asisten</span>
          </button>
        </div>

        {/* Ringkasan Cepat Paket Layanan (satu-satunya tempat info syarat & berkas) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3.5 hc-card">
            <div className="flex items-start gap-1 text-[10px] font-bold uppercase leading-tight tracking-wide text-slate-600 hc-muted sm:items-center sm:gap-1.5 sm:text-[11px]">
              <Clock className="mt-px h-3 w-3 shrink-0 text-[var(--action-primary)] sm:mt-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Perkiraan Waktu</span>
            </div>
            <p className="mt-1 text-xs font-bold leading-snug text-slate-900 sm:mt-1.5 sm:text-sm">
              {resolved.sla}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3.5 hc-card">
            <div className="flex items-start gap-1 text-[10px] font-bold uppercase leading-tight tracking-wide text-slate-600 hc-muted sm:items-center sm:gap-1.5 sm:text-[11px]">
              <ClipboardCheck className="mt-px h-3 w-3 shrink-0 text-[var(--action-primary)] sm:mt-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Syarat Loket</span>
            </div>
            <p className="font-mono-num mt-1 text-xs font-bold leading-snug text-slate-900 sm:mt-1.5 sm:text-sm">
              {resolved.requirements.length} syarat
            </p>
            <p className="mt-0.5 hidden text-xs text-slate-600 hc-muted sm:block">
              Siap dicek di langkah 3.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3.5 hc-card">
            <div className="flex items-start gap-1 text-[10px] font-bold uppercase leading-tight tracking-wide text-slate-600 hc-muted sm:items-center sm:gap-1.5 sm:text-[11px]">
              <FileText className="mt-px h-3 w-3 shrink-0 text-[var(--action-primary)] sm:mt-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Berkas Otomatis</span>
            </div>
            <p className="font-mono-num mt-1 text-xs font-bold leading-snug text-slate-900 sm:mt-1.5 sm:text-sm">
              {2 + companionCount} dokumen
            </p>
            <p className="mt-0.5 hidden text-xs text-slate-600 hc-muted sm:block">
              {companionCount > 0
                ? `Permohonan, ceklis, ${companionCount} pendamping.`
                : 'Permohonan dan ceklis loket.'}
            </p>
          </div>
        </div>

        {/* Pintasan Cepat */}
        {(onOpenCalculator || onOpenMap) && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-600 hc-muted">
              Pintasan
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {onOpenCalculator && (
                <button
                  type="button"
                  onClick={onOpenCalculator}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-left text-sm font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 hc-card"
                >
                  <Calculator
                    className="h-4 w-4 shrink-0 text-[var(--action-primary)]"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">Hitung PNBP, pajak &amp; TAK</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                </button>
              )}
              {onOpenMap && (
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-left text-sm font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 hc-card"
                >
                  <MapPin
                    className="h-4 w-4 shrink-0 text-[var(--action-primary)]"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">Buka peta &amp; sketsa bidang</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Peta Alur 4 Langkah */}
        {onSelectStep && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="mb-3 text-[11px] font-bold uppercase tracking-wide text-slate-600 hc-muted">
              Alur Pengajuan
            </div>
            <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {FLOW_STEPS.map((item) => {
                const active = item.step === 1;
                return (
                  <li key={item.step}>
                    <button
                      type="button"
                      onClick={() => onSelectStep(item.step)}
                      aria-current={active ? 'step' : undefined}
                      className={`flex h-full min-h-[64px] w-full items-start gap-2.5 rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100 hc-card'
                      }`}
                    >
                      <span
                        className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold ${
                          active
                            ? 'bg-[#f3d17c] text-[var(--action-primary)]'
                            : 'border border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {item.step}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold leading-tight">
                          {item.shortLabel}
                        </span>
                        <span
                          className={`mt-0.5 block text-xs leading-snug ${
                            active ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {item.description}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <p className="text-center text-xs text-slate-600 hc-muted">
          Anjungan Mandiri {SERVICES.length} Layanan Pertanahan Indonesia.
        </p>
      </div>
    </section>
  );
};
