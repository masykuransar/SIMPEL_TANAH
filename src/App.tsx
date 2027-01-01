import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, Info, AlertTriangle, WifiOff, X } from 'lucide-react';
import type {
  AppState,
  FlowStep,
  FontScale,
  FormDataState,
  MainTabId,
  PaperSize,
  PreviewSubTabId,
  SketchState,
  TakSnapshot,
  ToastItem,
} from './types';
import { getFlowStepDef } from './data/flowSteps';
import { getServiceById, MAP_SERVICE_PROFILES, SERVICES } from './data/services';
import {
  createDefaultForm,
  createDefaultState,
  loadPersistedState,
  resolveCompanionDocs,
  resolveServiceConfig,
  savePersistedState,
} from './logic/serviceResolver';
import { sanitizeState } from './logic/sanitizeState';
import {
  buildDummyDataForService,
  type DummyPresetVariant,
} from './logic/dummyData';
import { Header } from './components/Header';
import { ServiceNavigator } from './components/ServiceNavigator';
import { ServiceSummaryPanel } from './components/ServiceSummaryPanel';
import { SmartFormPane } from './components/SmartFormPane';
import { DocumentPreviewPane } from './components/DocumentPreviewPane';
import { GlossaryModal, ResetConfirmModal, WizardModal } from './components/Modals';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CommandPalette } from './components/CommandPalette';
import { TabSkeleton } from './components/TabSkeleton';

const CalculatorTab = React.lazy(() =>
  import('./components/CalculatorTab').then((m) => ({ default: m.CalculatorTab }))
);
const CatalogTab = React.lazy(() =>
  import('./components/CatalogTab').then((m) => ({ default: m.CatalogTab }))
);
const SketchMapTab = React.lazy(() =>
  import('./components/SketchMapTab').then((m) => ({ default: m.SketchMapTab }))
);
const FeedbackWallTab = React.lazy(() =>
  import('./components/FeedbackWallTab').then((m) => ({ default: m.FeedbackWallTab }))
);
const KamusTab = React.lazy(() =>
  import('./components/KamusTab').then((m) => ({ default: m.KamusTab }))
);
const RuangHukumTab = React.lazy(() =>
  import('./components/RuangHukumTab').then((m) => ({ default: m.RuangHukumTab }))
);
const Parcel3DTab = React.lazy(() => import('./components/Parcel3DTab'));
const DashboardTab = React.lazy(() => import('./components/DashboardTab').then((m) => ({ default: m.DashboardTab })));
const ValidasiTab = React.lazy(() => import('./components/ValidasiTab').then((m) => ({ default: m.ValidasiTab })));

interface LazyBoundaryProps {
  title: string;
  fallbackLabel: string;
  onFallback: () => void;
  dark?: boolean;
  children: React.ReactNode;
}
interface LazyBoundaryState {
  hasError: boolean;
}

