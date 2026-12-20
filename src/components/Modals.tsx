import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Compass, X } from 'lucide-react';
import { getServiceById, GLOSSARY } from '../data/services';
import { evaluateWizardRecommendation } from '../logic/serviceResolver';

interface WizardModalProps {
  open: boolean;
  onClose: () => void;
  onSelectService: (serviceId: string) => void;
}

export const WizardModal: React.FC<WizardModalProps> = ({
  open,
  onClose,
  onSelectService,
}) => {
  const [step1, setStep1] = useState<'sudah' | 'belum' | 'ukur'>('sudah');
  const [step2, setStep2] = useState<string>('alih');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const recommendedId = evaluateWizardRecommendation(step1, step2);
  const recommendedSrv = getServiceById(recommendedId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Asisten Pilih Layanan"
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#b5851d]" />
            <h2 className="text-sm font-bold text-slate-900">Asisten Pemilihan Layanan (3 Langkah)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {/* Step 1 */}
          <div>
            <div className="mb-2 font-bold text-slate-800">
              1. Apakah bidang tanah sudah memiliki Sertipikat?
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { id: 'sudah', label: 'Sudah Bersertipikat' },
                { id: 'belum', label: 'Belum Bersertipikat' },
                { id: 'ukur', label: 'Butuh Pengukuran' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const next = opt.id as 'sudah' | 'belum' | 'ukur';
                    setStep1(next);
                    if (next === 'belum') setStep2('daftar');
                    else if (next === 'ukur') setStep2('ukur_luas');
                    else setStep2('alih');
                  }}
                  className={`rounded-md border px-3 py-2.5 text-left font-semibold transition-colors ${
                    step1 === opt.id
                      ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hc-card'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2 */}
          <div>
            <div className="mb-2 font-bold text-slate-800">2. Apa tujuan utama permohonan Anda?</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {step1 === 'belum' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setStep2('daftar')}
                    className={`rounded-md border px-3 py-2 text-left font-medium ${
                      step2 === 'daftar'
                        ? 'border-[#183a63] bg-[#183a63]/10 font-semibold text-[#183a63]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Pengakuan Hak Bekas Adat (SPPFBT 20 Th)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep2('negara')}
                    className={`rounded-md border px-3 py-2 text-left font-medium ${
                      step2 === 'negara'
                        ? 'border-[#183a63] bg-[#183a63]/10 font-semibold text-[#183a63]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Pemberian Hak Milik atas Tanah Negara
                  </button>
                </>
              ) : step1 === 'ukur' ? (
                <button
                  type="button"
                  onClick={() => setStep2('ukur_luas')}
                  className="rounded-md border border-[#183a63] bg-[#183a63]/10 px-3 py-2 text-left font-semibold text-[#183a63] sm:col-span-2"
                >
                  Pengukuran &amp; Pemetaan Kadastral Bidang (PBT)
                </button>
              ) : (
                [
                  { id: 'alih', label: 'Balik Nama / Jual Beli / Waris / Hibah' },
                  { id: 'ubah', label: 'Pemecahan / Pemisahan / Penggabungan' },
                  { id: 'hilang', label: 'Penggantian Sertipikat Hilang / Rusak' },
                  { id: 'cek', label: 'Pengecekan Sertipikat / SKPT / Informasi' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStep2(opt.id)}
                    className={`rounded-md border px-3 py-2 text-left font-medium ${
                      step2 === opt.id
                        ? 'border-[#183a63] bg-[#183a63]/10 font-semibold text-[#183a63]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Step 3: Recommendation */}
          <div className="rounded-md border border-emerald-300 bg-emerald-50/70 p-3.5 hc-alert">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              3. Rekomendasi Layanan Utama
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              [{recommendedSrv.id.toUpperCase()}] {recommendedSrv.name}
            </div>
            <p className="mt-1 text-xs text-slate-600 hc-muted">
              SLA: <strong>{recommendedSrv.sla}</strong> · {recommendedSrv.dasar}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 hc-card"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectService(recommendedSrv.id);
              onClose();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#183a63] px-4 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
          >
            <span>Gunakan Layanan Ini</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
}

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Kamus Istilah Pertanahan"
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#183a63]" />
            <h2 className="text-sm font-bold text-slate-900">
              Kamus Singkat Istilah Pertanahan ({GLOSSARY.length} Istilah)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="workspace-scroll flex-1 divide-y divide-slate-100 overflow-y-auto px-5 py-2">
          {GLOSSARY.map(([term, def], idx) => (
            <div key={idx} className="py-3">
              <div className="text-xs font-bold text-[#183a63]">{term}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">{def}</p>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md bg-[#183a63] px-4 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
