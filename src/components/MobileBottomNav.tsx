import React from 'react';
import { Check } from 'lucide-react';
import type { FlowStep, MainTabId } from '../types';

interface MobileBottomNavProps {
  activeTab: MainTabId;
  currentStep: FlowStep;
  coreFilled: number;
  onSelectStep: (step: FlowStep) => void;
}

const ITEMS: Array<{ step: FlowStep; label: string }> = [
  { step: 1, label: 'Layanan' },
  { step: 2, label: 'Data' },
  { step: 3, label: 'Syarat' },
  { step: 4, label: 'Cetak' },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  currentStep,
  coreFilled,
  onSelectStep,
}) => {
  return (
    <nav
      aria-label="Langkah Pengajuan"
      className="no-print fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white lg:hidden hc-surface"
    >
      {ITEMS.map((item) => {
        const isActive = activeTab === 'tab-form' && currentStep === item.step;
        const isDone = item.step === 2 && coreFilled === 6;
        return (
          <button
            key={item.step}
            type="button"
            onClick={() => onSelectStep(item.step)}
            aria-current={isActive ? 'step' : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-[var(--action-primary)] text-white hc-active'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span
              className={`font-mono-num flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${
                isActive
                  ? 'bg-[#f3d17c] text-[var(--action-primary)]'
                  : isDone
                  ? 'bg-[var(--state-healthy)] text-white'
                  : 'border border-slate-300 bg-slate-100 text-slate-800'
              }`}
            >
              {isDone && !isActive ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : (
                item.step
              )}
            </span>
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