class LazyTabErrorBoundary extends React.Component<LazyBoundaryProps, LazyBoundaryState> {
  state: LazyBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LazyBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      const dark = Boolean(this.props.dark);
      return (
        <div
          className={`flex h-[calc(100vh-112px)] items-center justify-center p-6 text-center ${
            dark ? 'bg-[#0f172a] text-white' : 'bg-[#f4f5f7] text-slate-900 hc-surface'
          }`}
        >
          <div
            className={`max-w-md space-y-3 rounded-xl border p-5 shadow-xl ${
              dark
                ? 'border-slate-700 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-900 hc-card'
            }`}
          >
            <div className="text-base font-bold">Gagal Memuat {this.props.title}</div>
            <p className={`text-xs leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600 hc-muted'}`}>
              Terjadi gangguan jaringan saat mengunduh modul ini. Silakan muat ulang halaman atau
              kembali ke menu sebelumnya.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={`min-h-[44px] rounded-md px-4 text-sm font-bold ${
                  dark
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'bg-[var(--action-primary)] text-white hover:bg-[var(--action-primary-hover)] hc-active'
                }`}
              >
                Muat Ulang Halaman
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onFallback();
                }}
                className={`min-h-[44px] rounded-md border px-4 text-sm font-semibold ${
                  dark
                    ? 'border-slate-600 bg-slate-800 text-white hover:bg-slate-700'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                }`}
              >
                {this.props.fallbackLabel}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<MainTabId>('tab-form');
  const [currentStep, setCurrentStep] = useState<FlowStep>(1);
  const [returnStep, setReturnStep] = useState<FlowStep>(1);
  const [mobilePickingService, setMobilePickingService] = useState(false);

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
  const [lowBandwidth, setLowBandwidth] = useState<boolean>(() => {
    try {
      return localStorage.getItem('simpel_lb_mode') === '1';
    } catch {
      return false;
    }
  });

  const [wizardOpen, setWizardOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeqRef = useRef(1);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const lastFocusedRouteRef = useRef<string | null>(null);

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

  // PWA: dialog pemasangan aplikasi + indikator status jaringan.
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      notify('Aplikasi berhasil dipasang. Buka dari layar utama, bisa tanpa internet.', 'success');
    };
    const handleOnline = () => {
      setIsOnline(true);
      notify('Kembali online. Semua fitur tersedia lagi.', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify('Anda sedang offline. Data tetap tersimpan di perangkat ini.', 'warning');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify]);

  const handleInstall = useCallback(async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallEvent(null);
      }
    } catch {
      // Dialog pemasangan ditolak atau tidak tersedia.
    }
  }, [installEvent]);

  const handleOpenPalette = useCallback(() => setPaletteOpen(true), []);
  const handleClosePalette = useCallback(() => setPaletteOpen(false), []);
  const handleToggleHighContrast = useCallback(() => setHighContrast((v) => !v), []);

  // Ctrl/Cmd+K membuka pencarian cepat dari mana saja, termasuk saat fokus di input.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Judul tab mengikuti langkah/tab aktif; konten utama menerima fokus untuk pembaca layar.
  useEffect(() => {
    const tabTitles: Partial<Record<MainTabId, string>> = {
      'tab-calc': 'Simulasi PNBP, Pajak & TAK',
      'tab-catalog': `Katalog ${SERVICES.length} Layanan`,
      'tab-sketch': 'Peta & Sketsa Bidang',
      'tab-3d': 'Visualisasi 3D Bidang',
      'tab-kamus': 'Kamus Pertanahan',
      'tab-sengketa': 'Ruang Hukum & Pengaduan',
      'tab-feedback': 'Wall Masukan Publik',
      'tab-dashboard': 'Dashboard Penggunaan',
      'tab-validasi': 'Validasi Dokumen',
    };
    const label =
      activeTab === 'tab-form'
        ? getFlowStepDef(currentStep).label
        : tabTitles[activeTab] || 'Beranda';
    document.title = `${label} — Sahabat Tanah`;
  }, [activeTab, currentStep]);

  // Pindahkan fokus ke konten utama hanya setelah pindah langkah/tab, bukan saat muat pertama.
  useEffect(() => {
    const routeKey = `${activeTab}:${currentStep}`;
    if (lastFocusedRouteRef.current === null) {
      lastFocusedRouteRef.current = routeKey;
      return;
    }
    if (lastFocusedRouteRef.current === routeKey) return;
    lastFocusedRouteRef.current = routeKey;
    mainRef.current?.focus({ preventScroll: true });
  }, [activeTab, currentStep]);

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

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('lb-mode', lowBandwidth);
    try {
      localStorage.setItem('simpel_lb_mode', lowBandwidth ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, [lowBandwidth]);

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

  const coreFilled = useMemo(() => {
    const f = state.form;
    return [f.nama, f.nik, f.alamat, f.kec, f.kel, f.luas].filter(
      (v) => String(v || '').trim().length > 0
    ).length;
  }, [state.form]);

  const handleSelectStep = useCallback((step: FlowStep) => {
    setActiveTab('tab-form');
    setCurrentStep(step);
    setMobilePickingService(false);
  }, []);

  const handleOpenTool = useCallback(
    (tab: MainTabId) => {
      if (tab === 'tab-form') {
        setActiveTab('tab-form');
        return;
      }
      if (activeTab === 'tab-form') {
        setReturnStep(currentStep);
      }
      setActiveTab(tab);
    },
    [activeTab, currentStep]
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
      setCurrentStep(1);
      setMobilePickingService(false);
      notify(`Layanan dipilih: [${srv.id.toUpperCase()}] ${srv.name}.`, 'info');
    },
    [notify]
  );

  const handleOpenMapForService = useCallback(
    (serviceId: string) => {
      if (activeTab === 'tab-form') {
        setReturnStep(currentStep);
      }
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
    [activeTab, currentStep]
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
    setCurrentStep(4);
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
      setCurrentStep(4);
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
      setCurrentStep(4);
      notify('Surat Permohonan Keringanan PNBP (s68) siap dilengkapi.', 'success');
    },
    [notify]
  );

  const handleOpenKeringananPnbp13 = useCallback(
    (prefill?: {
      nominal: number;
      bentuk: string;
      alasan: string;
      kategori: string;
      isPsn: boolean;
      durasiBulan: number;
      frekuensi: string;
      layananTerkait?: string;
    }) => {
      setState((prev) => {
        const nextDyn: Record<string, boolean> = {
          ...prev.dynState,
          cond_pnbp13_perorangan_umkm: prefill ? prefill.kategori === 'perorangan_umkm' : true,
          cond_pnbp13_psn: Boolean(prefill?.isPsn),
          cond_pnbp13_pengurangan_bebas:
            prefill?.bentuk === 'pengurangan' || prefill?.bentuk === 'pembebasan',
        };
        const schemeId = prefill?.alasan || prev.schemeSelection.s75 || 'likuiditas_13_2026';
        return {
          ...prev,
          activeServiceId: 's75',
          schemeSelection: { ...prev.schemeSelection, s75: schemeId },
          dynState: nextDyn,
          form: {
            ...prev.form,
            pnbpNominalTerutang: prefill ? String(Math.round(prefill.nominal)) : prev.form.pnbpNominalTerutang,
            pnbpBentukKeringanan: prefill?.bentuk || prev.form.pnbpBentukKeringanan || 'pengangsuran',
            pnbpKategoriWajibBayar: prefill?.kategori || prev.form.pnbpKategoriWajibBayar || 'perorangan_umkm',
            pnbpDurasiBulan: prefill ? String(prefill.durasiBulan) : prev.form.pnbpDurasiBulan || '12',
            pnbpFrekuensiCicilan: prefill?.frekuensi || prev.form.pnbpFrekuensiCicilan || 'bulanan',
            pnbpLayananTerkait: prefill?.layananTerkait || prev.form.pnbpLayananTerkait || '',
          },
          activeSubTab: prefill ? 'sub-pendamping' : prev.activeSubTab,
          activeCompanionKey: 'permohonan_keringanan_pnbp_13_2026',
        };
      });
      setActiveTab('tab-form');
      setCurrentStep(prefill ? 4 : 2);
      notify(
        prefill
          ? 'Paket Keringanan PNBP Terutang (s75 — Permen 13/2026) terisi & siap dicetak!'
          : 'Layanan baru Keringanan & Cicilan PNBP (s75 — Permen 13/2026) dibuka.',
        'success'
      );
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
      setCurrentStep(4);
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
        setState(sanitizeState(merged));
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
          ? 'Dummy Wilayah Kepulauan / Pesisir'
          : variant === 'badan_hukum'
          ? 'Dummy Badan Hukum / PT'
          : `Dummy [${srv.id.toUpperCase()}]`;
      notify(
        `${label} berhasil diisikan ke formulir, ceklis, dan poligon peta.`,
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

  // Explicit destructive confirmation dialog for Kiosk Reset
  const handleResetClick = useCallback(() => {
    setResetModalOpen(true);
  }, []);

  const handleConfirmReset = useCallback(() => {
    setResetModalOpen(false);
    const fresh = createDefaultState();
    setState(fresh);
    savePersistedState(fresh);
    setActiveTab('tab-form');
    setCurrentStep(1);
    setMobilePickingService(false);
    notify('Seluruh data pemohon & peta di kios telah dibersihkan.', 'success');
  }, [notify]);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#f4f5f7] text-slate-900 hc-surface">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-md focus:bg-[var(--action-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Lewati ke konten utama
      </a>
      <Header
        activeTab={activeTab}
        currentStep={currentStep}
        coreFilled={coreFilled}
        onSelectStep={handleSelectStep}
        onOpenTool={handleOpenTool}
        onOpenGlossary={() => handleOpenTool('tab-kamus')}
        onFillDummy={handleFillDummy}
        onClearFormOnly={handleClearFormOnly}
        fontScale={fontScale}
        onFontScaleChange={setFontScale}
        highContrast={highContrast}
        onToggleHighContrast={handleToggleHighContrast}
        lowBandwidth={lowBandwidth}
        onToggleLowBandwidth={() => setLowBandwidth((v) => !v)}
        resetArmed={resetModalOpen}
        onResetClick={handleResetClick}
        sketchPointCount={state.sketch.points.length}
        onOpenPalette={handleOpenPalette}
        canInstall={Boolean(installEvent)}
        onInstall={handleInstall}
      />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="no-print flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-950 sm:text-sm"
        >
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mode offline: data tetap tersimpan di perangkat ini. Peta, elevasi, dan data daring
            mungkin belum tersedia.
          </span>
        </div>
      )}

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-[1680px] outline-none"
      >
        {/* Back bar when viewing a tool from the Alat menu */}
        {activeTab !== 'tab-form' && (
          <div className="no-print flex h-12 items-center border-b border-slate-200 bg-white px-4 hc-surface">
            <button
              type="button"
              onClick={() => handleSelectStep(returnStep)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-[#183a63] hover:bg-slate-100 hc-card"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Kembali ke Langkah {returnStep}: {getFlowStepDef(returnStep).label}
              </span>
            </button>
          </div>
        )}

        {/* 4-STEP APPLICANT FLOW */}
        {activeTab === 'tab-form' && currentStep === 1 && (
          <div className="grid h-[calc(100dvh-64px)] grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)]">
            <div
              className={`${
                mobilePickingService ? 'block' : 'hidden'
              } h-full min-w-0 overflow-hidden lg:block`}
            >
              <ServiceNavigator
                activeServiceId={state.activeServiceId}
                onSelectService={handleSelectService}
                onClose={
                  mobilePickingService ? () => setMobilePickingService(false) : undefined
                }
              />
            </div>

            <div
              className={`${
                mobilePickingService ? 'hidden' : 'block'
              } h-full min-w-0 overflow-hidden lg:block`}
            >
              <ServiceSummaryPanel
                resolved={resolved}
                companionCount={companions.length}
                coreFilled={coreFilled}
                onSelectScheme={handleSelectScheme}
                onOpenWizard={() => setWizardOpen(true)}
                onNextStep={() => setCurrentStep(2)}
                onOpenMobilePicker={() => setMobilePickingService(true)}
                onOpenCalculator={() => handleOpenTool('tab-calc')}
                onOpenMap={() => handleOpenMapForService(state.activeServiceId)}
                onSelectStep={handleSelectStep}
                onOpenPnbp13={() => handleOpenKeringananPnbp13()}
                onOpenCalcPnbp13={() => {
                  handleOpenTool('tab-calc');
                  window.setTimeout(() => {
                    document.getElementById('simulasi-pnbp13')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 120);
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'tab-form' && (currentStep === 2 || currentStep === 3) && (
          <div className="grid h-[calc(100dvh-64px)] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(440px,46%)]">
            <div className="h-full min-w-0 overflow-hidden">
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
                onOpenTakCalc={() => handleOpenTool('tab-calc')}
                section={currentStep === 2 ? 'data' : 'syarat'}
                onBackStep={() => setCurrentStep(currentStep === 2 ? 1 : 2)}
                backStepLabel={
                  currentStep === 2 ? 'Kembali: Pilih Layanan' : 'Kembali: Isi Data'
                }
                onNextStep={() => setCurrentStep(currentStep === 2 ? 3 : 4)}
                nextStepLabel={
                  currentStep === 2 ? 'Lanjut: Cek Syarat' : 'Lanjut: Cetak'
                }
              />
            </div>

            <div className="hidden h-full min-w-0 overflow-hidden lg:block">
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
                onJumpToStep={(step) => handleSelectStep(step)}
                onNotify={notify}
                stepMode="side"
              />
            </div>
          </div>
        )}

        {activeTab === 'tab-form' && currentStep === 4 && (
          <div className="min-h-[calc(100dvh-64px)] min-w-0 lg:h-[calc(100dvh-64px)] lg:overflow-hidden">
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
              onJumpToStep={(step) => handleSelectStep(step)}
              onNotify={notify}
              stepMode="full"
              onBackStep={() => setCurrentStep(3)}
            />
          </div>
        )}

        {/* TOOL: PNBP, Pajak, TAK & PPAT Simulator */}
        {activeTab === 'tab-calc' && (
          <LazyTabErrorBoundary
            title="Kalkulator PNBP & TAK"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Kalkulator PNBP & TAK" />}>
              <CalculatorTab
                state={state}
                onUpdateTakSnapshot={handleUpdateTakSnapshot}
                onOpenPnbpService={handleOpenPnbpService}
                onOpenPnbp13={handleOpenKeringananPnbp13}
                onCreateTakDocument={handleCreateTakDocument}
                onNotify={notify}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* TOOL: Full Service Catalog */}
        {activeTab === 'tab-catalog' && (
          <LazyTabErrorBoundary
            title={`Katalog ${SERVICES.length} Layanan`}
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title={`Katalog ${SERVICES.length} Layanan`} />}>
              <CatalogTab
                activeServiceId={state.activeServiceId}
                onSelectService={handleSelectService}
                onOpenMapForService={handleOpenMapForService}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* TOOL: Interactive Map, Parcel Sketch, Divide & Bhumi Overlay */}
        {activeTab === 'tab-sketch' && (
          <LazyTabErrorBoundary
            title="Peta Sketsa Bidang 2D"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Peta Sketsa Bidang 2D" />}>
              <SketchMapTab
                state={state}
                onUpdateSketch={handleUpdateSketch}
                onApplyToFormAndPreview={handleApplyMapToForm}
                onSyncFormArea={handleSyncFormAreaFromSketch}
                onOpen3D={() => handleOpenTool('tab-3d')}
                onNotify={notify}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* TOOL: 3D Parcel & Surrounding Environment Viewer (Three.js, lazy-loaded) */}
        {activeTab === 'tab-3d' && (
          <LazyTabErrorBoundary
            title="Visualisasi 3D Bidang"
            fallbackLabel="Buka Peta 2D"
            onFallback={() => handleOpenTool('tab-sketch')}
            dark
          >
            <Suspense fallback={<TabSkeleton title="Visualisasi 3D Bidang" dark />}>
              <Parcel3DTab
                state={state}
                onOpen2DMap={() => handleOpenTool('tab-sketch')}
                onNotify={notify}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* KAMUS PERTANAHAN (KBBI-style, lazy-loaded DB) */}
        {activeTab === 'tab-kamus' && (
          <LazyTabErrorBoundary
            title="Kamus Pertanahan"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Kamus Pertanahan" />}>
              <KamusTab onNotify={notify} />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* RUANG HUKUM & PENGADUAN SENGKETA TANAH (Permen ATR/BPN 4/2022 & 21/2020) */}
        {activeTab === 'tab-sengketa' && (
          <LazyTabErrorBoundary
            title="Ruang Hukum & Pengaduan Sengketa"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Ruang Hukum & Pengaduan" />}>
              <RuangHukumTab
                form={state.form}
                onNotify={notify}
                onOpenService={(serviceId) => {
                  handleSelectService(serviceId);
                  setActiveTab('tab-form');
                  setCurrentStep(2);
                }}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {/* PUBLIC FEEDBACK WALL (UserJot) */}
        {activeTab === 'tab-feedback' && (
          <LazyTabErrorBoundary
            title="Wall Masukan Publik"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Wall Masukan Publik" />}>
              <FeedbackWallTab highContrast={highContrast} onNotify={notify} />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {activeTab === 'tab-dashboard' && (
          <LazyTabErrorBoundary
            title="Dashboard Penggunaan"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Dashboard Penggunaan" />}>
              <DashboardTab
                state={state}
                onNotify={notify}
                onNavigate={(target) => {
                  if (target === 'pnbp13') handleOpenKeringananPnbp13();
                  else if (target === 'step1') handleSelectStep(1);
                  else if (target === 'step2') handleSelectStep(2);
                  else if (target === 'step3') handleSelectStep(3);
                  else if (target === 'step4') handleSelectStep(4);
                  else if (target === 'map') handleOpenTool('tab-sketch');
                  else if (target === '3d') handleOpenTool('tab-3d');
                  else if (target === 'validasi') handleOpenTool('tab-validasi');
                  else if (target === 'sengketa') handleOpenTool('tab-sengketa');
                }}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}

        {activeTab === 'tab-validasi' && (
          <LazyTabErrorBoundary
            title="Validasi Dokumen"
            fallbackLabel="Kembali ke Alur Utama"
            onFallback={() => handleSelectStep(returnStep)}
          >
            <Suspense fallback={<TabSkeleton title="Validasi Dokumen" />}>
              <ValidasiTab
                state={state}
                onNotify={notify}
                onLoadCloudState={(raw) => {
                  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
                  const parsed = raw as Partial<AppState>;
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
                  const next = sanitizeState(merged);
                  setState((prev) => ({
                    ...next,
                    sketch: {
                      ...next.sketch,
                      // Pertahankan raster lokal bila payload cloud dikosongkan
                      rasterDataUrl: next.sketch.rasterDataUrl || prev.sketch.rasterDataUrl,
                    },
                  }));
                }}
              />
            </Suspense>
          </LazyTabErrorBoundary>
        )}
      </main>

      {/* Mobile / Tablet Single 4-Step Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        currentStep={currentStep}
        coreFilled={coreFilled}
        onSelectStep={handleSelectStep}
      />

      {/* Modals */}
      <WizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSelectService={handleSelectService}
      />
      <GlossaryModal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        onSelectService={handleSelectService}
      />
      <ResetConfirmModal
        open={resetModalOpen}
        applicantName={state.form.nama}
        pointCount={state.sketch.points.length}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleConfirmReset}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={handleClosePalette}
        onSelectService={handleSelectService}
        onOpenTool={handleOpenTool}
        onSelectStep={handleSelectStep}
        onFontScaleChange={setFontScale}
        onToggleHighContrast={handleToggleHighContrast}
        canInstall={Boolean(installEvent)}
        onInstall={handleInstall}
      />

      {/* Non-intrusive Toast Stack */}
      {toasts.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-none fixed top-20 right-4 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:max-w-sm lg:top-auto lg:bottom-4"
        >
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
                className={`pointer-events-auto flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm shadow-lg ${tone}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 leading-snug">{t.msg}</span>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                  aria-label="Tutup notifikasi"
                  className="opacity-80 hover:opacity-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
