import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Download,
  FlipHorizontal2,
  ImagePlus,
  Info,
  MapPin,
  RotateCcw,
  RotateCw,
  Ruler,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { GeorefMetadata } from '../types';
import {
  buildGeorefPreviewGeoJson,
  computeGeorefRealMetrics,
  computeMeterPerPixel,
  hasPixelSelfIntersection,
  projectTracedPolygonToLatLng,
  shoelacePixelArea,
  type GeorefScaleMode,
  type PixelPoint,
  type ProjectedGeorefPoint,
} from '../logic/georefTrace';
import { triggerDownload } from '../logic/exporters';

export interface GeorefLiveOverlay {
  active: boolean;
  anchorLat: number;
  anchorLon: number;
  points: ProjectedGeorefPoint[];
  areaM2: number;
  perimeterM: number;
  rotationDeg: number;
  flipX: boolean;
}

interface GeorefTracePanelProps {
  defaultAnchorLat: number;
  defaultAnchorLon: number;
  externalAnchor: { lat: number; lon: number; seq: number } | null;
  externalApplySeq: number;
  externalHidePreviewSeq: number;
  externalShowPreviewSeq: number;
  externalExpandSeq?: number;
  isPickingAnchor: boolean;
  onTogglePickAnchor: () => void;
  onOverlayChange: (overlay: GeorefLiveOverlay) => void;
  onFocusOverlayOnMap: (points: ProjectedGeorefPoint[], anchor: { lat: number; lon: number }) => void;
  onApplyToTab4: (payload: {
    points: ProjectedGeorefPoint[];
    areaM2: number;
    syncAreaToForm: boolean;
    meta: GeorefMetadata;
  }) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
  formContext: {
    serviceId: string;
    kel: string;
    kec: string;
    nama: string;
    luasM2: number;
  };
}

const QUICK_ROTATE_VALUES = [-90, -15, -1, 1, 15, 90] as const;

const DISCLAIMER_TEXT =
  'Hasil jiplakan dan georeferensi dari foto/kamera bersifat sketsa indikatif awal untuk membantu orientasi lokasi dan visualisasi. Data fisik resmi tetap mengacu pada pengukuran petugas ukur / Gambar Ukur / PBT.';

export const GeorefTracePanel: React.FC<GeorefTracePanelProps> = ({
  defaultAnchorLat,
  defaultAnchorLon,
  externalAnchor,
  externalApplySeq,
  externalHidePreviewSeq,
  externalShowPreviewSeq,
  externalExpandSeq = 0,
  isPickingAnchor,
  onTogglePickAnchor,
  onOverlayChange,
  onFocusOverlayOnMap,
  onApplyToTab4,
  onNotify,
  formContext,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [overlayVisible, setOverlayVisible] = useState<boolean>(true);

  // Step 1: Image state (kept strictly in memory — NEVER written to localStorage)
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [imageWidthPx, setImageWidthPx] = useState<number>(0);
  const [imageHeightPx, setImageHeightPx] = useState<number>(0);
  const [imgOpacity, setImgOpacity] = useState<number>(0.85);

  // Step 2: Polygon tracing state
  const [pixelPoints, setPixelPoints] = useState<PixelPoint[]>([]);
  const [isClosed, setIsClosed] = useState<boolean>(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  // Step 3: Scale calibration state
  const [scaleMode, setScaleMode] = useState<GeorefScaleMode>('by_area');
  const [targetAreaM2, setTargetAreaM2] = useState<number>(() =>
    formContext.luasM2 > 0 ? Math.round(formContext.luasM2) : 300
  );
  const [edgeStartIdx, setEdgeStartIdx] = useState<number>(0);
  const [edgeEndIdx, setEdgeEndIdx] = useState<number>(1);
  const [edgeLengthM, setEdgeLengthM] = useState<number>(15);
  const [scaleDenom, setScaleDenom] = useState<number>(500);
  const [paperWidthCm, setPaperWidthCm] = useState<number>(21.0);

  // Step 4: Place & Rotate state
  const [anchorLat, setAnchorLat] = useState<number>(defaultAnchorLat);
  const [anchorLon, setAnchorLon] = useState<number>(defaultAnchorLon);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [flipX, setFlipX] = useState<boolean>(false);

  // Step 5: Sync form area checkbox
  const [syncAreaToForm, setSyncAreaToForm] = useState<boolean>(true);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const traceSvgRef = useRef<SVGSVGElement>(null);
  const lastExternalSeqRef = useRef<number>(0);
  const lastApplySeqRef = useRef<number>(0);
  const lastHideSeqRef = useRef<number>(0);
  const lastShowSeqRef = useRef<number>(0);
  const lastExpandSeqRef = useRef<number>(0);

  // Sync expand trigger from top toolbar button
  useEffect(() => {
    if (externalExpandSeq > 0 && externalExpandSeq !== lastExpandSeqRef.current) {
      lastExpandSeqRef.current = externalExpandSeq;
      setIsExpanded(true);
    }
  }, [externalExpandSeq]);

  // Sync anchor when user clicks map or drags Leaflet center pin
  useEffect(() => {
    if (externalAnchor && externalAnchor.seq !== lastExternalSeqRef.current) {
      lastExternalSeqRef.current = externalAnchor.seq;
      setAnchorLat(Number(externalAnchor.lat.toFixed(7)));
      setAnchorLon(Number(externalAnchor.lon.toFixed(7)));
      setOverlayVisible(true);
    }
  }, [externalAnchor]);

  // Clamp edge indices when points change
  const safeEdgeStart = pixelPoints.length >= 2 ? Math.min(edgeStartIdx, pixelPoints.length - 1) : 0;
  const safeEdgeEnd =
    pixelPoints.length >= 2
      ? Math.min(edgeEndIdx, pixelPoints.length - 1) === safeEdgeStart
        ? (safeEdgeStart + 1) % pixelPoints.length
        : Math.min(edgeEndIdx, pixelPoints.length - 1)
      : 1;

  const pixelArea = useMemo(() => shoelacePixelArea(pixelPoints), [pixelPoints]);
  const selfIntersect = useMemo(
    () => hasPixelSelfIntersection(pixelPoints, isClosed || pixelPoints.length >= 3),
    [pixelPoints, isClosed]
  );

  const meterPerPixel = useMemo(
    () =>
      computeMeterPerPixel({
        mode: scaleMode,
        pixelPoints,
        targetAreaM2,
        edgeStartIdx: safeEdgeStart,
        edgeEndIdx: safeEdgeEnd,
        edgeLengthM,
        scaleDenom,
        paperWidthCm,
        imageWidthPx: imageWidthPx || 1,
      }),
    [
      scaleMode,
      pixelPoints,
      targetAreaM2,
      safeEdgeStart,
      safeEdgeEnd,
      edgeLengthM,
      scaleDenom,
      paperWidthCm,
      imageWidthPx,
    ]
  );

  const realMetrics = useMemo(
    () => computeGeorefRealMetrics(pixelPoints, meterPerPixel),
    [pixelPoints, meterPerPixel]
  );

  const previewLatLngs = useMemo(() => {
    if (pixelPoints.length < 3 || meterPerPixel <= 0) return [];
    return projectTracedPolygonToLatLng({
      pixelPoints,
      meterPerPixel,
      anchorLat,
      anchorLon,
      rotationDeg,
      flipX,
    });
  }, [pixelPoints, meterPerPixel, anchorLat, anchorLon, rotationDeg, flipX]);

  // Push live overlay state up to Leaflet map in Tab 4
  useEffect(() => {
    onOverlayChange({
      active: overlayVisible && previewLatLngs.length >= 3,
      anchorLat,
      anchorLon,
      points: previewLatLngs,
      areaM2: realMetrics.areaM2,
      perimeterM: realMetrics.perimeterM,
      rotationDeg,
      flipX,
    });
  }, [
    overlayVisible,
    previewLatLngs,
    anchorLat,
    anchorLon,
    realMetrics.areaM2,
    realMetrics.perimeterM,
    rotationDeg,
    flipX,
    onOverlayChange,
  ]);

  // Clear preview overlay when unmounting
  useEffect(() => {
    return () => {
      onOverlayChange({
        active: false,
        anchorLat: defaultAnchorLat,
        anchorLon: defaultAnchorLon,
        points: [],
        areaM2: 0,
        perimeterM: 0,
        rotationDeg: 0,
        flipX: false,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('File harus berupa gambar (JPG, PNG, WebP, atau foto kamera).', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        setImageDataUrl(dataUrl);
        setImageFileName(file.name);
        setImageWidthPx(img.naturalWidth || 1000);
        setImageHeightPx(img.naturalHeight || 750);
        setPixelPoints([]);
        setIsClosed(false);
        setDraggingIdx(null);
        setRotationDeg(0);
        setFlipX(false);
        onNotify(
          `Gambar "${file.name}" (${img.naturalWidth}×${img.naturalHeight} px) siap dijiplak. Klik titik sudut P1, P2, P3...`,
          'success'
        );
      };
      img.onerror = () => {
        onNotify('Gagal membaca file gambar. Coba gunakan format JPG atau PNG.', 'danger');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const getPixelCoordsFromPointer = (e: React.PointerEvent<SVGSVGElement>): PixelPoint | null => {
    const svgEl = traceSvgRef.current;
    if (!svgEl || !imageWidthPx || !imageHeightPx) return null;

    // Gunakan transformasi matriks layar SVG (getScreenCTM) agar presisi 1:1
    // tanpa pergeseran akibat letterboxing / aspect ratio / scroll / zoom.
    const ctm = svgEl.getScreenCTM();
    if (ctm) {
      const pt = svgEl.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const local = pt.matrixTransform(ctm.inverse());
      return {
        x: Math.max(0, Math.min(imageWidthPx, local.x)),
        y: Math.max(0, Math.min(imageHeightPx, local.y)),
      };
    }

    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = ((e.clientX - rect.left) / rect.width) * imageWidthPx;
    const py = ((e.clientY - rect.top) / rect.height) * imageHeightPx;
    return {
      x: Math.max(0, Math.min(imageWidthPx, px)),
      y: Math.max(0, Math.min(imageHeightPx, py)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx !== null) return;
    if ((e.target as HTMLElement).dataset?.georefVertex) return;
    if (isClosed) {
      onNotify('Poligon sudah ditutup. Seret titik P1..Pn untuk koreksi atau klik "Buka Poligon" / "Undo".', 'info');
      return;
    }
    const pt = getPixelCoordsFromPointer(e);
    if (!pt) return;

    setOverlayVisible(true);

    // Auto-close if user clicks near P1 when >= 3 points exist
    if (pixelPoints.length >= 3) {
      const p0 = pixelPoints[0];
      const snapRadius = Math.max(imageWidthPx, imageHeightPx) * 0.025;
      if (Math.hypot(pt.x - p0.x, pt.y - p0.y) <= snapRadius) {
        setIsClosed(true);
        onNotify(`Poligon ditutup (${pixelPoints.length} titik). Atur skala & posisi di peta Leaflet.`, 'success');
        return;
      }
    }

    setPixelPoints((prev) => [...prev, pt]);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null) return;
    const pt = getPixelCoordsFromPointer(e);
    if (!pt) return;
    setOverlayVisible(true);
    setPixelPoints((prev) => {
      const next = [...prev];
      next[draggingIdx] = pt;
      return next;
    });
  };

  const handleQuickRotate = (delta: number) => {
    setOverlayVisible(true);
    setRotationDeg((prev) => {
      let next = prev + delta;
      while (next > 180) next -= 360;
      while (next < -180) next += 360;
      return Math.round(next);
    });
  };

  const handleApplyToTab4Click = () => {
    if (previewLatLngs.length < 3 || meterPerPixel <= 0) {
      onNotify(
        'Jiplak minimal 3 titik sudut dan pastikan skala/luas valid terlebih dahulu.',
        'warning'
      );
      return;
    }
    if (selfIntersect) {
      onNotify('Poligon memiliki garis menyilang. Perbaiki urutan titik sebelum menerapkan.', 'warning');
      return;
    }
    onApplyToTab4({
      points: previewLatLngs,
      areaM2: realMetrics.areaM2,
      syncAreaToForm,
      meta: {
        scaleMode,
        meterPerPixel,
        rotationDeg,
        flipX,
        anchorLat,
        anchorLon,
        appliedAt: new Date().toISOString(),
      },
    });
    // Sembunyikan preview ungu setelah diterapkan agar tidak muncul dua poligon sekaligus
    setOverlayVisible(false);
  };

  // Trigger apply directly from the floating toolbar inside the Leaflet Map viewport
  useEffect(() => {
    if (externalApplySeq > 0 && externalApplySeq !== lastApplySeqRef.current) {
      lastApplySeqRef.current = externalApplySeq;
      handleApplyToTab4Click();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalApplySeq]);

  // Hide preview directly from the floating toolbar inside the Leaflet Map viewport
  useEffect(() => {
    if (externalHidePreviewSeq > 0 && externalHidePreviewSeq !== lastHideSeqRef.current) {
      lastHideSeqRef.current = externalHidePreviewSeq;
      setOverlayVisible(false);
    }
  }, [externalHidePreviewSeq]);

  // Re-open preview directly from the map viewport to adjust position/rotation again
  useEffect(() => {
    if (externalShowPreviewSeq > 0 && externalShowPreviewSeq !== lastShowSeqRef.current) {
      lastShowSeqRef.current = externalShowPreviewSeq;
      setOverlayVisible(true);
    }
  }, [externalShowPreviewSeq]);

  const handleDownloadPreviewGeoJson = () => {
    if (previewLatLngs.length < 3 || meterPerPixel <= 0) {
      onNotify('Belum ada poligon hasil georeferensi untuk diunduh.', 'warning');
      return;
    }
    const json = buildGeorefPreviewGeoJson(previewLatLngs, {
      areaM2: realMetrics.areaM2,
      perimeterM: realMetrics.perimeterM,
      scaleMode,
      meterPerPixel,
      rotationDeg,
      flipX,
      serviceId: formContext.serviceId,
      kel: formContext.kel,
      kec: formContext.kec,
      nama: formContext.nama,
    });
    triggerDownload(
      new Blob([json], { type: 'application/geo+json' }),
      `SketsaIndikatif_Georef_${formContext.serviceId}_${(formContext.kel || 'Indonesia').replace(
        /\W+/g,
        '_'
      )}.geojson`
    );
    onNotify('GeoJSON Sketsa Indikatif hasil georeferensi berhasil diunduh.', 'success');
  };

  // Dynamic stroke/radius scaling so handles look crisp regardless of image resolution (500px vs 4000px)
  const baseScale = Math.max(imageWidthPx || 800, imageHeightPx || 600);
  const strokeW = Math.max(2, baseScale * 0.004);
  const vertexR = Math.max(8, baseScale * 0.015);
  const labelFont = Math.max(12, baseScale * 0.024);

  return (
    <div className="rounded-lg border border-slate-200 bg-white hc-card">
      {/* Header / Collapsible Toggle */}
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/70"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#183a63] text-white">
            <Camera className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                Georeferensi &amp; Jiplak Bidang dari Gambar / Kamera
              </h3>
              <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                Sketsa Indikatif
              </span>
              {previewLatLngs.length >= 3 && (
                <span className="font-mono-num rounded border border-violet-300 bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-900">
                  Preview Aktif: ~{realMetrics.areaM2.toFixed(1)} m² ({previewLatLngs.length} titik)
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 hc-muted">
              Unggah foto/scan Surat Ukur atau ambil dari kamera, jiplak sudut bidang, kalibrasi skala, lalu letakkan &amp; putar langsung di peta Leaflet.
            </p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
        )}
      </button>

      {isExpanded && (
        <div className="space-y-4 border-t border-slate-200 p-4">
          {/* Disclaimer Banner */}
          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-950 hc-alert">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <div>
              <strong>Sketsa Indikatif (Hasil Jiplak Gambar/Kamera):</strong> {DISCLAIMER_TEXT}
            </div>
          </div>

          {/* STEP 1: Upload Image / Camera */}
          <div className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50/60 p-3 hc-surface">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                Langkah 1 · Unggah Gambar / Ambil dari Kamera
              </div>
              {imageDataUrl && (
                <span className="font-mono-num text-[11px] text-slate-600 hc-muted">
                  {imageFileName} ({imageWidthPx}×{imageHeightPx} px)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#183a63] px-3 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Unggah Foto / Scan Surat Ukur / Sketsa</span>
              </button>
              <input
                id="btnGeorefUpload"
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelected}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#183a63] bg-white px-3 text-xs font-semibold text-[#183a63] hover:bg-slate-50 hc-card"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Ambil Langsung dari Kamera</span>
              </button>
              <input
                id="btnGeorefCamera"
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageSelected}
                className="hidden"
              />

              {imageDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageFileName('');
                    setImageWidthPx(0);
                    setImageHeightPx(0);
                    setPixelPoints([]);
                    setIsClosed(false);
                    setDraggingIdx(null);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 hc-card"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Gambar</span>
                </button>
              )}
            </div>

            {imageDataUrl && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <label
                  htmlFor="georefImgOpacity"
                  className="font-semibold text-slate-700"
                >
                  Transparansi Gambar:
                </label>
                <input
                  id="georefImgOpacity"
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  value={imgOpacity}
                  onChange={(e) => setImgOpacity(Number(e.target.value))}
                  className="h-2 w-40 cursor-pointer accent-[#183a63]"
                />
                <span className="font-mono-num text-[11px] font-bold text-slate-700">
                  {Math.round(imgOpacity * 100)}%
                </span>
              </div>
            )}
          </div>

          {/* STEP 2: Trace Polygon on Image Canvas */}
          <div className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3 hc-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Langkah 2 · Jiplak Titik Sudut Bidang (Digitasi)
                </div>
                <p className="text-[11px] text-slate-500 hc-muted">
                  Klik berurutan P1, P2, P3... mengikuti sudut bidang pada gambar. Titik dapat diseret untuk koreksi presisi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  id="btnGeorefUndo"
                  type="button"
                  disabled={pixelPoints.length === 0}
                  onClick={() => {
                    setIsClosed(false);
                    setPixelPoints((prev) => prev.slice(0, -1));
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 hc-card"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo Titik Terakhir</span>
                </button>
                <button
                  id="btnGeorefClosePoly"
                  type="button"
                  disabled={pixelPoints.length < 3}
                  onClick={() => setIsClosed((v) => !v)}
                  className={`inline-flex h-8 items-center gap-1 rounded px-2.5 text-[11px] font-semibold disabled:opacity-40 ${
                    isClosed
                      ? 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'bg-[#183a63] text-white hover:bg-[#122c4d] hc-active'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isClosed ? 'Poligon Tertutup (Buka)' : 'Tutup Poligon'}</span>
                </button>
                <button
                  id="btnGeorefClearPts"
                  type="button"
                  disabled={pixelPoints.length === 0}
                  onClick={() => {
                    setPixelPoints([]);
                    setIsClosed(false);
                    setDraggingIdx(null);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded border border-red-200 bg-white px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 hc-card"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Ulangi Jiplakan</span>
                </button>
              </div>
            </div>

            {!imageDataUrl ? (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                <ImagePlus className="mb-2 h-6 w-6 text-slate-400" />
                <p className="font-semibold text-slate-700">
                  Belum ada foto / scan Surat Ukur yang dimuat
                </p>
                <p className="mt-0.5 text-[11px]">
                  Unggah gambar atau ambil langsung dari kamera pada Langkah 1 untuk mulai menjiplak sudut bidang tanah.
                </p>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-md border border-slate-300 bg-slate-900/5">
                <div className="flex max-h-[440px] items-center justify-center overflow-auto p-2">
                  <svg
                    id="georefCanvas"
                    ref={traceSvgRef}
                    width={imageWidthPx}
                    height={imageHeightPx}
                    viewBox={`0 0 ${imageWidthPx} ${imageHeightPx}`}
                    preserveAspectRatio="xMidYMid meet"
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={() => setDraggingIdx(null)}
                    onPointerLeave={() => setDraggingIdx(null)}
                    className="block h-auto max-h-[410px] w-auto max-w-full cursor-crosshair select-none touch-none rounded bg-white shadow-sm"
                  >
                    <image
                      href={imageDataUrl}
                      x={0}
                      y={0}
                      width={imageWidthPx}
                      height={imageHeightPx}
                      opacity={imgOpacity}
                      preserveAspectRatio="none"
                    />

                    {/* Polygon fill & outline */}
                    {pixelPoints.length >= 3 && (isClosed || pixelPoints.length >= 3) && (
                      <polygon
                        points={pixelPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                        fill={selfIntersect ? 'rgba(220,38,38,0.22)' : 'rgba(124,58,237,0.18)'}
                        stroke={selfIntersect ? '#dc2626' : '#7c3aed'}
                        strokeWidth={strokeW}
                        strokeDasharray={isClosed ? undefined : `${strokeW * 3} ${strokeW * 2}`}
                      />
                    )}

                    {/* Open polyline for 2 points */}
                    {pixelPoints.length === 2 && (
                      <line
                        x1={pixelPoints[0].x}
                        y1={pixelPoints[0].y}
                        x2={pixelPoints[1].x}
                        y2={pixelPoints[1].y}
                        stroke="#7c3aed"
                        strokeWidth={strokeW}
                      />
                    )}

                    {/* Highlight reference edge when scaleMode === 'by_edge' */}
                    {scaleMode === 'by_edge' &&
                      pixelPoints.length >= 2 &&
                      pixelPoints[safeEdgeStart] &&
                      pixelPoints[safeEdgeEnd] && (
                        <line
                          x1={pixelPoints[safeEdgeStart].x}
                          y1={pixelPoints[safeEdgeStart].y}
                          x2={pixelPoints[safeEdgeEnd].x}
                          y2={pixelPoints[safeEdgeEnd].y}
                          stroke="#06b6d4"
                          strokeWidth={strokeW * 2}
                        />
                      )}

                    {/* Edge length labels (in meters if calibrated) */}
                    {pixelPoints.length >= 2 &&
                      pixelPoints.map((a, idx) => {
                        if (!isClosed && idx === pixelPoints.length - 1 && pixelPoints.length < 3) {
                          return null;
                        }
                        const b = pixelPoints[(idx + 1) % pixelPoints.length];
                        const mx = (a.x + b.x) / 2;
                        const my = (a.y + b.y) / 2;
                        const distM =
                          meterPerPixel > 0 ? Math.hypot(b.x - a.x, b.y - a.y) * meterPerPixel : 0;
                        if (distM <= 0) return null;
                        return (
                          <g key={`gl-${idx}`} pointerEvents="none">
                            <rect
                              x={mx - labelFont * 2.1}
                              y={my - labelFont * 0.7}
                              width={labelFont * 4.2}
                              height={labelFont * 1.25}
                              rx={labelFont * 0.25}
                              fill="rgba(15,23,42,0.78)"
                            />
                            <text
                              x={mx}
                              y={my + labelFont * 0.25}
                              textAnchor="middle"
                              fontSize={labelFont * 0.85}
                              fontWeight="700"
                              fill="#ffffff"
                            >
                              {distM.toFixed(1)}m
                            </text>
                          </g>
                        );
                      })}

                    {/* Draggable Vertex Handles */}
                    {pixelPoints.map((p, idx) => (
                      <g
                        key={`gv-${idx}`}
                        data-georef-vertex="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDraggingIdx(idx);
                        }}
                        className="cursor-move"
                      >
                        <circle
                          data-georef-vertex="true"
                          cx={p.x}
                          cy={p.y}
                          r={vertexR}
                          fill={idx === 0 ? '#f59e0b' : '#7c3aed'}
                          stroke="#ffffff"
                          strokeWidth={Math.max(2, strokeW * 0.85)}
                        />
                        <text
                          data-georef-vertex="true"
                          x={p.x + vertexR * 1.25}
                          y={p.y - vertexR * 0.45}
                          fontSize={labelFont}
                          fontWeight="800"
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth={Math.max(1.5, labelFont * 0.16)}
                          paintOrder="stroke"
                        >
                          P{idx + 1}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
                  <span>
                    Titik terjiplak: <strong className="font-mono-num text-slate-900">{pixelPoints.length}</strong>
                    {pixelPoints.length >= 3
                      ? ` · Luas piksel: ${Math.round(pixelArea).toLocaleString('id-ID')} px²`
                      : ' (minimal 3 titik sudut)'}
                  </span>
                  {!isClosed && pixelPoints.length >= 3 && (
                    <span className="text-[#183a63]">
                      Tip: Klik titik P1 atau tombol &ldquo;Tutup Poligon&rdquo; untuk menutup bidang.
                    </span>
                  )}
                </div>
              </div>
            )}

            {selfIntersect && (
              <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-950 hc-alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong>Peringatan Garis Menyilang (Self-Intersection):</strong> Seret titik P1..Pn atau tekan Undo agar urutan sudut melingkar tanpa menyilang.
                </div>
              </div>
            )}
          </div>

          {/* STEP 3: Scale Calibration (3 Modes) */}
          <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3 hc-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Ruler className="h-3.5 w-3.5 text-[#183a63]" />
                <span>Langkah 3 · Tentukan Skala / Ukuran Asli</span>
              </div>
              {meterPerPixel > 0 && (
                <span className="font-mono-num rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                  Skala: {meterPerPixel.toFixed(4)} m/px · ~
                  {realMetrics.areaM2.toLocaleString('id-ID', { maximumFractionDigits: 1 })} m² · Keliling{' '}
                  {realMetrics.perimeterM.toFixed(1)} m
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-1 sm:grid-cols-3 hc-surface">
              {(
                [
                  ['by_area', 'Ketik Luas Langsung (m²)'],
                  ['by_edge', 'Ukur 1 Sisi Referensi (m)'],
                  ['by_map_scale', 'Rasio Skala (1 : N)'],
                ] as Array<[GeorefScaleMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setScaleMode(mode)}
                  className={`h-8 rounded px-2 text-xs font-semibold transition-colors ${
                    scaleMode === mode
                      ? 'bg-[#183a63] text-white hc-active'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {scaleMode === 'by_area' && (
              <div className="flex flex-wrap items-end gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                <div className="w-48">
                  <label
                    htmlFor="georefTargetAreaM2"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Luas Asli Bidang (m²)
                  </label>
                  <input
                    id="georefTargetAreaM2"
                    type="number"
                    min={1}
                    step={1}
                    value={targetAreaM2 || ''}
                    onChange={(e) => setTargetAreaM2(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Contoh: 300"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold outline-none focus:border-[#183a63]"
                  />
                </div>
                <p className="flex-1 pb-1 text-[11px] text-slate-600 hc-muted">
                  Skala meter/piksel dihitung otomatis dari rumus Shoelace agar luas poligon hasil jiplakan sama persis dengan luas sertipikat/alas hak Anda.
                </p>
              </div>
            )}

            {scaleMode === 'by_edge' && (
              <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="georefEdgeStartIdx"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Dari Titik
                  </label>
                  <select
                    id="georefEdgeStartIdx"
                    value={safeEdgeStart}
                    onChange={(e) => setEdgeStartIdx(Number(e.target.value))}
                    disabled={pixelPoints.length < 2}
                    className="font-mono-num h-9 w-full min-w-0 max-w-full rounded-md border border-cyan-500 bg-white px-2 text-xs font-semibold outline-none focus:border-[#183a63]"
                  >
                    {pixelPoints.length < 2 ? (
                      <option value={0}>P1 (min. 2 titik)</option>
                    ) : (
                      pixelPoints.map((_, idx) => (
                        <option key={idx} value={idx}>
                          Titik P{idx + 1}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="georefEdgeEndIdx"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Ke Titik
                  </label>
                  <select
                    id="georefEdgeEndIdx"
                    value={safeEdgeEnd}
                    onChange={(e) => setEdgeEndIdx(Number(e.target.value))}
                    disabled={pixelPoints.length < 2}
                    className="font-mono-num h-9 w-full min-w-0 max-w-full rounded-md border border-cyan-500 bg-white px-2 text-xs font-semibold outline-none focus:border-[#183a63]"
                  >
                    {pixelPoints.length < 2 ? (
                      <option value={1}>P2 (min. 2 titik)</option>
                    ) : (
                      pixelPoints.map((_, idx) => (
                        <option key={idx} value={idx} disabled={idx === safeEdgeStart}>
                          Titik P{idx + 1}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="georefEdgeLengthM"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Panjang Sisi Referensi (m)
                  </label>
                  <input
                    id="georefEdgeLengthM"
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={edgeLengthM || ''}
                    onChange={(e) => setEdgeLengthM(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Contoh: 15.0"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold outline-none focus:border-[#183a63]"
                  />
                </div>
              </div>
            )}

            {scaleMode === 'by_map_scale' && (
              <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="georefScaleDenom"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Penyebut Skala Peta / Surat Ukur (1 : N)
                  </label>
                  <input
                    id="georefScaleDenom"
                    type="number"
                    min={10}
                    step={50}
                    value={scaleDenom || ''}
                    onChange={(e) => setScaleDenom(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Contoh: 500 untuk 1:500"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold outline-none focus:border-[#183a63]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="georefPaperWidthCm"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Perkiraan Lebar Area Foto / Kertas (cm)
                  </label>
                  <input
                    id="georefPaperWidthCm"
                    type="number"
                    min={1}
                    step={0.5}
                    value={paperWidthCm || ''}
                    onChange={(e) => setPaperWidthCm(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Contoh: 21.0 (lebar A4/F4)"
                    className="font-mono-num h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold outline-none focus:border-[#183a63]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* STEP 4: Place & Rotate on Interactive Leaflet Map */}
          <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3 hc-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Compass className="h-3.5 w-3.5 text-[#183a63]" />
                <span>Langkah 4 · Letakkan &amp; Putar di Peta Interaktif (Leaflet)</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  id="btnGeorefPickAnchor"
                  type="button"
                  onClick={() => {
                    setOverlayVisible(true);
                    onTogglePickAnchor();
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                    isPickingAnchor
                      ? 'bg-violet-700 text-white'
                      : 'border border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100 hc-card'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{isPickingAnchor ? 'Klik Peta Sekarang...' : 'Klik Lokasi di Peta'}</span>
                </button>
                <button
                  type="button"
                  disabled={previewLatLngs.length < 3}
                  onClick={() => {
                    setOverlayVisible(true);
                    onFocusOverlayOnMap(previewLatLngs, { lat: anchorLat, lon: anchorLon });
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 hc-card"
                >
                  <MapPin className="h-3.5 w-3.5 text-violet-700" />
                  <span>{overlayVisible ? 'Fokus Preview di Peta' : 'Tampilkan & Geser Lagi'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Rotation controls */}
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="georefRotationDeg" className="font-semibold text-slate-700">
                    Rotasi Arah Utara
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-[#183a63]">
                      {rotationDeg > 0 ? `+${rotationDeg}°` : `${rotationDeg}°`}
                    </span>
                    {rotationDeg !== 0 && (
                      <button
                        type="button"
                        onClick={() => setRotationDeg(0)}
                        className="text-[11px] font-semibold text-slate-500 underline hover:text-slate-900"
                      >
                        Reset 0°
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="georefRotationDeg"
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={rotationDeg}
                  onChange={(e) => {
                    setOverlayVisible(true);
                    setRotationDeg(Number(e.target.value));
                  }}
                  className="h-2 w-full cursor-pointer accent-[#183a63]"
                />
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[10px] font-semibold uppercase text-slate-500">
                    Putar Cepat:
                  </span>
                  {QUICK_ROTATE_VALUES.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleQuickRotate(val)}
                      className="font-mono-num inline-flex h-6 items-center gap-0.5 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                    >
                      {val > 0 ? <RotateCw className="h-2.5 w-2.5" /> : <RotateCcw className="h-2.5 w-2.5" />}
                      <span>{val > 0 ? `+${val}°` : `${val}°`}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const snapped = Math.round(rotationDeg / 90) * 90;
                      setOverlayVisible(true);
                      setRotationDeg(snapped);
                    }}
                    className="font-mono-num inline-flex h-6 items-center gap-0.5 rounded border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 hc-card"
                  >
                    Snap 90°
                  </button>
                </div>
              </div>

              {/* Anchor & Flip controls */}
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-700">
                  Titik Pusat (Seret Pin Ungu di Peta untuk Geser)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] text-slate-600">
                    <span>Lintang (Lat)</span>
                    <input
                      type="number"
                      step={0.00001}
                      value={anchorLat}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          setOverlayVisible(true);
                          setAnchorLat(v);
                        }
                      }}
                      className="font-mono-num mt-0.5 h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-600">
                    <span>Bujur (Lon)</span>
                    <input
                      type="number"
                      step={0.00001}
                      value={anchorLon}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          setOverlayVisible(true);
                          setAnchorLon(v);
                        }
                      }}
                      className="font-mono-num mt-0.5 h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs"
                    />
                  </label>
                </div>
                <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs font-medium text-slate-700">
                  <input
                    id="georefFlipX"
                    type="checkbox"
                    checked={flipX}
                    onChange={(e) => {
                      setOverlayVisible(true);
                      setFlipX(e.target.checked);
                    }}
                    className="h-4 w-4 rounded accent-[#183a63]"
                  />
                  <FlipHorizontal2 className="h-3.5 w-3.5 text-slate-500" />
                  <span>Balik Cermin Horizontal (Jika Foto Terbalik)</span>
                </label>
              </div>
            </div>
          </div>

          {/* STEP 5: Commit to Tab 4 & Form */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#183a63]/20 bg-[#183a63]/[0.04] p-3 hc-alert">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#183a63]">
                Langkah 5 · Terapkan Geometri ke Tab 4 &amp; Formulir
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={syncAreaToForm}
                  onChange={(e) => setSyncAreaToForm(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#183a63]"
                />
                <span>Sinkronkan luas hasil jiplakan (~{realMetrics.areaM2.toFixed(0)} m²) ke kolom Luas Formulir</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btnGeorefDownloadGeoJson"
                type="button"
                disabled={previewLatLngs.length < 3}
                onClick={handleDownloadPreviewGeoJson}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 hc-card"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh GeoJSON</span>
              </button>
              <button
                id="btnGeorefApplyToTab4"
                type="button"
                disabled={previewLatLngs.length < 3 || selfIntersect}
                onClick={handleApplyToTab4Click}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#183a63] px-4 text-xs font-semibold text-white hover:bg-[#122c4d] disabled:opacity-40 hc-active"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Terapkan ke Peta &amp; Sketsa Tab 4</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
