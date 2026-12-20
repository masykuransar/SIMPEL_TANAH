import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  FolderUp,
  Layers,
  MessageCircle,
  Printer,
  RefreshCw,
  Save,
  SlidersHorizontal,
  AlertCircle,
} from 'lucide-react';
import type {
  AppState,
  BasemapKey,
  PaperSize,
  PreviewSubTabId,
  SketchLabelOffset,
  SketchLabelScale,
  SketchOptions,
  SketchState,
} from '../types';
import { COMPANION_CATALOG } from '../data/companionCatalog';
import {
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

interface DocumentPreviewPaneProps {
  state: AppState;
  companions: string[];
  onSubTabChange: (tab: PreviewSubTabId) => void;
  onCompanionKeyChange: (key: string) => void;
  onPaperSizeChange: (size: PaperSize) => void;
  onUpdateSketch: (updater: (prev: SketchState) => SketchState) => void;
  onImportJson: (jsonText: string) => void;
  onJumpToMap: () => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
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
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const compMenuRef = useRef<HTMLDivElement>(null);
  const [isLoadingBasemap, setIsLoadingBasemap] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [basemapReloadNonce, setBasemapReloadNonce] = useState(0);
  const [compDropdownOpen, setCompDropdownOpen] = useState(false);
  const [showLabelControls, setShowLabelControls] = useState(false);

  useEffect(() => {
    if (!compDropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (compMenuRef.current && !compMenuRef.current.contains(e.target as Node)) {
        setCompDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCompDropdownOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [compDropdownOpen]);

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

  const previewHtml = useMemo(() => {
    if (deferredState.activeSubTab === 'sub-ceklis') {
      return renderCeklisLoketHTML(deferredState);
    }
    if (deferredState.activeSubTab === 'sub-pendamping') {
      return renderCompanionDocHTML(deferredState, activeCompKey);
    }
    return renderSuratPermohonanHTML(deferredState);
  }, [deferredState, activeCompKey]);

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

  const handlePrint = () => {
    printPackage(state);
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
    <section className="flex h-full min-w-0 flex-col border-l border-slate-200 bg-slate-100/80 hc-surface">
      {/* Top Export & Paper Size Bar */}
      <div className="min-w-0 border-b border-slate-200 bg-white px-3 py-2.5 hc-surface">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Paper size toggle */}
          <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-md border border-slate-300 bg-slate-50 hc-card">
            <button
              type="button"
              onClick={() => onPaperSizeChange('f4')}
              className={`h-full px-2.5 text-xs font-semibold ${
                state.paperSize === 'f4'
                  ? 'bg-[#183a63] text-white hc-active'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              F4
            </button>
            <button
              type="button"
              onClick={() => onPaperSizeChange('a4')}
              className={`h-full px-2.5 text-xs font-semibold ${
                state.paperSize === 'a4'
                  ? 'bg-[#183a63] text-white hc-active'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              A4
            </button>
          </div>

          {/* Primary Document Output Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportPdf}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-[#183a63] px-2.5 text-xs font-semibold text-white hover:bg-[#122c4d] disabled:opacity-60 hc-active"
              title="Unduh Paket Berkas PDF (dengan peta & tabel rapi)"
            >
              <FileDown className={`h-3.5 w-3.5 ${isExportingPdf ? 'animate-pulse' : ''}`} />
              <span>{isExportingPdf ? 'PDF...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              disabled={isExportingWord}
              onClick={handleExportWord}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 hc-card"
              title="Unduh Dokumen Word Bookman Old Style 11pt (dengan peta)"
            >
              <Download className={`h-3.5 w-3.5 text-[#183a63] ${isExportingWord ? 'animate-pulse' : ''}`} />
              <span>{isExportingWord ? 'Word...' : 'Word'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              title="Cetak Langsung Paket Berkas"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hc-card"
              title="Salin seluruh teks paket"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin</span>
            </button>
          </div>
        </div>

        {/* Secondary Share & JSON Backup Row (keeps toolbar spacious and uncluttered) */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyWa}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 hc-card"
              title="Salin Ringkasan untuk WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Ringkas WA</span>
            </button>
            <a
              href={waSummary.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-md border border-emerald-200 bg-white px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 hc-card"
              title="Buka tautan WhatsApp dengan ringkasan berkas"
            >
              Buka WA
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSaveJson}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hc-card"
              title="Simpan Cadangan Berkas (.json)"
              aria-label="Simpan Cadangan Berkas JSON"
            >
              <Save className="h-3.5 w-3.5 text-[#183a63]" />
              <span>Simpan JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hc-card"
              title="Muat Cadangan Berkas (.json)"
              aria-label="Muat Cadangan Berkas JSON"
            >
              <FolderUp className="h-3.5 w-3.5 text-[#183a63]" />
              <span>Muat JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {/* Readiness Strip */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600 hc-muted">
          <span className="inline-flex items-center gap-1 font-medium">
            {readiness.coreFilled === 6 ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span className="font-mono-num">Data Inti {readiness.coreFilled}/6</span>
          </span>
          <span>·</span>
          <span className={readiness.nikOk ? 'font-medium text-emerald-700' : 'text-slate-500'}>
            NIK {readiness.nikOk ? 'Valid' : 'Belum 16 digit'}
          </span>
          <span>·</span>
          <button
            type="button"
            onClick={onJumpToMap}
            className="font-mono-num underline decoration-slate-300 underline-offset-2 hover:text-[#183a63]"
          >
            Sketsa Peta: {readiness.pts} titik
            {readiness.areaMatch !== null
              ? readiness.areaMatch
                ? ' (Luas cocok)'
                : ' (Cek selisih luas)'
              : ''}
          </button>
        </div>

        {/* Preview Sub-Tabs */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={() => onSubTabChange('sub-permohonan')}
            className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors ${
              state.activeSubTab === 'sub-permohonan'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Surat Permohonan
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('sub-ceklis')}
            className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors ${
              state.activeSubTab === 'sub-ceklis'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Ceklis Loket
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('sub-pendamping')}
            className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors ${
              state.activeSubTab === 'sub-pendamping'
                ? 'bg-slate-900 text-white hc-active'
                : 'text-slate-600 hover:bg-slate-100'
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
                  className="flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded border border-slate-300 bg-white px-2.5 text-left text-xs font-medium text-slate-900 outline-none hover:bg-slate-50 focus:border-[#183a63] hc-card"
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
      <div className="workspace-scroll flex-1 overflow-y-auto p-4 pb-24 lg:pb-6">
        <div
          key={`${state.sketch.basemap}-${sketchOpts.includeBasemap ? 'bm' : 'plain'}-${sketchOpts.labelScale}-${sketchOpts.labelOffset}-${sketchOpts.showSideLengths ? 1 : 0}${sketchOpts.showEdgeBoundaries ? 1 : 0}${sketchOpts.showVertexLabels ? 1 : 0}-${basemapReloadNonce}`}
          className="mx-auto"
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      </div>
    </section>
  );
};
