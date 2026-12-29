import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  Loader2,
  Mountain,
  Plus,
  Printer,
  QrCode,
  Radio,
  Ruler,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AppState, SketchPoint } from '../types';
import {
  computeSketchStats,
  formatAreaCompact,
  formatLengthCompact,
  getEdgeCardinalDirection,
} from '../logic/geometry';
import {
  buildParcelDxf,
  buildParcelKml,
  detectTm3Zone,
  INDONESIA_TM3_ZONES,
} from '../logic/indonesiaCrs';
import {
  analyzeParcelGsb,
  buildPolygonFromBearingDistances,
  type GsbAnalysisResult,
  type SurveyLegInput,
} from '../logic/surveyTools';
import {
  fetchParcelElevationSummary,
  type ParcelElevationSummary,
} from '../logic/elevation';
import { copyTextReliable, triggerDownload } from '../logic/exporters';

export interface SurveyProLiveOverlay {
  bearingPreviewPoints: SketchPoint[];
  bearingAnchor: { lat: number; lon: number } | null;
  gsbPoints: SketchPoint[];
  gsbVisible: boolean;
}

interface SurveyProPanelProps {
  state: AppState;
  mapCenter: { lat: number; lon: number };
  externalAnchorPick: { lat: number; lon: number; seq: number } | null;
  isPickingBearingAnchor: boolean;
  onStartPickBearingAnchor: () => void;
  onOverlayChange: (overlay: SurveyProLiveOverlay) => void;
  onApplyBearingPolygon: (points: SketchPoint[]) => void;
  onAddGpsPoint: (lat: number, lon: number, asPinpoint: boolean) => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const SurveyProPanel: React.FC<SurveyProPanelProps> = ({
  state,
  mapCenter,
  externalAnchorPick,
  isPickingBearingAnchor,
  onStartPickBearingAnchor,
  onOverlayChange,
  onApplyBearingPolygon,
  onAddGpsPoint,
  onNotify,
}) => {
  const sketch = state.sketch;
  const stats = useMemo(() => computeSketchStats(sketch), [sketch]);
  const isGeo = sketch.mode === 'geo';

  const activeRefLat =
    isGeo && stats.centroid
      ? stats.centroid.lat
      : sketch.pinpoint?.lat ?? mapCenter.lat;
  const activeRefLon =
    isGeo && stats.centroid
      ? stats.centroid.lon
      : sketch.pinpoint?.lon ?? mapCenter.lon;

  // 1. TM-3° Zone (auto-detected from parcel longitude across all 16 Indonesian zones)
  const detectedZone = useMemo(() => detectTm3Zone(activeRefLon), [activeRefLon]);
  const [tm3ZoneId, setTm3ZoneId] = useState<string>(detectedZone.id);
  const userPickedZoneRef = useRef(false);
  useEffect(() => {
    if (!userPickedZoneRef.current) {
      setTm3ZoneId(detectedZone.id);
    }
  }, [detectedZone.id]);

  // 2. Cartographic Export & QR Code state
  const [exportingCarto, setExportingCarto] = useState<'pdf' | 'png' | null>(null);
  const [showQrBox, setShowQrBox] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${activeRefLat.toFixed(
    6
  )},${activeRefLon.toFixed(6)}`;
  const streetViewUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${activeRefLat.toFixed(
    6
  )},${activeRefLon.toFixed(6)}`;

  useEffect(() => {
    if (!showQrBox) return;
    let active = true;
    setQrDataUrl('');
    void import('qrcode')
      .then((mod) =>
        mod.default.toDataURL(mapsUrl, {
          width: 220,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' },
        })
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) {
          setQrDataUrl('');
          onNotify('Gagal membuat QR Code lokasi.', 'warning');
        }
      });
    return () => {
      active = false;
    };
  }, [showQrBox, mapsUrl, onNotify]);

  // 3. Bearing / Azimuth + Distance Reconstruction from Surat Ukur
  const [showBearingTool, setShowBearingTool] = useState(false);
  const [legs, setLegs] = useState<SurveyLegInput[]>([
    { id: 'l1', lengthM: 15, azimuthDeg: 90 },
    { id: 'l2', lengthM: 20, azimuthDeg: 180 },
    { id: 'l3', lengthM: 15, azimuthDeg: 270 },
    { id: 'l4', lengthM: 20, azimuthDeg: 0 },
  ]);
  const [bearingRotDeg, setBearingRotDeg] = useState<number>(0);
  const [applyBowditch, setApplyBowditch] = useState<boolean>(true);
  const [bearingAnchor, setBearingAnchor] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    if (externalAnchorPick) {
      setBearingAnchor({ lat: externalAnchorPick.lat, lon: externalAnchorPick.lon });
      setShowBearingTool(true);
    }
  }, [externalAnchorPick]);

  const effectiveAnchor = useMemo(
    () => bearingAnchor ?? { lat: activeRefLat, lon: activeRefLon },
    [bearingAnchor, activeRefLat, activeRefLon]
  );

  const bearingPreview = useMemo(() => {
    if (!showBearingTool || !isGeo) return null;
    return buildPolygonFromBearingDistances(legs, effectiveAnchor, {
      rotationDeg: bearingRotDeg,
      applyBowditchClosure: applyBowditch,
    });
  }, [showBearingTool, isGeo, legs, effectiveAnchor, bearingRotDeg, applyBowditch]);

  // 4. GSB / Sempadan & KDB Analysis
  const [gsbEnabled, setGsbEnabled] = useState<boolean>(false);
  const [gsbFrontEdge, setGsbFrontEdge] = useState<number>(0);
  const [gsbFrontM, setGsbFrontM] = useState<number>(3);
  const [gsbSideM, setGsbSideM] = useState<number>(1.5);

  const gsbAnalysis: GsbAnalysisResult | null = useMemo(() => {
    if (sketch.points.length < 3) return null;
    return analyzeParcelGsb(sketch.points, isGeo, {
      frontEdgeIdx: Math.min(gsbFrontEdge, sketch.points.length - 1),
      frontGsbM: gsbFrontM,
      sideSetbackM: gsbSideM,
    });
  }, [sketch.points, isGeo, gsbFrontEdge, gsbFrontM, gsbSideM]);

  // Push live overlays back to SketchMapTab only when active or transitioning to cleared
  const lastOverlayHadContentRef = useRef(false);
  useEffect(() => {
    const bearingPoints = bearingPreview?.points ?? [];
    const activeBearingAnchor = showBearingTool && isGeo ? effectiveAnchor : null;
    const gsbPoints = gsbEnabled && gsbAnalysis ? gsbAnalysis.insetGeoPoints : [];
    const hasActiveOverlay =
      bearingPoints.length > 0 || activeBearingAnchor !== null || (gsbEnabled && gsbPoints.length > 0);

    if (!hasActiveOverlay && !lastOverlayHadContentRef.current) {
      return;
    }
    lastOverlayHadContentRef.current = hasActiveOverlay;

    onOverlayChange({
      bearingPreviewPoints: bearingPoints,
      bearingAnchor: activeBearingAnchor,
      gsbPoints,
      gsbVisible: gsbEnabled,
    });
  }, [bearingPreview, showBearingTool, isGeo, effectiveAnchor, gsbEnabled, gsbAnalysis, onOverlayChange]);

  // 5. Elevation & Slope (mdpl) with abort + auto-reset on parcel geometry change
  const [elevLoading, setElevLoading] = useState(false);
  const [elevSummary, setElevSummary] = useState<ParcelElevationSummary | null>(null);
  const elevAbortRef = useRef<AbortController | null>(null);

  const parcelElevKey = useMemo(() => {
    const ptsKey = sketch.points.map((p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`).join(';');
    const pinKey = sketch.pinpoint
      ? `${sketch.pinpoint.lat.toFixed(5)},${sketch.pinpoint.lon.toFixed(5)}`
      : '';
    return `${sketch.mode}|${ptsKey}|${pinKey}`;
  }, [sketch.mode, sketch.points, sketch.pinpoint]);

  useEffect(() => {
    elevAbortRef.current?.abort();
    setElevSummary(null);
    setElevLoading(false);
  }, [parcelElevKey]);

  useEffect(() => {
    return () => {
      elevAbortRef.current?.abort();
    };
  }, []);

  const handleFetchElevation = async () => {
    if (!isGeo || (sketch.points.length === 0 && !sketch.pinpoint)) {
      onNotify('Plot minimal 1 titik bidang atau Pinpoint pada peta terlebih dahulu.', 'warning');
      return;
    }
    elevAbortRef.current?.abort();
    const ctrl = new AbortController();
    elevAbortRef.current = ctrl;
    setElevLoading(true);
    try {
      const res = await fetchParcelElevationSummary(
        sketch.points,
        { lat: activeRefLat, lon: activeRefLon },
        ctrl.signal
      );
      if (ctrl.signal.aborted) return;
      if (!res) {
        onNotify('Gagal mengambil data elevasi. Periksa koneksi internet Anda.', 'warning');
      } else {
        setElevSummary(res);
        onNotify(
          `Elevasi pusat ${res.centroidElevationM.toFixed(0)} mdpl · Lereng maks ${res.maxSlopePct.toFixed(1)}%.`,
          'success'
        );
      }
    } finally {
      if (!ctrl.signal.aborted) {
        setElevLoading(false);
      }
    }
  };

  // 6. Live Field GPS Averaging Tracker (StrictMode-safe)
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsSamples, setGpsSamples] = useState<
    Array<{ lat: number; lon: number; accuracy: number }>
  >([]);
  const gpsWatchIdRef = useRef<number | null>(null);
  const [surveyLog, setSurveyLog] = useState<
    Array<{ ts: string; lat: number; lon: number; acc: number; kind: string; heading: number | null }>
  >([]);
  const [accThresholdM, setAccThresholdM] = useState<number>(15);
  const [stakeoutLat, setStakeoutLat] = useState<string>('');
  const [stakeoutLon, setStakeoutLon] = useState<string>('');
  const [heading, setHeading] = useState<number | null>(null);

  const stopGpsTracker = useCallback(() => {
    if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsActive(false);
  }, []);

  useEffect(() => {
    if (gpsActive && gpsSamples.length >= 8) {
      stopGpsTracker();
    }
  }, [gpsActive, gpsSamples.length, stopGpsTracker]);

  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, []);

  const startGpsAveraging = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onNotify('Perangkat ini tidak mendukung GPS Geolocation.', 'warning');
      return;
    }
    stopGpsTracker();
    setGpsSamples([]);
    setGpsActive(true);
    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGpsSamples((prev) =>
          [...prev, { lat: latitude, lon: longitude, accuracy: accuracy || 15 }].slice(-10)
        );
      },
      () => {
        stopGpsTracker();
        onNotify('Gagal membaca sinyal GPS. Pastikan izin lokasi aktif di browser.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const acceptedSamples = useMemo(
    () => gpsSamples.filter((s) => s.accuracy <= accThresholdM),
    [gpsSamples, accThresholdM]
  );

  const averagedGps = useMemo(() => {
    if (acceptedSamples.length === 0) return null;
    // Inverse-variance weighting by accuracy^2 so cleaner readings carry higher weight
    let sumW = 0;
    let sumLat = 0;
    let sumLon = 0;
    let bestAcc = Infinity;
    for (const s of acceptedSamples) {
      const acc = Math.max(1, s.accuracy);
      if (acc < bestAcc) bestAcc = acc;
      const w = 1 / (acc * acc);
      sumW += w;
      sumLat += s.lat * w;
      sumLon += s.lon * w;
    }
    return {
      lat: sumLat / sumW,
      lon: sumLon / sumW,
      bestAcc,
      count: acceptedSamples.length,
      rejected: gpsSamples.length - acceptedSamples.length,
    };
  }, [acceptedSamples, gpsSamples.length]);

  // Compass heading from device orientation (when available)
  useEffect(() => {
    const handler = (e: any) => {
      let h: number | null = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
      if (h !== null && Number.isFinite(h)) setHeading(h);
    };
    window.addEventListener('deviceorientation', handler, true);
    return () => window.removeEventListener('deviceorientation', handler, true);
  }, []);

  const recordSurveyPoint = useCallback((lat: number, lon: number, acc: number, kind: string) => {
    setSurveyLog((prev) => [
      ...prev,
      { ts: new Date().toISOString(), lat, lon, acc, kind, heading },
    ]);
  }, [heading]);

  const handleExportSurveyLog = useCallback(() => {
    if (surveyLog.length === 0) {
      onNotify('Belum ada titik survei yang dicatat.', 'warning');
      return;
    }
    const lines = [
      'timestamp,lat,lon,accuracy_m,heading_deg,kind',
      ...surveyLog.map((r) => `${r.ts},${r.lat.toFixed(6)},${r.lon.toFixed(6)},${r.acc.toFixed(1)},${r.heading !== null ? r.heading.toFixed(0) : ''},${r.kind}`),
    ];
    triggerDownload(
      new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }),
      `survei-log-${Date.now()}.csv`
    );
    onNotify(`Log survei ${surveyLog.length} titik diekspor ke CSV.`, 'success');
  }, [surveyLog, onNotify]);

  const handleExportSurveyGpx = useCallback(() => {
    if (surveyLog.length === 0) {
      onNotify('Belum ada titik survei yang dicatat.', 'warning');
      return;
    }
    const wpts = surveyLog
      .map((r) =>
        `  <wpt lat="${r.lat.toFixed(6)}" lon="${r.lon.toFixed(6)}">
    <name>${r.kind}-${r.ts}</name>
    <desc>Akurasi ±${r.acc.toFixed(1)} m${r.heading !== null ? ` · Heading ${r.heading.toFixed(0)}°` : ''}</desc>
    <time>${r.ts}</time>
  </wpt>`
      )
      .join('\n');
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Sahabat Tanah" xmlns="http://www.topografix.com/GPX/1/1">
${wpts}
</gpx>`;
    triggerDownload(
      new Blob([gpx], { type: 'application/gpx+xml;charset=utf-8' }),
      `survei-log-${Date.now()}.gpx`
    );
    onNotify(`Log survei ${surveyLog.length} titik diekspor ke GPX.`, 'success');
  }, [surveyLog, onNotify]);

  // Stakeout helpers
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const stakeoutTarget = useMemo(() => {
    const lat = Number(stakeoutLat);
    const lon = Number(stakeoutLon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
  }, [stakeoutLat, stakeoutLon]);

  const stakeoutInfo = useMemo(() => {
    if (!stakeoutTarget) return null;
    const cur = averagedGps ?? (mapCenter ? { lat: mapCenter.lat, lon: mapCenter.lon } : null);
    if (!cur) return null;
    const R = 6371000;
    const dLat = toRad(stakeoutTarget.lat - cur.lat);
    const dLon = toRad(stakeoutTarget.lon - cur.lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(cur.lat)) * Math.cos(toRad(stakeoutTarget.lat)) * Math.sin(dLon / 2) ** 2;
    const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const y = Math.sin(dLon) * Math.cos(toRad(stakeoutTarget.lat));
    const x =
      Math.cos(toRad(cur.lat)) * Math.sin(toRad(stakeoutTarget.lat)) -
      Math.sin(toRad(cur.lat)) * Math.cos(toRad(stakeoutTarget.lat)) * Math.cos(dLon);
    const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
    return { dist, bearing };
  }, [stakeoutTarget, averagedGps, mapCenter]);


  // Export handlers
  const handleDownloadDxf = () => {
    if (sketch.points.length < 2) {
      onNotify('Tambahkan minimal 2 titik bidang sebelum ekspor AutoCAD DXF.', 'warning');
      return;
    }
    const { content, zoneLabel } = buildParcelDxf(sketch, {
      tm3ZoneId,
      title: [state.form.kel, state.form.kec, state.form.kabKota].filter(Boolean).join(', '),
      setbackGeoPoints: gsbEnabled && gsbAnalysis ? gsbAnalysis.insetGeoPoints : undefined,
    });
    const dxfName = isGeo
      ? `bidang-tanah-tm3-${tm3ZoneId}-${Date.now()}.dxf`
      : `bidang-tanah-lokal-${Date.now()}.dxf`;
    triggerDownload(
      new Blob([content], { type: 'application/dxf;charset=utf-8' }),
      dxfName
    );
    onNotify(`File AutoCAD .DXF berhasil diunduh (${zoneLabel}).`, 'success');
  };

  const handleDownloadKml = () => {
    if (!isGeo || (sketch.points.length < 2 && !sketch.pinpoint)) {
      onNotify('Ekspor KML memerlukan plot bidang/pinpoint pada Peta Geografis (WGS84).', 'warning');
      return;
    }
    const content = buildParcelKml(sketch, {
      title:
        [state.form.kel, state.form.kec, state.form.kabKota].filter(Boolean).join(', ') ||
        'Bidang Tanah Sahabat Tanah',
      setbackGeoPoints: gsbEnabled && gsbAnalysis ? gsbAnalysis.insetGeoPoints : undefined,
    });
    triggerDownload(
      new Blob([content], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' }),
      `bidang-tanah-${Date.now()}.kml`
    );
    onNotify('File .KML berhasil diunduh (siap buka di Google Earth / Avenza Maps).', 'success');
  };

  const handleCartoExport = async (kind: 'pdf' | 'png') => {
    if (sketch.points.length < 2 && !sketch.pinpoint) {
      onNotify('Plot minimal 1 bidang atau titik pinpoint sebelum mencetak peta situasi.', 'warning');
      return;
    }
    setExportingCarto(kind);
    try {
      const { downloadCartographicPdf, downloadCartographicPng } = await import(
        '../logic/cartoMapExport'
      );
      const payload = {
        state,
        basemapMode:
          sketch.basemap === 'google_streets'
            ? ('google_street' as const)
            : sketch.basemap === 'esri_sat'
            ? ('esri_sat' as const)
            : sketch.basemap === 'osm'
            ? ('osm' as const)
            : ('google_hybrid' as const),
        tm3ZoneId,
        elevationSummary: elevSummary,
        gsbAnalysis: gsbEnabled ? gsbAnalysis : null,
        gsbFrontM,
        gsbSideM,
      };
      const res =
        kind === 'pdf'
          ? await downloadCartographicPdf(payload)
          : await downloadCartographicPng(payload);
      onNotify(
        `Peta Situasi A4 (${kind.toUpperCase()}) skala 1:${res.scaleDenom.toLocaleString('id-ID')} berhasil diunduh.`,
        'success'
      );
    } catch {
      onNotify('Gagal membuat Peta Situasi A4. Coba ulangi beberapa saat lagi.', 'danger');
    } finally {
      setExportingCarto(null);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 1. TM-3° INDONESIA + EKSPOR INDUSTRI (DXF, KML, CETAK A4 PDF/PNG, QR & STREET VIEW) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <Printer className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
            <span>Ekspor CAD/GIS &amp; Peta Cetak A4</span>
          </div>
          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hc-card">
            TM-3° RI
          </span>
        </div>

        <div className="mt-2">
          <label
            htmlFor="survey-tm3-zone"
            className="mb-1 block text-[11px] font-semibold text-slate-700"
          >
            Zona Proyeksi TM-3° BPN (Auto: {detectedZone.id})
          </label>
          <select
            id="survey-tm3-zone"
            name="tm3ZoneId"
            value={tm3ZoneId}
            onChange={(e) => {
              userPickedZoneRef.current = true;
              setTm3ZoneId(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900"
          >
            {INDONESIA_TM3_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label} — {z.regionHint}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={exportingCarto !== null}
            onClick={() => void handleCartoExport('pdf')}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--action-primary)] px-2.5 font-bold text-white hover:bg-[var(--action-primary-hover)] disabled:opacity-60 hc-active"
          >
            {exportingCarto === 'pdf' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Cetak A4 PDF</span>
          </button>
          <button
            type="button"
            disabled={exportingCarto !== null}
            onClick={() => void handleCartoExport('png')}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md border border-[var(--action-primary)] bg-white px-2.5 font-bold text-[var(--action-primary)] hover:bg-slate-50 disabled:opacity-60 hc-card"
          >
            {exportingCarto === 'png' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Peta A4 PNG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadDxf}
            title="Unduh AutoCAD DXF dalam koordinat meter TM-3° BPN"
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 font-semibold text-slate-800 hover:bg-slate-100 hc-card"
          >
            <Download className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>AutoCAD .DXF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadKml}
            title="Unduh Google Earth / Avenza Maps .KML"
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 font-semibold text-slate-800 hover:bg-slate-100 hc-card"
          >
            <Download className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
            <span>Google Earth .KML</span>
          </button>
        </div>

        {/* Share QR Code + Google Street View */}
        {isGeo && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2.5">
            <button
              type="button"
              onClick={() => setShowQrBox((v) => !v)}
              className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md border px-2 font-semibold ${
                showQrBox
                  ? 'border-[var(--action-primary)] bg-sky-50 text-[var(--action-primary)] hc-active'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hc-card'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>QR Lokasi</span>
            </button>
            <a
              href={streetViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 font-semibold text-slate-700 hover:bg-slate-50 hc-card"
            >
              <Eye className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>Street View</span>
              <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
            </a>
          </div>
        )}

        {showQrBox && isGeo && (
          <div className="mt-2.5 flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-surface">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code Google Maps Lokasi Bidang"
                className="h-24 w-24 shrink-0 rounded border border-slate-200 bg-white p-1"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded border border-slate-200 bg-white hc-card">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="font-bold text-slate-900">Bagikan Titik Bidang</div>
              <div className="font-mono-num truncate text-[11px] text-slate-600 hc-muted">
                {activeRefLat.toFixed(6)}, {activeRefLon.toFixed(6)}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextReliable(mapsUrl);
                  onNotify(
                    ok ? 'Tautan Google Maps bidang berhasil disalin.' : 'Gagal menyalin tautan.',
                    ok ? 'success' : 'warning'
                  );
                }}
                className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 hc-card"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Salin Link Maps</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. REKONSTRUKSI SURAT UKUR (JARAK & AZIMUTH) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <Compass className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
            <span>Rekonstruksi Surat Ukur (Sisi &amp; Azimuth)</span>
          </div>
          <button
            type="button"
            onClick={() => setShowBearingTool((v) => !v)}
            className={`min-h-[32px] rounded px-2.5 py-1 text-[11px] font-bold ${
              showBearingTool
                ? 'bg-[var(--action-primary)] text-white hc-active'
                : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 hc-card'
            }`}
          >
            {showBearingTool ? 'Aktif' : 'Buka'}
          </button>
        </div>
        <p className="mt-1 text-[11px] text-slate-600 hc-muted">
          Gambar bidang langsung dari panjang sisi (m) &amp; azimuth (°) sertipikat lama, lalu putar &amp; geser di atas peta.
        </p>

        {showBearingTool && (
          <div className="mt-2.5 space-y-2.5 border-t border-slate-200 pt-2.5">
            <div className="space-y-1.5">
              <div className="grid grid-cols-12 gap-1 text-[10px] font-bold uppercase text-slate-500 hc-muted">
                <span className="col-span-3">Sisi</span>
                <span className="col-span-4">Panjang (m)</span>
                <span className="col-span-4">Azimuth (°)</span>
                <span className="col-span-1" />
              </div>
              {legs.map((leg, idx) => {
                const nextNum = idx === legs.length - 1 ? 1 : idx + 2;
                return (
                  <div key={leg.id} className="grid grid-cols-12 items-center gap-1">
                    <span className="col-span-3 font-mono-num text-[11px] font-semibold text-slate-700">
                      P{idx + 1}→P{nextNum}
                    </span>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={leg.lengthM}
                      aria-label={`Panjang sisi P${idx + 1} ke P${nextNum} dalam meter`}
                      onChange={(e) => {
                        const val = Math.max(0.1, Number(e.target.value) || 0);
                        setLegs((prev) =>
                          prev.map((item) => (item.id === leg.id ? { ...item, lengthM: val } : item))
                        );
                      }}
                      className="col-span-4 h-8 rounded border border-slate-300 px-1.5 font-mono-num text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={360}
                      step={1}
                      value={leg.azimuthDeg}
                      aria-label={`Azimuth sisi P${idx + 1} ke P${nextNum} dalam derajat`}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setLegs((prev) =>
                          prev.map((item) =>
                            item.id === leg.id ? { ...item, azimuthDeg: val } : item
                          )
                        );
                      }}
                      className="col-span-4 h-8 rounded border border-slate-300 px-1.5 font-mono-num text-xs"
                    />
                    <button
                      type="button"
                      disabled={legs.length <= 3}
                      onClick={() => setLegs((prev) => prev.filter((item) => item.id !== leg.id))}
                      aria-label={`Hapus sisi P${idx + 1} ke P${nextNum}`}
                      className="col-span-1 flex h-8 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setLegs((prev) => [
                    ...prev,
                    { id: `l_${Date.now()}`, lengthM: 12, azimuthDeg: 0 },
                  ])
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Tambah Sisi</span>
              </button>
              <button
                type="button"
                onClick={onStartPickBearingAnchor}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold ${
                  isPickingBearingAnchor
                    ? 'border-amber-500 bg-amber-50 text-amber-900 hc-active'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hc-card'
                }`}
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>{isPickingBearingAnchor ? 'Klik Peta Sekarang...' : 'Geser Pusat di Peta'}</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                <label htmlFor="survey-bearing-rot">Putar Orientasi di Peta</label>
                <span className="font-mono-num text-[var(--action-primary)]">{bearingRotDeg}°</span>
              </div>
              <input
                id="survey-bearing-rot"
                type="range"
                min={-180}
                max={180}
                step={1}
                value={bearingRotDeg}
                onChange={(e) => setBearingRotDeg(Number(e.target.value))}
                className="mt-1 w-full accent-[var(--action-primary)]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
              <input
                type="checkbox"
                checked={applyBowditch}
                onChange={(e) => setApplyBowditch(e.target.checked)}
                className="h-4 w-4 accent-[var(--action-primary)]"
              />
              <span>Terapkan koreksi penutup Bowditch otomatis</span>
            </label>

            {bearingPreview && (
              <div className="space-y-1 rounded border border-sky-200 bg-sky-50/70 p-2 text-[11px] text-slate-800 hc-surface">
                <div className="flex justify-between">
                  <span>Pratinjau Luas:</span>
                  <strong className="font-mono-num">{formatAreaCompact(bearingPreview.areaM2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Keliling:</span>
                  <strong className="font-mono-num">{formatLengthCompact(bearingPreview.perimeterM)}</strong>
                </div>
                <div className="text-[10px] text-slate-600 hc-muted">{bearingPreview.closureRatioText}</div>
              </div>
            )}

            <button
              type="button"
              disabled={!bearingPreview}
              onClick={() => {
                if (!bearingPreview) return;
                onApplyBearingPolygon(bearingPreview.points);
                setShowBearingTool(false);
              }}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 font-bold text-white hover:bg-[var(--action-primary-hover)] disabled:opacity-50 hc-active"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Terapkan Hasil Rekonstruksi ke Bidang</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. SIMULASI SEMPADAN (GSB) & CEK KDB + VALIDASI GEOMETRI */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <Ruler className="h-4 w-4 text-rose-600" aria-hidden="true" />
            <span>Sempadan (GSB), KDB &amp; Validasi</span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={gsbEnabled}
              onChange={(e) => setGsbEnabled(e.target.checked)}
              className="h-4 w-4 accent-rose-600"
            />
            <span>Tampilkan</span>
          </label>
        </div>

        {sketch.points.length < 3 ? (
          <p className="mt-1.5 text-[11px] text-slate-500 hc-muted">
            Plot minimal 3 patok bidang untuk menghitung area efektif bangunan (GSB &amp; KDB).
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="survey-gsb-front"
                  className="mb-0.5 block text-[10px] font-semibold text-slate-600 hc-muted"
                >
                  GSB Depan / Jalan (m)
                </label>
                <input
                  id="survey-gsb-front"
                  name="gsbFrontM"
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={gsbFrontM}
                  onChange={(e) => setGsbFrontM(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-full rounded border border-slate-300 px-2 font-mono-num text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="survey-gsb-side"
                  className="mb-0.5 block text-[10px] font-semibold text-slate-600 hc-muted"
                >
                  Sempadan Samping/Blk (m)
                </label>
                <input
                  id="survey-gsb-side"
                  name="gsbSideM"
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={gsbSideM}
                  onChange={(e) => setGsbSideM(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-full rounded border border-slate-300 px-2 font-mono-num text-xs"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="survey-gsb-edge"
                className="mb-0.5 block text-[10px] font-semibold text-slate-600 hc-muted"
              >
                Pilih Sisi Hadap Jalan (GSB Utama)
              </label>
              <select
                id="survey-gsb-edge"
                name="gsbFrontEdge"
                value={Math.min(gsbFrontEdge, sketch.points.length - 1)}
                onChange={(e) => setGsbFrontEdge(Number(e.target.value))}
                className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs"
              >
                {sketch.points.map((_, idx) => {
                  const next = idx === sketch.points.length - 1 ? 1 : idx + 2;
                  const dir = getEdgeCardinalDirection(sketch, idx);
                  const len = stats.sides[idx] ?? 0;
                  return (
                    <option key={idx} value={idx}>
                      Sisi P{idx + 1}→P{next} ({dir.label}, {len.toFixed(1)} m)
                    </option>
                  );
                })}
              </select>
            </div>

            {gsbAnalysis && (
              <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] hc-surface">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 hc-muted">Luas Efektif Bangunan:</span>
                  <strong className="font-mono-num text-rose-700">
                    {gsbAnalysis.buildableAreaM2 > 0
                      ? formatAreaCompact(gsbAnalysis.buildableAreaM2)
                      : 'Terlalu sempit'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 hc-muted">Estimasi KDB Efektif:</span>
                  <strong className="font-mono-num text-slate-900">
                    {gsbAnalysis.kdbPercent.toFixed(1)}%
                  </strong>
                </div>
                <div
                  className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-semibold ${
                    gsbAnalysis.selfIntersects
                      ? 'border-red-200 bg-red-50 text-red-800 hc-alert'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800 hc-card'
                  }`}
                >
                  {gsbAnalysis.selfIntersects ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Peringatan: Garis batas poligon saling berpotongan!</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Topologi poligon valid (tidak tumpang tindih).</span>
                    </>
                  )}
                </div>
                {gsbAnalysis.isConcave && !gsbAnalysis.selfIntersects && (
                  <div className="flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-900 hc-alert">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Bidang berbentuk cekung (L/U): luas GSB bersifat estimasi pendekatan konveks.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. ELEVASI (MDPL) & KEMIRINGAN LERENG */}
      {isGeo && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <Mountain className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Elevasi &amp; Kemiringan Lereng</span>
            </div>
            <button
              type="button"
              disabled={elevLoading}
              onClick={() => void handleFetchElevation()}
              className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--action-primary)] bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--action-primary)] hover:bg-slate-50 disabled:opacity-60 hc-card"
            >
              {elevLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <Mountain className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{elevLoading ? 'Memuat...' : 'Cek Elevasi'}</span>
            </button>
          </div>

          {elevSummary ? (
            <div className="mt-2 space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] hc-surface">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded border border-slate-200 bg-white p-1.5 hc-card">
                  <div className="text-[10px] text-slate-500 hc-muted">Pusat</div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {elevSummary.centroidElevationM.toFixed(0)} mdpl
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white p-1.5 hc-card">
                  <div className="text-[10px] text-slate-500 hc-muted">Beda Tinggi</div>
                  <div className="font-mono-num font-bold text-slate-900">
                    Δ {elevSummary.reliefM.toFixed(1)} m
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white p-1.5 hc-card">
                  <div className="text-[10px] text-slate-500 hc-muted">Lereng Maks</div>
                  <div className="font-mono-num font-bold text-emerald-700">
                    {elevSummary.maxSlopePct.toFixed(1)}%
                  </div>
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hc-card">
                Klasifikasi: {elevSummary.slopeCategory}
              </div>
              {elevSummary.vertexElevationsM.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {elevSummary.vertexElevationsM.slice(0, 8).map((h, i) => (
                    <span
                      key={i}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono-num text-[10px] text-slate-700 hc-card"
                    >
                      P{i + 1}: {h.toFixed(0)}m
                    </span>
                  ))}
                </div>
              )}
              <div className="text-[10px] text-slate-500 hc-muted">
                Sumber:{' '}
                {elevSummary.source === 'aws_terrarium'
                  ? 'AWS Terrain Tiles (Terrarium)'
                  : 'Open-Meteo DEM'}
              </div>
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500 hc-muted">
              Ukur ketinggian (mdpl), beda tinggi antar patok, dan persen lereng dari AWS Terrain Tiles (Terrarium DEM).
            </p>
          )}
        </div>
      )}

      {/* 5. REKAM PATOK GPS LAPANGAN (AVERAGING AKURASI TINGGI) */}
      {isGeo && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <Radio className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <span>Rekam Patok GPS (Averaging)</span>
            </div>
            <button
              type="button"
              onClick={gpsActive ? stopGpsTracker : startGpsAveraging}
              className={`min-h-[32px] rounded px-2.5 py-1 text-[11px] font-bold ${
                gpsActive
                  ? 'bg-red-600 text-white hc-active'
                  : 'border border-sky-600 bg-sky-50 text-sky-800 hover:bg-sky-100 hc-card'
              }`}
            >
              {gpsActive ? 'Hentikan' : 'Mulai Rekam'}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 hc-muted">
            Ambil rata-rata hingga 8 sampel GPS berbobot akurasi saat berdiri di patok lapangan agar koordinat lebih stabil.
          </p>

          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-700">
            <label htmlFor="survey-acc-threshold" className="font-semibold">Ambang akurasi (m):</label>
            <input
              id="survey-acc-threshold"
              type="number"
              min={1}
              max={100}
              step={1}
              value={accThresholdM}
              onChange={(e) => setAccThresholdM(Math.max(1, Number(e.target.value) || 15))}
              className="h-7 w-16 rounded border border-slate-300 px-1.5 font-mono-num text-xs"
            />
            <span className="text-[10px] text-slate-500 hc-muted">
              {gpsSamples.length > 0
                ? `diterima ${acceptedSamples.length}/${gpsSamples.length}`
                : 'belum ada sampel'}
            </span>
          </div>

          {averagedGps && (
            <div className="mt-2 space-y-2 rounded-md border border-sky-200 bg-sky-50/70 p-2 text-[11px] hc-surface">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  Sampel: <strong className="font-mono-num">{averagedGps.count}/8</strong>
                  {averagedGps.rejected > 0 && (
                    <span className="ml-1 text-[10px] text-amber-700">({averagedGps.rejected} ditolak)</span>
                  )}
                </span>
                <span className="rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-700 hc-card">
                  Akurasi ±{averagedGps.bestAcc.toFixed(1)} m
                </span>
              </div>
              <div className="font-mono-num text-[11px] font-semibold text-slate-900">
                {averagedGps.lat.toFixed(6)}, {averagedGps.lon.toFixed(6)}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    recordSurveyPoint(averagedGps.lat, averagedGps.lon, averagedGps.bestAcc, 'patok');
                    onAddGpsPoint(averagedGps.lat, averagedGps.lon, false);
                  }}
                  className="inline-flex min-h-[36px] items-center justify-center rounded bg-[var(--action-primary)] px-2 font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                >
                  + Patok P{sketch.points.length + 1}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    recordSurveyPoint(averagedGps.lat, averagedGps.lon, averagedGps.bestAcc, 'pinpoint');
                    onAddGpsPoint(averagedGps.lat, averagedGps.lon, true);
                  }}
                  className="inline-flex min-h-[36px] items-center justify-center rounded border border-slate-300 bg-white px-2 font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                >
                  Set Pinpoint
                </button>
              </div>
            </div>
          )}

          {/* Compass heading + survey session log */}
          <div className="mt-2 space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] hc-surface">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Kompas Perangkat</span>
              <span className="font-mono-num font-bold text-[var(--action-primary)]">
                {heading !== null ? `${heading.toFixed(0)}°` : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Log Survei</span>
              <span className="font-mono-num text-slate-600">{surveyLog.length} titik</span>
            </div>
            {surveyLog.length > 0 && (
              <div className="max-h-24 overflow-y-auto space-y-0.5">
                {surveyLog.slice(-6).map((r, i) => (
                  <div key={i} className="font-mono-num text-[10px] text-slate-600">
                    {r.kind} · {r.lat.toFixed(5)}, {r.lon.toFixed(5)} (±{r.acc.toFixed(1)}m){r.heading !== null ? ` · ${r.heading.toFixed(0)}°` : ''}
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleExportSurveyLog}
                disabled={surveyLog.length === 0}
                className="inline-flex min-h-[30px] flex-1 items-center justify-center rounded border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 hc-card"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={handleExportSurveyGpx}
                disabled={surveyLog.length === 0}
                className="inline-flex min-h-[30px] flex-1 items-center justify-center rounded border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 hc-card"
              >
                Ekspor GPX
              </button>
              <button
                type="button"
                onClick={() => { setSurveyLog([]); onNotify('Log survei dibersihkan.', 'info'); }}
                disabled={surveyLog.length === 0}
                className="inline-flex min-h-[30px] items-center justify-center rounded border border-red-300 bg-red-50 px-2 text-[10px] font-semibold text-red-700 disabled:opacity-50"
              >
                Bersihkan
              </button>
            </div>

            <div className="mt-2 space-y-1.5 rounded-md border border-slate-200 bg-white p-2 text-[11px] hc-card">
              <div className="font-semibold text-slate-800">Stakeout (Pandu ke Titik Target)</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input type="number" step="0.000001" placeholder="Lat target" value={stakeoutLat} onChange={(e) => setStakeoutLat(e.target.value)} className="h-8 rounded border border-slate-300 px-2 font-mono-num text-xs" />
                <input type="number" step="0.000001" placeholder="Lon target" value={stakeoutLon} onChange={(e) => setStakeoutLon(e.target.value)} className="h-8 rounded border border-slate-300 px-2 font-mono-num text-xs" />
              </div>
              {stakeoutInfo && (
                <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono-num text-[11px] font-bold text-emerald-800 hc-card">
                  <span>Jarak: {stakeoutInfo.dist.toFixed(1)} m</span>
                  <span>Bearing: {stakeoutInfo.bearing.toFixed(0)}°</span>
                </div>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
