import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  ChevronDown,
  Compass,
  Contrast,
  Eraser,
  FileText,
  FolderSearch,
  Globe,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
  Waves,
} from 'lucide-react';
import type { FontScale, MainTabId } from '../types';
import type { DummyPresetVariant } from '../logic/dummyData';

interface HeaderProps {
  activeTab: MainTabId;
  onTabChange: (tab: MainTabId) => void;
  onOpenWizard: () => void;
  onOpenGlossary: () => void;
  onFillDummy: (variant: DummyPresetVariant) => void;
  onClearFormOnly: () => void;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  resetArmed: boolean;
  onResetClick: () => void;
  sketchPointCount: number;
  showServiceSidebar: boolean;
  onToggleServiceSidebar: () => void;
  showPreviewPane: boolean;
  onTogglePreviewPane: () => void;
}

const NAV_ITEMS: Array<{
  id: MainTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'tab-form', label: 'Formulir & Surat', shortLabel: 'Formulir', icon: FileText },
  { id: 'tab-calc', label: 'Simulasi PNBP & TAK', shortLabel: 'Kalkulator', icon: Calculator },
  { id: 'tab-catalog', label: 'Katalog 73 Layanan', shortLabel: 'Katalog', icon: FolderSearch },
  { id: 'tab-sketch', label: 'Peta & Bagi Bidang', shortLabel: 'Peta', icon: MapPin },
  { id: 'tab-bhumi', label: 'Bhumi ATR/BPN', shortLabel: 'Bhumi', icon: Globe },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenWizard,
  onOpenGlossary,
  onFillDummy,
  onClearFormOnly,
  fontScale,
  onFontScaleChange,
  highContrast,
  onToggleHighContrast,
  resetArmed,
  onResetClick,
  sketchPointCount,
  showServiceSidebar,
  onToggleServiceSidebar,
  showPreviewPane,
  onTogglePreviewPane,
}) => {
  const [dummyMenuOpen, setDummyMenuOpen] = useState(false);
  const [dummyMenuPos, setDummyMenuPos] = useState<{ top: number; left: number; width: number }>({
    top: 100,
    left: 12,
    width: 280,
  });
  const dummyMenuRef = useRef<HTMLDivElement>(null);
  const dummyBtnRef = useRef<HTMLButtonElement>(null);

  const updateDummyMenuPos = () => {
    const btn = dummyBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const menuW = Math.min(288, Math.max(220, vw - 24));
    // Prefer aligning with button left, or right-aligned on wide desktop if needed, always clamped inside [12, vw - menuW - 12]
    const preferredLeft = rect.left + menuW <= vw - 12 ? rect.left : rect.right - menuW;
    const clampedLeft = Math.max(12, Math.min(preferredLeft, vw - menuW - 12));
    const top = Math.min(rect.bottom + 6, Math.max(12, window.innerHeight - 160));
    setDummyMenuPos({ top, left: clampedLeft, width: menuW });
  };

  useEffect(() => {
    if (!dummyMenuOpen) return;
    updateDummyMenuPos();
    const handleOutside = (e: MouseEvent) => {
      if (dummyMenuRef.current && !dummyMenuRef.current.contains(e.target as Node)) {
        setDummyMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDummyMenuOpen(false);
    };
    const handleReposition = () => updateDummyMenuPos();
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [dummyMenuOpen]);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white">
      {/* Primary 3-Zone Top Bar */}
      <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-3 px-4">
        {/* Left: Wordmark */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#183a63] text-xs font-extrabold tracking-tight text-[#f3d17c]">
            BPN
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-bold tracking-tight text-slate-900">
                SIMPEL PERTANAHAN
              </span>
              <span className="hidden text-xs font-semibold text-[#9a6f14] sm:inline">
                BERKASMU
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-slate-600 hc-muted">
              Kantor Pertanahan Kota Bitung
            </p>
          </div>
        </div>

        {/* Center: 4 Single-Line Workspace Tabs */}
        <nav aria-label="Navigasi Utama" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#183a63] text-white hc-active'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'tab-sketch' && sketchPointCount > 0 && (
                  <span
                    className={`font-mono-num ml-0.5 text-[11px] ${
                      active ? 'text-[#f3d17c]' : 'text-slate-500'
                    }`}
                  >
                    ({sketchPointCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Single Primary Action */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#b5851d] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#9a6f14] hc-active"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Asisten Pilih Layanan</span>
            <span className="sm:hidden">Asisten</span>
          </button>
        </div>
      </div>

      {/* Slim Workspace Utility Strip + Mobile Horizontal Tab Bar */}
      <div className="border-t border-slate-100 bg-slate-50/90 hc-surface">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-4 py-1.5">
          {/* Mobile Tab Strip (md:hidden) */}
          <div className="flex w-full items-center gap-1 overflow-x-auto pb-0.5 md:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded px-2.5 text-xs font-semibold ${
                    active
                      ? 'bg-[#183a63] text-white hc-active'
                      : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 text-[11px] text-slate-600 md:flex hc-muted">
            {activeTab === 'tab-form' && (
              <div className="hidden items-center gap-1 lg:inline-flex">
                <button
                  type="button"
                  onClick={onToggleServiceSidebar}
                  aria-pressed={showServiceSidebar}
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                    showServiceSidebar
                      ? 'border-[#183a63]/40 bg-[#183a63]/10 text-[#183a63] hc-active'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                  }`}
                  title={
                    showServiceSidebar
                      ? 'Sembunyikan panel Menu Layanan di sebelah kiri'
                      : 'Tampilkan kembali panel Menu Layanan di sebelah kiri'
                  }
                >
                  {showServiceSidebar ? (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  )}
                  <span>Menu Layanan</span>
                </button>
                <button
                  type="button"
                  onClick={onTogglePreviewPane}
                  aria-pressed={showPreviewPane}
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                    showPreviewPane
                      ? 'border-[#183a63]/40 bg-[#183a63]/10 text-[#183a63] hc-active'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                  }`}
                  title={
                    showPreviewPane
                      ? 'Sembunyikan panel Pratinjau Surat di sebelah kanan'
                      : 'Tampilkan kembali panel Pratinjau Surat di sebelah kanan'
                  }
                >
                  {showPreviewPane ? (
                    <PanelRightClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelRightOpen className="h-3.5 w-3.5" />
                  )}
                  <span>Pratinjau</span>
                </button>
                <span className="mx-1 text-slate-300">|</span>
              </div>
            )}
            <span className="font-semibold text-slate-800">Anjungan Mandiri 73 Layanan</span>
            <span>·</span>
            <span>Sinkronisasi Regulasi ATR/BPN 2026 (v2.12)</span>
          </div>

          {/* Kiosk Dummy, Accessibility & Reset Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Dummy Data Dropdown Menu (Works for all 73 services) */}
            <div ref={dummyMenuRef} className="relative">
              <button
                ref={dummyBtnRef}
                type="button"
                onClick={() => {
                  if (!dummyMenuOpen) updateDummyMenuPos();
                  setDummyMenuOpen((v) => !v);
                }}
                aria-expanded={dummyMenuOpen}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#b5851d]/50 bg-amber-50/80 px-2.5 text-[11px] font-semibold text-[#855e0d] hover:bg-amber-100 hc-card"
                title="Isi otomatis contoh data (dummy) untuk layanan yang sedang aktif"
              >
                <Sparkles className="h-3 w-3" />
                <span>Isi Dummy</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {dummyMenuOpen && (
                <div
                  style={{
                    top: `${dummyMenuPos.top}px`,
                    left: `${dummyMenuPos.left}px`,
                    width: `${dummyMenuPos.width}px`,
                  }}
                  className="workspace-scroll fixed z-50 max-h-[75vh] overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-xl hc-card"
                >
                  <div className="border-b border-slate-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Isian Dummy (Semua 73 Layanan)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onFillDummy('otomatis');
                      setDummyMenuOpen(false);
                    }}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b5851d]" />
                    <span>
                      <strong className="block text-slate-900">Sesuai Layanan Aktif</strong>
                      <span className="text-[11px] text-slate-500 hc-muted">
                        Formulir + poligon peta otomatis sesuai jenis hak &amp; syarat layanan.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFillDummy('badan_hukum');
                      setDummyMenuOpen(false);
                    }}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#183a63]" />
                    <span>
                      <strong className="block text-slate-900">Dummy Badan Hukum / PT</strong>
                      <span className="text-[11px] text-slate-500 hc-muted">
                        Isi lengkap PT, Direktur, NPWP, &amp; bidang komersial Bitung.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFillDummy('lembeh');
                      setDummyMenuOpen(false);
                    }}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <Waves className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                    <span>
                      <strong className="block text-slate-900">Dummy Wilayah Pulau Lembeh</strong>
                      <span className="text-[11px] text-slate-500 hc-muted">
                        Uji deteksi pulau kecil (Permen 17/2016) &amp; moda laut TAK.
                      </span>
                    </span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      onClearFormOnly();
                      setDummyMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>Kosongkan Isian Formulir</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenGlossary}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hc-card"
            >
              <BookOpen className="h-3 w-3" />
              <span>Kamus (12)</span>
            </button>

            <div
              className="inline-flex h-7 items-center overflow-hidden rounded border border-slate-200 bg-white hc-card"
              role="group"
              aria-label="Ukuran huruf"
            >
              {(['sm', 'md', 'lg'] as FontScale[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onFontScaleChange(sc)}
                  className={`h-full px-2 text-[11px] font-semibold transition-colors ${
                    fontScale === sc
                      ? 'bg-slate-900 text-white hc-active'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title={sc === 'sm' ? 'Huruf Kecil' : sc === 'md' ? 'Huruf Standar' : 'Huruf Besar'}
                >
                  {sc === 'sm' ? 'A-' : sc === 'md' ? 'A' : 'A+'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleHighContrast}
              aria-pressed={highContrast}
              className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                highContrast
                  ? 'border-[#ffd54f] bg-[#ffd54f] text-black hc-active'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
              title="Mode Kontras Tinggi WCAG AAA"
            >
              <Contrast className="h-3 w-3" />
              <span>AAA</span>
            </button>

            <button
              type="button"
              onClick={onResetClick}
              className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                resetArmed
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-red-300 hover:text-red-700 hc-card'
              }`}
              title="Hapus seluruh isian pemohon di perangkat kios ini"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{resetArmed ? 'Klik Lagi untuk Hapus' : 'Hapus Data Kios'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
