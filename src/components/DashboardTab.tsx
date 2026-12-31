import React, { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  Box,
  CheckCircle2,
  Compass,
  FileText,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AppState } from '../types';
import { getServiceById } from '../data/services';

interface DashboardTabProps {
  state: AppState;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
  onNavigate?: (target: 'step1' | 'step2' | 'step3' | 'step4' | 'map' | '3d' | 'validasi' | 'sengketa' | 'pnbp13') => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ state, onNavigate }) => {
  const filled = useMemo(() => {
    const f = state.form;
    return Object.values(f).filter((v) => String(v || '').trim().length > 0).length;
  }, [state.form]);
  const totalFields = useMemo(() => Math.max(1, Object.keys(state.form).length), [state.form]);
  const coreFilled = useMemo(() => {
    const f = state.form;
    return [f.nama, f.nik, f.alamat, f.kec, f.kel, f.luas].filter(
      (v) => String(v || '').trim().length > 0
    ).length;
  }, [state.form]);
  const corePct = Math.round((coreFilled / 6) * 100);
  const srv = useMemo(() => getServiceById(state.activeServiceId), [state.activeServiceId]);
  const hasPin = Boolean(state.sketch.pinpoint);
  const pointCount = state.sketch.points.length;
  const subCount = state.sketch.subParcels?.length || 0;
  const takTotal = state.takSnapshot?.total ?? 0;

  const cards = [
    { label: 'Layanan Aktif', value: srv?.name || state.activeServiceId, icon: FileText },
    { label: 'Isian Formulir', value: `${filled}/${totalFields}`, icon: CheckCircle2 },
    { label: 'Titik Sketsa', value: String(pointCount), icon: MapPin },
    { label: 'Sub-bidang', value: String(subCount), icon: Sparkles },
    { label: 'Pinpoint', value: hasPin ? 'Tersimpan' : 'Belum ada', icon: MapPin },
    {
      label: 'Total TAK',
      value: takTotal ? `Rp${takTotal.toLocaleString('id-ID')}` : 'Belum dihitung',
      icon: BarChart3,
    },
  ];

  const quickActions: Array<{
    id: 'step1' | 'step2' | 'step3' | 'step4' | 'map' | '3d' | 'validasi' | 'sengketa' | 'pnbp13';
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'pnbp13', label: 'Cicilan / Tunda PNBP (BARU)', desc: 'Permen 13/2026 · UMKM & Umum', icon: Sparkles },
    { id: 'step2', label: 'Lengkapi Data Pemohon', desc: `${coreFilled}/6 kolom inti terisi`, icon: FileText },
    { id: 'step4', label: 'Pratinjau & Cetak Berkas', desc: 'Surat, ceklis, dan lampiran', icon: CheckCircle2 },
    { id: 'map', label: 'Peta Sketsa Bidang 2D', desc: `${pointCount} titik patok tersimpan`, icon: Compass },
    { id: '3d', label: 'Visualisasi 3D Bidang', desc: 'Elevasi terrain & OSM sekitar', icon: Box },
    { id: 'validasi', label: 'Validasi QR Dokumen', desc: 'Buat & cek kode lokal', icon: ShieldCheck },
    { id: 'sengketa', label: 'Ruang Hukum & Aduan', desc: 'Draf pengaduan normatif', icon: Scale },
  ];

  return (
    <div className="workspace-scroll h-[calc(100dvh-112px)] overflow-y-auto bg-[#f4f5f7] px-4 py-5 pb-24 sm:px-6 lg:pb-10 hc-surface">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 hc-card">
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">Dashboard Penggunaan</h1>
          <p className="mt-1 text-xs text-slate-600 hc-muted">
            Ringkasan progres berkas dan data spasial yang tersimpan aman secara lokal di perangkat ini.
          </p>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 hc-muted">Kesiapan Data Inti Pemohon</span>
              <span className="font-mono-num font-bold text-slate-900">
                {coreFilled}/6 ({corePct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[var(--action-primary)] transition-all duration-300"
                style={{ width: `${corePct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 hc-muted">
                  <Icon className="h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>{c.label}</span>
                </div>
                <div className="mt-1.5 truncate text-base font-bold text-slate-900" title={c.value}>
                  {c.value}
                </div>
              </div>
            );
          })}
        </div>

        {onNavigate && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 hc-card">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Akses Cepat</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => onNavigate(act.id)}
                    className="group flex min-h-[56px] items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-[var(--action-primary)] hover:bg-white hc-card"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--action-primary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-slate-900">{act.label}</div>
                      <div className="truncate text-[11px] text-slate-500 hc-muted">{act.desc}</div>
                    </div>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--action-primary)]"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardTab;