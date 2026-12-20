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
  ClipboardPaste,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Monitor,
  Ruler,
  ScanSearch,
  SlidersHorizontal,
  Smartphone,
  Target,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { copyTextReliable } from '../logic/exporters';
import {
  buildBhumiUrl,
  clearBhumiCache,
  computeBhumiOverlayBounds,
  computeEffectiveGroundMpp,
  detectBhumiBluePinTip,
  getCroppedDimensions,
  getSuggestedWindowSize,
  latToMercY,
  lngToMercX,
  loadBhumiCache,
  mppFromZoom,
  parseBhumiCoordText,
  saveBhumiCache,
  zoomFromMpp,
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
  openPinPicker: () => void;
  applyScaleMapPoint: (lat: number, lng: number) => void;
  applyCornerResizeMpp: (groundMpp: number) => void;
  notifyCenterChanged: (lat: number, lng: number) => void;
}

interface BhumiOverlayPanelProps {
  centerLat: number;
  centerLng: number;
  hasPinpoint: boolean;
  pinpointLat?: number;
  pinpointLng?: number;
  getMapZoom?: () => number;
  onRequestSetPinpoint?: () => void;
  onSetPinpointCoord?: (lat: number, lng: number) => void;
  onRequestScaleMapClick?: (active: boolean) => void;
  onRenderChange: (state: BhumiRenderState | null) => void;
  onFitBounds: (bounds: [[number, number], [number, number]]) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

type PickerMode = 'anchor_pin' | 'scale_landmark' | 'scale_bar' | null;

function nowTimeStr(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function detectSourceAspect(
  imgW: number,
  imgH: number,
  mode: BhumiAspectMode
): { width: number; height: number } {
  if (mode === 'mini') return { width: 443, height: 809 };
  if (mode === 'full') return getSuggestedWindowSize('full');
  if (imgH > imgW * 1.15) return { width: 443, height: 809 };
  return { width: Math.max(1, imgW), height: Math.max(1, imgH) };
}

function runBluePinDetectionFromDataUrl(
  dataUrl: string
): Promise<{ x: number; y: number; confidence: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const cw = Math.max(1, Math.round(img.naturalWidth * scale));
        const ch = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, cw, ch);
        const found = detectBhumiBluePinTip(ctx.getImageData(0, 0, cw, ch));
        if (!found) return resolve(null);
        resolve({
          x: Math.round(found.x / scale),
          y: Math.round(found.y / scale),
          confidence: found.confidence,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export const BhumiOverlayPanel = forwardRef<BhumiOverlayHandle, BhumiOverlayPanelProps>(
  function BhumiOverlayPanel(
    {
      centerLat,
      centerLng,
      hasPinpoint,
      pinpointLat,
      pinpointLng,
      getMapZoom,
      onRequestSetPinpoint,
      onSetPinpointCoord,
      onRequestScaleMapClick,
      onRenderChange,
      onFitBounds,
      onNotify,
    },
    ref
  ) {
    const [showCalibration, setShowCalibration] = useState(false);
    const [deltaLat, setDeltaLat] = useState(0.00114);
    const [windowMode, setWindowMode] = useState<BhumiAspectMode>('full');
    const [autoOpen, setAutoOpen] = useState(false);
    const [miniOpen, setMiniOpen] = useState(false);
    const [nudgeStepM, setNudgeStepM] = useState<1 | 5 | 20>(5);
    const [bhumiCoordInput, setBhumiCoordInput] = useState('');

    // Pin-picker, scale-bar ruler & 2-point scale state
    const [pickerMode, setPickerMode] = useState<PickerMode>(null);
    const [scaleImagePt, setScaleImagePt] = useState<{ x: number; y: number } | null>(null);
    const [scaleBarPts, setScaleBarPts] = useState<Array<{ x: number; y: number }>>([]);
    const [scaleBarMeters, setScaleBarMeters] = useState<number>(100);
    const [awaitingMapScalePt, setAwaitingMapScalePt] = useState(false);

    const [cache, setCache] = useState<BhumiOverlayCache | null>(null);
    const [cacheLoaded, setCacheLoaded] = useState(false);
    const [croppedUrl, setCroppedUrl] = useState('');
    const [isLive, setIsLive] = useState(false);
    const [autoSyncCapture, setAutoSyncCapture] = useState(true);
    const [deleteArmed, setDeleteArmed] = useState(false);
    const [bhumiOpenedOnce, setBhumiOpenedOnce] = useState(false);
    const [status, setStatus] = useState(
      'Cache Bhumi tersimpan otomatis. Gunakan "Klik Pin Biru" atau tempel koordinat Bhumi agar presisi.'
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

    const cacheRef = useRef<BhumiOverlayCache | null>(null);
    cacheRef.current = cache;

    const latRef = useRef(centerLat);
    const lngRef = useRef(centerLng);
    const hasPinpointRef = useRef(hasPinpoint);
    const deltaRef = useRef(deltaLat);
    const windowModeRef = useRef(windowMode);
    const isLiveRef = useRef(false);
    const autoOpenRef = useRef(false);
    const lastOpenAtRef = useRef(0);
    const lastOpenedCoordRef = useRef('');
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

    // Close picker on Escape
    useEffect(() => {
      if (!pickerMode) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setPickerMode(null);
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [pickerMode]);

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
            `Cache dipulihkan (${saved.capturedAt}, ${saved.imageWidth}x${saved.imageHeight} px).`
          );
        }
        setCacheLoaded(true);
      });
      return () => {
        active = false;
      };
    }, []);

    // Debounced save to IndexedDB
    useEffect(() => {
      if (!cacheLoaded || !cache) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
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
        sx === 0 && sy === 0 && sw === cache.imageWidth && sh === cache.imageHeight;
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
        anchorKind: cache.anchorKind || 'center',
        effectiveGroundMpp: computeEffectiveGroundMpp(cache),
        scaleLocked: Boolean(cache.scaleLocked),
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
          const keepScale = Boolean(prev?.scaleLocked) || (Boolean(prev) && !opts.resetCrop && source === 'live');
          const keepPrevTuning = Boolean(prev) && !opts.resetCrop && source === 'live';
          const hasLockedPin =
            keepPrevTuning &&
            (prev?.anchorKind === 'manual_pin' || prev?.anchorKind === 'auto_blue_pin') &&
            Number.isFinite(prev?.anchorPixelX) &&
            Number.isFinite(prev?.anchorPixelY);
          const next: BhumiOverlayCache = {
            rawImage,
            imageWidth,
            imageHeight,
            centerLat: latRef.current,
            centerLng: lngRef.current,
            anchorSource: hasPinpointRef.current ? 'pinpoint' : 'fallback',
            anchorPixelX: hasLockedPin ? prev?.anchorPixelX : undefined,
            anchorPixelY: hasLockedPin ? prev?.anchorPixelY : undefined,
            anchorKind: hasLockedPin ? prev?.anchorKind : 'center',
            customMpp: keepScale ? prev?.customMpp : undefined,
            bhumiZoom: keepScale ? prev?.bhumiZoom : undefined,
            zoomDpr: keepScale ? prev?.zoomDpr : (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
            scaleLocked: keepScale ? Boolean(prev?.scaleLocked) : false,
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
            scalePct: keepScale && prev ? prev.scalePct : 100,
            offsetLatM: keepPrevTuning && prev ? prev.offsetLatM : 0,
            offsetLngM: keepPrevTuning && prev ? prev.offsetLngM : 0,
          };
          if (opts.fit) {
            onFitBounds(computeBhumiOverlayBounds(next));
          }
          return next;
        });

        // Auto-detect Bhumi's blue teardrop pin on paste/drop/upload, first live frame,
        // or any subsequent live frame while no pin is locked yet
        const needAutoDetect =
          source !== 'live' ||
          opts.resetCrop ||
          !cacheRef.current ||
          cacheRef.current.anchorKind === 'center';
        if (needAutoDetect) {
          void runBluePinDetectionFromDataUrl(rawImage).then((tip) => {
            if (!tip) {
              setStatus(
                `Gambar dimuat (${imageWidth}x${imageHeight} px). Pin biru belum terdeteksi otomatis; klik "Klik Pin Biru" untuk mengunci presisi.`
              );
              return;
            }
            setCache((prev) => {
              if (!prev || prev.rawImage !== rawImage) return prev;
              // Never overwrite a pin that was already locked (manual or auto)
              if (prev.anchorKind === 'manual_pin' || prev.anchorKind === 'auto_blue_pin') {
                return prev;
              }
              const updated: BhumiOverlayCache = {
                ...prev,
                anchorPixelX: tip.x,
                anchorPixelY: tip.y,
                anchorKind: 'auto_blue_pin',
                offsetLatM: 0,
                offsetLngM: 0,
              };
              if (opts.fit) onFitBounds(computeBhumiOverlayBounds(updated));
              return updated;
            });
            // Stop 2.5s auto-polling once pin is locked so the overlay stays rock-solid
            if (source === 'live') {
              setAutoSyncCapture(false);
            }
            setStatus(
              source === 'live'
                ? `Pin biru terkunci di (${tip.x}, ${tip.y}) px. Auto 2.5 dtk dijeda agar gambar diam presisi (klik "Ambil Frame" bila pindah lokasi).`
                : `Pin biru Bhumi terdeteksi otomatis di (${tip.x}, ${tip.y}) px dan dikunci ke Pinpoint.`
            );
            onNotify('Pin biru Bhumi otomatis disejajarkan ke Pinpoint!', 'success');
          });
        } else {
          setStatus(
            `Live frame diperbarui (${imageWidth}x${imageHeight} px) - terkunci di ${
              hasPinpointRef.current ? 'Pinpoint' : 'titik sementara'
            }.`
          );
        }
      },
      [onFitBounds, onNotify]
    );

    const handleRedetectBluePin = async () => {
      if (!cache?.rawImage) return;
      const tip = await runBluePinDetectionFromDataUrl(cache.rawImage);
      if (!tip) {
        setStatus('Pin biru tidak terdeteksi otomatis. Klik tombol "Klik Pin Biru" untuk menandai manual.');
        setPickerMode('anchor_pin');
        return;
      }
      setCache((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          anchorPixelX: tip.x,
          anchorPixelY: tip.y,
          anchorKind: 'auto_blue_pin',
          offsetLatM: 0,
          offsetLngM: 0,
        };
      });
      // Freeze live auto-polling immediately so the locked overlay never jumps up/down again
      setAutoSyncCapture(false);
      setStatus(
        `Pin biru terkunci di (${tip.x}, ${tip.y}) px dan diam presisi. Auto 2.5 dtk dijeda (klik "Ambil Frame" untuk perbarui).`
      );
      onNotify('Pin biru Bhumi terkunci diam di Pinpoint!', 'success');
    };

    const handleApplyBhumiCoord = () => {
      const parsed = parseBhumiCoordText(bhumiCoordInput);
      if (!parsed) {
        setStatus('Format koordinat tidak valid. Contoh: 1.435352, 125.117134');
        return;
      }
      onSetPinpointCoord?.(parsed.lat, parsed.lng);
      setCache((prev) => {
        if (!prev) return prev;
        const updated: BhumiOverlayCache = {
          ...prev,
          centerLat: parsed.lat,
          centerLng: parsed.lng,
          anchorSource: 'pinpoint',
          offsetLatM: 0,
          offsetLngM: 0,
        };
        onFitBounds(computeBhumiOverlayBounds(updated));
        return updated;
      });
      setStatus(
        `Koordinat Bhumi (${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)}) disamakan ke Pinpoint & overlay.`
      );
      onNotify('Pinpoint peta & overlay disamakan ke koordinat Bhumi.', 'success');
    };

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
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      },
      [applyNewRawImage]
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
        applyNewRawImage(canvas.toDataURL('image/png'), canvas.width, canvas.height, 'live', {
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
              // Ignore
            }
          }
          setStatus(
            `Bhumi ${coordText} baru dibuka. Tempel koordinat di tab Bhumi yang sudah ada, atau klik "Muat Ulang Paksa".`
          );
          onNotify('Koordinat Pinpoint disalin untuk ditempel di tab Bhumi aktif.', 'warning');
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
              // Ignore
            }
            setStatus(`Mini-window Bhumi (${size.width}x${size.height}) dibuka ke ${coordText}.`);
            if (isLiveRef.current) scheduleDelayedGrab();
            return true;
          }
          setStatus('Popup diblokir browser. Coba mode Full Window atau "Salin Link".');
          return false;
        }

        const tab = window.open(
          url,
          forceFreshTab ? '_blank' : 'bhumiFullTab',
          'noopener,noreferrer'
        );
        setStatus(
          tab
            ? `Tab Bhumi (${size.width}x${size.height}) dibuka ke ${coordText}.`
            : 'Tab baru diblokir browser. Gunakan "Salin Link" atau "Bhumi /peta".'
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
        setAutoSyncCapture(true);
        isLiveRef.current = true;

        const track = stream.getVideoTracks()[0];
        if (track) {
          track.addEventListener('ended', () => {
            stopLiveCapture('Berbagi jendela dihentikan dari browser. Cache tetap aktif.');
          });
        }

        grabLiveFrame(true, true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatus(`Tangkapan dibatalkan/gagal: ${msg}`);
      }
    };

    useEffect(() => {
      if (!isLive || !autoSyncCapture) return;
      const id = window.setInterval(() => {
        if (!document.hidden && isLiveRef.current) {
          grabLiveFrame(false, false);
        }
      }, 2500);
      return () => window.clearInterval(id);
    }, [isLive, autoSyncCapture, grabLiveFrame]);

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
      setStatus(ok ? `Koordinat disalin: ${coordText}` : 'Gagal menyalin koordinat.');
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
        setStatus('Klik "Hapus Cache" sekali lagi dalam 5 detik untuk menghapus.');
        if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
        deleteTimerRef.current = window.setTimeout(() => setDeleteArmed(false), 5000);
        return;
      }
      if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);
      setDeleteArmed(false);
      setCache(null);
      setCroppedUrl('');
      setScaleImagePt(null);
      setAwaitingMapScalePt(false);
      onRequestScaleMapClick?.(false);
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
              offsetLatM: Math.round(((prev.offsetLatM || 0) + dNorthM) * 10) / 10,
              offsetLngM: Math.round(((prev.offsetLngM || 0) + dEastM) * 10) / 10,
            }
          : prev
      );
    };

    const recenterCacheToPinpoint = () => {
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
          ? `Terkunci tepat ke Pinpoint (${latRef.current.toFixed(6)}, ${lngRef.current.toFixed(6)}).`
          : 'Dipindahkan ke titik peta saat ini (pasang Pinpoint agar presisi).'
      );
    };

    const handlePickerImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
      if (!cache) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      const rawX = Math.round(nx * cache.imageWidth);
      const rawY = Math.round(ny * cache.imageHeight);

      if (pickerMode === 'anchor_pin') {
        setCache((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            anchorPixelX: rawX,
            anchorPixelY: rawY,
            anchorKind: 'manual_pin',
            centerLat: latRef.current,
            centerLng: lngRef.current,
            anchorSource: hasPinpointRef.current ? 'pinpoint' : 'fallback',
            offsetLatM: 0,
            offsetLngM: 0,
          };
        });
        setAutoSyncCapture(false);
        setPickerMode(null);
        setStatus(
          `Ujung pin biru dikunci manual di (${rawX}, ${rawY}) px. Auto 2.5 dtk dijeda agar diam presisi.`
        );
        onNotify('Overlay Bhumi terkunci diam di Pinpoint!', 'success');
      } else if (pickerMode === 'scale_landmark') {
        setScaleImagePt({ x: rawX, y: rawY });
        setPickerMode(null);
        setAwaitingMapScalePt(true);
        onRequestScaleMapClick?.(true);
        setStatus(
          'Sekarang klik titik sudut/bangunan yang SAMA pada peta satelit untuk mengunci skala exact.'
        );
        onNotify('Klik titik patokan yang sama pada peta satelit.', 'info');
      } else if (pickerMode === 'scale_bar') {
        const next = [...scaleBarPts, { x: rawX, y: rawY }];
        if (next.length >= 2) {
          const pxDist = Math.hypot(next[1].x - next[0].x, next[1].y - next[0].y);
          setScaleBarPts([]);
          if (pxDist >= 8) {
            const exactMpp = scaleBarMeters / pxDist;
            setCache((curr) =>
              curr
                ? {
                    ...curr,
                    customMpp: exactMpp,
                    bhumiZoom: undefined,
                    scalePct: 100,
                    scaleLocked: true,
                  }
                : curr
            );
            setStatus(
              `Penggaris Bhumi (${scaleBarMeters} m = ${Math.round(pxDist)} px) dikunci: ${exactMpp.toFixed(4)} m/px. Paste berikutnya otomatis ikut skala ini.`
            );
            onNotify('Skala dikunci dari penggaris Bhumi!', 'success');
            setPickerMode(null);
          } else {
            setStatus('Jarak kedua ujung terlalu dekat. Klik ujung kiri dan kanan penggaris.');
          }
        } else {
          setScaleBarPts(next);
          setStatus('Ujung kiri ditandai. Sekarang klik ujung kanan penggaris Bhumi.');
        }
      }
    };

    const applyCornerResizeMpp = useCallback((groundMpp: number) => {
      if (!Number.isFinite(groundMpp) || groundMpp <= 0.01) return;
      setCache((prev) =>
        prev
          ? {
              ...prev,
              customMpp: groundMpp,
              bhumiZoom: undefined,
              scalePct: 100,
              scaleLocked: true,
            }
          : prev
      );
    }, []);

    const handleSyncZoomFromMap = () => {
      const z = getMapZoom?.();
      if (!Number.isFinite(z)) return;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const roundedZ = Math.round((z as number) * 10) / 10;
      setCache((prev) =>
        prev
          ? {
              ...prev,
              customMpp: undefined,
              bhumiZoom: roundedZ,
              zoomDpr: dpr,
              scalePct: 100,
              scaleLocked: true,
            }
          : prev
      );
      setStatus(
        `Skala disamakan ke Zoom Peta Z${roundedZ.toFixed(1)} (DPR ${dpr.toFixed(2)}x) dan dikunci untuk paste berikutnya.`
      );
      onNotify(`Skala disamakan ke Zoom Z${roundedZ.toFixed(1)}!`, 'success');
    };

    const applyScaleMapPoint = useCallback(
      (mapLat: number, mapLng: number) => {
        setAwaitingMapScalePt(false);
        onRequestScaleMapClick?.(false);
        if (!cache || !scaleImagePt) return;
        const ax =
          Number.isFinite(cache.anchorPixelX)
            ? (cache.anchorPixelX as number)
            : cache.imageWidth / 2;
        const ay =
          Number.isFinite(cache.anchorPixelY)
            ? (cache.anchorPixelY as number)
            : cache.imageHeight / 2;
        const pxDist = Math.hypot(scaleImagePt.x - ax, scaleImagePt.y - ay);
        if (pxDist < 10) {
          setStatus('Titik kalibrasi terlalu dekat dengan pin biru. Pilih sudut yang lebih jauh.');
          setScaleImagePt(null);
          return;
        }
        const cosLat = Math.cos((cache.centerLat * Math.PI) / 180) || 1;
        const dxMerc = lngToMercX(mapLng) - lngToMercX(cache.centerLng);
        const dyMerc = latToMercY(mapLat) - latToMercY(cache.centerLat);
        const groundDistM = Math.hypot(dxMerc, dyMerc) * cosLat;
        const exactMpp = groundDistM / pxDist;

        setCache((prev) =>
          prev
            ? {
                ...prev,
                customMpp: exactMpp,
                bhumiZoom: undefined,
                scalePct: 100,
                scaleLocked: true,
              }
            : prev
        );
        setScaleImagePt(null);
        setStatus(
          `Skala 2 titik dikunci: ${exactMpp.toFixed(4)} m/px (otomatis dipakai pada paste berikutnya).`
        );
        onNotify('Skala overlay Bhumi berhasil dikalibrasi 2 titik!', 'success');
      },
      [cache, onNotify, onRequestScaleMapClick, scaleImagePt]
    );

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
          setStatus(ok ? 'Frame terbaru dimuat.' : 'Live tangkap belum aktif.');
        },
        loadFile: (file: File, source: BhumiCaptureSource) => {
          loadImageFile(file, source);
        },
        focusOverlay: () => {
          if (cache) onFitBounds(computeBhumiOverlayBounds(cache));
        },
        openPinPicker: () => {
          if (cache?.rawImage) setPickerMode('anchor_pin');
        },
        applyScaleMapPoint,
        applyCornerResizeMpp,
        notifyCenterChanged: (lat: number, lng: number) => {
          if (autoOpenRef.current) {
            openBhumiWindow('mini', lat, lng);
          } else if (isLiveRef.current) {
            scheduleDelayedGrab();
          }
        },
      }),
      [
        applyCornerResizeMpp,
        applyScaleMapPoint,
        cache,
        grabLiveFrame,
        loadImageFile,
        onFitBounds,
        openBhumiWindow,
        scheduleDelayedGrab,
      ]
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

    return (
      <div className="space-y-3 text-xs">
        {/* Pinpoint Authoritative Anchor + Paste Coordinate from Bhumi */}
        <div
          className={`space-y-2 rounded-md border p-2.5 ${
            hasPinpoint
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          } hc-alert`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold">
                <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{hasPinpoint ? 'Acuan: Pinpoint' : 'Belum Ada Pinpoint'}</span>
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] font-semibold">
                {effectiveLat.toFixed(6)}, {effectiveLng.toFixed(6)}
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              {onRequestSetPinpoint && (
                <button
                  type="button"
                  onClick={onRequestSetPinpoint}
                  className="min-h-[32px] rounded border border-[#183a63] bg-white px-2 text-[11px] font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
                >
                  {hasPinpoint ? 'Geser' : 'Pasang'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopyCoord()}
                aria-label="Salin koordinat Pinpoint"
                className="inline-flex min-h-[32px] items-center rounded border border-slate-300 bg-white px-2 text-slate-800 hover:bg-slate-50 hc-card"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={bhumiCoordInput}
              onChange={(e) => setBhumiCoordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyBhumiCoord();
              }}
              aria-label="Koordinat dari kartu Bhumi"
              placeholder="Tempel koort. Bhumi (1.435352, 125.117134)"
              className="font-mono-num min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-900"
            />
            <button
              type="button"
              onClick={handleApplyBhumiCoord}
              className="min-h-[32px] shrink-0 rounded bg-[#183a63] px-2.5 text-[11px] font-bold text-white hover:bg-[#122c4d] hc-active"
            >
              Samakan
            </button>
          </div>
        </div>

        {/* Target Window & Zoom */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setWindowMode('full')}
            aria-pressed={windowMode === 'full'}
            className={`flex min-h-[38px] items-center justify-center gap-1 rounded border px-2 font-semibold ${
              windowMode === 'full'
                ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                : 'border-slate-300 bg-white text-slate-800 hc-card'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Full Window</span>
          </button>
          <button
            type="button"
            onClick={() => setWindowMode('mini')}
            aria-pressed={windowMode === 'mini'}
            className={`flex min-h-[38px] items-center justify-center gap-1 rounded border px-2 font-semibold ${
              windowMode === 'mini'
                ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                : 'border-slate-300 bg-white text-slate-800 hc-card'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mini 443x809</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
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
              className={`min-h-[34px] rounded border font-semibold ${
                deltaLat === opt.value
                  ? 'border-[#183a63] bg-slate-900 text-white hc-active'
                  : 'border-slate-300 bg-white text-slate-800 hc-card'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Open + Live + Paste + Upload */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => openBhumiWindow(windowMode)}
            className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded bg-[#183a63] px-2 font-bold text-white hover:bg-[#122c4d] hc-active"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>1. Buka Bhumi</span>
          </button>

          {!isLive ? (
            <button
              type="button"
              onClick={() => void startLiveCapture()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded bg-emerald-700 px-2 font-bold text-white hover:bg-emerald-800 hc-active"
            >
              <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>2. Live Tangkap</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => stopLiveCapture()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded border border-red-300 bg-red-50 px-2 font-bold text-red-800 hc-card"
            >
              <span>Putus Live</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handlePasteClick()}
            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 font-semibold text-slate-800 hover:bg-slate-50 hc-card"
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-[#183a63]" aria-hidden="true" />
            <span>Tempel (Ctrl+V)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 font-semibold text-slate-800 hover:bg-slate-50 hc-card"
          >
            <Upload className="h-3.5 w-3.5 text-[#183a63]" aria-hidden="true" />
            <span>Unggah</span>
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

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 hc-muted">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={autoOpen}
              onChange={(e) => setAutoOpen(e.target.checked)}
              className="accent-[#183a63]"
            />
            <span>Auto-geser mini</span>
          </label>
          {isLive && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-emerald-800">
              <input
                type="checkbox"
                checked={autoSyncCapture}
                onChange={(e) => setAutoSyncCapture(e.target.checked)}
                className="accent-emerald-700"
              />
              <span>Auto 2.5 dtk</span>
            </label>
          )}
          <div className="flex items-center gap-2">
            {bhumiOpenedOnce && (
              <button
                type="button"
                onClick={() => openBhumiWindow(windowMode, effectiveLat, effectiveLng, true)}
                className="font-semibold text-[#183a63] underline"
              >
                Muat Ulang Paksa
              </button>
            )}
            <a
              href="https://bhumi.atrbpn.go.id/peta"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              /peta
            </a>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="underline"
            >
              Salin Link
            </button>
            {miniOpen && (
              <button
                type="button"
                onClick={() => {
                  miniTabRef.current?.close();
                  miniTabRef.current = null;
                  setMiniOpen(false);
                }}
                className="text-red-700 underline"
              >
                Tutup Mini
              </button>
            )}
          </div>
        </div>

        {/* Active Cached Overlay Controls */}
        {cache && (
          <div className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-semibold text-slate-800">
                {cache.anchorKind === 'auto_blue_pin'
                  ? 'Pin Biru Otomatis'
                  : cache.anchorKind === 'manual_pin'
                  ? 'Pin Biru Manual'
                  : 'Pusat Gambar'}
                {Number.isFinite(cache.anchorPixelX) && (
                  <span className="font-mono-num ml-1 text-[11px] font-normal text-slate-600">
                    ({cache.anchorPixelX},{cache.anchorPixelY})
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCache((prev) =>
                    prev ? { ...prev, showOverlay: !prev.showOverlay } : prev
                  )
                }
                className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 text-[11px] font-bold ${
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
                <span>{cache.showOverlay ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Pin-to-Pin & Auto-Scale Precision Buttons */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => void handleRedetectBluePin()}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                title="Deteksi otomatis ujung pin biru Bhumi di gambar"
              >
                <ScanSearch className="h-3.5 w-3.5 text-[#183a63]" aria-hidden="true" />
                <span>Cari Pin</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerMode('anchor_pin')}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded border border-[#183a63] bg-white px-1.5 text-[11px] font-bold text-[#183a63] hover:bg-[#183a63]/5 hc-card"
                title="Klik langsung ujung bawah pin biru di gambar Bhumi"
              >
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Klik Pin Biru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setScaleBarPts([]);
                  setPickerMode('scale_bar');
                }}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded border border-emerald-600 bg-emerald-50 px-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 hc-card"
                title="Ukur penggaris putih (mis. 100 m / 200 m) di bawah screenshot Bhumi"
              >
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Penggaris</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {getMapZoom && (
                <button
                  type="button"
                  onClick={handleSyncZoomFromMap}
                  className="inline-flex min-h-[32px] items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                  title="Samakan skala m/px dengan level zoom peta satelit saat ini"
                >
                  <span>Samakan Zoom Peta</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAwaitingMapScalePt(false);
                  onRequestScaleMapClick?.(false);
                  setPickerMode('scale_landmark');
                }}
                className={`inline-flex min-h-[32px] items-center justify-center gap-1 rounded border px-2 text-[11px] font-semibold ${
                  awaitingMapScalePt
                    ? 'border-violet-600 bg-violet-700 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hc-card'
                }`}
                title="Klik titik sudut kedua di gambar lalu di peta satelit untuk skala 1:1"
              >
                <span>{awaitingMapScalePt ? 'Klik Peta...' : 'Skala 2 Titik'}</span>
              </button>
            </div>

            {/* Opacity */}
            <div>
              <div className="mb-0.5 flex justify-between text-[11px] font-semibold text-slate-700">
                <span>Transparansi</span>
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

            {/* Nudge Right Next to Map (zero scrolling!) */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-700">
                <span className="font-semibold">
                  Geser ({cache.offsetLatM}m U, {cache.offsetLngM}m T)
                </span>
                <div className="inline-flex rounded border border-slate-300 bg-white hc-card">
                  {([1, 5, 20] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNudgeStepM(s)}
                      className={`px-1.5 py-0.5 text-[10px] font-bold ${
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
              <div className="flex items-center gap-1">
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
                  onClick={recenterCacheToPinpoint}
                  className="ml-auto min-h-[36px] rounded border border-emerald-300 bg-emerald-50 px-2 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 hc-card"
                >
                  Kunci Pin
                </button>
                <button
                  type="button"
                  onClick={() => onFitBounds(computeBhumiOverlayBounds(cache))}
                  className="min-h-[36px] rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 hc-card"
                >
                  Fokus
                </button>
              </div>
            </div>

            {/* Scale Lock + Crop-Invariant Zoom Z + DPR */}
            {(() => {
              const effMpp = computeEffectiveGroundMpp(cache);
              const dprVal = cache.zoomDpr || 1;
              const effZoom = zoomFromMpp(effMpp, cache.centerLat, dprVal);
              return (
                <div className="space-y-2 border-t border-slate-200 pt-2">
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold text-slate-800">
                      Zoom Z{effZoom.toFixed(1)}{' '}
                      <span className="font-mono-num font-normal text-slate-600">
                        ({effMpp.toFixed(3)} m/px)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCache((prev) =>
                          prev ? { ...prev, scaleLocked: !prev.scaleLocked } : prev
                        )
                      }
                      aria-pressed={Boolean(cache.scaleLocked)}
                      className={`inline-flex min-h-[26px] items-center gap-1 rounded border px-2 text-[10px] font-bold ${
                        cache.scaleLocked
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900 hc-active'
                          : 'border-slate-300 bg-white text-slate-700 hc-card'
                      }`}
                      title="Jika aktif, setiap paste screenshot baru otomatis memakai skala yang sama"
                    >
                      {cache.scaleLocked ? (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{cache.scaleLocked ? 'Skala Terkunci' : 'Kunci Skala'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="w-4 text-[10px] font-bold text-slate-500">Z</span>
                    <input
                      type="range"
                      min={14}
                      max={20.5}
                      step={0.1}
                      aria-label="Level Zoom Bhumi"
                      value={Math.max(14, Math.min(20.5, effZoom))}
                      onChange={(e) => {
                        const z = parseFloat(e.target.value);
                        setCache((prev) =>
                          prev
                            ? {
                                ...prev,
                                customMpp: undefined,
                                bhumiZoom: z,
                                zoomDpr: prev.zoomDpr || 1,
                                scalePct: 100,
                                scaleLocked: true,
                              }
                            : prev
                        );
                      }}
                      className="flex-1 accent-[#183a63]"
                    />
                    <select
                      aria-label="Skala layar DPI"
                      value={String(dprVal)}
                      onChange={(e) => {
                        const nextDpr = parseFloat(e.target.value) || 1;
                        setCache((prev) => {
                          if (!prev) return prev;
                          const curZ = Number.isFinite(prev.bhumiZoom)
                            ? (prev.bhumiZoom as number)
                            : zoomFromMpp(computeEffectiveGroundMpp(prev), prev.centerLat, prev.zoomDpr || 1);
                          return {
                            ...prev,
                            customMpp: undefined,
                            bhumiZoom: curZ,
                            zoomDpr: nextDpr,
                            scalePct: 100,
                            scaleLocked: true,
                          };
                        });
                      }}
                      className="h-7 rounded border border-slate-300 bg-white px-1 font-mono text-[10px] text-slate-800"
                      title="Skala tampilan Windows (DPI)"
                    >
                      <option value="1">1x</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2x</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-700">
                    <span className="font-semibold">Halus ({cache.scalePct}%)</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCache((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  scalePct: 100,
                                  customMpp: undefined,
                                  bhumiZoom: undefined,
                                  scaleLocked: false,
                                }
                              : prev
                          )
                        }
                        className="text-[10px] font-semibold text-slate-600 underline"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCalibration((v) => !v)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#183a63] underline"
                      >
                        <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                        <span>{showCalibration ? 'Tutup Potong' : 'Potong Bar'}</span>
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    step={1}
                    aria-label="Penyesuaian skala halus"
                    value={cache.scalePct}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10) || 100;
                      setCache((prev) =>
                        prev ? { ...prev, scalePct: v, scaleLocked: true } : prev
                      );
                    }}
                    className="w-full accent-[#183a63]"
                  />
                  <p className="text-[10px] leading-snug text-slate-500 hc-muted">
                    Tip: seret gagang <strong>ungu SE</strong> langsung di sudut peta untuk ubah skala sambil pin tetap terkunci.
                    {Number.isFinite(mppFromZoom(effZoom, cache.centerLat, dprVal)) ? '' : ''}
                  </p>
                </div>
              );
            })()}

            {showCalibration && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                {(
                  [
                    { key: 'cropTopPx', label: 'Atas', max: 320 },
                    { key: 'cropBottomPx', label: 'Bawah', max: 240 },
                    { key: 'cropLeftPx', label: 'Kiri', max: 500 },
                    { key: 'cropRightPx', label: 'Kanan', max: 500 },
                  ] as const
                ).map((c) => (
                  <div key={c.key}>
                    <div className="flex justify-between text-[10px] text-slate-700">
                      <span>{c.label}</span>
                      <span className="font-mono-num font-bold">{cache[c.key]}px</span>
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
                {croppedDims && (
                  <p className="col-span-2 text-[10px] text-slate-600 hc-muted">
                    Area peta: {croppedDims.sw}x{croppedDims.sh} px dari {cache.imageWidth}x
                    {cache.imageHeight} px.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hc-card"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh PNG</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteCache}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 text-[11px] font-semibold ${
                  deleteArmed
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-red-200 bg-white text-red-700 hc-card'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{deleteArmed ? 'Klik Lagi Hapus' : 'Hapus Cache'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <p className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] leading-snug text-slate-700 hc-alert">
            {status}
          </p>
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block truncate font-mono text-[10px] text-slate-500 underline"
          >
            {activeUrl}
          </a>
        </div>

        {/* Interactive Click-on-Image Modal (Pin Biru Tip / Scale Bar / 2nd Landmark) */}
        {pickerMode && cache?.rawImage && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              pickerMode === 'anchor_pin'
                ? 'Klik Ujung Pin Biru Bhumi'
                : pickerMode === 'scale_bar'
                ? 'Ukur Penggaris Skala Bhumi'
                : 'Klik Titik Sudut Kedua untuk Skala'
            }
            className="fixed inset-0 z-50 flex flex-col bg-slate-950/85 p-3 sm:p-6"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md bg-white px-4 py-2.5 text-slate-900">
              <div className="min-w-0">
                <div className="text-sm font-bold">
                  {pickerMode === 'anchor_pin'
                    ? 'Klik Ujung Bawah Pin Biru Bhumi'
                    : pickerMode === 'scale_bar'
                    ? `Ukur Penggaris Bhumi (${scaleBarPts.length}/2 titik)`
                    : 'Skala 2 Titik: Klik Sudut Bangunan / Jalan di Gambar Bhumi'}
                </div>
                <p className="text-xs text-slate-600">
                  {pickerMode === 'anchor_pin'
                    ? `Titik yang Anda klik akan dikunci tepat ke Pinpoint (${effectiveLat.toFixed(
                        6
                      )}, ${effectiveLng.toFixed(6)}).`
                    : pickerMode === 'scale_bar'
                    ? 'Pilih angka penggaris putih di bawah gambar Bhumi, lalu klik ujung kiri dan ujung kanannya.'
                    : 'Pilih sudut yang jelas & agak jauh dari pin biru, lalu cocokkan dengan peta satelit.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {pickerMode === 'scale_bar' && (
                  <div className="flex items-center gap-1 rounded border border-slate-300 bg-slate-50 p-1">
                    {[20, 50, 100, 200, 250, 500, 1000].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setScaleBarMeters(m)}
                        className={`rounded px-2 py-1 text-xs font-bold ${
                          scaleBarMeters === m
                            ? 'bg-[#183a63] text-white'
                            : 'text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPickerMode(null);
                    setScaleBarPts([]);
                  }}
                  aria-label="Tutup"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="workspace-scroll flex flex-1 items-center justify-center overflow-auto rounded-md border border-slate-700 bg-slate-900 p-2">
              <img
                src={cache.rawImage}
                alt="Screenshot Bhumi untuk penentuan titik acuan"
                onClick={handlePickerImageClick}
                className="max-h-full max-w-full cursor-crosshair select-none rounded shadow-2xl"
              />
            </div>
          </div>
        )}
      </div>
    );
  }
);
