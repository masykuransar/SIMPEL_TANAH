import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { copyTextReliable } from '../logic/exporters';
import {
  buildBhumiUrl,
  clearBhumiCache,
  computeBhumiOverlayBounds,
  getCroppedDimensions,
  getSuggestedWindowSize,
  loadBhumiCache,
  saveBhumiCache,
  type BhumiAspectMode,
  type BhumiCaptureSource,
  type BhumiOverlayCache,
  type BhumiRenderState,
} from '../logic/bhumiOverlayCache';

export interface BhumiOverlayHandle {
  toggleVisible: () => void;
  setOpacity: (next: number) => void;
  grabFrameNow: () => void;
  loadFile: (file: File, source: BhumiCaptureSource) => void;
  focusOverlay: () => void;
  notifyCenterChanged: (lat: number, lng: number) => void;
}

interface BhumiOverlayPanelProps {
  centerLat: number;
  centerLng: number;
  hasPinpoint: boolean;
  pinpointLat?: number;
  pinpointLng?: number;
  onRequestSetPinpoint?: () => void;
  onRenderChange: (state: BhumiRenderState | null) => void;
  onFitBounds: (bounds: [[number, number], [number, number]]) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function detectSourceAspect(imgW: number, imgH: number, mode: BhumiAspectMode): {
  width: number;
  height: number;
} {
  if (mode === 'mini') return { width: 443, height: 809 };
  if (mode === 'full') return getSuggestedWindowSize('full');
  // Auto: portrait close to mini-window keeps 443x809 reference; landscape matches actual image
  if (imgH > imgW * 1.15) return { width: 443, height: 809 };
  return { width: Math.max(1, imgW), height: Math.max(1, imgH) };
}

export const BhumiOverlayPanel = forwardRef<BhumiOverlayHandle, BhumiOverlayPanelProps>(
  function BhumiOverlayPanel(
    {
      centerLat,
      centerLng,
      hasPinpoint,
      pinpointLat,
      pinpointLng,
      onRequestSetPinpoint,
      onRenderChange,
      onFitBounds,
      onNotify,
    },
    ref
  ) {
    const [expanded, setExpanded] = useState(true);
    const [showCalibration, setShowCalibration] = useState(false);
    const [deltaLat, setDeltaLat] = useState(0.00114);
    const [windowMode, setWindowMode] = useState<BhumiAspectMode>('full');
    const [autoOpen, setAutoOpen] = useState(false);
    const [miniOpen, setMiniOpen] = useState(false);
    const [nudgeStepM, setNudgeStepM] = useState<1 | 5 | 20>(5);

    const [cache, setCache] = useState<BhumiOverlayCache | null>(null);
    const [cacheLoaded, setCacheLoaded] = useState(false);
    const [croppedUrl, setCroppedUrl] = useState('');
    const [isLive, setIsLive] = useState(false);
    const [autoSyncCapture, setAutoSyncCapture] = useState(true);
    const [deleteArmed, setDeleteArmed] = useState(false);
    const [status, setStatus] = useState(
      'Cache Bhumi tersimpan otomatis di browser (tidak hilang saat ganti tab atau reload).'
    );

    const miniTabRef = useRef<Window | null>(null);
    const liveStreamRef = useRef<MediaStream | null>(null);
    const liveVideoRef = useRef<HTMLVideoElement | null>(null);
    const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const delayedTimerRef = useRef<number | null>(null);
    const saveTimerRef = useRef<number | null>(null);
    const deleteTimerRef = useRef<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const latRef = useRef(centerLat);
    const lngRef = useRef(centerLng);
    const hasPinpointRef = useRef(hasPinpoint);
    const deltaRef = useRef(deltaLat);
    const windowModeRef = useRef(windowMode);
    const isLiveRef = useRef(false);
    const autoOpenRef = useRef(false);
    const lastOpenAtRef = useRef(0);
    const lastOpenedCoordRef = useRef('');
    const [bhumiOpenedOnce, setBhumiOpenedOnce] = useState(false);
    const lastRefSizeRef = useRef<{ width: number; height: number }>(
      getSuggestedWindowSize('full')
    );

    const effectiveLat =
      hasPinpoint && Number.isFinite(pinpointLat) ? (pinpointLat as number) : centerLat;
    const effectiveLng =
      hasPinpoint && Number.isFinite(pinpointLng) ? (pinpointLng as number) : centerLng;

    latRef.current = effectiveLat;
    lngRef.current = effectiveLng;
    hasPinpointRef.current = hasPinpoint;
    deltaRef.current = deltaLat;
    windowModeRef.current = windowMode;
    isLiveRef.current = isLive;
    autoOpenRef.current = autoOpen;

    // Load persisted Bhumi overlay cache from IndexedDB on mount
    useEffect(() => {
      let active = true;
      void loadBhumiCache().then((saved) => {
        if (!active) return;
        if (saved && saved.rawImage) {
          setCache(saved);
          setDeltaLat(saved.deltaLat || 0.00114);
          setWindowMode(saved.aspectMode || 'auto');
          lastRefSizeRef.current = {
            width: saved.refWidth || 443,
            height: saved.refHeight || 809,
          };
          setStatus(
            `Cache Bhumi dipulihkan (${saved.capturedAt}, ${saved.imageWidth}x${saved.imageHeight} px).`
          );
        }
        setCacheLoaded(true);
      });
      return () => {
        active = false;
      };
    }, []);

    // Debounced save to IndexedDB whenever cache changes
    useEffect(() => {
      if (!cacheLoaded) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (!cache) return;
      saveTimerRef.current = window.setTimeout(() => {
        void saveBhumiCache(cache);
      }, 250);
      return () => {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      };
    }, [cache, cacheLoaded]);

    // Generate cropped PNG whenever rawImage or any crop slider changes
    useEffect(() => {
      if (!cache || !cache.rawImage) {
        setCroppedUrl('');
        return;
      }
      const { sx, sy, sw, sh } = getCroppedDimensions(cache);
      const noCrop =
        sx === 0 &&
        sy === 0 &&
        sw === cache.imageWidth &&
        sh === cache.imageHeight;
      if (noCrop) {
        setCroppedUrl(cache.rawImage);
        return;
      }

      let cancelled = false;
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        const canvas = cropCanvasRef.current || document.createElement('canvas');
        cropCanvasRef.current = canvas;
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        setCroppedUrl(canvas.toDataURL('image/png'));
      };
      img.src = cache.rawImage;

      return () => {
        cancelled = true;
      };
    }, [
      cache?.rawImage,
      cache?.imageWidth,
      cache?.imageHeight,
      cache?.cropTopPx,
      cache?.cropBottomPx,
      cache?.cropLeftPx,
      cache?.cropRightPx,
    ]);

    // Push live render payload up to the single Leaflet map in SketchMapTab
    useEffect(() => {
      if (!cache || !croppedUrl) {
        onRenderChange(null);
        return;
      }
      const { sw, sh } = getCroppedDimensions(cache);
      const bounds = computeBhumiOverlayBounds(cache);
      onRenderChange({
        dataUrl: croppedUrl,
        bounds,
        centerLat: cache.centerLat,
        centerLng: cache.centerLng,
        anchorSource: cache.anchorSource || 'fallback',
        opacity: cache.opacity,
        visible: cache.showOverlay,
        isLive,
        capturedAt: cache.capturedAt,
        croppedWidth: sw,
        croppedHeight: sh,
      });
    }, [cache, croppedUrl, isLive, onRenderChange]);

    const applyNewRawImage = useCallback(
      (
        rawImage: string,
        imageWidth: number,
        imageHeight: number,
        source: BhumiCaptureSource,
        opts: { fit?: boolean; resetCrop?: boolean } = {}
      ) => {
        const mode = windowModeRef.current;
        const refSize =
          source === 'live' && mode === 'full'
            ? lastRefSizeRef.current
            : detectSourceAspect(imageWidth, imageHeight, mode);

        const isFullLandscape = imageWidth > imageHeight * 1.15;
        const defaultCropTop =
          source === 'live'
            ? isFullLandscape
              ? Math.round(92 * (typeof window !== 'undefined' ? Math.min(1.5, window.devicePixelRatio || 1) : 1))
              : 80
            : 0;

        setCache((prev) => {
          const keepPrevTuning = Boolean(prev) && !opts.resetCrop && source === 'live';
          const next: BhumiOverlayCache = {
            rawImage,
            imageWidth,
            imageHeight,
            centerLat: latRef.current,
            centerLng: lngRef.current,
            anchorSource: hasPinpointRef.current ? 'pinpoint' : 'fallback',
            deltaLat: deltaRef.current,
            refWidth: refSize.width,
            refHeight: refSize.height,
            aspectMode: mode,
            capturedAt: nowTimeStr(),
            source,
            showOverlay: true,
            opacity: prev ? prev.opacity : 0.65,
            cropTopPx: keepPrevTuning && prev ? prev.cropTopPx : defaultCropTop,
            cropBottomPx: keepPrevTuning && prev ? prev.cropBottomPx : 0,
            cropLeftPx: keepPrevTuning && prev ? prev.cropLeftPx : 0,
            cropRightPx: keepPrevTuning && prev ? prev.cropRightPx : 0,
            scalePct: keepPrevTuning && prev ? prev.scalePct : 100,
            offsetLatM: keepPrevTuning && prev ? prev.offsetLatM : 0,
            offsetLngM: keepPrevTuning && prev ? prev.offsetLngM : 0,
          };
          if (opts.fit) {
            onFitBounds(computeBhumiOverlayBounds(next));
          }
          return next;
        });

        const anchorNote = hasPinpointRef.current
          ? `terkunci di Pinpoint (${latRef.current.toFixed(6)}, ${lngRef.current.toFixed(6)})`
          : 'BELUM memakai Pinpoint (pasang Pinpoint agar koordinat akurat)';
        const srcLabel =
          source === 'live'
            ? 'Live capture'
            : source === 'paste'
            ? 'Tempel clipboard'
            : source === 'drop'
            ? 'Drop gambar'
            : 'Unggah file';
        setStatus(
          `${srcLabel} dimuat & disimpan (${imageWidth}x${imageHeight} px) - ${anchorNote}.`
        );
      },
      [onFitBounds]
    );

    const loadImageFile = useCallback(
      (file: File, source: BhumiCaptureSource) => {
        if (!file.type.startsWith('image/')) {
          setStatus('File bukan gambar (gunakan PNG, JPG, atau WebP).');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result !== 'string') return;
          const dataUrl = reader.result;
          const img = new Image();
          img.onload = () => {
            applyNewRawImage(dataUrl, img.naturalWidth, img.naturalHeight, source, {
              fit: true,
              resetCrop: true,
            });
            onNotify('Screenshot Bhumi dimuat ke peta & disimpan sebagai cache.', 'success');
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      },
      [applyNewRawImage, onNotify]
    );

    const stopLiveCapture = useCallback((message = 'Live tangkap Bhumi dihentikan.') => {
      if (delayedTimerRef.current) {
        window.clearTimeout(delayedTimerRef.current);
        delayedTimerRef.current = null;
      }
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        liveStreamRef.current = null;
      }
      if (liveVideoRef.current) {
        liveVideoRef.current.pause();
        liveVideoRef.current.srcObject = null;
        liveVideoRef.current = null;
      }
      setIsLive(false);
      isLiveRef.current = false;
      if (message) setStatus(message);
    }, []);

    const grabLiveFrame = useCallback(
      (fit = false, resetCrop = false): boolean => {
        const video = liveVideoRef.current;
        if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
          return false;
        }
        const canvas = captureCanvasRef.current || document.createElement('canvas');
        captureCanvasRef.current = canvas;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        applyNewRawImage(dataUrl, canvas.width, canvas.height, 'live', {
          fit,
          resetCrop,
        });
        return true;
      },
      [applyNewRawImage]
    );

