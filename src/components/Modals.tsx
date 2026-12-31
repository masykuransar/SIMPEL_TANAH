import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, BookOpen, Compass, RotateCcw, X } from 'lucide-react';
import {
  getServiceById,
  GLOSSARY,
  GLOSSARY_CATEGORIES,
  GLOSSARY_STRUCTURED,
  SERVICES,
} from '../data/services';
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
  const [step1, setStep1] = useState<'sudah' | 'belum' | 'ukur' | 'pnbp'>('sudah');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Asisten Pilih Layanan"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Zone */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 hc-surface">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-[#f3d17c]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-snug text-slate-900">
                Asisten Pemilihan Layanan
              </h2>
              <p className="text-xs text-slate-600 hc-muted">
                Jawab 2 pertanyaan untuk mendapatkan layanan yang sesuai.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup asisten"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body Zone */}
        <div className="workspace-scroll flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 hc-muted">
              1. Kebutuhan Utama Anda
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                { id: 'sudah', label: 'Sudah Bersertipikat', sub: 'Balik nama, pecah, cek' },
                { id: 'belum', label: 'Belum Bersertipikat', sub: 'Pengakuan / pemberian hak' },
                { id: 'ukur', label: 'Butuh Pengukuran', sub: 'PBT & pemetaan kadastral' },
                { id: 'pnbp', label: 'Keringanan / Cicilan PNBP', sub: 'BARU: Permen 13/2026 & 25/2016' },
              ].map((opt) => {
                const active = step1 === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const next = opt.id as 'sudah' | 'belum' | 'ukur' | 'pnbp';
                      setStep1(next);
                      if (next === 'belum') setStep2('daftar');
                      else if (next === 'ukur') setStep2('ukur_luas');
                      else if (next === 'pnbp') setStep2('pnbp_13');
                      else setStep2('alih');
                    }}
                    className={`min-h-[56px] rounded-md border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                        : opt.id === 'pnbp'
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-50 hc-card'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    <span className="block text-sm font-bold leading-snug">{opt.label}</span>
                    <span
                      className={`mt-0.5 block text-xs ${
                        active ? 'text-slate-100' : opt.id === 'pnbp' ? 'text-emerald-800 hc-muted' : 'text-slate-500 hc-muted'
                      }`}
                    >
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 hc-muted">
              2. Kondisi / Tujuan Spesifik
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {step1 === 'pnbp' ? (
                <>
                  <button
                    type="button"
                    aria-pressed={step2 === 'pnbp_13'}
                    onClick={() => setStep2('pnbp_13')}
                    className={`min-h-[48px] rounded-md border px-3 py-2 text-left text-sm font-medium ${
                      step2 === 'pnbp_13'
                        ? 'border-[var(--action-primary)] bg-[#183a63]/10 font-bold text-[#183a63] hc-active'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    Sudah terbit SPS, berat bayar sekaligus / Bencana / UMKM (Cicil s.d. 5 Thn / Tunda 24 Bln)
                  </button>
                  <button
                    type="button"
                    aria-pressed={step2 === 'pnbp_25'}
                    onClick={() => setStep2('pnbp_25')}
                    className={`min-h-[48px] rounded-md border px-3 py-2 text-left text-sm font-medium ${
                      step2 === 'pnbp_25'
                        ? 'border-[var(--action-primary)] bg-[#183a63]/10 font-bold text-[#183a63] hc-active'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    Belum terbit SPS &amp; Pihak Tertentu (MBR / Wakaf / MHA / Veteran / PNS — Tarif Rp0/50%)
                  </button>
                </>
              ) : step1 === 'belum' ? (
                <>
                  <button
                    type="button"
                    aria-pressed={step2 === 'daftar'}
                    onClick={() => setStep2('daftar')}
                    className={`min-h-[48px] rounded-md border px-3 py-2 text-left text-sm font-medium ${
                      step2 === 'daftar'
                        ? 'border-[var(--action-primary)] bg-[#183a63]/10 font-bold text-[#183a63] hc-active'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    Pengakuan Hak Bekas Adat (SPPFBT 20 Th)
                  </button>
                  <button
                    type="button"
                    aria-pressed={step2 === 'negara'}
                    onClick={() => setStep2('negara')}
                    className={`min-h-[48px] rounded-md border px-3 py-2 text-left text-sm font-medium ${
                      step2 === 'negara'
                        ? 'border-[var(--action-primary)] bg-[#183a63]/10 font-bold text-[#183a63] hc-active'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    Pemberian Hak Milik atas Tanah Negara
                  </button>
                </>
              ) : step1 === 'ukur' ? (
                <button
                  type="button"
                  onClick={() => setStep2('ukur_luas')}
                  className="min-h-[48px] rounded-md border border-[var(--action-primary)] bg-[#183a63]/10 px-3 py-2 text-left text-sm font-bold text-[#183a63] sm:col-span-2 hc-active"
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
                    aria-pressed={step2 === opt.id}
                    onClick={() => setStep2(opt.id)}
                    className={`min-h-[48px] rounded-md border px-3 py-2 text-left text-sm font-medium ${
                      step2 === opt.id
                        ? 'border-[var(--action-primary)] bg-[#183a63]/10 font-bold text-[#183a63] hc-active'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Structured Recommendation Card */}
          <div className="overflow-hidden rounded-md border border-emerald-300 bg-white hc-card">
            <div className="flex items-center justify-between border-b border-emerald-200 bg-[var(--state-healthy-bg)] px-3.5 py-2 text-xs font-bold text-[var(--state-healthy)] hc-alert">
              <span>3. Rekomendasi Layanan Utama</span>
              <span className="font-mono-num rounded bg-white px-2 py-0.5 text-[11px] font-bold uppercase text-slate-900">
                {recommendedSrv.id}
              </span>
            </div>
            <div className="p-3.5">
              <div className="text-base font-bold text-slate-900">{recommendedSrv.name}</div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-800 hc-card">
                  SLA: {recommendedSrv.sla}
                </span>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hc-card">
                  {recommendedSrv.baseReqs.length} syarat dasar
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 hc-muted">
                Dasar hukum: {recommendedSrv.dasar}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Zone */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 hc-surface">
          <span className="text-xs text-slate-600 hc-muted">
            Kode terpilih: <strong className="font-mono-num uppercase text-slate-900">{recommendedSrv.id}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectService(recommendedSrv.id);
                onClose();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
            >
              <span>Gunakan Layanan Ini</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
  onSelectService?: (serviceId: string) => void;
}

const SERVICE_BY_ID = new Map(SERVICES.map((s) => [s.id, s]));

export const GlossaryModal: React.FC<GlossaryModalProps> = ({
  open,
  onClose,
  onSelectService,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const visibleItems = GLOSSARY_STRUCTURED.filter((item) => {
    if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
    if (!q) return true;
    return (
      item.term.toLowerCase().includes(q) ||
      item.fullName.toLowerCase().includes(q) ||
      item.definition.toLowerCase().includes(q) ||
      item.legalBasis.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Kamus Istilah Pertanahan"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Zone */}
        <div className="space-y-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3.5 hc-surface">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                Kamus Istilah Pertanahan ({GLOSSARY.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kamus"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari istilah pertanahan"
            placeholder="Cari istilah, regulasi, atau singkatan (mis. NIB, BPHTB, SKPT, TAK, KJSB, PTSL, KKPR)..."
            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
          <div
            className="workspace-scroll flex gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Filter kategori kamus"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'ALL'}
              onClick={() => setActiveCategory('ALL')}
              className={`shrink-0 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeCategory === 'ALL'
                  ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hc-card'
              }`}
            >
              Semua ({GLOSSARY_STRUCTURED.length})
            </button>
            {GLOSSARY_CATEGORIES.map((cat) => {
              const count = GLOSSARY_STRUCTURED.filter((g) => g.category === cat).length;
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Zone */}
        <div className="workspace-scroll flex-1 divide-y divide-slate-100 overflow-y-auto px-5 py-2">
          {visibleItems.length === 0 ? (
            <div className="space-y-2 py-8 text-center text-sm text-slate-600">
              <div>
                Tidak ada istilah yang cocok dengan &ldquo;{query}&rdquo;
                {activeCategory !== 'ALL' ? ` pada kategori ${activeCategory}` : ''}.
              </div>
              {(query || activeCategory !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveCategory('ALL');
                  }}
                  className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                >
                  Reset Pencarian &amp; Filter
                </button>
              )}
            </div>
          ) : (
            visibleItems.map((item) => {
              const linkedServices = item.relatedServices
                .map((sid) => SERVICE_BY_ID.get(sid))
                .filter((s): s is NonNullable<typeof s> => Boolean(s));
              return (
                <div key={item.id} className="py-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div>
                      <span className="text-sm font-bold text-[var(--action-primary)]">
                        {item.term}
                      </span>
                      <span className="ml-2 text-xs font-medium text-slate-500 hc-muted">
                        — {item.fullName}
                      </span>
                    </div>
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hc-card">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 hc-muted">
                    {item.definition}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-900 hc-alert">
                      Dasar hukum: {item.legalBasis}
                    </span>
                    {onSelectService &&
                      linkedServices.map((srv) => (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            onSelectService(srv.id);
                            onClose();
                          }}
                          title={`Buka layanan ${srv.name}`}
                          className="inline-flex items-center gap-1 rounded border border-[#183a63]/25 bg-[#183a63]/5 px-2 py-0.5 font-semibold text-[#183a63] hover:bg-[#183a63] hover:text-white hc-card"
                        >
                          <span className="font-mono-num uppercase">{srv.id}</span>
                          <span className="max-w-[180px] truncate">{srv.name}</span>
                          <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Zone */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 hc-surface">
          <span className="font-mono-num text-xs text-slate-600 hc-muted">
            Menampilkan {visibleItems.length} dari {GLOSSARY.length} istilah
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md bg-[var(--action-primary)] px-5 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

interface ResetConfirmModalProps {
  open: boolean;
  applicantName: string;
  pointCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * UX Movement 3-zone destructive confirmation dialog:
 * explicitly states what will be lost and names the affected draft.
 */
export const ResetConfirmModal: React.FC<ResetConfirmModalProps> = ({
  open,
  applicantName,
  pointCount,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus data kios"
    >
      <div
        className="flex w-full max-w-md flex-col overflow-hidden rounded-lg border border-red-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Zone */}
        <div className="flex items-start justify-between gap-3 border-b border-red-100 bg-[var(--state-critical-bg)] px-5 py-3.5 hc-alert">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--state-critical)]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-red-950">Hapus Semua Data Kios?</h2>
              <p className="text-xs text-red-900/85">Tindakan ini tidak dapat dibatalkan.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup konfirmasi"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-red-900/70 hover:bg-red-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body Zone */}
        <div className="space-y-3 p-5 text-sm text-slate-700">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 hc-card">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-600 hc-muted">
              Data yang akan dihapus
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-800">
              <li>
                Formulir pemohon:{' '}
                <strong>{applicantName.trim() || 'Draf tanpa nama'}</strong>
              </li>
              <li>Seluruh centang syarat loket &amp; kondisi khusus</li>
              <li>
                Poligon sketsa &amp; pinpoint ({pointCount} titik patok)
              </li>
            </ul>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 hc-muted">
            Cache overlay gambar Bhumi di IndexedDB tidak ikut terhapus kecuali Anda menghapusnya dari panel Bhumi.
          </p>
        </div>

        {/* Footer Zone */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 hc-surface">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
          >
            Tetap Simpan
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-destructive)] px-4 text-sm font-bold text-white hover:bg-[var(--action-destructive-hover)] hc-active"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Hapus Data Kios</span>
          </button>
        </div>
      </div>
    </div>
  );
};
