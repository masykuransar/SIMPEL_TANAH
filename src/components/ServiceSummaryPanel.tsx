import React from 'react';
import { ChevronRight, Compass, FileText, Search } from 'lucide-react';
import type { ResolvedServiceConfig } from '../types';
import { SERVICE_SCHEMES } from '../data/services';

interface ServiceSummaryPanelProps {
  resolved: ResolvedServiceConfig;
  companionCount: number;
  onSelectScheme: (serviceId: string, schemeId: string) => void;
  onOpenWizard: () => void;
  onNextStep: () => void;
  onOpenMobilePicker?: () => void;
}

export const ServiceSummaryPanel: React.FC<ServiceSummaryPanelProps> = ({
  resolved,
  companionCount,
  onSelectScheme,
  onOpenWizard,
  onNextStep,
  onOpenMobilePicker,
}) => {
  const srv = resolved.service;
  const schemeDef = SERVICE_SCHEMES[srv.id];

  return (
    <section className="workspace-scroll h-full overflow-y-auto bg-[#f8f9fb] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Step Heading */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#183a63] text-lg font-bold text-[#f3d17c]"
            >
              1
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight text-slate-900 sm:text-xl">
                Pilih Layanan Pertanahan
              </h1>
              <p className="text-sm text-slate-600 hc-muted">
                Pilih layanan dari daftar, sesuaikan skema bila ada, lalu lanjut isi data.
              </p>
            </div>
          </div>
        </div>

        {/* Selected Service Summary Card */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 hc-card">
          {onOpenMobilePicker && (
            <button
              type="button"
              onClick={onOpenMobilePicker}
              className="mb-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#183a63] bg-[#183a63]/5 px-4 text-sm font-semibold text-[#183a63] hover:bg-[#183a63]/10 lg:hidden hc-card"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Cari atau Ganti Layanan (73)</span>
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono-num rounded bg-[#183a63] px-2 py-0.5 text-xs font-bold uppercase text-[#f3d17c]">
              {srv.id}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-700 hc-muted">
              SLA: <strong className="text-slate-900">{resolved.sla}</strong>
            </span>
            {resolved.outputBadge && (
              <>
                <span className="text-slate-300">|</span>
                <span className="font-semibold text-emerald-700">
                  {resolved.outputBadge}
                </span>
              </>
            )}
          </div>

          <h2 className="mt-2.5 text-lg font-bold leading-snug text-slate-900 sm:text-xl">
            {srv.name}
          </h2>

          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="w-32 shrink-0 font-semibold text-slate-600 hc-muted">
                Dasar Hukum
              </dt>
              <dd className="text-slate-800">{srv.dasar}</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="w-32 shrink-0 font-semibold text-slate-600 hc-muted">
                Tujuan Surat
              </dt>
              <dd className="font-medium text-slate-900">{resolved.tujuanSurat}</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="w-32 shrink-0 font-semibold text-slate-600 hc-muted">
                Berkas Otomatis
              </dt>
              <dd className="inline-flex items-center gap-1.5 text-slate-800">
                <FileText className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                <span>
                  Surat Permohonan, Ceklis Loket, dan {companionCount} surat pendamping
                </span>
              </dd>
            </div>
          </dl>

          {/* Scheme Selector moved from Form to Step 1 */}
          {schemeDef && (
            <div className="mt-5 border-t border-slate-200 pt-4">
              <label
                htmlFor="step1-scheme-select"
                className="block text-sm font-bold text-[#183a63]"
              >
                {schemeDef.title}
              </label>
              <select
                id="step1-scheme-select"
                value={resolved.scheme?.id || schemeDef.items[0].id}
                onChange={(e) => onSelectScheme(srv.id, e.target.value)}
                className="mt-2 h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#183a63]"
              >
                {schemeDef.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              {resolved.scheme?.note && (
                <p className="mt-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-700 hc-alert">
                  {resolved.scheme.note}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Wizard Helper */}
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
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md border border-[#183a63] bg-white px-4 text-sm font-semibold text-[#183a63] transition-colors hover:bg-[#183a63]/5 hc-card"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pakai Asisten</span>
          </button>
        </div>

        {/* Primary Next Step CTA */}
        <div className="flex flex-col-reverse items-stretch gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600 hc-muted">
            Anjungan Mandiri 73 Layanan. Sinkronisasi Regulasi ATR/BPN 2026 (v2.12).
          </p>
          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#183a63] px-6 text-base font-bold text-white transition-colors hover:bg-[#122c4d] hc-active"
          >
            <span>Lanjut: Isi Data</span>
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
