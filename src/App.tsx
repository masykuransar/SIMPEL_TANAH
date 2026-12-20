import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import type {
  AppState,
  FontScale,
  FormDataState,
  MainTabId,
  MobilePaneId,
  PaperSize,
  PreviewSubTabId,
  SketchState,
  TakSnapshot,
  ToastItem,
} from './types';
import { getServiceById, MAP_SERVICE_PROFILES } from './data/services';
import {
  createDefaultForm,
  createDefaultState,
  loadPersistedState,
  resolveCompanionDocs,
  resolveServiceConfig,
  savePersistedState,
} from './logic/serviceResolver';
import {
  buildDummyDataForService,
  type DummyPresetVariant,
} from './logic/dummyData';
import { Header } from './components/Header';
import { ServiceNavigator } from './components/ServiceNavigator';
import { SmartFormPane } from './components/SmartFormPane';
import { DocumentPreviewPane } from './components/DocumentPreviewPane';
import { CalculatorTab } from './components/CalculatorTab';
import { CatalogTab } from './components/CatalogTab';
import { SketchMapTab } from './components/SketchMapTab';
import BhumiJiplakMap from './components/BhumiJiplakMap';
import { GlossaryModal, WizardModal } from './components/Modals';
import { MobileBottomNav } from './components/MobileBottomNav';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<MainTabId>('tab-form');
  const [mobilePane, setMobilePane] = useState<MobilePaneId>('form');
  const [showServiceSidebar, setShowServiceSidebar] = useState<boolean>(true);
  const [showPreviewPane, setShowPreviewPane] = useState<boolean>(true);

  const [fontScale, setFontScale] = useState<FontScale>(() => {
    try {
      const saved = localStorage.getItem('simpel_font_scale') as FontScale | null;
      return saved === 'sm' || saved === 'md' || saved === 'lg' ? saved : 'md';
    } catch {
      return 'md';
    }
  });
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem('simpel_hc_mode') === '1';
    } catch {
      return false;
    }
  });

  const [wizardOpen, setWizardOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const resetTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(1);

  const notify = useCallback(
    (msg: string, type: ToastItem['type'] = 'info') => {
      const id = toastSeqRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, msg, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Sync accessibility classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('font-sm', 'font-md', 'font-lg');
    root.classList.add(`font-${fontScale}`);
    try {
      localStorage.setItem('simpel_font_scale', fontScale);
    } catch {
      // Ignore storage error
    }
  }, [fontScale]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('hc-mode', highContrast);
    try {
      localStorage.setItem('simpel_hc_mode', highContrast ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, [highContrast]);

  // Debounced persistence to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      savePersistedState(state);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Derived service configuration & companion docs
  const resolved = useMemo(
    () =>
      resolveServiceConfig(
        state.activeServiceId,
        state.dynState,
        state.form,
        state.schemeSelection
      ),
    [state.activeServiceId, state.dynState, state.form, state.schemeSelection]
  );

  const companions = useMemo(
    () =>
      resolveCompanionDocs(
        state.activeServiceId,
        state.dynState,
        state.schemeSelection
      ),
    [state.activeServiceId, state.dynState, state.schemeSelection]
  );

  const handleSelectService = useCallback(
    (serviceId: string) => {
      const srv = getServiceById(serviceId);
      setState((prev) => {
        const nextCompanions = resolveCompanionDocs(
          serviceId,
          prev.dynState,
          prev.schemeSelection
        );
        return {
          ...prev,
          activeServiceId: serviceId,
          activeCompanionKey: nextCompanions[0] || '',
        };
      });
      setActiveTab('tab-form');
      setMobilePane('form');
      notify(`Layanan aktif: [${srv.id.toUpperCase()}] ${srv.name}`, 'info');
    },
    [notify]
  );

  const handleOpenMapForService = useCallback(
    (serviceId: string) => {
      const profile = MAP_SERVICE_PROFILES[serviceId];
      setState((prev) => ({
        ...prev,
        activeServiceId: serviceId,
        sketch: profile?.tabPreset
          ? {
              ...prev.sketch,
              opts: { ...prev.sketch.opts, ...profile.tabPreset },
            }
          : prev.sketch,
      }));
      setActiveTab('tab-sketch');
    },
    []
  );

  const handleFormChange = useCallback(
    <K extends keyof FormDataState>(field: K, value: FormDataState[K]) => {
      setState((prev) => ({
        ...prev,
        form: { ...prev.form, [field]: value },
      }));
    },
    []
  );

  const handleToggleDyn = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      dynState: { ...prev.dynState, [key]: !prev.dynState[key] },
    }));
  }, []);

  const handleSelectScheme = useCallback((serviceId: string, schemeId: string) => {
    setState((prev) => {
      const nextSchemes = { ...prev.schemeSelection, [serviceId]: schemeId };
      const nextCompanions = resolveCompanionDocs(serviceId, prev.dynState, nextSchemes);
      return {
        ...prev,
        schemeSelection: nextSchemes,
        activeCompanionKey: nextCompanions[0] || prev.activeCompanionKey,
      };
    });
  }, []);

  const handleToggleManualCheck = useCallback((reqKey: string) => {
    setState((prev) => ({
      ...prev,
      manualChecks: { ...prev.manualChecks, [reqKey]: !prev.manualChecks[reqKey] },
    }));
  }, []);

  const handleOpenCompanion = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      activeSubTab: 'sub-pendamping',
      activeCompanionKey: key,
    }));
    setActiveTab('tab-form');
    setMobilePane('preview');
  }, []);

  const handleUpdateSketch = useCallback((updater: (prev: SketchState) => SketchState) => {
    setState((prev) => ({
      ...prev,
      sketch: updater(prev.sketch),
    }));
  }, []);

  const handleApplyMapToForm = useCallback(
    (payload: {
      areaM2: number;
      boundaries: Partial<{ batasU: string; batasT: string; batasS: string; batasB: string }>;
      rasterDataUrl: string;
    }) => {
      const formattedArea =
        payload.areaM2 >= 10000
          ? `${(payload.areaM2 / 10000).toFixed(3)} Ha (${Math.round(payload.areaM2).toLocaleString(
              'id-ID'
            )} m2)`
          : `${Math.round(payload.areaM2)} m2`;

      setState((prev) => {
        const nextCompanions = resolveCompanionDocs(
          prev.activeServiceId,
          prev.dynState,
          prev.schemeSelection
        );
        const hasTandabatas = nextCompanions.includes('tandabatas16');
        return {
          ...prev,
          activeSubTab: hasTandabatas ? 'sub-pendamping' : prev.activeSubTab,
          activeCompanionKey: hasTandabatas ? 'tandabatas16' : prev.activeCompanionKey,
          form: {
            ...prev.form,
            luas: formattedArea,
            batasU: payload.boundaries.batasU || prev.form.batasU,
            batasT: payload.boundaries.batasT || prev.form.batasT,
            batasS: payload.boundaries.batasS || prev.form.batasS,
            batasB: payload.boundaries.batasB || prev.form.batasB,
          },
          sketch: {
            ...prev.sketch,
            rasterDataUrl: payload.rasterDataUrl,
          },
        };
      });
      setActiveTab('tab-form');
      setMobilePane('preview');
      notify('Luas, batas, dan sketsa peta berhasil diterapkan ke formulir & dokumen.', 'success');
    },
    [notify]
  );

  const handleSyncFormAreaFromSketch = useCallback((areaM2: number) => {
    if (!Number.isFinite(areaM2) || areaM2 <= 0) return;
    const formattedArea =
      areaM2 >= 10000
        ? `${(areaM2 / 10000).toFixed(3)} Ha (${Math.round(areaM2).toLocaleString('id-ID')} m2)`
        : `${Math.round(areaM2)} m2`;
    setState((prev) => ({
      ...prev,
      form: {
        ...prev.form,
        luas: formattedArea,
      },
    }));
  }, []);

  const handleUpdateTakSnapshot = useCallback((snap: TakSnapshot) => {
    setState((prev) => {
      if (
        prev.takSnapshot &&
        prev.takSnapshot.total === snap.total &&
        prev.takSnapshot.diminta === snap.diminta &&
        prev.takSnapshot.mode === snap.mode &&
        prev.takSnapshot.petugas === snap.petugas &&
        prev.takSnapshot.hari === snap.hari &&
        prev.takSnapshot.malam === snap.malam &&
        prev.takSnapshot.transMode === snap.transMode &&
        prev.takSnapshot.inapMode === snap.inapMode &&
        prev.takSnapshot.rapatOrang === snap.rapatOrang
      ) {
        return prev;
      }
      return { ...prev, takSnapshot: snap };
    });
  }, []);

  const handleOpenPnbpService = useCallback(
    (keringananKey: string) => {
      setState((prev) => ({
        ...prev,
        activeServiceId: 's68',
        schemeSelection:
          keringananKey && keringananKey !== 'normal'
            ? { ...prev.schemeSelection, s68: keringananKey }
            : prev.schemeSelection,
        activeSubTab: 'sub-pendamping',
        activeCompanionKey: 'permohonan_pnbp_25',
      }));
      setActiveTab('tab-form');
      setMobilePane('preview');
      notify('Surat Permohonan Keringanan PNBP (s68) siap dilengkapi.', 'success');
    },
    [notify]
  );

  const handleCreateTakDocument = useCallback(
    (snap: TakSnapshot) => {
      setState((prev) => ({
        ...prev,
        takSnapshot: snap,
        dynState: { ...prev.dynState, cond_tak_riil: true },
        activeSubTab: 'sub-pendamping',
        activeCompanionKey: 'daftar_pengeluaran_riil_tak',
      }));
      setActiveTab('tab-form');
      setMobilePane('preview');
      notify('Templat Daftar Pengeluaran Riil TAK ([TAK-1]) diaktifkan & dibuka.', 'success');
    },
    [notify]
  );

  const handleImportJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppState>;
        const base = createDefaultState();
        const merged: AppState = {
          ...base,
          ...parsed,
          form: { ...base.form, ...(parsed.form || {}) },
          schemeSelection: { ...(parsed.schemeSelection || {}) },
          dynState: { ...(parsed.dynState || {}) },
          manualChecks: { ...(parsed.manualChecks || {}) },
          sketch: {
            ...base.sketch,
            ...(parsed.sketch || {}),
            points: Array.isArray(parsed.sketch?.points) ? parsed.sketch.points : [],
            edgeBoundaries: parsed.sketch?.edgeBoundaries
              ? { ...parsed.sketch.edgeBoundaries }
              : {},
            opts: { ...base.sketch.opts, ...(parsed.sketch?.opts || {}) },
          },
        };
        setState(merged);
        notify('Cadangan berkas (.json) berhasil dimuat kembali.', 'success');
      } catch {
        notify('File JSON tidak valid atau rusak.', 'danger');
      }
    },
    [notify]
  );

  const handleFillDummy = useCallback(
    (variant: DummyPresetVariant = 'otomatis') => {
      setState((prev) => buildDummyDataForService(prev, variant));
      const srv = getServiceById(state.activeServiceId);
      const label =
        variant === 'lembeh'
          ? 'Dummy Wilayah Pulau Lembeh'
          : variant === 'badan_hukum'
          ? 'Dummy Badan Hukum / PT'
          : `Dummy [${srv.id.toUpperCase()}]`;
      notify(
        `${label} berhasil diisikan ke formulir, ceklis, dan poligon peta Kota Bitung.`,
        'success'
      );
    },
    [state.activeServiceId, notify]
  );

  const handleClearFormOnly = useCallback(() => {
    setState((prev) => ({
      ...prev,
      form: createDefaultForm(),
      manualChecks: {},
    }));
    notify('Isian formulir & ceklis dikosongkan (layanan aktif tetap dipertahankan).', 'info');
  }, [notify]);

  // 2-Click Kiosk Reset
  const handleResetClick = useCallback(() => {
    if (!resetArmed) {
      setResetArmed(true);
      notify('Klik tombol "Hapus Data Kios" sekali lagi dalam 6 detik untuk mengonfirmasi.', 'warning');
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        setResetArmed(false);
      }, 6000);
      return;
    }
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    setResetArmed(false);
    const fresh = createDefaultState();
    setState(fresh);
    savePersistedState(fresh);
    setActiveTab('tab-form');
    setMobilePane('form');
    notify('Seluruh data pemohon & peta di kios telah dibersihkan.', 'success');
  }, [resetArmed, notify]);

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900 hc-surface">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenWizard={() => setWizardOpen(true)}
        onOpenGlossary={() => setGlossaryOpen(true)}
        onFillDummy={handleFillDummy}
        onClearFormOnly={handleClearFormOnly}
        fontScale={fontScale}
        onFontScaleChange={setFontScale}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((v) => !v)}
        resetArmed={resetArmed}
        onResetClick={handleResetClick}
        sketchPointCount={state.sketch.points.length}
        showServiceSidebar={showServiceSidebar}
        onToggleServiceSidebar={() => setShowServiceSidebar((v) => !v)}
        showPreviewPane={showPreviewPane}
        onTogglePreviewPane={() => setShowPreviewPane((v) => !v)}
      />

      <main className="mx-auto max-w-[1680px]">
        {/* TAB 1: 3-Pane Smart Workspace with Collapsible Left/Right Panels */}
        {activeTab === 'tab-form' && (
          <div
            className={`grid h-[calc(100vh-96px)] grid-cols-1 ${
              showServiceSidebar && showPreviewPane
                ? 'lg:grid-cols-[270px_minmax(0,1fr)_minmax(440px,46%)]'
                : showServiceSidebar && !showPreviewPane
                ? 'lg:grid-cols-[270px_minmax(0,1fr)]'
                : !showServiceSidebar && showPreviewPane
                ? 'lg:grid-cols-[minmax(0,1fr)_minmax(460px,48%)]'
                : 'lg:grid-cols-1'
            }`}
          >
            <div
              className={`${
                mobilePane === 'services' ? 'block' : 'hidden'
              } h-full min-w-0 overflow-hidden ${showServiceSidebar ? 'lg:block' : 'lg:hidden'}`}
            >
              <ServiceNavigator
                activeServiceId={state.activeServiceId}
                onSelectService={handleSelectService}
                onClose={() => {
                  setShowServiceSidebar(false);
                  if (mobilePane === 'services') setMobilePane('form');
                }}
              />
            </div>

            <div
              className={`${
                mobilePane === 'form' ? 'block' : 'hidden'
              } h-full min-w-0 overflow-hidden lg:block`}
            >
              <SmartFormPane
                state={state}
                resolved={resolved}
                companions={companions}
                onFormChange={handleFormChange}
                onToggleDyn={handleToggleDyn}
                onSelectScheme={handleSelectScheme}
                onToggleManualCheck={handleToggleManualCheck}
                onOpenCompanion={handleOpenCompanion}
                onOpenMap={() => handleOpenMapForService(state.activeServiceId)}
                onOpenTakCalc={() => setActiveTab('tab-calc')}
                showServiceSidebar={showServiceSidebar}
                onOpenServiceSidebar={() => {
                  setShowServiceSidebar(true);
                  setMobilePane('services');
                }}
                showPreviewPane={showPreviewPane}
                onTogglePreviewPane={() => setShowPreviewPane((v) => !v)}
              />
            </div>

            <div
              className={`${
                mobilePane === 'preview' ? 'block' : 'hidden'
              } h-full min-w-0 overflow-hidden ${showPreviewPane ? 'lg:block' : 'lg:hidden'}`}
            >
              <DocumentPreviewPane
                state={state}
                companions={companions}
                onSubTabChange={(tab: PreviewSubTabId) =>
                  setState((prev) => ({ ...prev, activeSubTab: tab }))
                }
                onCompanionKeyChange={(key: string) =>
                  setState((prev) => ({ ...prev, activeCompanionKey: key }))
                }
                onPaperSizeChange={(size: PaperSize) =>
                  setState((prev) => ({ ...prev, paperSize: size }))
                }
                onUpdateSketch={handleUpdateSketch}
                onImportJson={handleImportJson}
                onJumpToMap={() => handleOpenMapForService(state.activeServiceId)}
                onNotify={notify}
              />
            </div>
          </div>
        )}

        {/* TAB 2: PNBP, Pajak, TAK & PPAT Simulator */}
        {activeTab === 'tab-calc' && (
          <CalculatorTab
            state={state}
            onUpdateTakSnapshot={handleUpdateTakSnapshot}
            onOpenPnbpService={handleOpenPnbpService}
            onCreateTakDocument={handleCreateTakDocument}
            onNotify={notify}
          />
        )}

        {/* TAB 3: Full 73-Service Catalog */}
        {activeTab === 'tab-catalog' && (
          <CatalogTab
            activeServiceId={state.activeServiceId}
            onSelectService={handleSelectService}
            onOpenMapForService={handleOpenMapForService}
          />
        )}

        {/* TAB 4: Interactive Map & Parcel Sketch */}
        {activeTab === 'tab-sketch' && (
          <SketchMapTab
            state={state}
            onUpdateSketch={handleUpdateSketch}
            onApplyToFormAndPreview={handleApplyMapToForm}
            onSyncFormArea={handleSyncFormAreaFromSketch}
            onNotify={notify}
          />
        )}

        {/* TAB 5: Bhumi ATR/BPN Mini-Window & Mode Jiplak */}
        {activeTab === 'tab-bhumi' && (() => {
          const pin = state.sketch.pinpoint;
          const geoPts = state.sketch.mode === 'geo' ? state.sketch.points : [];
          const initLat = pin
            ? pin.lat
            : geoPts.length > 0
            ? geoPts.reduce((s, p) => s + p.y, 0) / geoPts.length
            : undefined;
          const initLng = pin
            ? pin.lon
            : geoPts.length > 0
            ? geoPts.reduce((s, p) => s + p.x, 0) / geoPts.length
            : undefined;
          return <BhumiJiplakMap initialLat={initLat} initialLng={initLng} />;
        })()}
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        mobilePane={mobilePane}
        onSelectPane={(pane) => {
          setActiveTab('tab-form');
          setMobilePane(pane);
        }}
        onOpenMapTab={() => setActiveTab('tab-sketch')}
      />

      {/* Modals */}
      <WizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSelectService={handleSelectService}
      />
      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />

      {/* Non-intrusive Toast Stack */}
      {toasts.length > 0 && (
        <div className="no-print pointer-events-none fixed right-4 bottom-16 z-50 flex max-w-sm flex-col gap-2 lg:bottom-4">
          {toasts.map((t) => {
            const tone =
              t.type === 'success'
                ? 'border-emerald-300 bg-emerald-950 text-white'
                : t.type === 'warning'
                ? 'border-amber-400 bg-amber-950 text-amber-50'
                : t.type === 'danger'
                ? 'border-red-400 bg-red-950 text-white'
                : 'border-slate-700 bg-slate-900 text-white';
            const Icon =
              t.type === 'success'
                ? CheckCircle2
                : t.type === 'warning' || t.type === 'danger'
                ? AlertTriangle
                : Info;
            return (
              <div
                key={t.id}
                className={`pointer-events-auto flex items-start gap-2 rounded-md border px-3 py-2.5 text-xs shadow-lg ${tone}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1 leading-snug">{t.msg}</span>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                  aria-label="Tutup notifikasi"
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
