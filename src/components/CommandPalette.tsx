import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Box,
  Calculator,
  Contrast,
  Download,
  FileText,
  FolderSearch,
  ListOrdered,
  MapPin,
  MessageSquare,
  QrCode,
  Scale,
  Search,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react';
import { FLOW_STEPS } from '../data/flowSteps';
import { getServiceById, POPULAR_SERVICE_IDS, SERVICES } from '../data/services';
import type { FlowStep, FontScale, MainTabId } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectService: (serviceId: string) => void;
  onOpenTool: (tab: MainTabId) => void;
  onSelectStep: (step: FlowStep) => void;
  onFontScaleChange: (scale: FontScale) => void;
  onToggleHighContrast: () => void;
  onInstall?: () => void;
  canInstall?: boolean;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  icon: LucideIcon;
  run: () => void;
}

type PaletteRow =
  | { type: 'header'; label: string }
  | { type: 'item'; item: PaletteItem; index: number };

const TOOL_ITEMS: Array<{ id: MainTabId; label: string; hint: string; icon: LucideIcon }> = [
  { id: 'tab-calc', label: 'Simulasi PNBP, Pajak & TAK', hint: 'Kalkulator tarif & plafon', icon: Calculator },
  { id: 'tab-catalog', label: `Katalog ${SERVICES.length} Layanan`, hint: 'SLA, syarat, dasar hukum', icon: FolderSearch },
  { id: 'tab-sketch', label: 'Peta, Bagi Bidang & Bhumi', hint: 'Sketsa bidang 2D', icon: MapPin },
  { id: 'tab-3d', label: 'Visualisasi 3D Bidang', hint: 'Render 3D lokasi', icon: Box },
  { id: 'tab-kamus', label: 'Kamus Pertanahan', hint: '202 istilah', icon: BookOpen },
  { id: 'tab-sengketa', label: 'Ruang Hukum & Pengaduan', hint: 'Sengketa tanah', icon: Scale },
  { id: 'tab-feedback', label: 'Wall Masukan Publik', hint: 'Saran & masukan', icon: MessageSquare },
  { id: 'tab-dashboard', label: 'Dashboard Penggunaan', hint: 'Ringkasan data', icon: BarChart3 },
  { id: 'tab-validasi', label: 'Validasi Dokumen', hint: 'Kode verifikasi', icon: QrCode },
];

const FONT_OPTIONS: Array<{ id: FontScale; label: string; hint: string }> = [
  { id: 'sm', label: 'Perkecil ukuran huruf (A-)', hint: '14 px' },
  { id: 'md', label: 'Ukuran huruf standar (A)', hint: '16 px' },
  { id: 'lg', label: 'Perbesar ukuran huruf (A+)', hint: '18 px' },
];

