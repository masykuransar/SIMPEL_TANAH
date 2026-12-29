import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  FolderUp,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Printer,
  RefreshCw,
  Save,
  SlidersHorizontal,
  AlertCircle,
} from 'lucide-react';
import type {
  AppState,
  BasemapKey,
  FlowStep,
  PaperSize,
  PreviewSubTabId,
  SketchLabelOffset,
  SketchLabelScale,
  SketchOptions,
  SketchState,
} from '../types';
import { COMPANION_CATALOG } from '../data/companionCatalog';
import {
  isLandscapeCompanion,
  renderCeklisLoketHTML,
  renderCompanionDocHTML,
  renderSuratPermohonanHTML,
} from '../templates/documentRenderers';
import {
  buildWhatsAppSummary,
  copyTextReliable,
  exportJsonBackup,
  exportPdfPackage,
  exportWordPackage,
  extractPlainTextPackage,
  printPackage,
} from '../logic/exporters';
import {
  computeSketchStats,
  generateBasemapSnapshotPng,
  getSketchOpts,
} from '../logic/geometry';
import { parseLuasToM2 } from '../logic/serviceResolver';
import {
  loadQrStampCorner,
  loadQrStampEnabled,
  saveQrStampCorner,
  saveQrStampEnabled,
  ensureQrDataUrl,
  type QrCorner,
} from '../logic/qrStamp';

interface DocumentPreviewPaneProps {
  state: AppState;
  companions: string[];
  onSubTabChange: (tab: PreviewSubTabId) => void;
  onCompanionKeyChange: (key: string) => void;
  onPaperSizeChange: (size: PaperSize) => void;
  onUpdateSketch: (updater: (prev: SketchState) => SketchState) => void;
  onImportJson: (jsonText: string) => void;
  onJumpToMap: () => void;
  onJumpToStep?: (step: FlowStep) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
  stepMode?: 'side' | 'full';
  onBackStep?: () => void;
}

