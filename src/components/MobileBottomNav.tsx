import React from 'react';
import { FileText, ListTree, MapPin, Printer } from 'lucide-react';
import type { MainTabId, MobilePaneId } from '../types';

interface MobileBottomNavProps {
  activeTab: MainTabId;
  mobilePane: MobilePaneId;
  onSelectPane: (pane: MobilePaneId) => void;
  onOpenMapTab: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  mobilePane,
  onSelectPane,
  onOpenMapTab,
}) => {
  const isFormTab = activeTab === 'tab-form';
  const isMapTab = activeTab === 'tab-sketch';

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="no-print fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white lg:hidden hc-surface"
    >
      <button
        type="button"
        onClick={() => onSelectPane('services')}
        className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
          isFormTab && mobilePane === 'services'
            ? 'bg-[#183a63] text-white hc-active'
            : 'text-slate-600'
        }`}
      >
        <ListTree className="h-4 w-4" />
        <span>Layanan</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectPane('form')}
        className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
          isFormTab && mobilePane === 'form'
            ? 'bg-[#183a63] text-white hc-active'
            : 'text-slate-600'
        }`}
      >
        <FileText className="h-4 w-4" />
        <span>Formulir</span>
      </button>

      <button
        type="button"
        onClick={onOpenMapTab}
        className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
          isMapTab ? 'bg-[#183a63] text-white hc-active' : 'text-slate-600'
        }`}
      >
        <MapPin className="h-4 w-4" />
        <span>Peta</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectPane('preview')}
        className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
          isFormTab && mobilePane === 'preview'
            ? 'bg-[#183a63] text-white hc-active'
            : 'text-slate-600'
        }`}
      >
        <Printer className="h-4 w-4" />
        <span>Pratinjau</span>
      </button>
    </nav>
  );
};
