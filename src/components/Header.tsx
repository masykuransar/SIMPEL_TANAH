import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Box,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  Contrast,
  Download,
  Eraser,
  FolderSearch,
  MapPin,
  QrCode,
  Menu,
  MessageSquare,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserCog,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import type { FlowStep, FontScale, MainTabId } from '../types';
import type { DummyPresetVariant } from '../logic/dummyData';
import { FLOW_STEPS } from '../data/flowSteps';
import { SERVICES } from '../data/services';

interface HeaderProps {
  activeTab: MainTabId;
  currentStep: FlowStep;
  coreFilled: number;
  onSelectStep: (step: FlowStep) => void;
  onOpenTool: (tab: MainTabId) => void;
  onOpenGlossary: () => void;
  onFillDummy: (variant: DummyPresetVariant) => void;
  onClearFormOnly: () => void;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  lowBandwidth: boolean;
  onToggleLowBandwidth: () => void;
  resetArmed: boolean;
  onResetClick: () => void;
  sketchPointCount: number;
  onOpenPalette: () => void;
  canInstall?: boolean;
  onInstall?: () => void;
}

type ToolTabId = 'tab-calc' | 'tab-catalog' | 'tab-sketch' | 'tab-3d' | 'tab-dashboard' | 'tab-validasi';

const TOOL_ITEMS: Array<{
  id: ToolTabId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'tab-calc',
    label: 'Simulasi PNBP & TAK',
    desc: 'Hitung tarif PNBP, pajak, dan plafon TAK.',
    icon: Calculator,
  },
  {
    id: 'tab-catalog',
    label: `Katalog ${SERVICES.length} Layanan`,
    desc: 'Tabel lengkap SLA, syarat, dan dasar hukum.',
    icon: FolderSearch,
  },
  {
    id: 'tab-sketch',
    label: 'Peta, Bagi Bidang & Bhumi',
    desc: 'Gambar sketsa, bagi bidang, dan overlay Bhumi.',
    icon: MapPin,
  },
  {
    id: 'tab-3d',
    label: 'Visualisasi 3D Bidang',
    desc: 'Render 3D lokasi bidang, patok, dan bangunan sekitar.',
    icon: Box,
  },
  {
    id: 'tab-dashboard',
    label: 'Dashboard Penggunaan',
    desc: 'Ringkasan data dan penggunaan perangkat.',
    icon: BarChart3,
  },
  {
    id: 'tab-validasi',
    label: 'Validasi Dokumen',
    desc: 'Buat dan cek kode verifikasi dokumen.',
    icon: QrCode,
  },
];