export const DocumentPreviewPane: React.FC<DocumentPreviewPaneProps> = ({
  state,
  companions,
  onSubTabChange,
  onCompanionKeyChange,
  onPaperSizeChange,
  onUpdateSketch,
  onImportJson,
  onJumpToMap,
  onJumpToStep,
  onNotify,
  stepMode = 'side',
  onBackStep,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const compMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [isLoadingBasemap, setIsLoadingBasemap] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [basemapReloadNonce, setBasemapReloadNonce] = useState(0);
  const [compDropdownOpen, setCompDropdownOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreMenuAlign, setMoreMenuAlign] = useState<'left' | 'right'>('left');
  const [showLabelControls, setShowLabelControls] = useState(false);
  const [qrStampEnabled, setQrStampEnabled] = useState<boolean>(() => loadQrStampEnabled());
  const [qrStampCorner, setQrStampCorner] = useState<QrCorner>(() => loadQrStampCorner());
  const [qrStampDataUrl, setQrStampDataUrl] = useState<string>('');

  useEffect(() => {
    if (!qrStampEnabled) {
      setQrStampDataUrl('');
      return;
    }
    let active = true;
    void ensureQrDataUrl().then((url) => {
      if (active) setQrStampDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [qrStampEnabled]);

  const toggleMoreMenu = () => {
    setMoreMenuOpen((prev) => {
      const next = !prev;
      if (next && moreMenuRef.current) {
        const rect = moreMenuRef.current.getBoundingClientRect();
        const menuWidth = 248;
        const spaceOnRight = window.innerWidth - rect.left;
        const spaceOnLeft = rect.right;
        if (spaceOnRight >= menuWidth) {
          setMoreMenuAlign('left');
        } else if (spaceOnLeft >= menuWidth) {
          setMoreMenuAlign('right');
        } else {
          setMoreMenuAlign(rect.left < window.innerWidth / 2 ? 'left' : 'right');
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!compDropdownOpen && !moreMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (compDropdownOpen && compMenuRef.current && !compMenuRef.current.contains(e.target as Node)) {
        setCompDropdownOpen(false);
      }
      if (moreMenuOpen && moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCompDropdownOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [compDropdownOpen, moreMenuOpen]);

  const sketchOpts = getSketchOpts(state.sketch);
  const hasAnySketch = state.sketch.points.length >= 3;
  const hasGeoSketch = state.sketch.mode === 'geo' && hasAnySketch;
  const hasAnyLabelVisible =
    sketchOpts.showSideLengths ||
    sketchOpts.showEdgeBoundaries ||
    sketchOpts.showVertexLabels !== false;

  // Defer heavy HTML rendering so typing in form inputs never lags
  const deferredState = useDeferredValue(state);
  const activeCompKey =
    deferredState.activeCompanionKey && companions.includes(deferredState.activeCompanionKey)
      ? deferredState.activeCompanionKey
      : companions[0] || 'keaslian';

  const isCurrentDocLandscape =
    deferredState.activeSubTab === 'sub-pendamping' && isLandscapeCompanion(activeCompKey);

  const qrOpts = useMemo(
    () =>
      qrStampEnabled && qrStampDataUrl
        ? { qrDataUrl: qrStampDataUrl, qrCorner: qrStampCorner }
        : undefined,
    [qrStampEnabled, qrStampDataUrl, qrStampCorner]
  );
  const previewHtml = useMemo(() => {
    if (deferredState.activeSubTab === 'sub-ceklis') {
      return renderCeklisLoketHTML(deferredState, qrOpts);
    }
    if (deferredState.activeSubTab === 'sub-pendamping') {
      return renderCompanionDocHTML(deferredState, activeCompKey, qrOpts);
    }
    return renderSuratPermohonanHTML(deferredState, qrOpts);
  }, [deferredState, activeCompKey, qrOpts]);

  // Readiness metrics
  const readiness = useMemo(() => {
    const f = state.form;
    const coreFilled = [f.nama, f.nik, f.alamat, f.kec, f.kel, f.luas].filter(
      (v) => String(v || '').trim().length > 0
    ).length;
    const nikOk = f.nik.replace(/\D/g, '').length === 16;
    const sketchStats = computeSketchStats(state.sketch);
    const formM2 = parseLuasToM2(f.luas);
    const areaMatch =
      sketchStats.area > 0 && formM2 > 0
        ? Math.abs(formM2 - sketchStats.area) / formM2 <= 0.05
        : null;
    return {
      coreFilled,
      nikOk,
      pts: state.sketch.points.length,
      areaMatch,
    };
  }, [state.form, state.sketch]);

  const waSummary = useMemo(() => buildWhatsAppSummary(state), [state]);

  const handleExportPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const msg = await exportPdfPackage(state);
      onNotify(msg, 'success');
    } catch {
      onNotify('Gagal mengekspor PDF. Silakan coba lagi.', 'danger');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    try {
      const msg = await exportWordPackage(state);
      onNotify(msg, 'success');
    } catch {
      onNotify('Gagal mengekspor Word. Silakan coba lagi.', 'danger');
    } finally {
      setIsExportingWord(false);
    }
  };

  const handlePrint = async () => {
    await printPackage(state);
    onNotify('Dialog cetak dokumen resmi dibuka.', 'info');
  };

  const handleCopyText = async () => {
    const txt = extractPlainTextPackage(state);
    const ok = await copyTextReliable(txt);
    onNotify(
      ok ? 'Seluruh teks paket berkas berhasil disalin.' : 'Gagal menyalin teks ke clipboard.',
      ok ? 'success' : 'warning'
    );
  };

  const handleCopyWa = async () => {
    const ok = await copyTextReliable(waSummary.text);
    onNotify(
      ok ? 'Ringkasan WhatsApp disalin. Klik tautan Buka WA bila ingin kirim langsung.' : 'Gagal menyalin ringkasan.',
      ok ? 'success' : 'warning'
    );
  };

  const handleSaveJson = () => {
    exportJsonBackup(state);
    onNotify('Cadangan berkas (.json) berhasil diunduh.', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleBasemapInDoc = async (enable: boolean) => {
    if (!enable) {
      onUpdateSketch((prev) => ({
        ...prev,
        opts: { ...getSketchOpts(prev), includeBasemap: false },
      }));
      onNotify('Sketsa dokumen ditampilkan polos (vektor hitam-putih tanpa basemap).', 'info');
      return;
    }
    const targetBm = state.sketch.basemap || 'google_hybrid';
    onUpdateSketch((prev) => ({
      ...prev,
      opts: { ...getSketchOpts(prev), includeBasemap: true },
    }));
    if (targetBm === 'esri_sat' || targetBm === 'osm') {
      setIsLoadingBasemap(true);
      const nextSketch: SketchState = {
        ...state.sketch,
        basemap: targetBm,
        opts: { ...getSketchOpts(state.sketch), includeBasemap: true },
      };
      const raster = await generateBasemapSnapshotPng(nextSketch);
      onUpdateSketch((prev) => ({
        ...prev,
        opts: { ...getSketchOpts(prev), includeBasemap: true },
        rasterDataUrl: raster,
      }));
      setIsLoadingBasemap(false);
      onNotify(
        raster
          ? 'Citra basemap berhasil dimuat ke sketsa dokumen.'
          : 'Citra dimuat dalam mode tile langsung.',
        'success'
      );
    } else {
      onNotify('Citra Google Maps diaktifkan pada sketsa dokumen.', 'success');
    }
  };

  const handleChangeDocBasemap = async (nextBm: BasemapKey) => {
    onUpdateSketch((prev) => ({
      ...prev,
      basemap: nextBm,
      opts: { ...getSketchOpts(prev), includeBasemap: true },
      rasterDataUrl: '',
    }));
    if (nextBm === 'esri_sat' || nextBm === 'osm') {
      setIsLoadingBasemap(true);
      const nextSketch: SketchState = {
        ...state.sketch,
        basemap: nextBm,
        opts: { ...getSketchOpts(state.sketch), includeBasemap: true },
        rasterDataUrl: '',
      };
      const raster = await generateBasemapSnapshotPng(nextSketch);
      onUpdateSketch((prev) => ({
        ...prev,
        basemap: nextBm,
        rasterDataUrl: raster,
      }));
      setIsLoadingBasemap(false);
    }
    const labelMap: Record<BasemapKey, string> = {
      google_hybrid: 'Google Maps Hybrid (Satelit)',
      google_streets: 'Google Maps Jalan',
      esri_sat: 'Esri Satelit',
      osm: 'OpenStreetMap',
    };
    onNotify(`Basemap sketsa diubah ke ${labelMap[nextBm]}.`, 'success');
  };

  const handleReloadDocBasemap = async () => {
    if (!hasGeoSketch) return;
    setIsLoadingBasemap(true);
    const bm = state.sketch.basemap || 'google_hybrid';
    if (bm === 'esri_sat' || bm === 'osm') {
      const nextSketch: SketchState = {
        ...state.sketch,
        opts: { ...getSketchOpts(state.sketch), includeBasemap: true },
      };
      const raster = await generateBasemapSnapshotPng(nextSketch);
      onUpdateSketch((prev) => ({
        ...prev,
        opts: { ...getSketchOpts(prev), includeBasemap: true },
        rasterDataUrl: raster,
      }));
      setIsLoadingBasemap(false);
      onNotify(
        raster
          ? 'Citra basemap berhasil dimuat ulang.'
          : 'Gagal mengambil snapshot CORS; menampilkan tile langsung.',
        raster ? 'success' : 'warning'
      );
    } else {
      setBasemapReloadNonce((n) => n + 1);
      setIsLoadingBasemap(false);
      onNotify('Tile Google Maps pada pratinjau dokumen dimuat ulang.', 'info');
    }
  };

  const handleUpdateLabelOpts = (patch: Partial<SketchOptions>) => {
    onUpdateSketch((prev) => ({
      ...prev,
      opts: { ...getSketchOpts(prev), ...patch },
      rasterDataUrl: '',
    }));
  };

  const handleToggleAllLabels = () => {
    const next = !hasAnyLabelVisible;
    handleUpdateLabelOpts({
      showSideLengths: next,
      showEdgeBoundaries: next,
      showVertexLabels: next,
    });
    onNotify(
      next
        ? 'Semua label peta (jarak sisi, batas, patok) ditampilkan.'
        : 'Semua label peta disembunyikan agar garis bidang terlihat bersih.',
      'info'
    );
  };

  return (
    <section className="flex min-w-0 flex-col border-l border-slate-200 bg-slate-100/80 hc-surface lg:h-full">
      {/* Top Export & Paper Size Bar */}
      <div className="min-w-0 border-b border-slate-200 bg-white px-3 py-2.5 sm:py-3 hc-surface">
        {stepMode === 'full' && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="font-mono-num flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#183a63] text-base font-bold text-[#f3d17c]"
              >
                4
              </span>
              <div>
                <h1 className="text-base font-bold leading-tight text-slate-900 sm:text-lg">
                  Periksa &amp; Cetak Berkas
                </h1>
                <p className="text-xs text-slate-600 sm:text-sm hc-muted">
                  PDF &amp; Cetak memuat semua dokumen: Surat Permohonan, Ceklis Loket, dan {companions.length} surat pendamping.
                </p>
              </div>
            </div>
            {onBackStep && (
              <button
                type="button"
                onClick={onBackStep}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Cek Syarat</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Paper size toggle */}
          <div
            className="inline-flex min-h-[44px] shrink-0 items-center overflow-hidden rounded-md border border-slate-300 bg-slate-50 hc-card"
            role="group"
            aria-label="Ukuran kertas"
          >
              <button
                type="button"
                onClick={() => onPaperSizeChange('f4')}
                aria-pressed={state.paperSize === 'f4'}
                className={`min-h-[44px] px-3 text-sm font-bold ${
                  state.paperSize === 'f4'
                    ? 'bg-[var(--action-primary)] text-white hc-active'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                F4
              </button>
              <button
                type="button"
                onClick={() => onPaperSizeChange('a4')}
                aria-pressed={state.paperSize === 'a4'}
                className={`min-h-[44px] px-3 text-sm font-bold ${
                  state.paperSize === 'a4'
                    ? 'bg-[var(--action-primary)] text-white hc-active'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                A4
              </button>
            </div>

          {/* QR validation stamp toggle */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-slate-700 hc-card">
              <input
                type="checkbox"
                checked={qrStampEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  setQrStampEnabled(next);
                  saveQrStampEnabled(next);
                  if (next) {
                    void ensureQrDataUrl().then(setQrStampDataUrl);
                  } else {
                    setQrStampDataUrl('');
                  }
                }}
                className="h-4 w-4 accent-[#183a63]"
              />
              <span className="font-semibold">Tempel QR Validasi</span>
            </label>
            {qrStampEnabled && (
              <select
                value={qrStampCorner}
                onChange={(e) => {
                  const next = e.target.value as QrCorner;
                  setQrStampCorner(next);
                  saveQrStampCorner(next);
                }}
                className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800"
                aria-label="Posisi QR (Surat Permohonan)"
                title="Posisi QR (Surat Permohonan)"
              >
                <option value="tl">Kiri atas</option>
                <option value="tr">Kanan atas</option>
                <option value="bl">Kiri bawah</option>
                <option value="br">Kanan bawah</option>
              </select>
            )}
            {qrStampEnabled && qrStampDataUrl && (
              <img
                src={qrStampDataUrl}
                alt="QR validasi"
                className="h-8 w-8 rounded border border-slate-200"
              />
            )}
            {qrStampEnabled && !qrStampDataUrl && (
              <span className="text-amber-700">
                Belum ada kode. Buat di tab Validasi.
              </span>
            )}
          </div>

          {/* Primary Document Output Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportPdf}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] disabled:opacity-60 hc-active"
              title="Unduh semua dokumen dalam satu berkas PDF"
            >
              <FileDown className={`h-4 w-4 ${isExportingPdf ? 'animate-pulse' : ''}`} aria-hidden="true" />
              <span>{isExportingPdf ? 'Membuat PDF...' : 'Unduh Paket PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              title="Cetak semua dokumen"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              disabled={isExportingWord}
              onClick={handleExportWord}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 hc-card"
              title="Unduh Dokumen Word Bookman Old Style 11pt"
            >
              <Download className={`h-4 w-4 text-[#183a63] ${isExportingWord ? 'animate-pulse' : ''}`} aria-hidden="true" />
              <span>{isExportingWord ? 'Word...' : 'Word'}</span>
            </button>

            {/* More Actions Dropdown */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={toggleMoreMenu}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                aria-label="Aksi lainnya"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Lainnya</span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
              {moreMenuOpen && (
                <div
                  role="menu"
                  className={`absolute ${
                    moreMenuAlign === 'right' ? 'right-0' : 'left-0'
                  } z-30 mt-1.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-md border border-slate-200 bg-white py-1.5 shadow-lg hc-card`}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleCopyText();
                      setMoreMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-800 hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                    <span>Salin Teks Paket</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleCopyWa();
                      setMoreMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-emerald-800 hover:bg-emerald-50"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Salin Ringkasan WA</span>
                  </button>
                  <a
                    href={waSummary.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setMoreMenuOpen(false)}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-emerald-800 hover:bg-emerald-50"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Buka WhatsApp</span>
                  </a>
                  <div className="my-1 border-t border-slate-200" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleSaveJson();
                      setMoreMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-800 hover:bg-slate-50"
                  >
                    <Save className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                    <span>Simpan Draf JSON</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setMoreMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-800 hover:bg-slate-50"
                  >
                    <FolderUp className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                    <span>Muat Draf JSON</span>
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Actionable Readiness Strip (1-click jump to fix gaps) */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs text-slate-700 hc-muted">
          <button
            type="button"
            onClick={() => onJumpToStep?.(2)}
            disabled={!onJumpToStep}
            title="Lompat ke Langkah 2 untuk melengkapi data inti"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 font-semibold transition-colors disabled:cursor-default hc-card ${
              readiness.coreFilled === 6
                ? 'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-[var(--state-healthy)]'
                : 'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)] hover:opacity-90'
            }`}
          >
            {readiness.coreFilled === 6 ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="font-mono-num">Data Inti {readiness.coreFilled}/6</span>
          </button>

          <button
            type="button"
            onClick={() => onJumpToStep?.(2)}
            disabled={!onJumpToStep}
            title="Lompat ke Langkah 2 untuk memeriksa NIK"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 font-semibold transition-colors disabled:cursor-default hc-card ${
              readiness.nikOk
                ? 'border-[var(--state-healthy-border)] bg-[var(--state-healthy-bg)] text-[var(--state-healthy)]'
                : 'border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] text-[var(--state-warning)] hover:opacity-90'
            }`}
          >
            {readiness.nikOk ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>NIK {readiness.nikOk ? 'Valid' : 'Belum 16 digit'}</span>
          </button>

          <button
            type="button"
            onClick={onJumpToMap}
            className="inline-flex min-h-[30px] items-center gap-1 rounded border border-slate-300 bg-white px-2 font-mono-num font-semibold text-slate-800 hover:bg-slate-100 hc-card"
          >
            <span>
              Sketsa Peta: {readiness.pts} titik
              {readiness.areaMatch !== null
                ? readiness.areaMatch
                  ? ' (Luas cocok)'
                  : ' (Cek selisih luas)'
                : ''}
            </span>
          </button>
        </div>

        {/* Preview Sub-Tabs */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <button
            type="button"
            onClick={() => onSubTabChange('sub-permohonan')}
            className={`min-h-[40px] rounded-md px-3 text-sm font-semibold transition-colors ${
              state.activeSubTab === 'sub-permohonan'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Surat Permohonan
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('sub-ceklis')}
            className={`min-h-[40px] rounded-md px-3 text-sm font-semibold transition-colors ${
              state.activeSubTab === 'sub-ceklis'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Ceklis Loket
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('sub-pendamping')}
            className={`min-h-[40px] rounded-md px-3 text-sm font-semibold transition-colors ${
              state.activeSubTab === 'sub-pendamping'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Surat Pendamping ({companions.length})
          </button>
        </div>

        {/* Companion Template Switcher when sub-pendamping is active */}
        {state.activeSubTab === 'sub-pendamping' && companions.length > 0 && (() => {
          const activeMeta = COMPANION_CATALOG[activeCompKey];
          const activeLabel = activeMeta ? `${activeMeta.title} (${activeMeta.reg})` : activeCompKey;
          return (
            <div ref={compMenuRef} className="relative mt-2 flex min-w-0 items-center gap-2">
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[#183a63]" />
              <div className="relative min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setCompDropdownOpen((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={compDropdownOpen}
                  title={activeLabel}
                  className="flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded border border-slate-300 bg-white px-2.5 text-left text-xs font-medium text-slate-900 hover:bg-slate-50 focus:border-[#183a63] hc-card"
                >
                  <span className="min-w-0 flex-1 truncate">{activeLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
                      compDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {compDropdownOpen && (
                  <div
                    role="listbox"
                    className="workspace-scroll absolute right-0 left-0 z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-slate-300 bg-white py-1 shadow-lg hc-card"
                  >
                    {companions.map((key) => {
                      const meta = COMPANION_CATALOG[key];
                      const isSelected = key === activeCompKey;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onCompanionKeyChange(key);
                            setCompDropdownOpen(false);
                          }}
                          className={`flex w-full items-start gap-2 px-2.5 py-2 text-left text-xs leading-snug transition-colors ${
                            isSelected
                              ? 'bg-[#183a63] text-white hc-active'
                              : 'text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <Check
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              isSelected ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                          <span className="min-w-0 flex-1 break-words whitespace-normal">
                            <span className="block font-semibold">
                              {meta ? meta.title : key}
                            </span>
                            {meta?.reg && (
                              <span
                                className={`mt-0.5 block text-[11px] ${
                                  isSelected ? 'text-slate-200' : 'text-slate-500 hc-muted'
                                }`}
                              >
                                {meta.reg}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Basemap Imagery & Dynamic Label Controls when a parcel sketch is generated */}
        {hasAnySketch && (
          <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] hc-surface">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hasGeoSketch ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-[#183a63]" />
                  <span className="font-semibold text-slate-700">Basemap:</span>
                  <div className="inline-flex h-6 overflow-hidden rounded border border-slate-300 bg-white hc-card">
                    <button
                      type="button"
                      onClick={() => handleToggleBasemapInDoc(true)}
                      className={`px-2 text-[11px] font-semibold transition-colors ${
                        sketchOpts.includeBasemap
                          ? 'bg-[#183a63] text-white hc-active'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Citra
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleBasemapInDoc(false)}
                      className={`px-2 text-[11px] font-semibold transition-colors ${
                        !sketchOpts.includeBasemap
                          ? 'bg-slate-800 text-white hc-active'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Polos
                    </button>
                  </div>
                  {sketchOpts.includeBasemap && (
                    <>
                      <select
                        value={state.sketch.basemap || 'google_hybrid'}
                        onChange={(e) => handleChangeDocBasemap(e.target.value as BasemapKey)}
                        aria-label="Sumber Basemap Citra Dokumen"
                        className="h-6 min-w-0 max-w-full rounded border border-slate-300 bg-white px-1.5 text-[11px] font-medium text-slate-800 outline-none focus:border-[#183a63]"
                      >
                        <option value="google_hybrid">Google Hybrid</option>
                        <option value="google_streets">Google Jalan</option>
                        <option value="esri_sat">Esri Satelit</option>
                        <option value="osm">OpenStreetMap</option>
                      </select>
                      <button
                        type="button"
                        disabled={isLoadingBasemap}
                        onClick={handleReloadDocBasemap}
                        className="inline-flex h-6 items-center gap-1 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 hc-card"
                        title="Muat ulang citra basemap pada sketsa formulir"
                      >
                        <RefreshCw className={`h-3 w-3 ${isLoadingBasemap ? 'animate-spin' : ''}`} />
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <span className="font-semibold text-slate-700">Sketsa Bidang Lokal (m)</span>
              )}

              {/* Quick Label Visibility & Customize Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleAllLabels}
                  className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                    hasAnyLabelVisible
                      ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hc-card'
                  }`}
                  title={
                    hasAnyLabelVisible
                      ? 'Sembunyikan semua label peta agar geometri garis & patok bersih'
                      : 'Tampilkan kembali semua label peta'
                  }
                >
                  {hasAnyLabelVisible ? (
                    <Eye className="h-3 w-3 text-[#183a63]" />
                  ) : (
                    <EyeOff className="h-3 w-3 text-amber-700" />
                  )}
                  <span>{hasAnyLabelVisible ? 'Label: Tampil' : 'Label: Sembunyi'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLabelControls((v) => !v)}
                  aria-expanded={showLabelControls}
                  className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                    showLabelControls
                      ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                  }`}
                  title="Atur tampilan, ukuran, dan jarak label peta dari garis bidang"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>Atur Label</span>
                </button>
              </div>
            </div>

            {showLabelControls && (
              <div className="flex flex-col gap-2 border-t border-slate-200 pt-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {(
                    [
                      ['showSideLengths', 'Panjang Sisi'],
                      ['showEdgeBoundaries', 'Nama Batas'],
                      ['showVertexLabels', 'Patok (P1..Pn)'],
                      ['showCoordTable', 'Tabel Koordinat'],
                    ] as Array<[keyof SketchOptions, string]>
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(sketchOpts[key])}
                        onChange={() =>
                          handleUpdateLabelOpts({ [key]: !sketchOpts[key] })
                        }
                        className="h-3.5 w-3.5 rounded accent-[#183a63]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600">Ukuran:</span>
                    <div className="inline-flex h-6 overflow-hidden rounded border border-slate-300 bg-white hc-card">
                      {(
                        [
                          ['sm', 'Kecil'],
                          ['md', 'Sedang'],
                          ['lg', 'Besar'],
                        ] as Array<[SketchLabelScale, string]>
                      ).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleUpdateLabelOpts({ labelScale: val })}
                          className={`px-2 text-[10.5px] font-semibold ${
                            (sketchOpts.labelScale || 'md') === val
                              ? 'bg-[#183a63] text-white hc-active'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600">Jarak Garis:</span>
                    <div className="inline-flex h-6 overflow-hidden rounded border border-slate-300 bg-white hc-card">
                      {(
                        [
                          ['compact', 'Dekat'],
                          ['auto', 'Otomatis'],
                          ['far', 'Jauh'],
                        ] as Array<[SketchLabelOffset, string]>
                      ).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleUpdateLabelOpts({ labelOffset: val })}
                          className={`px-2 text-[10.5px] font-semibold ${
                            (sketchOpts.labelOffset || 'auto') === val
                              ? 'bg-[#183a63] text-white hc-active'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Paper Preview Canvas */}
      <div className="workspace-scroll flex-1 overflow-x-auto p-3 pb-24 sm:p-4 lg:overflow-y-auto lg:pb-6">
        {isCurrentDocLandscape && (
          <div className="no-print mx-auto mb-2.5 flex max-w-3xl items-center gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11.5px] text-sky-900 hc-alert">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-sky-700" />
            <span>
              <strong>Format Kertas Landscape ({state.paperSize.toUpperCase()} Mendatar)</strong> —
              formulir ini memakai tabel lebar agar seluruh kolom terbaca rapi. Geser ke samping di
              layar kecil; hasil Cetak, PDF, dan Word otomatis Landscape.
            </span>
          </div>
        )}
        <div
          key={`${state.sketch.basemap}-${sketchOpts.includeBasemap ? 'bm' : 'plain'}-${sketchOpts.labelScale}-${sketchOpts.labelOffset}-${sketchOpts.showSideLengths ? 1 : 0}${sketchOpts.showEdgeBoundaries ? 1 : 0}${sketchOpts.showVertexLabels ? 1 : 0}-${basemapReloadNonce}`}
          className={isCurrentDocLandscape ? 'mx-auto w-max min-w-full' : 'mx-auto'}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      </div>
    </section>
  );
};