    const scheduleDelayedGrab = useCallback(() => {
      if (!isLiveRef.current) return;
      if (delayedTimerRef.current) window.clearTimeout(delayedTimerRef.current);
      delayedTimerRef.current = window.setTimeout(() => {
        delayedTimerRef.current = null;
        if (isLiveRef.current && !document.hidden) {
          grabLiveFrame(false, false);
        }
      }, 1500);
    }, [grabLiveFrame]);

    const openBhumiWindow = useCallback(
      (
        mode: BhumiAspectMode = windowModeRef.current,
        lat = latRef.current,
        lng = lngRef.current,
        forceFreshTab = false
      ) => {
        const size = getSuggestedWindowSize(mode);
        lastRefSizeRef.current = size;
        const coordText = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
        navigator.clipboard?.writeText?.(coordText).catch(() => {});

        const now = Date.now();
        const isRepeatSameCoord =
          !forceFreshTab &&
          lastOpenedCoordRef.current === coordText &&
          now - lastOpenAtRef.current < 15000;

        if (isRepeatSameCoord) {
          if (miniTabRef.current && !miniTabRef.current.closed) {
            try {
              miniTabRef.current.focus();
            } catch {
              // Ignore cross-origin focus
            }
          }
          setStatus(
            `Bhumi untuk ${coordText} baru saja dibuka. Koordinat sudah disalin: gunakan tab Bhumi yang sudah terbuka (hindari batas muat ulang dari server Bhumi), atau klik "Muat Ulang Paksa".`
          );
          onNotify(
            'Koordinat Pinpoint disalin. Gunakan tab Bhumi yang sudah terbuka agar tidak gagal muat ulang.',
            'warning'
          );
          return false;
        }

        const url = buildBhumiUrl(lat, lng, deltaRef.current, size.width, size.height);
        lastOpenAtRef.current = now;
        lastOpenedCoordRef.current = coordText;
        setBhumiOpenedOnce(true);

        if (mode === 'mini') {
          const sx = typeof window.screenX === 'number' ? window.screenX : 0;
          const sy = typeof window.screenY === 'number' ? window.screenY : 0;
          const ow = window.outerWidth || window.innerWidth || 1280;
          const left = Math.max(0, Math.round(sx + ow - size.width - 20));
          const top = Math.max(0, Math.round(sy + 60));
          // Reuse named popup only when opening a NEW coordinate; forceFreshTab opens a fresh one
          const target = forceFreshTab ? `bhumiMini_${now}` : 'bhumiMiniTab';
          let popupWin: Window | null = null;
          try {
            popupWin = window.open(
              url,
              target,
              `popup=yes,width=${size.width},height=${size.height},left=${left},top=${top},resizable=yes,scrollbars=yes`
            );
          } catch {
            popupWin = null;
          }
          if (popupWin && !popupWin.closed) {
            miniTabRef.current = popupWin;
            setMiniOpen(true);
            try {
              popupWin.focus();
            } catch {
              // Cross-origin focus ignored
            }
            setStatus(
              `Mini-window Bhumi (${size.width}x${size.height}) dibuka ke ${coordText}. Jika gagal muat ulang kedua kali, tempel koordinat di tab Bhumi yang sudah terbuka.`
            );
            if (isLiveRef.current) scheduleDelayedGrab();
            return true;
          }
          setStatus('Popup mini-window diblokir browser. Gunakan tombol "1. Buka Bhumi ATR/BPN".');
          return false;
        }

        // Open a distinct tab when user explicitly requests forceFreshTab so browser doesn't reuse stuck state
        const tab = window.open(
          url,
          forceFreshTab ? '_blank' : 'bhumiFullTab',
          'noopener,noreferrer'
        );
        setStatus(
          tab
            ? `Tab Bhumi (${size.width}x${size.height}) dibuka ke ${coordText}. Koordinat Pinpoint otomatis disalin ke clipboard.`
            : 'Tab baru diblokir browser. Klik link Bhumi atau "Salin Koordinat".'
        );
        return Boolean(tab);
      },
      [onNotify, scheduleDelayedGrab]
    );