type OpenMenu = 'tools' | 'display' | 'staff' | null;

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  currentStep,
  coreFilled,
  onSelectStep,
  onOpenTool,
  onOpenGlossary,
  onFillDummy,
  onClearFormOnly,
  fontScale,
  onFontScaleChange,
  highContrast,
  onToggleHighContrast,
  lowBandwidth,
  onToggleLowBandwidth,
  resetArmed,
  onResetClick,
  sketchPointCount,
  onOpenPalette,
  canInstall = false,
  onInstall,
}) => {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openMenu && !mobileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu, mobileMenuOpen]);

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const handleSelectTool = (tab: MainTabId) => {
    onOpenTool(tab);
    setOpenMenu(null);
    setMobileMenuOpen(false);
  };

  const isToolActive =
    activeTab === 'tab-calc' ||
    activeTab === 'tab-catalog' ||
    activeTab === 'tab-sketch' ||
    activeTab === 'tab-3d' ||
    activeTab === 'tab-dashboard' ||
    activeTab === 'tab-validasi';
  const isKamusActive = activeTab === 'tab-kamus';
  const isSengketaActive = activeTab === 'tab-sengketa';
  const isFeedbackActive = activeTab === 'tab-feedback';

  return (
    <header
      ref={headerRef}
      className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white hc-surface"
    >
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-2 px-3 xl:gap-3 xl:px-4">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => {
            onSelectStep(1);
            setMobileMenuOpen(false);
          }}
          className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-md text-left xl:gap-2.5"
          title="Kembali ke Langkah 1: Pilih Layanan"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[var(--action-primary)] text-xs font-extrabold tracking-tight text-[#f3d17c]"
          >
            ST
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Sahabat Tanah
            </span>
            <span className="hidden truncate text-xs font-medium text-slate-600 sm:block lg:hidden 2xl:block hc-muted">
              Layanan Pertanahan Indonesia
            </span>
          </span>
        </button>

        {/* Center: 4-Step Numeric Stepper (Desktop) */}
        <nav
          aria-label="Langkah Pengajuan"
          className="hidden items-center gap-0.5 xl:gap-1 lg:flex"
        >
          {FLOW_STEPS.map((item, idx) => {
            const isActive = activeTab === 'tab-form' && currentStep === item.step;
            const isDone = item.step === 2 && coreFilled === 6;
            return (
              <React.Fragment key={item.step}>
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="hidden h-px w-2.5 bg-slate-300 2xl:block"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectStep(item.step);
                    setOpenMenu(null);
                  }}
                  aria-current={isActive ? 'step' : undefined}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-semibold transition-colors 2xl:gap-2 2xl:px-3 ${
                    isActive
                      ? 'bg-[var(--action-primary)] text-white hc-active'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold ${
                      isActive
                        ? 'bg-[#f3d17c] text-[var(--action-primary)]'
                        : isDone
                        ? 'bg-[var(--state-healthy)] text-white hc-active'
                        : 'border border-slate-300 bg-slate-100 text-slate-800 hc-card'
                    }`}
                  >
                    {isDone && !isActive ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span className="2xl:hidden">{item.shortLabel}</span>
                  <span className="hidden 2xl:inline">{item.label}</span>
                  {isDone && (
                    <span className="sr-only"> (data inti lengkap)</span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right: Desktop Menus */}
        <div className="hidden shrink-0 items-center gap-1 xl:gap-1.5 lg:flex">
          {/* Cari Cepat (Command Palette) */}
          <button
            type="button"
            onClick={onOpenPalette}
            title="Cari cepat layanan, alat, dan langkah (Ctrl+K)"
            aria-label="Cari cepat layanan, alat, dan langkah"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 xl:px-2.5 2xl:px-3 hc-card"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
            <span className="hidden 2xl:inline">Cari cepat</span>
            <kbd className="font-mono-num hidden rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 2xl:inline">
              Ctrl K
            </kbd>
          </button>

          {/* Alat Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('tools')}
              aria-expanded={openMenu === 'tools'}
              aria-haspopup="menu"
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
                isToolActive || openMenu === 'tools'
                  ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
              }`}
            >
              <Wrench className="hidden h-4 w-4 shrink-0 xl:block" aria-hidden="true" />
              <span>Alat</span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            {openMenu === 'tools' && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg hc-card"
              >
                <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  Alat Bantu Loket
                </div>
                <div className="py-1.5">
                {TOOL_ITEMS.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTab === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectTool(tool.id)}
                      className={`flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[var(--action-primary)] text-white hc-active'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          active ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2 font-semibold">
                          <span>{tool.label}</span>
                          {tool.id === 'tab-sketch' && sketchPointCount > 0 && (
                            <span
                              className={`font-mono-num text-xs ${
                                active ? 'text-[#f3d17c]' : 'text-slate-600'
                              }`}
                            >
                              ({sketchPointCount})
                            </span>
                          )}
                        </span>
                        <span
                          className={`block text-xs ${
                            active ? 'text-slate-100' : 'text-slate-600 hc-muted'
                          }`}
                        >
                          {tool.desc}
                        </span>
                      </span>
                    </button>
                  );
                })}
                </div>
              </div>
            )}
          </div>

          {/* Tampilan Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('display')}
              aria-expanded={openMenu === 'display'}
              aria-haspopup="menu"
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
                openMenu === 'display'
                  ? 'border-[#183a63] bg-slate-100 text-[#183a63] hc-active'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
              }`}
            >
              <SlidersHorizontal className="hidden h-4 w-4 shrink-0 xl:block" aria-hidden="true" />
              <span>Tampilan</span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            {openMenu === 'display' && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-64 rounded-md border border-slate-200 bg-white p-3.5 shadow-lg hc-card"
              >
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  Ukuran Huruf
                </div>
                <div
                  className="grid grid-cols-3 gap-1.5"
                  role="group"
                  aria-label="Ukuran huruf"
                >
                  {(
                    [
                      { id: 'sm', label: 'A-', title: 'Huruf Kecil (14px)' },
                      { id: 'md', label: 'A', title: 'Huruf Standar (16px)' },
                      { id: 'lg', label: 'A+', title: 'Huruf Besar (18px)' },
                    ] as Array<{ id: FontScale; label: string; title: string }>
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onFontScaleChange(sc.id)}
                      aria-pressed={fontScale === sc.id}
                      title={sc.title}
                      className={`min-h-[44px] rounded-md border text-sm font-bold transition-colors ${
                        fontScale === sc.id
                          ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="my-3 border-t border-slate-200" />
                <button
                  type="button"
                  onClick={onToggleHighContrast}
                  aria-pressed={highContrast}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border px-3 text-sm font-semibold transition-colors ${
                    highContrast
                      ? 'border-[#ffd54f] bg-[#ffd54f] text-black hc-active'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Contrast className="h-4 w-4" aria-hidden="true" />
                    <span>Kontras Tinggi</span>
                  </span>
                  <span className="font-mono-num text-xs font-bold">
                    {highContrast ? 'AKTIF' : 'MATI'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleLowBandwidth}
                  aria-pressed={lowBandwidth}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border px-3 text-sm font-semibold transition-colors ${
                    lowBandwidth
                      ? 'border-[#ffd54f] bg-[#ffd54f] text-black hc-active'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span>Mode Hemat Data</span>
                  </span>
                  <span className="font-mono-num text-xs font-bold">
                    {lowBandwidth ? 'AKTIF' : 'MATI'}
                  </span>
                </button>
                {canInstall && onInstall && (
                  <>
                    <div className="my-3 border-t border-slate-200" />
                    <button
                      type="button"
                      onClick={() => {
                        onInstall();
                        setOpenMenu(null);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-[var(--action-primary)] bg-white px-3 text-sm font-semibold text-[var(--action-primary)] transition-colors hover:bg-slate-50 hc-card"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Pasang Aplikasi</span>
                      </span>
                      <span className="text-xs text-slate-600">Offline</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Kamus */}
          <button
            type="button"
            onClick={() => {
              onOpenGlossary();
              setOpenMenu(null);
            }}
            aria-current={isKamusActive ? 'page' : undefined}
            title="Kamus Pertanahan Indonesia (198 Istilah)"
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
              isKamusActive
                ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
            }`}
          >
            <BookOpen
              className={`hidden h-4 w-4 shrink-0 xl:block ${
                isKamusActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
              }`}
              aria-hidden="true"
            />
            <span>Kamus</span>
          </button>

          {/* Ruang Hukum & Pengaduan Sengketa */}
          <button
            type="button"
            onClick={() => handleSelectTool('tab-sengketa')}
            aria-current={isSengketaActive ? 'page' : undefined}
            title="Ruang Hukum & Pengaduan Sengketa Tanah (Permen 4/2022 & 21/2020)"
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
              isSengketaActive
                ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
            }`}
          >
            <Scale
              className={`hidden h-4 w-4 shrink-0 xl:block ${
                isSengketaActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">Ruang Hukum</span>
          </button>

          {/* Wall Feedback (UserJot) */}
          <button
            type="button"
            onClick={() => handleSelectTool('tab-feedback')}
            aria-current={isFeedbackActive ? 'page' : undefined}
            title="Wall Masukan Publik (UserJot)"
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
              isFeedbackActive
                ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
            }`}
          >
            <MessageSquare
              className={`hidden h-4 w-4 shrink-0 xl:block ${
                isFeedbackActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
              }`}
              aria-hidden="true"
            />
            <span>Feedback</span>
          </button>

          {/* Petugas Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('staff')}
              aria-expanded={openMenu === 'staff'}
              aria-haspopup="menu"
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-2 text-sm font-semibold transition-colors xl:px-2.5 2xl:gap-1.5 2xl:px-3 ${
                resetArmed
                  ? 'border-[var(--action-destructive)] bg-[var(--action-destructive)] text-white'
                  : openMenu === 'staff'
                  ? 'border-[var(--action-primary)] bg-slate-100 text-[var(--action-primary)] hc-active'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
              }`}
            >
              <UserCog className="hidden h-4 w-4 shrink-0 xl:block" aria-hidden="true" />
              <span>Petugas</span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            {openMenu === 'staff' && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg hc-card"
              >
                <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  Contoh Data (Isi Dummy)
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onFillDummy('otomatis');
                    setOpenMenu(null);
                  }}
                  className="flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f14]" aria-hidden="true" />
                  <span>
                    <strong className="block text-slate-900">Sesuai Layanan Aktif</strong>
                    <span className="text-xs text-slate-600 hc-muted">
                      Formulir dan sketsa peta contoh otomatis.
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onFillDummy('badan_hukum');
                    setOpenMenu(null);
                  }}
                  className="flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                  <span>
                    <strong className="block text-slate-900">Dummy Badan Hukum / PT</strong>
                    <span className="text-xs text-slate-600 hc-muted">
                      Contoh PT, direktur, NPWP, dan bidang usaha.
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onFillDummy('lembeh');
                    setOpenMenu(null);
                  }}
                  className="flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <Waves className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                  <span>
                    <strong className="block text-slate-900">Dummy Kepulauan / Pesisir</strong>
                    <span className="text-xs text-slate-600 hc-muted">
                      Uji deteksi pulau kecil dan moda laut TAK.
                    </span>
                  </span>
                </button>

                <div className="my-1.5 border-t border-slate-200" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClearFormOnly();
                    setOpenMenu(null);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Eraser className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                  <span>Kosongkan Isian Formulir</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    onResetClick();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-semibold text-[var(--action-destructive)] transition-colors hover:bg-[var(--state-critical-bg)]"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Hapus Data Kios...</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Controls */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setOpenMenu(null);
              onOpenPalette();
            }}
            aria-label="Cari cepat layanan atau alat"
            title="Cari cepat (Ctrl+K)"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 hc-card"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Mobile Slide-Down Menu Panel */}
      {mobileMenuOpen && (
        <div className="workspace-scroll max-h-[calc(100dvh-120px)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 shadow-xl lg:hidden hc-surface">
          <div className="space-y-5">
            {/* Cari Cepat */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPalette();
              }}
              className="flex min-h-[48px] w-full items-center gap-2.5 rounded-md border border-slate-300 bg-slate-50 px-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">Cari cepat layanan, alat, langkah…</span>
            </button>
            {/* Alat */}
            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                Alat Bantu
              </h2>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {TOOL_ITEMS.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTab === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleSelectTool(tool.id)}
                      className={`flex min-h-[48px] items-center gap-2.5 rounded-md border px-3 text-left text-sm font-semibold ${
                        active
                          ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hc-card'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{tool.label}</span>
                      {tool.id === 'tab-sketch' && sketchPointCount > 0 && (
                        <span className="font-mono-num text-xs">({sketchPointCount})</span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    onOpenGlossary();
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isKamusActive ? 'page' : undefined}
                  className={`flex min-h-[48px] items-center gap-2.5 rounded-md border px-3 text-left text-sm font-semibold ${
                    isKamusActive
                      ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hc-card'
                  }`}
                >
                  <BookOpen
                    className={`h-4 w-4 shrink-0 ${
                      isKamusActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Kamus Pertanahan (198)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTool('tab-sengketa')}
                  aria-current={isSengketaActive ? 'page' : undefined}
                  className={`flex min-h-[48px] items-center gap-2.5 rounded-md border px-3 text-left text-sm font-semibold ${
                    isSengketaActive
                      ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hc-card'
                  }`}
                >
                  <Scale
                    className={`h-4 w-4 shrink-0 ${
                      isSengketaActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Ruang Hukum &amp; Pengaduan</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTool('tab-feedback')}
                  className={`flex min-h-[48px] items-center gap-2.5 rounded-md border px-3 text-left text-sm font-semibold sm:col-span-2 ${
                    isFeedbackActive
                      ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hc-card'
                  }`}
                >
                  <MessageSquare
                    className={`h-4 w-4 shrink-0 ${
                      isFeedbackActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Wall Feedback Publik (UserJot)</span>
                </button>
              </div>
            </div>

            {/* Tampilan */}
            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                Tampilan
              </h2>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'sm', label: 'A-' },
                    { id: 'md', label: 'A' },
                    { id: 'lg', label: 'A+' },
                  ] as Array<{ id: FontScale; label: string }>
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onFontScaleChange(sc.id)}
                    aria-pressed={fontScale === sc.id}
                    className={`min-h-[44px] rounded-md border text-sm font-bold ${
                      fontScale === sc.id
                        ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                        : 'border-slate-300 bg-white text-slate-800 hc-card'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onToggleHighContrast}
                  aria-pressed={highContrast}
                  className={`flex min-h-[44px] items-center justify-center gap-1 rounded-md border text-xs font-bold ${
                    highContrast
                      ? 'border-[#ffd54f] bg-[#ffd54f] text-black hc-active'
                      : 'border-slate-300 bg-white text-slate-800 hc-card'
                  }`}
                  title="Mode Kontras Tinggi"
                >
                  <Contrast className="h-4 w-4" aria-hidden="true" />
                  <span>AAA</span>
                </button>
              </div>
              {canInstall && onInstall && (
                <button
                  type="button"
                  onClick={() => {
                    onInstall();
                    setMobileMenuOpen(false);
                  }}
                  className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[var(--action-primary)] bg-[var(--action-primary)] px-3 text-sm font-semibold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Pasang Aplikasi (Bisa Offline)</span>
                </button>
              )}
            </div>

            {/* Petugas */}
            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                Menu Petugas
              </h2>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onFillDummy('otomatis');
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-left text-sm font-medium text-slate-800 hc-card"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#9a6f14]" aria-hidden="true" />
                  <span>Dummy Sesuai Layanan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFillDummy('badan_hukum');
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-left text-sm font-medium text-slate-800 hc-card"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                  <span>Dummy Badan Hukum / PT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFillDummy('lembeh');
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-left text-sm font-medium text-slate-800 hc-card"
                >
                  <Waves className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                  <span>Dummy Kepulauan / Pesisir</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearFormOnly();
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-left text-sm font-medium text-slate-800 hc-card"
                >
                  <Eraser className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                  <span>Kosongkan Formulir</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onResetClick();
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] px-3 text-left text-sm font-semibold text-[var(--action-destructive)] sm:col-span-2 hc-card"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Hapus Data Kios...</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
