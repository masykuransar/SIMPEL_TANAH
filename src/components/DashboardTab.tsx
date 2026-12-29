import React, { useMemo } from 'react';
import { BarChart3, CheckCircle2, FileText, MapPin, Sparkles } from 'lucide-react';
import type { AppState } from '../types';
import { getServiceById } from '../data/services';

interface DashboardTabProps {
  state: AppState;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ state }) => {
  const filled = useMemo(() => {
    const f = state.form;
    return Object.values(f).filter((v) => String(v || '').trim().length > 0).length;
  }, [state.form]);
  const totalFields = useMemo(() => Object.keys(state.form).length, [state.form]);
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
    { label: 'Pinpoint', value: hasPin ? 'Ada' : 'Belum', icon: MapPin },
    { label: 'Total TAK', value: takTotal ? takTotal.toLocaleString('id-ID') : '-', icon: BarChart3 },
  ];

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-lg font-bold text-slate-900">Dashboard Penggunaan</h1>
      <p className="text-xs text-slate-600">Ringkasan data yang tersimpan di perangkat ini.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Icon className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                {c.label}
              </div>
              <div className="mt-1 text-base font-bold text-slate-900">{c.value}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DashboardTab;