    const startLiveCapture = async () => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setStatus('Live tangkap hanya tersedia di desktop Chrome/Edge. Gunakan Ctrl+V atau Unggah.');
        return;
      }
      stopLiveCapture('');
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { preferCurrentTab: false } as MediaTrackConstraints,
          audio: false,
        });
        const video = document.createElement('video');
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
        await new Promise((r) => window.setTimeout(r, 300));

        liveStreamRef.current = stream;
        liveVideoRef.current = video;
        setIsLive(true);
        isLiveRef.current = true;

        const track = stream.getVideoTracks()[0];
        if (track) {
          track.addEventListener('ended', () => {
            stopLiveCapture('Berbagi jendela Bhumi dihentikan dari browser. Cache terakhir tetap aktif.');
          });
        }

        grabLiveFrame(true, true);
        setShowCalibration(true);
        onNotify(
          'Live Bhumi aktif. Hasil otomatis tersimpan di cache dan ikut menyesuaikan rasio jendela penuh/mini.',
          'success'
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatus(`Tangkapan dibatalkan/gagal: ${msg}`);
      }
    };

    // Background live frame polling (paused when tab is hidden)
    useEffect(() => {
      if (!isLive || !autoSyncCapture) return;
      const id = window.setInterval(() => {
        if (!document.hidden && isLiveRef.current) {
          grabLiveFrame(false, false);
        }
      }, 2500);
      return () => window.clearInterval(id);
    }, [isLive, autoSyncCapture, grabLiveFrame]);

    // Cleanup tracks & timers on unmount (cache stays persisted in IndexedDB!)
    useEffect(() => {
      return () => {
        if (delayedTimerRef.current) window.clearTimeout(delayedTimerRef.current);
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
        if (liveStreamRef.current) {
          liveStreamRef.current.getTracks().forEach((t) => t.stop());
        }
      };
    }, []);

    // Global Ctrl+V image paste inside Peta tab
    useEffect(() => {
      const onPaste = (e: ClipboardEvent) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              loadImageFile(file, 'paste');
              return;
            }
          }
        }
      };
      window.addEventListener('paste', onPaste);
      return () => window.removeEventListener('paste', onPaste);
    }, [loadImageFile]);

    const handlePasteClick = async () => {
      if (!navigator.clipboard?.read) {
        setStatus('Tekan Ctrl+V langsung setelah screenshot (Win+Shift+S / PrtSc).');
        return;
      }
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            loadImageFile(new File([blob], 'clipboard.png', { type: imgType }), 'paste');
            return;
          }
        }
        setStatus('Belum ada gambar di clipboard. Ambil screenshot dulu.');
      } catch {
        setStatus('Izin clipboard ditolak atau kosong. Coba tekan Ctrl+V langsung.');
      }
    };

    const handleCopyCoord = async () => {
      const coordText = `${effectiveLat.toFixed(6)}, ${effectiveLng.toFixed(6)}`;
      const ok = await copyTextReliable(coordText);
      setStatus(
        ok
          ? `Koordinat ${hasPinpoint ? 'Pinpoint' : 'sementara'} disalin: ${coordText}. Tempel di kotak cari Bhumi yang sudah terbuka.`
          : 'Gagal menyalin koordinat.'
      );
    };

    const handleCopyLink = async () => {
      const sz = getSuggestedWindowSize(windowMode);
      const url = buildBhumiUrl(effectiveLat, effectiveLng, deltaLat, sz.width, sz.height);
      const ok = await copyTextReliable(url);
      setStatus(ok ? 'Link Bhumi ATR/BPN disalin.' : 'Gagal menyalin link.');
    };

    const handleDeleteCache = () => {
      if (!deleteArmed) {
        setDeleteArmed(true);
        setStatus('Klik "Hapus Cache" sekali lagi dalam 5 detik untuk menghapus overlay.');
        if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
        deleteTimerRef.current = window.setTimeout(() => setDeleteArmed(false), 5000);
        return;
      }
      if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
      setDeleteArmed(false);
      setCache(null);
      setCroppedUrl('');
      void clearBhumiCache();
      setStatus('Cache overlay Bhumi dihapus.');
      onNotify('Cache overlay Bhumi dihapus.', 'info');
    };

    const handleDownloadPng = () => {
      if (!croppedUrl || !cache) return;
      const a = document.createElement('a');
      a.href = croppedUrl;
      a.download = `bhumi_${cache.centerLat.toFixed(5)}_${cache.centerLng.toFixed(5)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    const nudge = (dNorthM: number, dEastM: number) => {
      setCache((prev) =>
        prev
          ? {
              ...prev,
              offsetLatM: (prev.offsetLatM || 0) + dNorthM,
              offsetLngM: (prev.offsetLngM || 0) + dEastM,
            }
          : prev
      );
    };

    const recenterCacheToMap = () => {
      setCache((prev) =>
        prev
          ? {
              ...prev,
              centerLat: latRef.current,
              centerLng: lngRef.current,
              anchorSource: hasPinpointRef.current ? 'pinpoint' : 'fallback',
              deltaLat: deltaRef.current,
              offsetLatM: 0,
              offsetLngM: 0,
            }
          : prev
      );
      setStatus(
        hasPinpointRef.current
          ? `Overlay Bhumi dikunci tepat ke Pinpoint (${latRef.current.toFixed(6)}, ${lngRef.current.toFixed(6)}).`
          : 'Pusat overlay Bhumi dipindahkan ke titik peta saat ini (pasang Pinpoint agar presisi).'
      );
    };

    // Expose controls to SketchMapTab's floating on-map pill & drop handler
    useImperativeHandle(
      ref,
      () => ({
        toggleVisible: () => {
          setCache((prev) => (prev ? { ...prev, showOverlay: !prev.showOverlay } : prev));
        },
        setOpacity: (next: number) => {
          const clamped = Math.max(0, Math.min(1, next));
          setCache((prev) => (prev ? { ...prev, opacity: clamped } : prev));
        },
        grabFrameNow: () => {
          const ok = grabLiveFrame(false, false);
          setStatus(ok ? 'Frame terbaru dimuat ke cache.' : 'Live tangkap belum aktif.');
        },
        loadFile: (file: File, source: BhumiCaptureSource) => {
          loadImageFile(file, source);
        },
        focusOverlay: () => {
          if (cache) onFitBounds(computeBhumiOverlayBounds(cache));
        },
        notifyCenterChanged: (lat: number, lng: number) => {
          if (autoOpenRef.current) {
            openBhumiWindow('mini', lat, lng);
          } else if (isLiveRef.current) {
            scheduleDelayedGrab();
          }
        },
      }),
      [cache, grabLiveFrame, loadImageFile, onFitBounds, openBhumiWindow, scheduleDelayedGrab]
    );

    const previewSize = getSuggestedWindowSize(windowMode);
    const activeUrl = buildBhumiUrl(
      effectiveLat,
      effectiveLng,
      deltaLat,
      previewSize.width,
      previewSize.height
    );
    const croppedDims = cache ? getCroppedDimensions(cache) : null;
    const activeBounds = cache ? computeBhumiOverlayBounds(cache) : null;
    const boundsCenterLat = activeBounds ? (activeBounds[0][0] + activeBounds[1][0]) / 2 : effectiveLat;
    const boundsCenterLng = activeBounds ? (activeBounds[0][1] + activeBounds[1][1]) / 2 : effectiveLng;

    return (
      <div className="rounded-lg border border-slate-200 bg-white hc-card">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Globe className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                <span>Overlay Bhumi ATR/BPN (Cache &amp; Live Jiplak)</span>
                {isLive && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                    Live
                  </span>
                )}
                {cache && !isLive && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    Cache {cache.showOverlay ? 'Aktif' : 'Disembunyikan'}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-600 hc-muted">
                Tempel hasil Bhumi langsung ke peta bidang di atas (Full Window atau Mini-Window).
              </p>
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          )}
        </button>

        {expanded && (
          <div className="space-y-4 border-t border-slate-200 p-4 text-sm">
            {/* Pinpoint Authoritative Anchor Bar */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-xs ${
                hasPinpoint
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              } hc-alert`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 font-bold">
                  <Crosshair className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {hasPinpoint ? 'Acuan Koordinat: Pinpoint' : 'Belum Ada Pinpoint Acuan'}
                  </span>
                  <span className="font-mono-num font-semibold">
                    ({effectiveLat.toFixed(6)}, {effectiveLng.toFixed(6)})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {hasPinpoint
                    ? 'Tengah hasil tempel / Live Capture selalu dikunci tepat ke koordinat Pinpoint ini.'
                    : 'Pasang Pinpoint di lokasi lahan dulu agar posisi hasil tempel Bhumi akurat sesuai koordinat sebenarnya.'}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {onRequestSetPinpoint && (
                  <button
                    type="button"
                    onClick={onRequestSetPinpoint}
                    className="min-h-[36px] rounded border border-[#183a63] bg-white px-2.5 text-xs font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
                  >
                    {hasPinpoint ? 'Geser Pinpoint' : 'Pasang Pinpoint'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyCoord()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                  title="Salin koordinat Pinpoint untuk ditempel di kotak cari tab Bhumi"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Koordinat</span>
                </button>
              </div>
            </div>

            {/* Step 1: Window mode & zoom */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 hc-muted">
                  Ukuran Target Bhumi
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWindowMode('full')}
                    aria-pressed={windowMode === 'full'}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold ${
                      windowMode === 'full'
                        ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Full Window</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWindowMode('mini')}
                    aria-pressed={windowMode === 'mini'}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold ${
                      windowMode === 'mini'
                        ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Mini 443x809</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 hc-muted">
                  Cakupan Zoom
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Bidang', value: 0.00114 },
                    { label: 'Blok', value: 0.003 },
                    { label: 'Kawasan', value: 0.00924 },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDeltaLat(opt.value)}
                      aria-pressed={deltaLat === opt.value}
                      className={`min-h-[44px] rounded-md border px-2 text-xs font-semibold ${
                        deltaLat === opt.value
                          ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 2: Open + Live Capture + Paste/Upload */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => openBhumiWindow(windowMode)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[#183a63] px-3 text-xs font-bold text-white hover:bg-[#122c4d] hc-active"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>1. Buka Bhumi ({windowMode === 'full' ? 'Penuh' : 'Mini'})</span>
              </button>

              {!isLive ? (
                <button
                  type="button"
                  onClick={() => void startLiveCapture()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 hc-active"
                >
                  <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>2. Live Tangkap (1x Izin)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => stopLiveCapture()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 text-xs font-bold text-red-800 hover:bg-red-100 hc-card"
                >
                  <span>Putus Live</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handlePasteClick()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              >
                <ClipboardPaste className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                <span>Tempel (Ctrl+V)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              >
                <Upload className="h-4 w-4 shrink-0 text-[#183a63]" aria-hidden="true" />
                <span>Unggah Gambar</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) loadImageFile(file, 'upload');
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700 hc-muted">
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoOpen}
                  onChange={(e) => setAutoOpen(e.target.checked)}
                  className="h-4 w-4 accent-[#183a63]"
                />
                <span>Auto-geser mini-window saat klik peta</span>
              </label>
              {isLive && (
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 font-semibold text-emerald-800">
                  <input
                    type="checkbox"
                    checked={autoSyncCapture}
                    onChange={(e) => setAutoSyncCapture(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Auto-muat frame (tiap 2.5 dtk)</span>
                </label>
              )}
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <a
                  href="https://bhumi.atrbpn.go.id/peta"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-400 underline-offset-2 hover:text-[#183a63]"
                >
                  Bhumi /peta
                </a>
                {bhumiOpenedOnce && (
                  <button
                    type="button"
                    onClick={() => openBhumiWindow(windowMode, effectiveLat, effectiveLng, true)}
                    className="font-semibold text-[#183a63] underline underline-offset-2 hover:text-[#122c4d]"
                  >
                    Muat Ulang Paksa
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1 underline decoration-slate-400 underline-offset-2 hover:text-[#183a63]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Link</span>
                </button>
                {miniOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      miniTabRef.current?.close();
                      miniTabRef.current = null;
                      setMiniOpen(false);
                    }}
                    className="text-red-700 underline underline-offset-2"
                  >
                    Tutup Mini-Window
                  </button>
                )}
              </div>
            </div>

            {/* Active Cache Controls */}
            {cache && (
              <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 hc-surface">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Cache aktif: {cache.capturedAt}{' '}
                    {croppedDims && (
                      <span className="font-mono-num text-slate-600 hc-muted">
                        ({croppedDims.sw}x{croppedDims.sh} px terpotong dari {cache.imageWidth}x
                        {cache.imageHeight} px)
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCache((prev) =>
                          prev ? { ...prev, showOverlay: !prev.showOverlay } : prev
                        )
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 text-xs font-semibold ${
                        cache.showOverlay
                          ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hc-card'
                      }`}
                    >
                      {cache.showOverlay ? (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{cache.showOverlay ? 'Tampil' : 'Sembunyi'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={recenterCacheToMap}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 hc-card"
                      title="Kunci ulang titik tengah overlay tepat ke Pinpoint aktif"
                    >
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kunci ke Pinpoint</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFitBounds(computeBhumiOverlayBounds(cache))}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                    >
                      <span>Fokus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCalibration((v) => !v)}
                      aria-expanded={showCalibration}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 text-xs font-semibold ${
                        showCalibration
                          ? 'border-[#183a63] bg-slate-200 text-[#183a63] hc-active'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kalibrasi Full-Window</span>
                    </button>
                  </div>
                </div>

                {/* Quick Opacity */}
                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                    <span>Transparansi Overlay</span>
                    <span className="font-mono-num">{Math.round(cache.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={cache.opacity}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setCache((prev) => (prev ? { ...prev, opacity: val } : prev));
                    }}
                    className="w-full accent-[#183a63]"
                  />
                </div>

                {/* Precision Full-Window Calibration */}
                {showCalibration && (
                  <div className="space-y-3 border-t border-slate-200 pt-3">
                    <p className="text-[11px] text-slate-600 hc-muted">
                      Potong bar atas/bawah browser hingga tersisa bidang peta saja. Titik tengah hasil potongan otomatis terkunci di koordinat{' '}
                      <strong className="font-mono-num text-slate-900">
                        {boundsCenterLat.toFixed(6)}, {boundsCenterLng.toFixed(6)}
                      </strong>
                      {cache.anchorSource === 'pinpoint' ? ' (Pinpoint).' : ' (fallback, belum dikunci ke Pinpoint).'}
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(
                        [
                          { key: 'cropTopPx', label: 'Potong Atas (px)', max: 320 },
                          { key: 'cropBottomPx', label: 'Potong Bawah (px)', max: 240 },
                          { key: 'cropLeftPx', label: 'Potong Kiri (px)', max: 500 },
                          { key: 'cropRightPx', label: 'Potong Kanan (px)', max: 500 },
                        ] as const
                      ).map((c) => (
                        <div key={c.key}>
                          <div className="mb-1 flex justify-between text-xs text-slate-700">
                            <span>{c.label}</span>
                            <span className="font-mono-num font-semibold">{cache[c.key]}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={c.max}
                            step={2}
                            value={cache[c.key]}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10) || 0;
                              setCache((prev) => (prev ? { ...prev, [c.key]: v } : prev));
                            }}
                            className="w-full accent-[#183a63]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-slate-700">
                          <span>Skala Overlay (%)</span>
                          <span className="font-mono-num font-semibold">{cache.scalePct}%</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={50}
                            max={200}
                            step={1}
                            value={cache.scalePct}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10) || 100;
                              setCache((prev) => (prev ? { ...prev, scalePct: v } : prev));
                            }}
                            className="flex-1 accent-[#183a63]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCache((prev) => (prev ? { ...prev, scalePct: 100 } : prev))
                            }
                            className="min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 hc-card"
                          >
                            100%
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-slate-700">
                          <span>
                            Geser Posisi ({cache.offsetLatM}m U, {cache.offsetLngM}m T)
                          </span>
                          <div className="inline-flex rounded border border-slate-300 bg-white hc-card">
                            {([1, 5, 20] as const).map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setNudgeStepM(s)}
                                className={`px-2 py-0.5 text-xs font-semibold ${
                                  nudgeStepM === s
                                    ? 'bg-[#183a63] text-white hc-active'
                                    : 'text-slate-700'
                                }`}
                              >
                                {s}m
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Geser ke utara"
                            onClick={() => nudge(nudgeStepM, 0)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Geser ke selatan"
                            onClick={() => nudge(-nudgeStepM, 0)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Geser ke barat"
                            onClick={() => nudge(0, -nudgeStepM)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card"
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Geser ke timur"
                            onClick={() => nudge(0, nudgeStepM)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card"
                          >
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={recenterCacheToMap}
                            className="min-h-[36px] rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                          >
                            Pusatkan ke Titik
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                      <a
                        href={activeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-full truncate font-mono text-[11px] text-[#183a63] underline"
                      >
                        {activeUrl}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCache}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded border px-3 text-xs font-semibold ${
                      deleteArmed
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-red-200 bg-white text-red-700 hover:bg-red-50 hc-card'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{deleteArmed ? 'Klik Lagi Hapus Cache' : 'Hapus Cache'}</span>
                  </button>
                </div>
              </div>
            )}

            <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 hc-alert">
              {status}
            </p>
          </div>
        )}
      </div>
    );
  }
);
