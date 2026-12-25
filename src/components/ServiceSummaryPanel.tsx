import React from 'react';
import { CheckCircle2, ChevronRight, Compass, FileText, MapPin, Search } from 'lucide-react';
import type { ResolvedServiceConfig } from '../types';
import { isMapEnabledService, SERVICE_SCHEMES, SERVICES } from '../data/services';

interface ServiceSummaryPanelProps {
  resolved: ResolvedServiceConfig;
  companionCount: number;
  coreFilled?: number;
  onSelectScheme: (serviceId: string, schemeId: string) => void;
  onOpenWizard: () => void;
  onNextStep: () => void;
  onOpenMobilePicker?: () => void;
}

export const ServiceSummaryPanel: React.FC<ServiceSummaryPanelProps> = ({
  resolved,
  companionCount,
  coreFilled = 0,
  onSelectScheme,
  onOpenWizard,
  onNextStep,
  onOpenMobilePicker,
}) => {
  const srv = resolved.service;
  const schemeDef = SERVICE_SCHEMES[srv.id];
  const mapReady = isMapEnabledService(srv.id);

  return (
    <section className="workspace-scroll h-full overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Step Heading */}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-lg font-bold text-[#f3d17c]"
          >
            1
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight text-slate-900 sm:text-xl">
              Pilih Layanan Pertanahan
            </h1>
            <p className="text-sm text-slate-600 hc-muted">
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
              <div className="flex flex-col gap-0.5 pt-2.5 sm:flex-row sm:gap-3">
                <dt className="w-36 shrink-0 font-semibold text-slate-600 hc-muted">
                  Paket Otomatis
                </dt>
                <dd className="inline-flex items-center gap-1.5 text-slate-800">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>
                    Surat Permohonan, Ceklis Loket, dan <strong>{companionCount}</strong> surat pendamping
                  </span>
                </dd>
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
                : `${resolved.requirements.length} syarat loket siap dicek di langkah 3.`}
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

        {/* Wizard Helper Card */}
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

        <p className="text-center text-xs text-slate-600 hc-muted">
          Anjungan Mandiri {SERVICES.length} Layanan Pertanahan Indonesia.
        </p>
      </div>
    </section>
  );
};