/** Peringkat hasil: awalan judul/kode teratas, lalu judul, lalu kata kunci. */
const scorePaletteItem = (item: PaletteItem, query: string): number => {
  if (!query) return 0;
  const label = item.label.toLowerCase();
  const serviceId = item.id.startsWith('svc-') ? item.id.slice(4) : '';
  if (label.startsWith(query) || (serviceId && serviceId === query)) return 0;
  if (label.includes(query)) return 1;
  return 2;
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onSelectService,
  onOpenTool,
  onSelectStep,
  onFontScaleChange,
  onToggleHighContrast,
  onInstall,
  canInstall = false,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement;
    setQuery('');
    setActiveIndex(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
    const handleDialogKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      // Jaga fokus tetap di dalam dialog: hanya input dan tombol tutup.
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('input, button:not([disabled]), [href]')
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const currentIndex = active ? focusable.indexOf(active) : -1;
      const nextIndex = e.shiftKey
        ? currentIndex <= 0
          ? focusable.length - 1
          : currentIndex - 1
        : currentIndex === -1 || currentIndex === focusable.length - 1
        ? 0
        : currentIndex + 1;
      e.preventDefault();
      focusable[nextIndex]?.focus();
    };
    window.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleDialogKeyDown);
      const previous = previousFocusRef.current;
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  const actions = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    FLOW_STEPS.forEach((step) => {
      items.push({
        id: `step-${step.step}`,
        group: 'Langkah Pengajuan',
        label: `Langkah ${step.step}: ${step.label}`,
        hint: step.hint,
        keywords: 'step langkah formulir',
        icon: ListOrdered,
        run: () => onSelectStep(step.step),
      });
    });

    TOOL_ITEMS.forEach((tool) => {
      items.push({
        id: `tool-${tool.id}`,
        group: 'Alat Bantu',
        label: tool.label,
        hint: tool.hint,
        keywords: `alat tool ${tool.id.replace('tab-', '')}`,
        icon: tool.icon,
        run: () => onOpenTool(tool.id),
      });
    });

    FONT_OPTIONS.forEach((option) => {
      items.push({
        id: `font-${option.id}`,
        group: 'Tampilan',
        label: option.label,
        hint: option.hint,
        keywords: 'font teks ukuran huruf',
        icon: Type,
        run: () => onFontScaleChange(option.id),
      });
    });

    items.push({
      id: 'toggle-contrast',
      group: 'Tampilan',
      label: 'Alihkan mode kontras tinggi',
      hint: 'Hitam-kuning untuk keterbacaan',
      keywords: 'kontras aksesibilitas tema',
      icon: Contrast,
      run: onToggleHighContrast,
    });

    if (canInstall && onInstall) {
      items.push({
        id: 'install-app',
        group: 'Tampilan',
        label: 'Pasang aplikasi di perangkat',
        hint: 'Bisa dibuka tanpa internet',
        keywords: 'pasang install pwa offline',
        icon: Download,
        run: onInstall,
      });
    }

    return items;
  }, [onSelectStep, onOpenTool, onFontScaleChange, onToggleHighContrast, canInstall, onInstall]);

  const results = useMemo<PaletteItem[]>(() => {
    const normalized = query.trim().toLowerCase();
    const tokens = normalized.length > 0 ? normalized.split(/\s+/) : [];
    const matches = (text: string) => tokens.every((token) => text.toLowerCase().includes(token));

    const extraKeywords: Record<string, string> = {
      s75: 'cicil cicilan angsur angsuran tunda penundaan keringanan pnbp terutang sps umkm umk bencana kahar terpencil internet pembebasan pengurangan permen 13 2026 kurang bayar',
      s68: 'keringanan pnbp tarif nol 0 50 pihak tertentu mbr tidak mampu sktm wakaf veteran pns tni polri permen 25',
    };

    const serviceToItem = (serviceId: string): PaletteItem | null => {
      const srv = getServiceById(serviceId);
      if (!srv) return null;
      return {
        id: `svc-${srv.id}`,
        group: normalized ? 'Layanan' : 'Layanan Populer',
        label: srv.name,
        hint: `${srv.id.toUpperCase()} · SLA ${srv.sla}`,
        keywords: `${srv.dasar} ${extraKeywords[srv.id] || ''}`.trim(),
        icon: FileText,
        run: () => onSelectService(srv.id),
      };
    };

    const serviceItems = normalized
      ? SERVICES.filter((srv) =>
          matches(`${srv.id} ${srv.name} ${srv.dasar} ${extraKeywords[srv.id] || ''}`)
        )
          .slice(0, 8)
          .map((srv) => serviceToItem(srv.id))
          .filter((item): item is PaletteItem => item !== null)
      : POPULAR_SERVICE_IDS.slice(0, 5)
          .map((id) => serviceToItem(id))
          .filter((item): item is PaletteItem => item !== null);

    const actionItems = actions.filter(
      (action) =>
        !normalized ||
        matches(`${action.label} ${action.hint || ''} ${action.keywords || ''} ${action.group}`)
    );

    const candidates = [...serviceItems, ...actionItems];
    if (!normalized) return candidates;

    // Urutkan menurut relevansi; bila skor sama, alat/aksi tampil sebelum layanan.
    const scored = candidates
      .map((item) => ({ item, score: scorePaletteItem(item, normalized) }))
      .sort((a, b) => {
        if (a.score !== b.score) return a.score - b.score;
        const aIsService = a.item.id.startsWith('svc-') ? 1 : 0;
        const bIsService = b.item.id.startsWith('svc-') ? 1 : 0;
        return aIsService - bIsService;
      });

    // Kelompokkan per bagian tanpa header berulang; urutan bagian mengikuti hasil terbaiknya.
    const sections = new Map<string, PaletteItem[]>();
    scored.forEach(({ item }) => {
      const bucket = sections.get(item.group);
      if (bucket) bucket.push(item);
      else sections.set(item.group, [item]);
    });
    return Array.from(sections.values()).flat();
  }, [query, actions, onSelectService]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (activeIndex >= results.length) {
      setActiveIndex(Math.max(0, results.length - 1));
    }
  }, [results.length, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const activeElement = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`
    );
    activeElement?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const rows: PaletteRow[] = [];
  let lastGroup = '';
  results.forEach((item, index) => {
    if (item.group !== lastGroup) {
      rows.push({ type: 'header', label: item.group });
      lastGroup = item.group;
    }
    rows.push({ type: 'item', item, index });
  });

  const activeItem = results[activeIndex];
  const activeId = activeItem ? `palette-opt-${activeItem.id}` : undefined;

  const runItem = (item: PaletteItem) => {
    onClose();
    item.run();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[activeIndex];
      if (item) runItem(item);
    }
  };

  const renderOption = (item: PaletteItem, index: number) => {
    const Icon = item.icon;
    const isActive = index === activeIndex;
    return (
      <li
        key={item.id}
        id={`palette-opt-${item.id}`}
        role="option"
        aria-selected={isActive}
        data-index={index}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => runItem(item)}
        className={`mx-1.5 flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${
          isActive
            ? 'bg-[var(--action-primary)] text-white hc-active'
            : 'text-slate-800 hover:bg-slate-100'
        }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 ${
            isActive ? 'text-[#f3d17c]' : 'text-[var(--action-primary)]'
          }`}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.label}</span>
          {item.hint && (
            <span
              className={`block truncate text-xs ${
                isActive ? 'text-slate-200' : 'text-slate-600'
              }`}
            >
              {item.hint}
            </span>
          )}
        </span>
        {isActive && (
          <span className="hidden shrink-0 text-xs font-semibold text-slate-200 sm:inline">
            Enter
          </span>
        )}
      </li>
    );
  };

  return (
    <div
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/60 px-3 pt-[8vh] backdrop-blur-sm sm:pt-[12vh]"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian cepat"
        className="flex max-h-[78vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl hc-card"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 px-4">
          <Search className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari layanan, alat, atau langkah…"
            aria-label="Cari layanan, alat, atau langkah"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul
          ref={listRef}
          id="palette-listbox"
          role="listbox"
          aria-label="Hasil pencarian"
          tabIndex={-1}
          className="workspace-scroll flex-1 overflow-y-auto py-1.5"
        >
          {results.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-slate-600">
              Tidak ada hasil untuk &ldquo;{query.trim()}&rdquo;. Coba kata lain, misalnya
              &ldquo;jual beli&rdquo; atau &ldquo;PNBP&rdquo;.
            </li>
          ) : (
            rows.map((row, rowIndex) =>
              row.type === 'header' ? (
                <li
                  key={`group-${rowIndex}-${row.label}`}
                  role="presentation"
                  className="px-4 pt-2 pb-1 text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {row.label}
                </li>
              ) : (
                renderOption(row.item, row.index)
              )
            )
          )}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
          <span>
            {results.length} hasil{query.trim() ? ` untuk "${query.trim()}"` : ''}
          </span>
          <span className="hidden sm:inline">↑ ↓ pilih · Enter buka · Esc tutup</span>
        </div>
      </div>
    </div>
  );
};
