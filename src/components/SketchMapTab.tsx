import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  Layers,
  Loader2,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  Target,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  AppState,
  BasemapKey,
  CoordinateCrs,
  DividedSubParcel,
  GeorefMetadata,
  SketchLabelOffset,
  SketchLabelScale,
  SketchMode,
  SketchOptions,
  SketchPoint,
  SketchState,
} from '../types';
import { GeorefTracePanel, type GeorefLiveOverlay } from './GeorefTracePanel';
import { BhumiOverlayPanel, type BhumiOverlayHandle } from './BhumiOverlayPanel';
import { SurveyProPanel, type SurveyProLiveOverlay } from './SurveyProPanel';
import { RtrwKkprPanel } from './RtrwKkprPanel';
import type { BhumiRenderState } from '../logic/bhumiOverlayCache';
import { latToMercY, lngToMercX } from '../logic/bhumiOverlayCache';
import { INDONESIA_TM3_ZONES, detectTm3Zone, wgs84ToTm3 } from '../logic/indonesiaCrs';
import type { ProjectedGeorefPoint } from '../logic/georefTrace';
import {
  BITUNG_KEC_CENTERS,
  isPointInLembeh,
  KANTAH_BITUNG_COORDS,
} from '../data/bitungWilayah';
import { resolveLocationLabels } from '../logic/locationHelper';
import { getServiceById, MAP_SERVICE_PROFILES } from '../data/services';
import {
  buildCoordTableTsv,
  buildGeoJson,
  computeEdgeOutwardOffsetPx,
  computeSketchStats,
  escapeHtml,
  formatAreaCompact,
  formatLengthCompact,
  generateBasemapSnapshotPng,
  getEdgeBoundaryText,
  getEdgeCardinalDirection,
  getSketchOpts,
  haversineM,
  mapSketchToViewport,
  parseCoordinateTextBlock,
  parseLatLonLine,
  parseUploadedCoordText,
} from '../logic/geometry';
import {
  buildSubParcelsGeoJson,
  divideParcelByManualLine,
  divideParcelByTargetAreas,
  divideParcelEqualParts,
  type DivideOrientation,
  type DivideStartSide,
} from '../logic/parcelDivide';
import { copyTextReliable, triggerDownload } from '../logic/exporters';
import { buildWorkerGeocodeUrl } from '../logic/workerClient';
import { parseLuasToM2 } from '../logic/serviceResolver';
import { extractCoordsFromPhoto } from '../logic/photoGeotag';
import { GeotagPhotoTool } from './GeotagPhotoTool';

interface SketchMapTabProps {
  state: AppState;
  onUpdateSketch: (updater: (prev: SketchState) => SketchState) => void;
  onApplyToFormAndPreview: (payload: {
    areaM2: number;
    boundaries: Partial<{ batasU: string; batasT: string; batasS: string; batasB: string }>;
    rasterDataUrl: string;
  }) => void;
  onSyncFormArea?: (areaM2: number) => void;
  onOpen3D?: () => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

type MapClickTool =
  | 'vertex'
  | 'pinpoint'
  | 'manual_cut'
  | 'georef_anchor'
  | 'bhumi_scale_map'
  | 'bearing_anchor';
type DivideTabMode = 'equal' | 'by_area' | 'manual';
type MapSideTab = 'bhumi' | 'bidang' | 'bagi' | 'jiplak' | 'survei' | 'rtrw';

const BASEMAP_TILES: Record<
  BasemapKey,
  { url: string; label: string; maxZoom: number; attr: string; subdomains?: string[] }
> = {
  google_hybrid: {
    url: 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    label: 'Google Hybrid',
    maxZoom: 20,
    attr: 'Google Maps Hybrid',
  },
  google_streets: {
    url: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    label: 'Google Jalan',
    maxZoom: 20,
    attr: 'Google Maps',
  },
  esri_sat: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    label: 'Esri Satelit',
    maxZoom: 19,
    attr: 'Esri World Imagery',
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    label: 'OpenStreetMap',
    maxZoom: 19,
    attr: 'OpenStreetMap',
  },
};

export const SketchMapTab: React.FC<SketchMapTabProps> = ({
  state,
  onUpdateSketch,
  onApplyToFormAndPreview,
  onSyncFormArea,
  onOpen3D,
  onNotify,
}) => {
  const sketch = state.sketch;
  const subParcels = sketch.subParcels || [];
  const srv = getServiceById(state.activeServiceId);
  const mapProfile = MAP_SERVICE_PROFILES[srv.id];
  const opts = getSketchOpts(sketch);

  const [coordInput, setCoordInput] = useState('');
  const [coordCrs, setCoordCrs] = useState<CoordinateCrs>('auto');
  const [pinInput, setPinInput] = useState('');
  const [clickTool, setClickTool] = useState<MapClickTool>(
    mapProfile?.focusPin ? 'pinpoint' : 'vertex'
  );
  const [isApplying, setIsApplying] = useState(false);

  // ArcGIS Pro-style Divide Panel state
  const [divideMode, setDivideMode] = useState<DivideTabMode>('equal');
  const [refEdgeIdx, setRefEdgeIdx] = useState<number>(0);
  const [divideOrientation, setDivideOrientation] = useState<DivideOrientation>('perpendicular');
  const [divideStartSide, setDivideStartSide] = useState<DivideStartSide>('from_ref');
  const [equalPartsCount, setEqualPartsCount] = useState<number>(2);
  const [targetAreasText, setTargetAreasText] = useState<string>('150, 150');
  const [includeRemainder, setIncludeRemainder] = useState<boolean>(true);
  const [manualCutPts, setManualCutPts] = useState<SketchPoint[]>([]);
  const [overlayNames, setOverlayNames] = useState<string[]>([]);
  const [isProcessingGeotag, setIsProcessingGeotag] = useState(false);

  // Service-specific helper inputs
  const [mergeExtraLuas, setMergeExtraLuas] = useState(200);

  // Georef & Image/Camera Trace live preview state (image stays in child memory only)
  const [georefOverlay, setGeorefOverlay] = useState<GeorefLiveOverlay | null>(null);
  const [georefExternalAnchor, setGeorefExternalAnchor] = useState<{
    lat: number;
    lon: number;
    seq: number;
  } | null>(null);
  const [georefApplySeq, setGeorefApplySeq] = useState<number>(0);
  const [georefHidePreviewSeq, setGeorefHidePreviewSeq] = useState<number>(0);
  const [georefShowPreviewSeq, setGeorefShowPreviewSeq] = useState<number>(0);
  const [georefExpandSeq, setGeorefExpandSeq] = useState<number>(0);
  const georefSectionRef = useRef<HTMLDivElement>(null);

  // Bhumi ATR/BPN cached overlay state (persisted in IndexedDB inside child)
  const bhumiRef = useRef<BhumiOverlayHandle | null>(null);
  const bhumiLayerRef = useRef<L.LayerGroup | null>(null);
  const [bhumiRender, setBhumiRender] = useState<BhumiRenderState | null>(null);
  const [isDraggingBhumi, setIsDraggingBhumi] = useState(false);

  // Survey Pro overlay state (GSB setback + Surat Ukur bearing/azimuth preview) & Address Search
  const [surveyProOverlay, setSurveyProOverlay] = useState<SurveyProLiveOverlay>({
    bearingPreviewPoints: [],
    bearingAnchor: null,
    gsbPoints: [],
    gsbVisible: false,
  });
  const [bearingAnchorPick, setBearingAnchorPick] = useState<{
    lat: number;
    lon: number;
    seq: number;
  } | null>(null);
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSearchLoading, setMapSearchLoading] = useState(false);
  const [mapSearchHits, setMapSearchHits] = useState<
    Array<{ displayName: string; lat: number; lon: number }>
  >([]);
  const mapSearchAbortRef = useRef<AbortController | null>(null);
  const mapSearchFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    return () => {
      mapSearchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (mapSearchHits.length === 0) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (mapSearchFormRef.current && !mapSearchFormRef.current.contains(ev.target as Node)) {
        setMapSearchHits([]);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMapSearchHits([]);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mapSearchHits.length]);

  // Single-scroll workbench docked side drawer
  const [sideTab, setSideTab] = useState<MapSideTab>('bhumi');
  const [sideOpen, setSideOpen] = useState<boolean>(true);

  // SVG Offline canvas drag state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const activeBasemapRef = useRef<BasemapKey>(sketch.basemap || 'google_hybrid');
  const vectorLayerRef = useRef<L.LayerGroup | null>(null);
  const georefLayerRef = useRef<L.LayerGroup | null>(null);
  const surveyProLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const clickToolRef = useRef<MapClickTool>(clickTool);
  clickToolRef.current = clickTool;

  const stats = useMemo(() => computeSketchStats(sketch), [sketch]);
  const formLuasM2 = parseLuasToM2(state.form.luas);

  // Clamp refEdgeIdx when vertex count shrinks
  const safeRefEdgeIdx =
    sketch.points.length >= 2 ? Math.min(refEdgeIdx, sketch.points.length - 1) : 0;

  const loc = useMemo(() => resolveLocationLabels(state.form), [state.form]);
  const isBitungSelected = /bitung/i.test(state.form.kabKota || '');

  // Coastal / small island check (generic across Indonesia)
  const inLembeh = useMemo(() => {
    if (isBitungSelected) {
      if (sketch.mode === 'geo' && stats.centroid) {
        return isPointInLembeh(stats.centroid.lat, stats.centroid.lon);
      }
      if (sketch.pinpoint) {
        return isPointInLembeh(sketch.pinpoint.lat, sketch.pinpoint.lon);
      }
    }
    return /pulau|kepulauan|lembeh/i.test(`${state.form.kabKota || ''} ${state.form.kec || ''}`);
  }, [isBitungSelected, sketch.mode, sketch.pinpoint, stats.centroid, state.form.kabKota, state.form.kec]);

  // 10m pinpoint radius check
  const pinValidation = useMemo(() => {
    if (!sketch.pinpoint) return null;
    if (sketch.mode !== 'geo' || !stats.centroid) {
      return {
        distM: null,
        ok: true,
        text: `Titik Pinpoint tersimpan (${sketch.pinpoint.lat.toFixed(6)}, ${sketch.pinpoint.lon.toFixed(
          6
        )}). Tambahkan poligon bidang untuk menghitung jarak deviasi.`,
      };
    }
    const d = haversineM(
      sketch.pinpoint.lat,
      sketch.pinpoint.lon,
      stats.centroid.lat,
      stats.centroid.lon
    );
    return {
      distM: d,
      ok: d <= 10,
      text:
        d <= 10
          ? `Sesuai standar radius ≤ 10 meter (jarak pinpoint ke pusat bidang: ${d.toFixed(1)} m).`
          : `PERHATIAN: Jarak pinpoint ke pusat bidang ${d.toFixed(1)} m (> 10 m). Geser titik agar akurasi validasi ploting terpenuhi.`,
    };
  }, [sketch.pinpoint, sketch.mode, stats.centroid]);

  // Initialize Leaflet map cleanly when mode === 'geo'
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapContainerRef.current) return;

    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    const initLat = kecTuple ? kecTuple[0] : loc.center[0];
    const initLon = kecTuple ? kecTuple[1] : loc.center[1];
    const initZoom = kecTuple ? 16 : loc.zoom;

    const map = L.map(mapContainerRef.current, {
      center: [initLat, initLon],
      zoom: initZoom,
      minZoom: 2,
      maxZoom: 21,
      zoomControl: true,
      keyboard: false,
    });

    const bmKey: BasemapKey = BASEMAP_TILES[sketch.basemap] ? sketch.basemap : 'google_hybrid';
    activeBasemapRef.current = bmKey;
    const bm = BASEMAP_TILES[bmKey];
    const tl = L.tileLayer(bm.url, {
      minZoom: 2,
      maxNativeZoom: bm.maxZoom,
      maxZoom: 21,
      attribution: bm.attr,
      ...(bm.subdomains ? { subdomains: bm.subdomains } : {}),
    }).addTo(map);

    const bhumiGroup = L.layerGroup().addTo(map);
    const vg = L.layerGroup().addTo(map);
    const gg = L.layerGroup().addTo(map);
    const spg = L.layerGroup().addTo(map);
    const og = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const tool = clickToolRef.current;
      if (tool === 'bhumi_scale_map') {
        bhumiRef.current?.applyScaleMapPoint(lat, lng);
        setClickTool('vertex');
      } else if (tool === 'bearing_anchor') {
        setBearingAnchorPick((prev) => ({
          lat,
          lon: lng,
          seq: (prev?.seq || 0) + 1,
        }));
        setClickTool('vertex');
        onNotify(
          `Pusat rekonstruksi Surat Ukur dipindahkan (${lat.toFixed(6)}, ${lng.toFixed(6)}).`,
          'success'
        );
      } else if (tool === 'georef_anchor') {
        setGeorefExternalAnchor((prev) => ({
          lat,
          lon: lng,
          seq: (prev?.seq || 0) + 1,
        }));
        setClickTool('vertex');
        onNotify(
          `Titik pusat georeferensi diletakkan (${lat.toFixed(6)}, ${lng.toFixed(
            6
          )}). Seret pin ungu atau atur rotasi untuk presisi.`,
          'success'
        );
      } else if (tool === 'pinpoint') {
        onUpdateSketch((prev) => ({
          ...prev,
          pinpoint: { lat, lon: lng },
        }));
        bhumiRef.current?.notifyCenterChanged(lat, lng);
      } else if (tool === 'manual_cut') {
        setManualCutPts((prev) => [...prev, { x: lng, y: lat }]);
      } else {
        onUpdateSketch((prev) => ({
          ...prev,
          points: [...prev.points, { x: lng, y: lat }],
          subParcels: [],
          rasterDataUrl: '',
        }));
      }
    });

    mapRef.current = map;
    tileLayerRef.current = tl;
    bhumiLayerRef.current = bhumiGroup;
    vectorLayerRef.current = vg;
    georefLayerRef.current = gg;
    surveyProLayerRef.current = spg;
    overlayLayerRef.current = og;

    // Fit to existing points if already loaded (e.g. via Dummy)
    if (sketch.points.length >= 2) {
      const bounds = L.latLngBounds(sketch.points.map((p) => [p.y, p.x] as [number, number]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 19 });
    }

    const rafId = window.requestAnimationFrame(() => map.invalidateSize());
    const t1 = window.setTimeout(() => map.invalidateSize(), 150);
    const t2 = window.setTimeout(() => map.invalidateSize(), 450);

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(mapContainerRef.current);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      bhumiLayerRef.current = null;
      vectorLayerRef.current = null;
      georefLayerRef.current = null;
      surveyProLayerRef.current = null;
      overlayLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sketch.mode]);

  // Refit Leaflet viewport whenever the docked side panel toggles open/closed
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current) return;
    const t = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 80);
    return () => window.clearTimeout(t);
  }, [sideOpen, sketch.mode]);

  // Update Basemap TileLayer only when sketch.basemap actually changes
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current) return;
    const bmKey: BasemapKey = BASEMAP_TILES[sketch.basemap] ? sketch.basemap : 'google_hybrid';
    if (activeBasemapRef.current === bmKey && tileLayerRef.current) return;
    activeBasemapRef.current = bmKey;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    const bm = BASEMAP_TILES[bmKey];
    tileLayerRef.current = L.tileLayer(bm.url, {
      minZoom: 2,
      maxNativeZoom: bm.maxZoom,
      maxZoom: 21,
      attribution: bm.attr,
      ...(bm.subdomains ? { subdomains: bm.subdomains } : {}),
    }).addTo(mapRef.current);
    tileLayerRef.current.bringToBack();
  }, [sketch.basemap, sketch.mode]);

  // Redraw Bhumi ATR/BPN Cached Overlay BELOW parcel vectors (non-interactive click-through)
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current || !bhumiLayerRef.current) return;
    const bg = bhumiLayerRef.current;
    bg.clearLayers();
    if (!bhumiRender || !bhumiRender.visible || !bhumiRender.dataUrl) return;
    L.imageOverlay(bhumiRender.dataUrl, bhumiRender.bounds, {
      opacity: bhumiRender.opacity,
      interactive: false,
    }).addTo(bg);
    // Subtle center crosshair to visually verify exact Pinpoint anchor alignment
    L.circleMarker([bhumiRender.centerLat, bhumiRender.centerLng], {
      radius: 8,
      color: bhumiRender.anchorSource === 'pinpoint' ? '#059669' : '#d97706',
      weight: 2.5,
      fill: false,
      interactive: false,
    }).addTo(bg);

    // Draggable SE corner resize handle: scales radially around the locked Pinpoint & saves scaleLock!
    const [[south, west], [north, east]] = bhumiRender.bounds;
    const anchorX = lngToMercX(bhumiRender.centerLng);
    const anchorY = latToMercY(bhumiRender.centerLat);
    const initDist = Math.hypot(lngToMercX(east) - anchorX, latToMercY(south) - anchorY);
    if (initDist > 1) {
      const handle = L.marker([south, east], {
        draggable: true,
        zIndexOffset: 600,
        icon: L.divIcon({
          className: '',
          html: `<div title="Seret untuk ubah skala Bhumi (pin tetap terkunci)" style="width:20px;height:20px;border-radius:4px;background:#6d28d9;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;cursor:nwse-resize;"><span style="color:#fff;font-size:11px;font-weight:700;line-height:1;">⤢</span></div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
      })
        .bindTooltip('Seret: Skala Bhumi (Pin terkunci)', { direction: 'left', offset: [-8, 0] })
        .addTo(bg);

      handle.on('dragend', () => {
        const pos = handle.getLatLng();
        const nextDist = Math.hypot(lngToMercX(pos.lng) - anchorX, latToMercY(pos.lat) - anchorY);
        if (nextDist > 5) {
          const nextMpp = bhumiRender.effectiveGroundMpp * (nextDist / initDist);
          bhumiRef.current?.applyCornerResizeMpp(nextMpp);
          onNotify(
            `Skala Bhumi dikunci: ${nextMpp.toFixed(3)} m/px (otomatis dipakai saat paste berikutnya).`,
            'success'
          );
        }
      });
      // Keep north/west referenced cleanly for clarity
      void north;
      void west;
    }
  }, [bhumiRender, onNotify, sketch.mode]);

  const handleSetPinpointFromBhumi = useCallback(
    (lat: number, lng: number) => {
      if (sketch.mode !== 'geo') {
        onUpdateSketch((prev) => ({
          ...prev,
          mode: 'geo',
          pinpoint: { lat, lon: lng },
        }));
      } else {
        onUpdateSketch((prev) => ({
          ...prev,
          pinpoint: { lat, lon: lng },
        }));
      }
      if (mapRef.current) {
        mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 18), {
          animate: true,
        });
      }
    },
    [onUpdateSketch, sketch.mode]
  );

  const handleRequestScaleMapClick = useCallback((active: boolean) => {
    setClickTool(active ? 'bhumi_scale_map' : 'vertex');
  }, []);

  const handleFitBhumiBounds = useCallback(
    (bounds: [[number, number], [number, number]]) => {
      if (mapRef.current && sketch.mode === 'geo') {
        mapRef.current.fitBounds(bounds, { padding: [20, 20], animate: true });
      }
    },
    [sketch.mode]
  );

  const bhumiCenter = useMemo(() => {
    if (sketch.pinpoint) return { lat: sketch.pinpoint.lat, lng: sketch.pinpoint.lon };
    if (sketch.mode === 'geo' && stats.centroid) {
      return { lat: stats.centroid.lat, lng: stats.centroid.lon };
    }
    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    if (kecTuple) return { lat: kecTuple[0], lng: kecTuple[1] };
    return { lat: loc.center[0], lng: loc.center[1] };
  }, [sketch.pinpoint, sketch.mode, stats.centroid, isBitungSelected, state.form.kec, loc.center]);

  // Redraw polygon, reference edge highlight, sub-parcels, manual cut line, vertices, and pinpoint
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current || !vectorLayerRef.current) return;
    const vg = vectorLayerRef.current;
    vg.clearLayers();

    // Saat preview georeferensi sedang aktif untuk hasil jiplakan, sembunyikan sementara
    // poligon lama agar tidak membingungkan / muncul dua poligon sekaligus saat digeser.
    const hideStaleGeorefParent =
      Boolean(georefOverlay?.active) && sketch.source === 'georef_trace';

    const pts = hideStaleGeorefParent ? [] : sketch.points;

    // 1) Draw divided sub-parcels first (if any)
    if (subParcels.length >= 2) {
      subParcels.forEach((sp) => {
        const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(String(sp.color || '').trim())
          ? String(sp.color).trim()
          : '#10b981';
        const latlngs = sp.points.map((p) => [p.y, p.x] as [number, number]);
        L.polygon(latlngs, {
          color: '#ffffff',
          fillColor: safeColor,
          fillOpacity: 0.35,
          weight: 2,
        }).addTo(vg);

        if (sp.points.length >= 3) {
          const cLat = sp.points.reduce((s, p) => s + p.y, 0) / sp.points.length;
          const cLon = sp.points.reduce((s, p) => s + p.x, 0) / sp.points.length;
          L.marker([cLat, cLon], {
            interactive: false,
            icon: L.divIcon({
              className: 'sk-edge-label',
              html: `<span style="color:${safeColor};font-weight:800;">${escapeHtml(
                sp.label
              )}</span>: ${sp.area.toFixed(1)} m²`,
              iconSize: undefined,
            }),
          }).addTo(vg);
        }
      });
    }

    // 2) Draw parent parcel outline
    if (pts.length >= 2) {
      const latlngs = pts.map((p) => [p.y, p.x] as [number, number]);
      if (pts.length >= 3) {
        L.polygon(latlngs, {
          color: stats.selfIntersect ? '#dc2626' : '#f59e0b',
          fillColor: stats.selfIntersect ? '#ef4444' : '#f59e0b',
          fillOpacity: subParcels.length >= 2 ? 0.04 : 0.24,
          weight: 2.5,
        }).addTo(vg);
      } else {
        L.polyline(latlngs, { color: '#f59e0b', weight: 2.5 }).addTo(vg);
      }

      // Highlight selected Reference Edge (for ArcGIS Pro Divide) in bright cyan
      if (pts.length >= 3 && (divideMode === 'equal' || divideMode === 'by_area')) {
        const a = pts[safeRefEdgeIdx];
        const b = pts[(safeRefEdgeIdx + 1) % pts.length];
        L.polyline(
          [
            [a.y, a.x],
            [b.y, b.x],
          ],
          {
            color: '#06b6d4',
            weight: 5,
            opacity: 0.95,
            dashArray: '8 5',
          }
        ).addTo(vg);
      }

      // Edge length & boundary labels — offset outward along each edge's outward normal so geometry & patok remain unobstructed
      const edgeOffsetPx =
        opts.labelOffset === 'compact' ? 18 : opts.labelOffset === 'far' ? 42 : 28;
      const edgeFontPx =
        opts.labelScale === 'sm' ? 8.5 : opts.labelScale === 'lg' ? 11 : 9.5;
      stats.sides.forEach((len, i) => {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const midLat = (a.y + b.y) / 2;
        const midLon = (a.x + b.x) / 2;
        const dir = pts.length >= 3 ? getEdgeCardinalDirection(sketch, i) : { code: '-', label: '-' };
        const bTxt = opts.showEdgeBoundaries ? getEdgeBoundaryText(sketch, i) : '';
        const parts: string[] = [];
        if (opts.showSideLengths) parts.push(formatLengthCompact(len));
        if (bTxt) parts.push(`${dir.code}: ${bTxt.slice(0, 18)}`);
        const isRef = pts.length >= 3 && i === safeRefEdgeIdx && divideMode !== 'manual';
        if (isRef) parts.unshift('REF');
        if (parts.length > 0) {
          const [ox, oy] =
            pts.length >= 3 ? computeEdgeOutwardOffsetPx(stats.mpts, i, edgeOffsetPx) : [0, -18];
          const escapedText = escapeHtml(parts.join(' · '));
          const labelInner = isRef
            ? `<span style="color:#0e7490;font-weight:800;">${escapedText}</span>`
            : escapedText;
          L.marker([midLat, midLon], {
            interactive: false,
            icon: L.divIcon({
              className: '',
              html: `<div class="sk-edge-label" style="position:absolute;left:0;top:0;font-size:${edgeFontPx}px;transform:translate(calc(-50% + ${ox.toFixed(
                1
              )}px), calc(-50% + ${oy.toFixed(1)}px));">${labelInner}</div>`,
              iconSize: [0, 0],
              iconAnchor: [0, 0],
            }),
          }).addTo(vg);
        }
      });
    }

    // 3) Draw Manual Cut Line preview (red dashed line + handles)
    if (manualCutPts.length >= 1) {
      if (manualCutPts.length >= 2) {
        L.polyline(
          manualCutPts.map((p) => [p.y, p.x] as [number, number]),
          {
            color: '#e11d48',
            weight: 3.5,
            dashArray: '6 4',
          }
        ).addTo(vg);
      }
      manualCutPts.forEach((p, idx) => {
        L.circleMarker([p.y, p.x], {
          radius: 6,
          color: '#ffffff',
          fillColor: '#e11d48',
          fillOpacity: 1,
          weight: 2,
        })
          .bindTooltip(`Potong ${idx + 1}`, { permanent: false })
          .addTo(vg);
      });
    }

    // 4) Draggable vertex markers (compact dot when vertex labels are hidden)
    const showVertLbl = opts.showVertexLabels !== false;
    pts.forEach((p, idx) => {
      const marker = L.marker([p.y, p.x], {
        draggable: true,
        icon: L.divIcon({
          className: 'sk-vertex-div',
          html: showVertLbl ? `P${idx + 1}` : '',
          iconSize: showVertLbl ? [22, 22] : [12, 12],
          iconAnchor: showVertLbl ? [11, 11] : [6, 6],
        }),
      }).addTo(vg);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onUpdateSketch((prev) => {
          const next = [...prev.points];
          next[idx] = { x: pos.lng, y: pos.lat };
          return { ...prev, points: next, subParcels: [], rasterDataUrl: '' };
        });
      });
    });

    // 5) Pinpoint marker + 10m radius circle
    if (sketch.pinpoint) {
      L.circle([sketch.pinpoint.lat, sketch.pinpoint.lon], {
        radius: 10,
        color: '#b91c1c',
        fillColor: '#ef4444',
        fillOpacity: 0.14,
        weight: 1.5,
        dashArray: '4 4',
      }).addTo(vg);

      L.marker([sketch.pinpoint.lat, sketch.pinpoint.lon], {
        draggable: true,
        icon: L.divIcon({
          className: 'sk-pin-label',
          html: 'PIN',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      })
        .addTo(vg)
        .on('dragend', (ev) => {
          const pos = (ev.target as L.Marker).getLatLng();
          onUpdateSketch((prev) => ({
            ...prev,
            pinpoint: { lat: pos.lat, lon: pos.lng },
          }));
        });
    }
  }, [
    sketch,
    subParcels,
    stats,
    safeRefEdgeIdx,
    divideMode,
    manualCutPts,
    georefOverlay?.active,
    opts.showEdgeBoundaries,
    opts.showSideLengths,
    opts.showVertexLabels,
    opts.labelScale,
    opts.labelOffset,
    onUpdateSketch,
  ]);

  // Redraw Georef Live Preview Polygon & Draggable Center Anchor Pin on Leaflet
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current || !georefLayerRef.current) return;
    const gg = georefLayerRef.current;
    gg.clearLayers();

    if (!georefOverlay || !georefOverlay.active || georefOverlay.points.length < 3) return;

    const latlngs = georefOverlay.points.map((p) => [p.lat, p.lon] as [number, number]);
    const previewPoly = L.polygon(latlngs, {
      color: '#7c3aed',
      fillColor: '#8b5cf6',
      fillOpacity: 0.28,
      weight: 2.5,
      dashArray: '7 5',
    }).addTo(gg);

    // Vertex labels P1..Pn on preview
    const vertexCircles = georefOverlay.points.map((p) =>
      L.circleMarker([p.lat, p.lon], {
        radius: 4.5,
        color: '#ffffff',
        fillColor: '#7c3aed',
        fillOpacity: 1,
        weight: 1.5,
        interactive: false,
      })
        .bindTooltip(p.label, {
          permanent: true,
          direction: 'top',
          offset: [0, -4],
          className: 'sk-edge-label',
        })
        .addTo(gg)
    );

    const startLat = georefOverlay.anchorLat;
    const startLon = georefOverlay.anchorLon;

    // Draggable Center Anchor Pin (avoid .sk-edge-label pointer-events: none)
    const anchorMarker = L.marker([startLat, startLon], {
      draggable: true,
      icon: L.divIcon({
        className: '',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;background:#6d28d9;color:#fff;padding:3px 7px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:10px;font-weight:800;white-space:nowrap;cursor:move;transform:translate(-50%,-50%);">✦ GESER (${georefOverlay.areaM2.toFixed(
          0
        )} m² · Indikatif)</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    }).addTo(gg);

    anchorMarker.on('drag', () => {
      const pos = anchorMarker.getLatLng();
      const dLat = pos.lat - startLat;
      const dLon = pos.lng - startLon;
      previewPoly.setLatLngs(
        georefOverlay.points.map((p) => [p.lat + dLat, p.lon + dLon] as [number, number])
      );
      vertexCircles.forEach((circle, i) => {
        const pt = georefOverlay.points[i];
        if (pt) circle.setLatLng([pt.lat + dLat, pt.lon + dLon]);
      });
    });

    anchorMarker.on('dragend', () => {
      const pos = anchorMarker.getLatLng();
      setGeorefExternalAnchor((prev) => ({
        lat: pos.lat,
        lon: pos.lng,
        seq: (prev?.seq || 0) + 1,
      }));
    });
  }, [georefOverlay, sketch.mode]);

  // Redraw Survey Pro Overlays (GSB Setback Polygon + Draggable Surat Ukur Bearing Preview)
  useEffect(() => {
    if (sketch.mode !== 'geo' || !mapRef.current || !surveyProLayerRef.current) return;
    const spg = surveyProLayerRef.current;
    spg.clearLayers();

    // 1. GSB / Sempadan dashed rose inset polygon
    if (surveyProOverlay.gsbVisible && surveyProOverlay.gsbPoints.length >= 3) {
      const gsbLatLngs = surveyProOverlay.gsbPoints.map((p) => [p.y, p.x] as [number, number]);
      L.polygon(gsbLatLngs, {
        color: '#e11d48',
        fillColor: '#f43f5e',
        fillOpacity: 0.16,
        weight: 2.2,
        dashArray: '8 5',
        interactive: false,
      })
        .bindTooltip('Area Efektif Bangunan (GSB)', { sticky: true })
        .addTo(spg);
    }

    // 2. Surat Ukur Bearing/Azimuth live preview + draggable center pin
    if (surveyProOverlay.bearingPreviewPoints.length >= 3 && surveyProOverlay.bearingAnchor) {
      const bPts = surveyProOverlay.bearingPreviewPoints;
      const previewPoly = L.polygon(
        bPts.map((p) => [p.y, p.x] as [number, number]),
        {
          color: '#0284c7',
          fillColor: '#38bdf8',
          fillOpacity: 0.24,
          weight: 2.5,
          dashArray: '6 4',
        }
      ).addTo(spg);

      const startLat = surveyProOverlay.bearingAnchor.lat;
      const startLon = surveyProOverlay.bearingAnchor.lon;
      const dragPin = L.marker([startLat, startLon], {
        draggable: true,
        icon: L.divIcon({
          className: '',
          html: `<div style="display:inline-flex;align-items:center;gap:4px;background:#0369a1;color:#fff;padding:3px 8px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:10px;font-weight:800;white-space:nowrap;cursor:move;transform:translate(-50%,-50%);">✥ GESER SURAT UKUR</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(spg);

      dragPin.on('drag', () => {
        const pos = dragPin.getLatLng();
        const dLat = pos.lat - startLat;
        const dLon = pos.lng - startLon;
        previewPoly.setLatLngs(bPts.map((p) => [p.y + dLat, p.x + dLon] as [number, number]));
      });

      dragPin.on('dragend', () => {
        const pos = dragPin.getLatLng();
        setBearingAnchorPick((prev) => ({
          lat: pos.lat,
          lon: pos.lng,
          seq: (prev?.seq || 0) + 1,
        }));
      });
    }
  }, [surveyProOverlay, sketch.mode]);

  const handleSearchAddressOnMap = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const rawQ = mapSearchQuery.trim();
    if (!rawQ) return;
    mapSearchAbortRef.current?.abort();
    const ctrl = new AbortController();
    mapSearchAbortRef.current = ctrl;
    setMapSearchLoading(true);
    try {
      const kab = (state.form.kabKota || '').trim();
      const prov = (state.form.provinsi || '').trim();
      const regionSuffix = [kab, prov].filter(Boolean).join(', ');
      const rawLower = rawQ.toLowerCase();
      const alreadyHasRegion =
        (kab.length > 0 && rawLower.includes(kab.toLowerCase())) ||
        (prov.length > 0 && rawLower.includes(prov.toLowerCase()));
      const fullQ =
        regionSuffix && !alreadyHasRegion
          ? `${rawQ}, ${regionSuffix}, Indonesia`
          : `${rawQ}, Indonesia`;
      let data: Array<{ lat?: string; lon?: string; display_name?: string }> = [];
      let fetchedOk = false;
      try {
        const wRes = await fetch(buildWorkerGeocodeUrl(fullQ, 5), {
          headers: { Accept: 'application/json' },
          signal: ctrl.signal,
        });
        if (wRes.ok) {
          const wJson = (await wRes.json()) as unknown;
          if (Array.isArray(wJson)) {
            data = wJson as Array<{ lat?: string; lon?: string; display_name?: string }>;
            fetchedOk = true;
          }
        }
      } catch {
        if (ctrl.signal.aborted) return;
      }
      if (!fetchedOk) {
        const qs = new URLSearchParams({
          format: 'jsonv2',
          countrycodes: 'id',
          limit: '5',
          q: fullQ,
        });
        const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
          headers: { Accept: 'application/json' },
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error('search failed');
        data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
      }
      if (ctrl.signal.aborted) return;
      const parsed = (Array.isArray(data) ? data : [])
        .filter((item) => item.lat && item.lon)
        .map((item) => ({
          displayName: item.display_name || rawQ,
          lat: parseFloat(item.lat!),
          lon: parseFloat(item.lon!),
        }))
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));

      setMapSearchHits(parsed);
      if (parsed.length === 0) {
        onNotify(`Lokasi "${rawQ}" tidak ditemukan. Coba nama desa/jalan/kecamatan lain.`, 'warning');
      } else if (parsed.length === 1 && mapRef.current) {
        mapRef.current.setView([parsed[0].lat, parsed[0].lon], 17);
        setMapSearchHits([]);
        onNotify(`Peta diarahkan ke: ${parsed[0].displayName}`, 'success');
      }
    } catch {
      if (!ctrl.signal.aborted) {
        onNotify('Gagal mencari alamat di peta. Periksa koneksi internet Anda.', 'warning');
      }
    } finally {
      if (!ctrl.signal.aborted) {
        setMapSearchLoading(false);
      }
    }
  };

  const handleApplyBearingPolygon = useCallback(
    (points: SketchPoint[]) => {
      onUpdateSketch((prev) => ({
        ...prev,
        mode: 'geo',
        points,
        subParcels: [],
        rasterDataUrl: '',
      }));
      if (mapRef.current && points.length >= 3) {
        const bounds = L.latLngBounds(points.map((p) => [p.y, p.x] as [number, number]));
        mapRef.current.fitBounds(bounds, { padding: [45, 45], maxZoom: 19 });
      }
      onNotify(
        `Bidang hasil rekonstruksi Surat Ukur (${points.length} patok) berhasil diterapkan ke peta.`,
        'success'
      );
    },
    [onUpdateSketch, onNotify]
  );

  const handleAddAveragedGpsPoint = useCallback(
    (lat: number, lon: number, asPinpoint: boolean) => {
      if (asPinpoint) {
        onUpdateSketch((prev) => ({
          ...prev,
          mode: 'geo',
          pinpoint: { lat, lon },
        }));
        bhumiRef.current?.notifyCenterChanged(lat, lon);
        onNotify(`Pinpoint GPS akurasi tinggi ditetapkan (${lat.toFixed(6)}, ${lon.toFixed(6)}).`, 'success');
      } else {
        onUpdateSketch((prev) => ({
          ...prev,
          mode: 'geo',
          points: [...prev.points, { x: lon, y: lat }],
          subParcels: [],
          rasterDataUrl: '',
        }));
        onNotify(`Patok GPS akurasi tinggi ditambahkan (${lat.toFixed(6)}, ${lon.toFixed(6)}).`, 'success');
      }
      if (mapRef.current) {
        mapRef.current.setView([lat, lon], Math.max(mapRef.current.getZoom(), 18));
      }
    },
    [onUpdateSketch, onNotify]
  );

  const handleFocusKecamatan = () => {
    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    const lat = kecTuple ? kecTuple[0] : isBitungSelected ? KANTAH_BITUNG_COORDS.lat : loc.center[0];
    const lon = kecTuple ? kecTuple[1] : isBitungSelected ? KANTAH_BITUNG_COORDS.lon : loc.center[1];
    const zoom = kecTuple || isBitungSelected ? 16 : loc.zoom;
    if (mapRef.current) {
      mapRef.current.setView([lat, lon], zoom);
      onNotify(
        `Peta difokuskan ke ${state.form.kec ? `Kec. ${state.form.kec}` : loc.displaySummary}.`,
        'info'
      );
    }
  };

  const handleLocateGps = () => {
    if (!navigator.geolocation) {
      onNotify('Perangkat ini tidak mendukung GPS Geolocation.', 'warning');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (sketch.mode === 'geo' && mapRef.current) {
          mapRef.current.setView([latitude, longitude], 19);
        }
        if (clickTool === 'pinpoint') {
          onUpdateSketch((prev) => ({
            ...prev,
            mode: 'geo',
            pinpoint: { lat: latitude, lon: longitude },
          }));
          onNotify(
            `Titik Pinpoint GPS ditetapkan (${latitude.toFixed(6)}, ${longitude.toFixed(6)}).`,
            'success'
          );
        } else {
          onUpdateSketch((prev) => ({
            ...prev,
            mode: 'geo',
            points: [...prev.points, { x: longitude, y: latitude }],
            subParcels: [],
            rasterDataUrl: '',
          }));
          onNotify(
            `Titik sudut GPS ditambahkan (${latitude.toFixed(6)}, ${longitude.toFixed(6)}).`,
            'success'
          );
        }
      },
      () => {
        onNotify('Gagal membaca GPS. Pastikan izin lokasi aktif di browser.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleInsertSampleCoords = () => {
    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    const mapCenter = mapRef.current?.getCenter();
    const lat = kecTuple ? kecTuple[0] : mapCenter ? mapCenter.lat : loc.center[0];
    const lon = kecTuple ? kecTuple[1] : mapCenter ? mapCenter.lng : loc.center[1];
    const sample = [
      `P1: ${(lat + 0.00012).toFixed(6)}, ${(lon - 0.00018).toFixed(6)}`,
      `P2: ${(lat + 0.00012).toFixed(6)}, ${(lon + 0.00018).toFixed(6)}`,
      `P3: ${(lat - 0.00012).toFixed(6)}, ${(lon + 0.00018).toFixed(6)}`,
      `P4: ${(lat - 0.00012).toFixed(6)}, ${(lon - 0.00018).toFixed(6)}`,
    ].join('\n');
    setCoordInput(sample);
    setCoordCrs('auto');
    onNotify('Contoh 4 koordinat diisikan di pusat peta saat ini. Klik "Plot ke Peta" untuk menerapkan.', 'info');
  };

  const handleParseCoords = () => {
    const res = parseCoordinateTextBlock(coordInput, coordCrs);
    if (!res.points.length) {
      onNotify(
        'Koordinat belum terbaca. Contoh valid: "1.441800, 125.188500", "P1: 1,4418; 125,1885", DMS "1°26\'30\"LU 125°11\'18\"BT", TM-3° 51.2, atau WKT/GeoJSON.',
        'warning'
      );
      return;
    }

    onUpdateSketch((prev) => ({
      ...prev,
      mode: res.isGeo ? 'geo' : 'local',
      points: res.points,
      subParcels: [],
      source: 'manual',
      georefMeta: null,
      rasterDataUrl: '',
    }));

    if (res.isGeo && res.points.length > 0) {
      const targetPts = res.points;
      const focusCoords = () => {
        if (!mapRef.current) return;
        if (targetPts.length === 1) {
          mapRef.current.setView([targetPts[0].y, targetPts[0].x], 19, { animate: true });
        } else {
          const bounds = L.latLngBounds(targetPts.map((p) => [p.y, p.x] as [number, number]));
          mapRef.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 19, animate: true });
        }
      };
      if (mapRef.current && sketch.mode === 'geo') {
        focusCoords();
      } else {
        window.setTimeout(focusCoords, 120);
      }
    }
    const modeLabel = res.detectedNote
      ? `(${res.detectedNote})`
      : res.isGeo
      ? '(WGS84 Geografis)'
      : '(Koordinat Lokal Meter)';
    onNotify(`${res.points.length} titik koordinat berhasil diplot ke peta ${modeLabel}.`, 'success');
  };

  const handleParsePin = () => {
    const pt = parseLatLonLine(pinInput, coordCrs);
    if (!pt) {
      onNotify(
        'Format Pinpoint belum terbaca. Contoh: 1.441712, 125.188645 atau link Google Maps.',
        'warning'
      );
      return;
    }
    onUpdateSketch((prev) => ({
      ...prev,
      mode: 'geo',
      pinpoint: { lat: pt.lat, lon: pt.lon },
    }));
    const existingGeoPts = sketch.mode === 'geo' ? sketch.points : [];
    const focusPin = () => {
      if (!mapRef.current) return;
      if (existingGeoPts.length >= 2) {
        const bounds = L.latLngBounds([
          [pt.lat, pt.lon],
          ...existingGeoPts.map((p) => [p.y, p.x] as [number, number]),
        ]);
        mapRef.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 19, animate: true });
      } else {
        mapRef.current.setView([pt.lat, pt.lon], 19, { animate: true });
      }
    };
    if (mapRef.current && sketch.mode === 'geo') {
      focusPin();
    } else {
      window.setTimeout(focusPin, 120);
    }
    onNotify('Titik Pinpoint (radius 10m) berhasil diperbarui.', 'success');
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const res = parseUploadedCoordText(reader.result, coordCrs);
      if (!res.points.length) {
        onNotify('File tidak berisi koordinat valid (dukung GeoJSON, WKT, CSV, TXT).', 'warning');
        return;
      }
      onUpdateSketch((prev) => ({
        ...prev,
        mode: res.isGeo ? 'geo' : 'local',
        points: res.points,
        subParcels: [],
        source: 'manual',
        georefMeta: null,
        rasterDataUrl: '',
      }));
      if (res.isGeo && mapRef.current) {
        const bounds = L.latLngBounds(res.points.map((p) => [p.y, p.x] as [number, number]));
        mapRef.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 19 });
      }
      onNotify(`${res.points.length} titik berhasil diimpor dari ${file.name}.`, 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePhotoGeotag = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || isProcessingGeotag) return;
    e.target.value = '';
    setIsProcessingGeotag(true);
    onNotify(`Memproses ${files.length} foto geotag (EXIF/OCR)...`, 'info');
    try {
      const found: SketchPoint[] = [];
      let fromExif = 0;
      let fromOcr = 0;
      for (const file of files) {
        const result = await extractCoordsFromPhoto(file);
        if (result.lat !== null && result.lon !== null) {
          found.push({ x: result.lon, y: result.lat });
          if (result.source === 'exif') fromExif += 1;
          else fromOcr += 1;
          const tm3 = wgs84ToTm3(result.lat, result.lon);
          onNotify(
            `${file.name}: ${result.lat.toFixed(6)}, ${result.lon.toFixed(6)} (${result.source === 'exif' ? 'EXIF' : 'OCR'}) | TM3 ${tm3.zone.id}: X ${tm3.x.toFixed(2)}, Y ${tm3.y.toFixed(2)}.`,
            'success'
          );
        } else {
          if (result.rawText.trim()) {
            try {
              await navigator.clipboard.writeText(result.rawText.trim());
            } catch {
              // ignore clipboard errors
            }
          }
          onNotify(
            `${file.name}: koordinat tidak terdeteksi otomatis; teks OCR disalin ke clipboard.`,
            'warning'
          );
        }
      }
      if (found.length > 0) {
        onUpdateSketch((prev) => ({
          ...prev,
          mode: 'geo',
          points: [...prev.points, ...found],
          subParcels: [],
          rasterDataUrl: '',
        }));
        onNotify(
          `${found.length} patok ditambahkan dari foto geotagging (EXIF: ${fromExif}, OCR: ${fromOcr}).`,
          'success'
        );
      }
    } finally {
      setIsProcessingGeotag(false);
    }
  };

  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || isProcessingGeotag) return;
    e.target.value = '';
    setIsProcessingGeotag(true);
    onNotify('Memproses foto kamera (EXIF/OCR/GPS)...', 'info');
    try {
      const found: SketchPoint[] = [];
      for (const file of files) {
        const photoRes = await extractCoordsFromPhoto(file);
        let lat = photoRes.lat;
        let lon = photoRes.lon;
        let sourceLabel = lat !== null ? (photoRes.source === 'exif' ? 'EXIF' : 'OCR') : '';
        if (lat === null || lon === null) {
          // Fallback to device GPS for camera captures without embedded coordinates.
          try {
            const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 8000,
              })
            );
            lat = pos.coords.latitude;
            lon = pos.coords.longitude;
            sourceLabel = 'GPS perangkat';
          } catch {
            // keep null result
          }
        }
        if (lat !== null && lon !== null) {
          found.push({ x: lon, y: lat });
          const tm3 = wgs84ToTm3(lat, lon);
          onNotify(
            `${file.name}: ${lat.toFixed(6)}, ${lon.toFixed(6)} (${sourceLabel}) | TM3 ${tm3.zone.id}: X ${tm3.x.toFixed(2)}, Y ${tm3.y.toFixed(2)}.`,
            'success'
          );
        } else {
          if (photoRes.rawText.trim()) {
            try {
              await navigator.clipboard.writeText(photoRes.rawText.trim());
            } catch {
              // ignore clipboard errors
            }
          }
          onNotify(
            `${file.name}: koordinat tidak terdeteksi otomatis; teks OCR disalin ke clipboard.`,
            'warning'
          );
        }
      }
      if (found.length > 0) {
        onUpdateSketch((prev) => ({
          ...prev,
          mode: 'geo',
          points: [...prev.points, ...found],
          subParcels: [],
          rasterDataUrl: '',
        }));
        onNotify(`${found.length} patok ditambahkan dari foto kamera.`, 'success');
      }
    } finally {
      setIsProcessingGeotag(false);
    }
  };

  // --- Overlay Layer (GeoJSON / KML / SHP) Handlers ---
  const kmlToGeoJson = (text: string): any => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('Format XML KML tidak valid.');
    }
    const features: any[] = [];
    const parseCoords = (str: string) =>
      str
        .trim()
        .split(/\s+/)
        .map((tok) => tok.split(',').map((v) => parseFloat(v)))
        .filter((c) => c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]))
        .map((c) => [c[0], c[1]]);

    const placemarks = Array.from(doc.getElementsByTagName('Placemark'));
    placemarks.forEach((pm) => {
      const name = pm.getElementsByTagName('name')[0]?.textContent || 'Overlay';
      // Polygon
      const poly = pm.getElementsByTagName('Polygon')[0];
      if (poly) {
        const rings = Array.from(poly.getElementsByTagName('coordinates')).map((c) =>
          parseCoords(c.textContent || '')
        );
        if (rings.length && rings[0].length >= 3) {
          features.push({
            type: 'Feature',
            properties: { name },
            geometry: { type: 'Polygon', coordinates: [rings[0]] },
          });
        }
        return;
      }
      // LineString
      const line = pm.getElementsByTagName('LineString')[0];
      if (line) {
        const coordsEl = line.getElementsByTagName('coordinates')[0];
        const coords = parseCoords(coordsEl?.textContent || '');
        if (coords.length >= 2) {
          features.push({
            type: 'Feature',
            properties: { name },
            geometry: { type: 'LineString', coordinates: coords },
          });
        }
        return;
      }
      // Point
      const pt = pm.getElementsByTagName('Point')[0];
      if (pt) {
        const coordsEl = pt.getElementsByTagName('coordinates')[0];
        const coords = parseCoords(coordsEl?.textContent || '');
        if (coords.length >= 1) {
          features.push({
            type: 'Feature',
            properties: { name },
            geometry: { type: 'Point', coordinates: coords[0] },
          });
        }
        return;
      }
    });
    return { type: 'FeatureCollection', features };
  };

  const handleOverlayFile = async (file: File) => {
    const name = file.name;
    const lower = name.toLowerCase();
    try {
      let geojson: any = null;
      if (lower.endsWith('.kml')) {
        const text = await file.text();
        geojson = kmlToGeoJson(text);
      } else if (lower.endsWith('.shp') || lower.endsWith('.zip')) {
        const buf = await file.arrayBuffer();
        const shpMod = await import('shpjs');
        const shpFn = (shpMod as any).default ?? shpMod;
        geojson = await shpFn(buf);
      } else {
        const text = await file.text();
        geojson = JSON.parse(text);
      }
      if (!geojson) throw new Error('parse failed');
      if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
        // ok
      } else if (geojson.type === 'Feature') {
        geojson = { type: 'FeatureCollection', features: [geojson] };
      } else if (Array.isArray(geojson)) {
        geojson = { type: 'FeatureCollection', features: geojson };
      } else if (geojson.features) {
        // already
      } else {
        throw new Error('format tidak dikenal');
      }
      if (!geojson.features || geojson.features.length === 0) {
        onNotify('File overlay tidak berisi fitur geometri.', 'warning');
        return;
      }
      const group = overlayLayerRef.current;
      if (!group || !mapRef.current) {
        onNotify('Peta belum siap.', 'warning');
        return;
      }
      const layer = L.geoJSON(geojson, {
        style: { color: '#7c3aed', weight: 2, fillOpacity: 0.15 },
        pointToLayer: (_feature, latlng) =>
          L.circleMarker(latlng, { radius: 5, color: '#7c3aed', fillColor: '#a78bfa', fillOpacity: 0.9 }),
        onEachFeature: (feature, l) => {
          const n = feature?.properties?.name || feature?.properties?.NAME || '';
          if (n) {
            const el = document.createElement('div');
            el.style.fontSize = '12px';
            el.style.fontWeight = '600';
            el.textContent = String(n);
            l.bindPopup(el);
          }
        },
      }).addTo(group);
      setOverlayNames((prev) => [...prev, name]);
      try {
        const bounds = layer.getBounds();
        if (bounds.isValid()) mapRef.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 19 });
      } catch {
        /* ignore */
      }
      onNotify(`Overlay "${name}" dimuat (${geojson.features.length} fitur).`, 'success');
    } catch (err) {
      onNotify(`Gagal memuat overlay: ${err instanceof Error ? err.message : String(err)}`, 'danger');
    }
  };

  // --- Georef & Image Trace Handlers ---
  const defaultGeorefAnchor = useMemo(() => {
    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    if (sketch.mode === 'geo' && stats.centroid) {
      return { lat: stats.centroid.lat, lon: stats.centroid.lon };
    }
    if (kecTuple) {
      return { lat: kecTuple[0], lon: kecTuple[1] };
    }
    return { lat: loc.center[0], lon: loc.center[1] };
  }, [isBitungSelected, state.form.kec, sketch.mode, stats.centroid, loc.center]);

  const handleToggleGeorefPickAnchor = () => {
    if (clickTool === 'georef_anchor') {
      setClickTool('vertex');
      return;
    }
    if (sketch.mode !== 'geo') {
      onUpdateSketch((prev) => ({ ...prev, mode: 'geo' }));
    }
    setClickTool('georef_anchor');
    onNotify('Klik titik lokasi lahan di peta satelit untuk meletakkan hasil jiplakan.', 'info');
  };

  const handleFocusGeorefOverlay = (
    pts: ProjectedGeorefPoint[],
    anchor: { lat: number; lon: number }
  ) => {
    if (sketch.mode !== 'geo') {
      onUpdateSketch((prev) => ({ ...prev, mode: 'geo' }));
    }
    window.setTimeout(() => {
      if (!mapRef.current) return;
      if (pts.length >= 2) {
        const bounds = L.latLngBounds(pts.map((p) => [p.lat, p.lon] as [number, number]));
        mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 19 });
      } else {
        mapRef.current.setView([anchor.lat, anchor.lon], 18);
      }
    }, 60);
  };

  const handleApplyGeorefToTab4 = (payload: {
    points: ProjectedGeorefPoint[];
    areaM2: number;
    syncAreaToForm: boolean;
    meta: GeorefMetadata;
  }) => {
    const mappedPts: SketchPoint[] = payload.points.map((p) => ({ x: p.lon, y: p.lat }));
    onUpdateSketch((prev) => ({
      ...prev,
      mode: 'geo',
      points: mappedPts,
      subParcels: [],
      edgeBoundaries: {},
      source: 'georef_trace',
      georefMeta: payload.meta,
      rasterDataUrl: '',
    }));
    if (payload.syncAreaToForm && onSyncFormArea) {
      onSyncFormArea(payload.areaM2);
    }
    window.setTimeout(() => {
      if (mapRef.current && mappedPts.length >= 2) {
        const bounds = L.latLngBounds(mappedPts.map((p) => [p.y, p.x] as [number, number]));
        mapRef.current.fitBounds(bounds, { padding: [45, 45], maxZoom: 19 });
      }
    }, 80);
    onNotify(
      `Geometri Sketsa Indikatif (${mappedPts.length} titik, ~${payload.areaM2.toFixed(
        1
      )} m²) berhasil diterapkan ke Peta & Sketsa Tab 4.`,
      'success'
    );
  };

  // --- ArcGIS Pro Divide Execution Handlers ---
  const handleRunEqualDivide = () => {
    const res = divideParcelEqualParts(
      sketch,
      safeRefEdgeIdx,
      equalPartsCount,
      divideOrientation,
      divideStartSide
    );
    if (!res.ok) {
      onNotify(res.error || 'Gagal membagi bidang.', 'warning');
      return;
    }
    onUpdateSketch((prev) => ({
      ...prev,
      subParcels: res.subParcels,
      rasterDataUrl: '',
    }));
    onNotify(
      `Bidang berhasil dibagi rata menjadi ${res.subParcels.length} kavling (~${res.subParcels[0].area.toFixed(
        1
      )} m²/kavling).`,
      'success'
    );
  };

  const handleRunAreaDivide = () => {
    const targets = targetAreasText
      .split(/[,;\n\s]+/)
      .map((s) => parseFloat(s.replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n > 0);

    const res = divideParcelByTargetAreas(
      sketch,
      safeRefEdgeIdx,
      targets,
      divideOrientation,
      divideStartSide,
      includeRemainder
    );
    if (!res.ok) {
      onNotify(res.error || 'Gagal memecah bidang sesuai luas.', 'warning');
      return;
    }
    onUpdateSketch((prev) => ({
      ...prev,
      subParcels: res.subParcels,
      rasterDataUrl: '',
    }));
    onNotify(
      `Bidang berhasil dipecah sesuai target luas menjadi ${res.subParcels.length} bagian.`,
      'success'
    );
  };

  const handleRunManualCut = () => {
    const res = divideParcelByManualLine(sketch, manualCutPts, true);
    if (!res.ok) {
      onNotify(res.error || 'Garis potong belum membelah poligon.', 'warning');
      return;
    }
    onUpdateSketch((prev) => ({
      ...prev,
      subParcels: res.subParcels,
      rasterDataUrl: '',
    }));
    setManualCutPts([]);
    onNotify(
      `Bidang berhasil dipotong manual menjadi ${res.subParcels.length} bagian. Anda bisa menarik garis potong lagi untuk membagi lanjutan.`,
      'success'
    );
  };

  const handleUseSubParcelAsActive = (sp: DividedSubParcel) => {
    onUpdateSketch((prev) => ({
      ...prev,
      points: sp.points,
      subParcels: [],
      edgeBoundaries: {},
      rasterDataUrl: '',
    }));
    setManualCutPts([]);
    onNotify(
      `${sp.label} (${sp.area.toFixed(1)} m²) dijadikan bidang aktif di peta.`,
      'success'
    );
  };

  const handleExportSubParcelsGeoJson = () => {
    if (subParcels.length < 2) return;
    const json = buildSubParcelsGeoJson(subParcels, {
      nama: state.form.nama,
      kel: state.form.kel,
      kec: state.form.kec,
      noHak: state.form.noHak,
      serviceId: state.activeServiceId,
    });
    triggerDownload(
      new Blob([json], { type: 'application/geo+json' }),
      `HasilBagi_${subParcels.length}Kavling_${state.activeServiceId}.geojson`
    );
    onNotify(`GeoJSON ${subParcels.length} kavling hasil bagi berhasil diunduh.`, 'success');
  };

  const handleCopySubParcelsSummary = async () => {
    if (subParcels.length < 2) return;
    const total = subParcels.reduce((s, p) => s + p.area, 0) || 1;
    const lines = [
      `RINGKASAN PEMBAGIAN BIDANG (${subParcels.length} KAVLING) — TOTAL ${total.toFixed(1)} m²`,
      ...subParcels.map(
        (sp, idx) =>
          `${idx + 1}. ${sp.label}: ${sp.area.toFixed(2)} m² (${((sp.area / total) * 100).toFixed(
            1
          )}%) | Keliling: ${sp.perim.toFixed(1)} m`
      ),
    ];
    const ok = await copyTextReliable(lines.join('\n'));
    onNotify(
      ok ? 'Ringkasan kavling hasil bagi disalin.' : 'Gagal menyalin ringkasan.',
      ok ? 'success' : 'warning'
    );
  };

  const handleExportGeoJson = () => {
    if (sketch.points.length < 2) {
      onNotify('Tambahkan minimal 2 titik pada peta sebelum ekspor GeoJSON.', 'warning');
      return;
    }
    const json = buildGeoJson(sketch, {
      nama: state.form.nama,
      kel: state.form.kel,
      kec: state.form.kec,
      noHak: state.form.noHak,
      serviceId: state.activeServiceId,
    });
    triggerDownload(
      new Blob([json], { type: 'application/geo+json' }),
      `Bidang_${state.activeServiceId}_${(state.form.kel || loc.shortCity.replace(/\.+/g, '') || 'Indonesia').replace(/\W+/g, '_')}.geojson`
    );
    onNotify('File GeoJSON bidang berhasil diunduh.', 'success');
  };

  const handleCopyMapsLink = async () => {
    const kecTuple = isBitungSelected && state.form.kec ? BITUNG_KEC_CENTERS[state.form.kec] : null;
    const target =
      (sketch.mode === 'geo' && stats.centroid) ||
      sketch.pinpoint ||
      (kecTuple ? { lat: kecTuple[0], lon: kecTuple[1] } : null);
    if (!target) {
      onNotify('Belum ada koordinat geografis di peta.', 'warning');
      return;
    }
    const url = `https://maps.google.com/?q=${target.lat.toFixed(6)},${target.lon.toFixed(6)}`;
    const ok = await copyTextReliable(url);
    onNotify(
      ok ? 'Tautan Google Maps berhasil disalin.' : 'Gagal menyalin tautan.',
      ok ? 'success' : 'warning'
    );
  };

  const handleCopyCoordTable = async () => {
    if (!sketch.points.length) {
      onNotify('Belum ada titik koordinat untuk disalin.', 'warning');
      return;
    }
    const ok = await copyTextReliable(buildCoordTableTsv(sketch));
    onNotify(
      ok ? 'Tabel koordinat (TSV siap tempel ke Excel) disalin.' : 'Gagal menyalin tabel.',
      ok ? 'success' : 'warning'
    );
  };

  const handlePullBoundariesFromForm = () => {
    if (sketch.points.length < 3) {
      onNotify('Gambar minimal 3 titik poligon terlebih dahulu.', 'warning');
      return;
    }
    const f = state.form;
    const nextEdges: Record<number, string> = { ...sketch.edgeBoundaries };
    sketch.points.forEach((_, i) => {
      const dir = getEdgeCardinalDirection(sketch, i).code;
      if (dir === 'U' || dir === 'BL' || dir === 'TL') {
        if (f.batasU) nextEdges[i] = f.batasU;
      } else if (dir === 'T') {
        if (f.batasT) nextEdges[i] = f.batasT;
      } else if (dir === 'S' || dir === 'TG' || dir === 'BD') {
        if (f.batasS) nextEdges[i] = f.batasS;
      } else if (dir === 'B') {
        if (f.batasB) nextEdges[i] = f.batasB;
      }
    });
    onUpdateSketch((prev) => ({ ...prev, edgeBoundaries: nextEdges, rasterDataUrl: '' }));
    onNotify('Nama tetangga batas dari Formulir diterapkan ke sisi poligon.', 'success');
  };

  const deriveFormBoundariesFromEdges = () => {
    const out: Partial<{ batasU: string; batasT: string; batasS: string; batasB: string }> = {};
    if (sketch.points.length < 3) return out;
    sketch.points.forEach((_, i) => {
      const txt = getEdgeBoundaryText(sketch, i);
      if (!txt) return;
      const code = getEdgeCardinalDirection(sketch, i).code;
      if ((code === 'U' || code === 'TL' || code === 'BL') && !out.batasU) out.batasU = txt;
      else if (code === 'T' && !out.batasT) out.batasT = txt;
      else if ((code === 'S' || code === 'TG' || code === 'BD') && !out.batasS) out.batasS = txt;
      else if (code === 'B' && !out.batasB) out.batasB = txt;
    });
    return out;
  };

  const handleApplyToForm = async () => {
    if (sketch.points.length < 3) {
      onNotify('Tambahkan minimal 3 titik untuk membentuk poligon bidang.', 'warning');
      return;
    }
    setIsApplying(true);
    let raster = '';
    const isGoogleBm = sketch.basemap === 'google_hybrid' || sketch.basemap === 'google_streets';
    // Untuk Esri/OSM, buat snapshot PNG (siap Word/PDF); untuk Google Maps,
    // pratinjau dokumen merender tile komposit langsung tanpa hambatan CORS.
    if (sketch.mode === 'geo' && opts.includeBasemap && !isGoogleBm) {
      raster = await generateBasemapSnapshotPng(sketch);
    }
    const boundaries = deriveFormBoundariesFromEdges();
    onApplyToFormAndPreview({
      areaM2: stats.area,
      boundaries,
      rasterDataUrl: raster,
    });
    setIsApplying(false);
  };

  // Offline SVG Canvas math & interaction
  const SVG_W = 680;
  const SVG_H = 380;
  const SVG_PAD = 42;
  const svgProj = useMemo(
    () => mapSketchToViewport(sketch, stats.mpts, SVG_W, SVG_H, SVG_PAD),
    [sketch, stats.mpts]
  );
  const svgPoints = useMemo(
    () => stats.mpts.map((p) => svgProj.toSvg(p.mx, p.my)),
    [stats.mpts, svgProj]
  );

  const getSvgCoords = (e: React.PointerEvent<SVGSVGElement>): [number, number] | null => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((e.clientY - rect.top) / rect.height) * SVG_H;
    return svgProj.fromSvg(sx, sy);
  };

  const handleSvgClick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx !== null) return;
    if ((e.target as HTMLElement).dataset?.vertex) return;
    const coords = getSvgCoords(e);
    if (!coords) return;
    const [mx, my] = coords;
    const snappedX = Math.round(mx * 2) / 2;
    const snappedY = Math.round(my * 2) / 2;
    if (clickTool === 'manual_cut') {
      setManualCutPts((prev) => [...prev, { x: snappedX, y: snappedY }]);
    } else {
      onUpdateSketch((prev) => ({
        ...prev,
        points: [...prev.points, { x: snappedX, y: snappedY }],
        subParcels: [],
        rasterDataUrl: '',
      }));
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null) return;
    const coords = getSvgCoords(e);
    if (!coords) return;
    const [mx, my] = coords;
    const snappedX = Math.round(mx * 2) / 2;
    const snappedY = Math.round(my * 2) / 2;
    onUpdateSketch((prev) => {
      const next = [...prev.points];
      next[dragIdx] = { x: snappedX, y: snappedY };
      return { ...prev, points: next, subParcels: [], rasterDataUrl: '' };
    });
  };

  const toggleOpt = (key: keyof SketchOptions) => {
    onUpdateSketch((prev) => ({
      ...prev,
      opts: { ...getSketchOpts(prev), [key]: !getSketchOpts(prev)[key] },
      rasterDataUrl: '',
    }));
  };

  const updateOptsPatch = (patch: Partial<SketchOptions>) => {
    onUpdateSketch((prev) => ({
      ...prev,
      opts: { ...getSketchOpts(prev), ...patch },
      rasterDataUrl: '',
    }));
  };

  const hasAnyLabelVisible =
    opts.showSideLengths || opts.showEdgeBoundaries || opts.showVertexLabels !== false;

  const toggleAllMapLabels = () => {
    const next = !hasAnyLabelVisible;
    updateOptsPatch({
      showSideLengths: next,
      showEdgeBoundaries: next,
      showVertexLabels: next,
    });
  };

  const areaDisplay = formatAreaCompact(stats.area);

  const effectiveArea = stats.area > 0 ? stats.area : formLuasM2;

  const parsedTargetSum = useMemo(() => {
    return targetAreasText
      .split(/[,;\n\s]+/)
      .map((s) => parseFloat(s.replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n > 0)
      .reduce((a, b) => a + b, 0);
  }, [targetAreasText]);

  return (
    <div className="flex flex-col bg-[#f4f5f7] pb-20 lg:h-[calc(100vh-112px)] lg:overflow-hidden lg:pb-0 hc-surface">
      {/* Compact Single-Row Top Action Bar */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 hc-surface">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isApplying || sketch.points.length < 3}
              onClick={handleApplyToForm}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--action-primary-hover)] disabled:opacity-50 hc-active"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isApplying ? 'Menyimpan Sketsa...' : 'Terapkan ke Formulir & Sketsa'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSketch((prev) => ({
                  ...prev,
                  points: prev.points.slice(0, -1),
                  subParcels: [],
                  rasterDataUrl: '',
                }))
              }
              disabled={sketch.points.length === 0}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 hc-card"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setManualCutPts([]);
                onUpdateSketch((prev) => ({
                  ...prev,
                  points: [],
                  pinpoint: null,
                  edgeBoundaries: {},
                  subParcels: [],
                  source: 'manual',
                  georefMeta: null,
                  rasterDataUrl: '',
                }));
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-red-700 hover:bg-red-50 hc-card"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Bersihkan</span>
            </button>

            <button
              type="button"
              onClick={handleLocateGps}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#b5851d]" />
              <span>GPS</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSideOpen(true);
                setSideTab('jiplak');
                setGeorefExpandSeq((s) => s + 1);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-violet-300 bg-violet-50 px-2.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 hc-card"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Jiplak Gambar/Kamera</span>
            </button>

            {onOpen3D && (
              <button
                type="button"
                onClick={onOpen3D}
                title="Render hasil ploting bidang ini menjadi tampilan 3D interaktif"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-400 bg-amber-50 px-2.5 text-xs font-bold text-amber-950 hover:bg-amber-100 hc-card"
              >
                <Box className="h-3.5 w-3.5 text-[#9a6f14]" aria-hidden="true" />
                <span>Lihat 3D</span>
              </button>
            )}

            {/* Status Badges kept close to primary actions on wide screens */}
            <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-2">
              {sketch.source === 'georef_trace' && sketch.points.length >= 3 && (
                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 hc-alert">
                  Sketsa Indikatif
                </span>
              )}
              <span className="font-mono-num rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hc-card">
                {sketch.points.length} titik • ~{areaDisplay}
                {subParcels.length >= 2 ? ` • ${subParcels.length} kavling` : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyMapsLink}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hc-card"
              title="Salin tautan lokasi Google Maps"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Link Maps</span>
            </button>
            <button
              type="button"
              onClick={handleExportGeoJson}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hc-card"
              title="Unduh poligon dalam format GeoJSON"
            >
              <Download className="h-3.5 w-3.5" />
              <span>GeoJSON</span>
            </button>
            <button
              type="button"
              onClick={() => setSideOpen((v) => !v)}
              aria-pressed={sideOpen}
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold ${
                sideOpen
                  ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-card'
              }`}
              title="Tampilkan atau sembunyikan panel kontrol kanan"
            >
              {sideOpen ? (
                <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Panel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Zero-Dual-Scroll Split GIS Workbench */}
      <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row">
        {/* Left: Full-Height Interactive Map / Offline SVG Canvas */}
        <div className="flex min-w-0 flex-col bg-white lg:h-full lg:min-h-0 lg:flex-1 hc-card">
                  {/* Map Mode, Basemap & 3-Way Click Tool Toolbar */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 hc-surface">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex h-8 overflow-hidden rounded border border-slate-300 bg-white hc-card">
                    {(['geo', 'local'] as SketchMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setManualCutPts([]);
                          onUpdateSketch((prev) => ({
                            ...prev,
                            mode: m,
                            points: [],
                            subParcels: [],
                            rasterDataUrl: '',
                          }));
                        }}
                        className={`px-2.5 text-xs font-semibold ${
                          sketch.mode === m
                            ? 'bg-[#183a63] text-white hc-active'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {m === 'geo' ? 'Peta Satelit' : 'Kanvas Offline (m)'}
                      </button>
                    ))}
                  </div>

                  {/* 3-Way Click Mode Selector */}
                  <div
                    className="inline-flex h-8 overflow-hidden rounded border border-slate-300 bg-white hc-card"
                    role="group"
                    aria-label="Mode Klik Peta"
                  >
                    <button
                      type="button"
                      onClick={() => setClickTool('vertex')}
                      className={`px-2.5 text-xs font-semibold ${
                        clickTool === 'vertex'
                          ? 'bg-slate-900 text-white hc-active'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      + Patok
                    </button>
                    {sketch.mode === 'geo' && (
                      <button
                        type="button"
                        onClick={() => setClickTool('pinpoint')}
                        className={`px-2.5 text-xs font-semibold ${
                          clickTool === 'pinpoint'
                            ? 'bg-red-700 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Pinpoint
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setClickTool('manual_cut');
                        setDivideMode('manual');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 text-xs font-semibold ${
                        clickTool === 'manual_cut'
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Scissors className="h-3 w-3" />
                      <span>Garis Bagi</span>
                    </button>
                  </div>

                  {sketch.mode === 'geo' && (
                    <div className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      <select
                        value={sketch.basemap}
                        onChange={(e) =>
                          onUpdateSketch((prev) => ({
                            ...prev,
                            basemap: e.target.value as BasemapKey,
                            rasterDataUrl: '',
                          }))
                        }
                        className="h-8 min-w-0 max-w-full rounded border border-slate-300 bg-white px-2 text-xs font-medium"
                      >
                        {Object.entries(BASEMAP_TILES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {sketch.mode === 'local' && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <span>Grid (m):</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={sketch.scaleM}
                        onChange={(e) =>
                          onUpdateSketch((prev) => ({
                            ...prev,
                            scaleM: Math.max(1, Number(e.target.value) || 5),
                          }))
                        }
                        className="font-mono-num h-8 w-16 rounded border border-slate-300 bg-white px-2 text-xs"
                      />
                    </label>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {sketch.mode === 'geo' && (
                    <form
                      ref={mapSearchFormRef}
                      onSubmit={(e) => void handleSearchAddressOnMap(e)}
                      className="relative flex items-center"
                    >
                      <input
                        id="map-address-search"
                        name="mapAddressSearch"
                        type="text"
                        value={mapSearchQuery}
                        onChange={(e) => {
                          setMapSearchQuery(e.target.value);
                          if (!e.target.value.trim()) setMapSearchHits([]);
                        }}
                        placeholder="Cari desa / jalan / alamat..."
                        aria-label="Cari alamat atau desa di peta"
                        className="h-8 w-44 rounded-l border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#183a63] sm:w-52"
                      />
                      <button
                        type="submit"
                        disabled={mapSearchLoading}
                        title="Cari lokasi di peta"
                        aria-label="Cari lokasi di peta"
                        className="inline-flex h-8 items-center justify-center rounded-r border border-l-0 border-slate-300 bg-[#183a63] px-2 text-white hover:bg-[#122c4d] disabled:opacity-60 hc-active"
                      >
                        {mapSearchLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {mapSearchHits.length > 0 && (
                        <div className="absolute top-[calc(100%+4px)] left-0 z-[600] w-72 max-w-[80vw] rounded-md border border-slate-300 bg-white p-1 shadow-xl hc-card">
                          {mapSearchHits.map((hit, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                mapRef.current?.setView([hit.lat, hit.lon], 17);
                                setMapSearchHits([]);
                                onNotify(`Peta diarahkan ke ${hit.displayName}`, 'info');
                              }}
                              className="flex w-full items-start gap-1.5 rounded px-2 py-1.5 text-left text-[11px] text-slate-700 hover:bg-slate-100 hc-card"
                            >
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#183a63]" aria-hidden="true" />
                              <span className="line-clamp-2">{hit.displayName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </form>
                  )}
                  <button
                    type="button"
                    onClick={toggleAllMapLabels}
                    className={`inline-flex h-8 items-center gap-1 rounded border px-2.5 text-xs font-semibold transition-colors ${
                      hasAnyLabelVisible
                        ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                        : 'border-amber-300 bg-amber-50 text-amber-900 hc-card'
                    }`}
                    title={
                      hasAnyLabelVisible
                        ? 'Sembunyikan semua label peta agar garis & patok bersih'
                        : 'Tampilkan kembali semua label peta'
                    }
                  >
                    {hasAnyLabelVisible ? (
                      <Eye className="h-3.5 w-3.5 text-[#183a63]" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-amber-700" />
                    )}
                    <span>{hasAnyLabelVisible ? 'Label Peta' : 'Label Sembunyi'}</span>
                  </button>
                  {sketch.mode === 'geo' && (
                    <button
                      type="button"
                      onClick={handleFocusKecamatan}
                      className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Fokus Kec.</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Map Viewport */}
              {sketch.mode === 'geo' ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!isDraggingBhumi) setIsDraggingBhumi(true);
                  }}
                  onDragLeave={() => setIsDraggingBhumi(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingBhumi(false);
                    const file = e.dataTransfer.files?.[0];
                    if (!file) return;
                    const name = file.name.toLowerCase();
                    if (name.endsWith('.geojson') || name.endsWith('.json') || name.endsWith('.kml') || name.endsWith('.shp') || name.endsWith('.zip')) {
                      void handleOverlayFile(file);
                    } else {
                      bhumiRef.current?.loadFile(file, 'drop');
                    }
                  }}
                  className="relative z-0 isolate h-[56vh] min-h-[360px] max-h-[560px] w-full shrink-0 overflow-hidden bg-slate-200 lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1"
                >
                  <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" />
                  {isDraggingBhumi && (
                    <div className="pointer-events-none absolute inset-3 z-[500] flex items-center justify-center rounded-lg border-2 border-dashed border-[#183a63] bg-white/85 px-4 text-center text-sm font-bold text-[#183a63]">
                      Lepas screenshot Bhumi di sini untuk memuat &amp; menyimpan ke cache peta
                    </div>
                  )}
                  {/* Floating On-Map Bhumi Overlay Toggle & Opacity Pill */}
                  {bhumiRender && (
                    <div className="absolute top-3 right-3 left-14 z-[400] flex flex-wrap items-center gap-2 rounded-md border border-slate-300 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur hc-card">
                      <button
                        type="button"
                        onClick={() => bhumiRef.current?.toggleVisible()}
                        aria-pressed={bhumiRender.visible}
                        className={`inline-flex min-h-[32px] items-center gap-1 rounded border px-2 font-bold ${
                          bhumiRender.visible
                            ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                            : 'border-slate-300 bg-white text-slate-800 hc-card'
                        }`}
                        title="Tampilkan atau sembunyikan overlay Bhumi di peta"
                      >
                        {bhumiRender.visible ? (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Bhumi {bhumiRender.visible ? 'ON' : 'OFF'}</span>
                      </button>
                      <label className="inline-flex min-w-[120px] flex-1 items-center gap-2 text-[11px] font-semibold text-slate-700 sm:max-w-[180px]">
                        <span className="font-mono-num w-8 shrink-0 text-right">
                          {Math.round(bhumiRender.opacity * 100)}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          aria-label="Transparansi overlay Bhumi"
                          value={bhumiRender.opacity}
                          onChange={(e) =>
                            bhumiRef.current?.setOpacity(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#183a63]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => bhumiRef.current?.openPinPicker()}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[#183a63] bg-white px-2 text-[11px] font-bold text-[#183a63] hover:bg-slate-50 hc-card"
                        title="Klik ujung pin biru Bhumi di gambar agar presisi ke Pinpoint"
                      >
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Klik Pin</span>
                      </button>
                      {bhumiRender.isLive && (
                        <button
                          type="button"
                          onClick={() => bhumiRef.current?.grabFrameNow()}
                          className="min-h-[32px] rounded bg-emerald-700 px-2 text-[11px] font-bold text-white hover:bg-emerald-800 hc-active"
                        >
                          Ambil Frame
                        </button>
                      )}
                      <span className="hidden font-mono-num text-[11px] text-slate-500 sm:inline hc-muted">
                        {bhumiRender.capturedAt}
                      </span>
                    </div>
                  )}
                  {clickTool === 'bhumi_scale_map' && (
                    <div className="pointer-events-none absolute top-16 left-1/2 z-[400] -translate-x-1/2 rounded-md border border-violet-300 bg-violet-700/95 px-3 py-1.5 text-xs font-semibold text-white shadow">
                      Skala 2 Titik: Klik sudut/bangunan yang SAMA pada peta satelit
                    </div>
                  )}
                  {clickTool === 'manual_cut' && (
                    <div className="pointer-events-none absolute top-3 left-1/2 z-[400] -translate-x-1/2 rounded-md border border-rose-300 bg-rose-600/95 px-3 py-1.5 text-xs font-semibold text-white shadow">
                      Mode Gambar Garis Bagi Aktif: Klik 2 titik melintasi bidang lalu klik &ldquo;Potong Bidang&rdquo;
                    </div>
                  )}
                  {clickTool === 'georef_anchor' && (
                    <div className="pointer-events-none absolute top-3 left-1/2 z-[400] -translate-x-1/2 rounded-md border border-violet-300 bg-violet-700/95 px-3 py-1.5 text-xs font-semibold text-white shadow">
                      Mode Letakkan Hasil Jiplakan: Klik titik lokasi lahan di peta satelit
                    </div>
                  )}
                  {clickTool === 'bearing_anchor' && (
                    <div className="pointer-events-none absolute top-3 left-1/2 z-[400] -translate-x-1/2 rounded-md border border-sky-300 bg-sky-700/95 px-3 py-1.5 text-xs font-semibold text-white shadow">
                      Mode Pusat Surat Ukur: Klik lokasi lahan di peta untuk memindahkan poligon rekonstruksi
                    </div>
                  )}
                  {georefOverlay?.active && (
                    <div className="absolute right-3 bottom-3 left-3 z-[400] flex flex-wrap items-center justify-between gap-2 rounded-md border border-violet-300 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur hc-card">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-violet-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Preview Geser
                        </span>
                        <span className="font-mono-num font-bold text-slate-800">
                          ~{georefOverlay.areaM2.toFixed(1)} m² · Rotasi{' '}
                          {georefOverlay.rotationDeg > 0
                            ? `+${georefOverlay.rotationDeg}°`
                            : `${georefOverlay.rotationDeg}°`}
                        </span>
                        <span className="hidden text-[11px] text-slate-500 sm:inline">
                          (Seret pin ungu lalu klik Terapkan)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setGeorefHidePreviewSeq((s) => s + 1)}
                          className="h-7 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                        >
                          Sembunyikan
                        </button>
                        <button
                          type="button"
                          onClick={() => setGeorefApplySeq((s) => s + 1)}
                          className="inline-flex h-7 items-center gap-1 rounded bg-[#183a63] px-3 text-[11px] font-semibold text-white hover:bg-[#122c4d] hc-active"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Terapkan Posisi Ini</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {georefOverlay && !georefOverlay.active && georefOverlay.points.length >= 3 && (
                    <div className="absolute right-3 bottom-3 z-[400]">
                      <button
                        type="button"
                        onClick={() => setGeorefShowPreviewSeq((s) => s + 1)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-violet-300 bg-white/95 px-3 text-xs font-semibold text-violet-900 shadow-md backdrop-blur hover:bg-violet-50 hc-card"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>Geser / Putar Hasil Jiplakan Lagi</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative flex h-[56vh] min-h-[360px] max-h-[560px] w-full shrink-0 items-center justify-center bg-slate-50 p-3 lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1">
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    onPointerDown={handleSvgClick}
                    onPointerMove={handleSvgPointerMove}
                    onPointerUp={() => setDragIdx(null)}
                    onPointerLeave={() => setDragIdx(null)}
                    className="h-full w-full cursor-crosshair rounded border border-slate-300 bg-white touch-none"
                  >
                    {/* Grid lines */}
                    {Array.from({ length: 19 }).map((_, idx) => {
                      const x = (SVG_W / 20) * (idx + 1);
                      return (
                        <line
                          key={`gx-${idx}`}
                          x1={x}
                          y1={0}
                          x2={x}
                          y2={SVG_H}
                          stroke="#e2e8f0"
                          strokeWidth="1"
                        />
                      );
                    })}
                    {Array.from({ length: 11 }).map((_, idx) => {
                      const y = (SVG_H / 12) * (idx + 1);
                      return (
                        <line
                          key={`gy-${idx}`}
                          x1={0}
                          y1={y}
                          x2={SVG_W}
                          y2={y}
                          stroke="#e2e8f0"
                          strokeWidth="1"
                        />
                      );
                    })}

                    {/* Divided Sub-Parcels on Offline SVG */}
                    {subParcels.map((sp) => {
                      const spSvg = sp.points.map((p) => svgProj.toSvg(p.x, p.y));
                      const cx = spSvg.reduce((s, p) => s + p[0], 0) / (spSvg.length || 1);
                      const cy = spSvg.reduce((s, p) => s + p[1], 0) / (spSvg.length || 1);
                      return (
                        <g key={sp.id}>
                          <polygon
                            points={spSvg.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}
                            fill={`${sp.color}33`}
                            stroke={sp.color}
                            strokeWidth="2"
                          />
                          <text
                            x={cx}
                            y={cy}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {sp.label} ({sp.area.toFixed(1)} m²)
                          </text>
                        </g>
                      );
                    })}

                    {/* Parent Polygon */}
                    {svgPoints.length >= 3 && (
                      <polygon
                        points={svgPoints.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}
                        fill={
                          subParcels.length >= 2
                            ? 'none'
                            : stats.selfIntersect
                            ? 'rgba(220,38,38,0.18)'
                            : 'rgba(24,58,99,0.12)'
                        }
                        stroke={stats.selfIntersect ? '#dc2626' : '#183a63'}
                        strokeWidth="2.2"
                      />
                    )}
                    {svgPoints.length === 2 && (
                      <line
                        x1={svgPoints[0][0]}
                        y1={svgPoints[0][1]}
                        x2={svgPoints[1][0]}
                        y2={svgPoints[1][1]}
                        stroke="#183a63"
                        strokeWidth="2.2"
                      />
                    )}

                    {/* Reference Edge Highlight (Cyan) */}
                    {svgPoints.length >= 3 && divideMode !== 'manual' && (
                      <line
                        x1={svgPoints[safeRefEdgeIdx][0]}
                        y1={svgPoints[safeRefEdgeIdx][1]}
                        x2={svgPoints[(safeRefEdgeIdx + 1) % svgPoints.length][0]}
                        y2={svgPoints[(safeRefEdgeIdx + 1) % svgPoints.length][1]}
                        stroke="#06b6d4"
                        strokeWidth="4.5"
                        strokeDasharray="8 5"
                      />
                    )}

                    {/* Manual Cut Line on Offline SVG */}
                    {manualCutPts.length >= 2 && (
                      <polyline
                        points={manualCutPts
                          .map((p) => {
                            const [sx, sy] = svgProj.toSvg(p.x, p.y);
                            return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                          })
                          .join(' ')}
                        fill="none"
                        stroke="#e11d48"
                        strokeWidth="3"
                        strokeDasharray="6 4"
                      />
                    )}
                    {manualCutPts.map((p, idx) => {
                      const [sx, sy] = svgProj.toSvg(p.x, p.y);
                      return (
                        <circle
                          key={`mc-${idx}`}
                          cx={sx}
                          cy={sy}
                          r="5"
                          fill="#e11d48"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      );
                    })}

                    {/* Edge lengths */}
                    {stats.sides.map((len, i) => {
                      const a = svgPoints[i];
                      const b = svgPoints[(i + 1) % svgPoints.length];
                      if (!a || !b) return null;
                      const mx = (a[0] + b[0]) / 2;
                      const my = (a[1] + b[1]) / 2;
                      return (
                        <text
                          key={`el-${i}`}
                          x={mx}
                          y={my - 5}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="#0f172a"
                        >
                          {len.toFixed(1)} m
                        </text>
                      );
                    })}

                    {/* Draggable Vertices */}
                    {svgPoints.map((p, idx) => (
                      <g
                        key={`v-${idx}`}
                        data-vertex="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragIdx(idx);
                        }}
                        className="cursor-move"
                      >
                        <circle
                          cx={p[0]}
                          cy={p[1]}
                          r="8"
                          fill="#c9972c"
                          stroke="#0f172a"
                          strokeWidth="2"
                        />
                        <text
                          x={p[0] + 12}
                          y={p[1] - 6}
                          fontSize="11"
                          fontWeight="700"
                          fill="#0f172a"
                        >
                          P{idx + 1}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}

              <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 hc-muted">
                {clickTool === 'bhumi_scale_map'
                  ? 'Mode Skala 2 Titik: Klik titik patokan yang sama pada peta satelit untuk mengunci skala 1:1.'
                  : clickTool === 'georef_anchor'
                  ? 'Mode Letakkan Georeferensi: Klik lokasi lahan pada peta satelit untuk memindahkan pusat poligon jiplakan.'
                  : clickTool === 'manual_cut'
                  ? 'Mode Garis Bagi Manual: Klik 2 titik melintasi bidang untuk menggambar garis potong merah, lalu tekan "Potong Bidang".'
                  : sketch.mode === 'geo'
                  ? 'Klik peta untuk menambah patok P1..Pn (atau Pinpoint). Roda mouse hanya melakukan zoom peta.'
                  : 'Mode Kanvas Offline (meter): Klik kanvas untuk menambah patok, seret lingkaran emas untuk menggeser.'}
              </div>
        </div>

        {/* Right: Single Docked Scrollable Control Drawer (no dual-scroll fighting!) */}
        <aside
          className={`${
            sideOpen ? 'flex' : 'hidden'
          } w-full min-w-0 shrink-0 flex-col overflow-x-hidden border-t border-slate-200 bg-white lg:h-full lg:w-[400px] lg:border-t-0 lg:border-l hc-surface`}
        >
          <div
            role="tablist"
            aria-label="Alat Peta"
            className="grid shrink-0 grid-cols-6 border-b border-slate-200 bg-slate-50 hc-surface"
          >
            {(
              [
                { id: 'bhumi', label: 'Bhumi' },
                { id: 'bidang', label: 'Bidang' },
                { id: 'bagi', label: 'Bagi' },
                { id: 'jiplak', label: 'Jiplak' },
                { id: 'survei', label: 'Survei' },
                { id: 'rtrw', label: 'RTRW' },
              ] as Array<{ id: MapSideTab; label: string }>
            ).map((t) => {
              const active = sideTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSideTab(t.id)}
                  className={`min-h-[42px] min-w-0 truncate whitespace-nowrap border-b-2 px-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'border-[#183a63] bg-white text-[#183a63] hc-active'
                      : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="workspace-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {/* TAB 1: BHUMI ATR/BPN (kept mounted so live stream & cache stay alive!) */}
            <div className={sideTab === 'bhumi' ? 'block' : 'hidden'}>
              <BhumiOverlayPanel
                ref={bhumiRef}
                centerLat={bhumiCenter.lat}
                centerLng={bhumiCenter.lng}
                hasPinpoint={Boolean(sketch.pinpoint)}
                pinpointLat={sketch.pinpoint?.lat}
                pinpointLng={sketch.pinpoint?.lon}
                getMapZoom={() => mapRef.current?.getZoom() ?? 17}
                onSetPinpointCoord={handleSetPinpointFromBhumi}
                onRequestScaleMapClick={handleRequestScaleMapClick}
                onRequestSetPinpoint={() => {
                  if (sketch.mode !== 'geo') {
                    onUpdateSketch((prev) => ({ ...prev, mode: 'geo' }));
                  }
                  setClickTool('pinpoint');
                  onNotify('Klik lokasi lahan di peta satelit untuk memasang Pinpoint acuan Bhumi.', 'info');
                }}
                onRenderChange={setBhumiRender}
                onFitBounds={handleFitBhumiBounds}
                onNotify={onNotify}
              />
            </div>

            {/* TAB 5: SURVEI PRO (TM-3° RI, DXF/KML/PDF A4, Surat Ukur Azimuth, GSB/KDB, Elevasi, GPS Averaging) */}
            <div className={sideTab === 'survei' ? 'block' : 'hidden'}>
              <SurveyProPanel
                state={state}
                mapCenter={{ lat: bhumiCenter.lat, lon: bhumiCenter.lng }}
                externalAnchorPick={bearingAnchorPick}
                isPickingBearingAnchor={clickTool === 'bearing_anchor'}
                onStartPickBearingAnchor={() => {
                  if (sketch.mode !== 'geo') {
                    onUpdateSketch((prev) => ({ ...prev, mode: 'geo' }));
                  }
                  setClickTool((prev) => (prev === 'bearing_anchor' ? 'vertex' : 'bearing_anchor'));
                }}
                onOverlayChange={setSurveyProOverlay}
                onApplyBearingPolygon={handleApplyBearingPolygon}
                onAddGpsPoint={handleAddAveragedGpsPoint}
                onNotify={onNotify}
              />
            </div>

            {/* TAB 6: RTRW & PRA-ASESMEN KKPR */}
            <div className={sideTab === 'rtrw' ? 'block' : 'hidden'}>
              <RtrwKkprPanel
                mapCenter={{ lat: bhumiCenter.lat, lon: bhumiCenter.lng }}
                onNotify={onNotify}
              />
            </div>

            {/* TAB 4: GEOREFERENSI & JIPLAK GAMBAR/KAMERA (kept mounted!) */}
            <div ref={georefSectionRef} className={sideTab === 'jiplak' ? 'block' : 'hidden'}>
              <GeorefTracePanel
                defaultAnchorLat={defaultGeorefAnchor.lat}
                defaultAnchorLon={defaultGeorefAnchor.lon}
                externalAnchor={georefExternalAnchor}
                externalApplySeq={georefApplySeq}
                externalHidePreviewSeq={georefHidePreviewSeq}
                externalShowPreviewSeq={georefShowPreviewSeq}
                externalExpandSeq={georefExpandSeq}
                isPickingAnchor={clickTool === 'georef_anchor'}
                onTogglePickAnchor={handleToggleGeorefPickAnchor}
                onOverlayChange={setGeorefOverlay}
                onFocusOverlayOnMap={handleFocusGeorefOverlay}
                onApplyToTab4={handleApplyGeorefToTab4}
                onNotify={onNotify}
                formContext={{
                  serviceId: state.activeServiceId,
                  kel: state.form.kel,
                  kec: state.form.kec,
                  nama: state.form.nama,
                  luasM2: formLuasM2,
                }}
              />
            </div>

            {/* TAB 3: ARCGIS PRO-STYLE DIVIDE */}
            <div className={sideTab === 'bagi' ? 'block' : 'hidden'}>
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Scissors className="h-4 w-4 text-[var(--action-primary)]" />
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--action-primary)]">
                      Menu Bagi Bidang (Divide, Gaya ArcGIS Pro)
                    </h3>
                    <p className="text-[11px] text-slate-500 hc-muted">
                      Pilih garis referensi antar 2 patok (garis biru putus-putus di peta), lalu bagi rata, pecah sesuai luas (m²), atau potong manual.
                    </p>
                  </div>
                </div>
                {subParcels.length >= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSketch((prev) => ({
                        ...prev,
                        subParcels: [],
                        rasterDataUrl: '',
                      }))
                    }
                    className="inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 hc-card"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Pembagian</span>
                  </button>
                )}
              </div>

              {/* 3 Divide Method Tabs */}
              <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-1 hc-surface">
                <button
                  type="button"
                  onClick={() => {
                    setDivideMode('equal');
                    if (clickTool === 'manual_cut') setClickTool('vertex');
                  }}
                  className={`min-h-[34px] rounded px-1.5 text-[11px] font-semibold leading-tight transition-colors ${
                    divideMode === 'equal'
                      ? 'bg-[#183a63] text-white hc-active'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Bagi Rata
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDivideMode('by_area');
                    if (clickTool === 'manual_cut') setClickTool('vertex');
                  }}
                  className={`min-h-[34px] rounded px-1.5 text-[11px] font-semibold leading-tight transition-colors ${
                    divideMode === 'by_area'
                      ? 'bg-[#183a63] text-white hc-active'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Sesuai Luas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDivideMode('manual');
                    setClickTool('manual_cut');
                  }}
                  className={`min-h-[34px] rounded px-1.5 text-[11px] font-semibold leading-tight transition-colors ${
                    divideMode === 'manual'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Potong Manual
                </button>
              </div>

              {sketch.points.length < 3 ? (
                <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                  Gambar atau plot minimal <strong>3 titik patok</strong> bidang terlebih dahulu agar Menu Bagi Bidang dapat digunakan.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Shared Reference Edge + Direction Controls for Equal & By Area */}
                  {(divideMode === 'equal' || divideMode === 'by_area') && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Garis Referensi (Antar 2 Patok)
                        </label>
                        <select
                          value={safeRefEdgeIdx}
                          onChange={(e) => setRefEdgeIdx(Number(e.target.value))}
                          className="font-mono-num h-9 w-full min-w-0 max-w-full rounded-md border border-cyan-500 bg-cyan-50/40 px-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#183a63]"
                        >
                          {sketch.points.map((_, idx) => {
                            const nextIdx = (idx + 1) % sketch.points.length;
                            const dir = getEdgeCardinalDirection(sketch, idx);
                            const len = stats.sides[idx] ?? 0;
                            return (
                              <option key={idx} value={idx}>
                                Sisi {idx + 1}: P{idx + 1} → P{nextIdx + 1} ({formatLengthCompact(len)} · {dir.code})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Arah Garis Pembagi
                        </label>
                        <select
                          value={divideOrientation}
                          onChange={(e) => setDivideOrientation(e.target.value as DivideOrientation)}
                          className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs outline-none focus:border-[#183a63]"
                        >
                          <option value="perpendicular">
                            Tegak Lurus Garis Referensi (Membagi Lebar Muka)
                          </option>
                          <option value="parallel">
                            Sejajar Garis Referensi (Irisan Lapis Depan–Belakang)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Urutan Mulai Pembagian
                        </label>
                        <select
                          value={divideStartSide}
                          onChange={(e) => setDivideStartSide(e.target.value as DivideStartSide)}
                          className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs outline-none focus:border-[#183a63]"
                        >
                          <option value="from_ref">Mulai dari Patok Awal / Sisi Referensi</option>
                          <option value="from_opposite">Balik Arah (Dari Patok Akhir / Seberang)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Mode 1: Equal Parts */}
                  {divideMode === 'equal' && (
                    <div className="flex flex-wrap items-end justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 hc-alert">
                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Jumlah Bagian (Kavling)
                          </label>
                          <input
                            type="number"
                            min={2}
                            max={50}
                            value={equalPartsCount}
                            onChange={(e) =>
                              setEqualPartsCount(Math.max(2, Math.min(50, Number(e.target.value) || 2)))
                            }
                            className="font-mono-num h-9 w-28 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold"
                          />
                        </div>
                        <div className="pb-1.5 text-xs text-slate-600 hc-muted">
                          Luas per kavling:{' '}
                          <strong className="font-mono-num text-[#183a63]">
                            {(stats.area / Math.max(2, equalPartsCount)).toLocaleString('id-ID', {
                              maximumFractionDigits: 2,
                            })}{' '}
                            m²
                          </strong>{' '}
                          (presisi otomatis mengikuti bentuk bidang)
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleRunEqualDivide}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#183a63] px-4 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Bagi Rata ({equalPartsCount} Bagian)</span>
                      </button>
                    </div>
                  )}

                  {/* Mode 2: By Area */}
                  {divideMode === 'by_area' && (
                    <div className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 hc-alert">
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-[220px] flex-1">
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Target Luas per Kavling dalam m² (pisahkan koma jika lebih dari 1)
                          </label>
                          <input
                            type="text"
                            value={targetAreasText}
                            onChange={(e) => setTargetAreasText(e.target.value)}
                            placeholder="Contoh: 150 atau 150, 200, 120"
                            className="font-mono-num h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleRunAreaDivide}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#183a63] px-4 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
                        >
                          <Scissors className="h-3.5 w-3.5" />
                          <span>Pecah Sesuai Luas</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                          <input
                            type="checkbox"
                            checked={includeRemainder}
                            onChange={(e) => setIncludeRemainder(e.target.checked)}
                            className="h-4 w-4 rounded accent-[#183a63]"
                          />
                          <span>Jadikan sisa luas otomatis sebagai kavling terakhir</span>
                        </label>
                        <span className="font-mono-num text-[11px] font-semibold text-slate-600">
                          Diminta: {parsedTargetSum.toFixed(1)} m² · Sisa:{' '}
                          <strong
                            className={
                              stats.area - parsedTargetSum < 0 ? 'text-red-700' : 'text-emerald-700'
                            }
                          >
                            {(stats.area - parsedTargetSum).toFixed(1)} m²
                          </strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Mode 3: Manual Cut Line on Map */}
                  {divideMode === 'manual' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50/70 p-3 text-xs hc-alert">
                      <div className="space-y-0.5">
                        <div className="font-bold text-rose-950">
                          Gambar Garis Potong Manual di Peta ({manualCutPts.length} titik garis)
                        </div>
                        <p className="text-[11px] text-rose-900/90">
                          Klik 2 titik melintasi bidang di peta di atas, lalu tekan <strong>Potong Bidang</strong>. Dapat diulang berkali-kali untuk membelah kavling hasil bagi.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setClickTool('manual_cut')}
                          className={`h-8 rounded-md px-2.5 text-xs font-semibold ${
                            clickTool === 'manual_cut'
                              ? 'bg-rose-700 text-white'
                              : 'border border-rose-300 bg-white text-rose-800'
                          }`}
                        >
                          {clickTool === 'manual_cut' ? 'Mode Gambar Aktif' : 'Aktifkan Gambar'}
                        </button>
                        <button
                          type="button"
                          disabled={manualCutPts.length < 2}
                          onClick={handleRunManualCut}
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-[#183a63] px-3 text-xs font-semibold text-white hover:bg-[#122c4d] disabled:opacity-40 hc-active"
                        >
                          <Scissors className="h-3.5 w-3.5" />
                          <span>Potong Bidang</span>
                        </button>
                        <button
                          type="button"
                          disabled={manualCutPts.length === 0}
                          onClick={() => setManualCutPts((prev) => prev.slice(0, -1))}
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 disabled:opacity-40 hc-card"
                        >
                          Undo
                        </button>
                        <button
                          type="button"
                          disabled={manualCutPts.length === 0}
                          onClick={() => setManualCutPts([])}
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-red-700 disabled:opacity-40 hc-card"
                        >
                          Hapus Garis
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Results Table for Divided Sub-Parcels */}
                  {subParcels.length >= 2 && (
                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                        <span className="text-xs font-bold text-slate-800">
                          Hasil Pembagian ({subParcels.length} Kavling)
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleCopySubParcelsSummary}
                            className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                          >
                            <Copy className="h-3 w-3" />
                            <span>Salin Ringkasan</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportSubParcelsGeoJson}
                            className="inline-flex h-7 items-center gap-1 rounded bg-[#183a63] px-2.5 text-[11px] font-semibold text-white hover:bg-[#122c4d] hc-active"
                          >
                            <Download className="h-3 w-3" />
                            <span>Ekspor {subParcels.length} Kavling (GeoJSON)</span>
                          </button>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-white text-[11px] font-bold text-slate-500">
                              <th className="px-3 py-1.5">Kavling</th>
                              <th className="px-3 py-1.5">Luas (m²)</th>
                              <th className="px-3 py-1.5">Persen</th>
                              <th className="px-3 py-1.5">Keliling</th>
                              <th className="px-3 py-1.5 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {subParcels.map((sp) => {
                              const total = subParcels.reduce((s, p) => s + p.area, 0) || 1;
                              return (
                                <tr key={sp.id}>
                                  <td className="px-3 py-2 font-semibold text-slate-900">
                                    <span className="inline-flex items-center gap-2">
                                      <span
                                        className="inline-block h-2.5 w-2.5 rounded-sm"
                                        style={{ backgroundColor: sp.color }}
                                      />
                                      <span>{sp.label}</span>
                                    </span>
                                  </td>
                                  <td className="font-mono-num px-3 py-2 font-bold text-[#183a63]">
                                    {sp.area.toLocaleString('id-ID', {
                                      maximumFractionDigits: 2,
                                    })}{' '}
                                    m²
                                  </td>
                                  <td className="font-mono-num px-3 py-2 text-slate-600">
                                    {((sp.area / total) * 100).toFixed(1)}%
                                  </td>
                                  <td className="font-mono-num px-3 py-2 text-slate-600">
                                    {sp.perim.toFixed(1)} m
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleUseSubParcelAsActive(sp)}
                                      className="h-6 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                                      title="Jadikan kavling ini sebagai poligon aktif"
                                    >
                                      Jadikan Aktif
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>

          {/* TAB 2: BIDANG (KPI, Alerts, Service Helper, Coordinate Importer, Pinpoint 10m, Print Options, Boundaries, Table) */}
          <div className={sideTab === 'bidang' ? 'space-y-3' : 'hidden'}>
            {/* Overlay File (GeoJSON / KML / SHP) */}
            <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Layers className="h-4 w-4 text-[var(--action-primary)]" aria-hidden="true" />
                  <span>Overlay Peta (GeoJSON/KML/SHP)</span>
                </div>
                <button
                  type="button"
                  onClick={() => overlayInputRef.current?.click()}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--action-primary)] bg-white px-2 text-[11px] font-bold text-[var(--action-primary)] hover:bg-slate-50 hc-card"
                >
                  Muat File
                </button>
              </div>
              <input
                ref={overlayInputRef}
                type="file"
                accept=".geojson,.json,.kml,.shp,.zip,application/geo+json,application/json,application/vnd.google-earth.kml+xml"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleOverlayFile(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <p className="mt-1 text-[10px] text-slate-500 hc-muted">
                Drag-drop file ke peta juga didukung. Layer ditampilkan di atas basemap.
              </p>
              {overlayNames.length > 0 && (
                <div className="mt-2 space-y-1">
                  {overlayNames.map((n, i) => (
                    <div key={i} className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px]">
                      <span className="truncate text-slate-700">{n}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      overlayLayerRef.current?.clearLayers();
                      setOverlayNames([]);
                      onNotify('Semua overlay dihapus.', 'info');
                    }}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded border border-red-300 bg-red-50 px-2 text-[10px] font-semibold text-red-700"
                  >
                    Hapus Semua Overlay
                  </button>
                </div>
              )}
            </div>
            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-card">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 hc-muted">
                  Luas / Keliling
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#183a63]">
                  {areaDisplay}
                </div>
                <div className="font-mono-num text-[11px] text-slate-600 hc-muted">
                  {stats.perim.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 hc-card">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 hc-muted">
                  Status Geometri
                </div>
                <div
                  className={`mt-0.5 text-xs font-bold ${
                    stats.selfIntersect
                      ? 'text-red-700'
                      : stats.valid
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {stats.selfIntersect
                    ? 'Garis Berpotongan'
                    : stats.valid
                    ? 'Poligon Valid'
                    : 'Min. 3 Titik'}
                </div>
                <div className="font-mono-num text-[11px] text-slate-600 hc-muted">
                  {sketch.points.length} patok
                </div>
              </div>
            </div>

            {stats.selfIntersect && (
              <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-2.5 text-xs text-red-950 hc-alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Poligon berpotongan. Geser titik patok (P1..Pn) agar garis tidak menyilang.</span>
              </div>
            )}
            {inLembeh && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 hc-alert">
                <Compass className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Wilayah Kepulauan / Pesisir (Permen ATR/BPN 17/2016): cek batas pulau kecil &amp; moda laut TAK.</span>
              </div>
            )}

            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 hc-card">
              <strong className="text-[#183a63]">Layanan {srv.id.toUpperCase()}:</strong> {srv.name}
              {mapProfile && <div className="mt-0.5 text-slate-600 hc-muted">{mapProfile.label}</div>}
              {srv.id === 's11' && (
                <div className="mt-2 border-t border-slate-200 pt-2">
                  Total Gabungan:{' '}
                  <strong className="font-mono-num text-[#183a63]">
                    {(effectiveArea + mergeExtraLuas).toLocaleString('id-ID', {
                      maximumFractionDigits: 1,
                    })}{' '}
                    m²
                  </strong>
                  <input
                    type="number"
                    min={1}
                    value={mergeExtraLuas}
                    onChange={(e) => setMergeExtraLuas(Math.max(0, Number(e.target.value) || 0))}
                    aria-label="Luas bidang ke-2 (m2)"
                    className="font-mono-num ml-2 h-7 w-20 rounded border border-slate-300 bg-white px-2 text-center"
                  />
                </div>
              )}
              {['s35', 's36'].includes(srv.id) && (
                <div className="mt-1.5 border-t border-slate-200 pt-1.5">
                  Batas 600 m² (Kepmen 1339/2022):{' '}
                  <strong>{effectiveArea <= 600 ? 'Memenuhi' : 'Melebihi 600 m²'}</strong>
                </div>
              )}
              {srv.id === 's19' && (
                <div className="mt-1.5 border-t border-slate-200 pt-1.5">
                  HGU 5-25 Ha:{' '}
                  <strong>
                    {effectiveArea >= 50000 && effectiveArea <= 250000 ? 'Memenuhi' : 'Di luar rentang'}
                  </strong>
                </div>
              )}
              {srv.id === 's22' && (
                <div className="mt-1.5 border-t border-slate-200 pt-1.5">
                  Hunian WNA ≤ 2.000 m²:{' '}
                  <strong>{effectiveArea <= 2000 ? 'Memenuhi' : 'Wajib izin Menteri'}</strong>
                </div>
              )}
            </div>

            <div className="space-y-3">
            {/* Forgiving Multi-Format Coordinate / DMS / TM-3° / UTM / WKT Importer */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                  Input Koordinat (Multi-Format)
                </h3>
                <button
                  type="button"
                  onClick={handleInsertSampleCoords}
                  className="inline-flex h-6 items-center gap-1 rounded border border-[#b5851d]/40 bg-amber-50 px-2 text-[10px] font-semibold text-[#855e0d] hover:bg-amber-100 hc-card"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Contoh Koordinat</span>
                </button>
              </div>

              <div className="mb-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 hc-muted">
                  Sistem Koordinat Input
                </label>
                <select
                  value={coordCrs}
                  onChange={(e) => setCoordCrs(e.target.value as CoordinateCrs)}
                  className="h-8 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs outline-none focus:border-[#183a63]"
                >
                  <option value="auto">Otomatis (WGS84 / DMS / KML / GPX / GeoJSON)</option>
                  <option value="wgs84">WGS84 Geografis (Lat, Lon atau DMS)</option>
                  <optgroup label="TM-3° BPN Seluruh Indonesia (X, Y)">
                    {INDONESIA_TM3_ZONES.map((z) => (
                      <option key={z.id} value={`tm3_${z.id}`}>
                        {z.label} ({z.regionHint})
                      </option>
                    ))}
                  </optgroup>
                  <option value="utm_51n">UTM Zona 51N: WGS84 (Easting, Northing)</option>
                  <option value="local">Koordinat Lokal Meter (X, Y)</option>
                </select>
              </div>

              <textarea
                rows={5}
                value={coordInput}
                onChange={(e) => setCoordInput(e.target.value)}
                placeholder={`Mendukung semua format umum:\n• 1.441800, 125.188500\n• P1: 1,441800; 125,188500\n• 1°26'30.5"LU 125°11'18.6"BT\n• TM-3° 46.2–54.1 / KML / GPX / WKT / GeoJSON`}
                className="font-mono-num w-full rounded-md border border-slate-300 p-2 text-[11px] outline-none focus:border-[#183a63]"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleParseCoords}
                  className="inline-flex h-8 flex-1 items-center justify-center rounded-md bg-[#183a63] px-3 text-xs font-semibold text-white hover:bg-[#122c4d] hc-active"
                >
                  Plot ke Peta
                </button>
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hc-card"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  <span>GeoJSON / KML / GPX</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessingGeotag}
                  onClick={() => photoRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 hc-card"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isProcessingGeotag ? 'Memproses...' : 'Foto Geotagging'}</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessingGeotag}
                  onClick={() => cameraRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 hc-card"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isProcessingGeotag ? 'Memproses...' : 'Kamera Geotag'}</span>
                </button>
                <GeotagPhotoTool onNotify={onNotify} />
                <input
                  ref={uploadRef}
                  type="file"
                  accept=".geojson,.json,.kml,.gpx,.csv,.txt,.wkt"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoGeotag}
                  className="hidden"
                />
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCameraCapture}
                  className="hidden"
                />
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500 hc-muted">
                Dukung seluruh zona TM-3° Indonesia (46.2–54.1), WGS84, DMS (LU/LS/BT/BB), tautan Google Maps, KML Google Earth, GPX, WKT, CSV &amp; GeoJSON.
              </p>
            </div>

            {/* 10m Pinpoint Radius Validator */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#183a63]">
                Validator Pinpoint Radius 10 Meter (s48 / s64b)
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Lat, Lon / DMS / Link Google Maps"
                  className="font-mono-num h-8 flex-1 rounded-md border border-slate-300 px-2 text-xs outline-none focus:border-[#183a63]"
                />
                <button
                  type="button"
                  onClick={handleParsePin}
                  className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                >
                  Pasang
                </button>
              </div>
              {pinValidation && (
                <div
                  className={`mt-2 rounded-md border p-2.5 text-xs hc-alert ${
                    pinValidation.ok
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-red-300 bg-red-50 text-red-950'
                  }`}
                >
                  {pinValidation.text}
                </div>
              )}
            </div>

            {/* Print & Label Options for tandabatas16 */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                  Opsi Cetak &amp; Label Peta (tandabatas16)
                </h3>
                <button
                  type="button"
                  onClick={toggleAllMapLabels}
                  className="text-[11px] font-semibold text-[#183a63] underline-offset-2 hover:underline"
                >
                  {hasAnyLabelVisible ? 'Sembunyikan Semua' : 'Tampilkan Semua'}
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {(
                  [
                    ['includeBasemap', 'Sertakan Citra Peta Satelit (Raster Basemap)'],
                    ['showEdgeBoundaries', 'Tampilkan Label Tetangga Batas di Setiap Sisi'],
                    ['showSideLengths', 'Tampilkan Panjang Sisi (meter)'],
                    ['showVertexLabels', 'Tampilkan Nomor Patok (P1, P2, ...)'],
                    ['showCoordTable', 'Lampiran Tabel Koordinat Titik Sudut'],
                  ] as Array<[keyof SketchOptions, string]>
                ).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(opts[key])}
                      onChange={() => toggleOpt(key)}
                      className="h-4 w-4 rounded accent-[#183a63]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Ukuran Label
                  </span>
                  <div className="inline-flex h-7 w-full overflow-hidden rounded border border-slate-300 bg-white hc-card">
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
                        onClick={() => updateOptsPatch({ labelScale: val })}
                        className={`flex-1 text-[11px] font-semibold ${
                          (opts.labelScale || 'md') === val
                            ? 'bg-[#183a63] text-white hc-active'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Jarak dari Garis
                  </span>
                  <div className="inline-flex h-7 w-full overflow-hidden rounded border border-slate-300 bg-white hc-card">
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
                        onClick={() => updateOptsPatch({ labelOffset: val })}
                        className={`flex-1 text-[11px] font-semibold ${
                          (opts.labelOffset || 'auto') === val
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
          </div>

          {/* Per-Edge Cardinal Boundary Editor + Coordinate Table */}
          <div className="space-y-3">
          {/* Per-Edge Boundary Editor */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                Editor Tetangga Batas per Sisi Poligon
              </h3>
              <button
                type="button"
                onClick={handlePullBoundariesFromForm}
                className="h-7 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hc-card"
              >
                Ambil dari Formulir
              </button>
            </div>
            {sketch.points.length < 3 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Gambar minimal 3 titik untuk mengedit nama tetangga batas setiap sisi.
              </p>
            ) : (
              <div className="space-y-2">
                {sketch.points.map((_, idx) => {
                  const nextIdx = (idx + 1) % sketch.points.length;
                  const dir = getEdgeCardinalDirection(sketch, idx);
                  const len = stats.sides[idx] ?? 0;
                  return (
                    <div key={idx} className="flex items-center gap-2 text-xs">
                      <span className="font-mono-num w-36 shrink-0 truncate text-[11px] font-semibold text-slate-600 hc-muted">
                        P{idx + 1}→P{nextIdx + 1} ({dir.code} · {formatLengthCompact(len)})
                      </span>
                      <input
                        type="text"
                        value={sketch.edgeBoundaries?.[idx] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateSketch((prev) => ({
                            ...prev,
                            edgeBoundaries: { ...prev.edgeBoundaries, [idx]: val },
                            rasterDataUrl: '',
                          }));
                        }}
                        placeholder={`Tetangga sisi ${dir.label}`}
                        className="h-8 flex-1 rounded border border-slate-300 px-2 text-xs outline-none focus:border-[#183a63]"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coordinate Table */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#183a63]">
                Tabel Koordinat Titik Sudut ({sketch.points.length})
              </h3>
              <button
                type="button"
                onClick={handleCopyCoordTable}
                disabled={sketch.points.length === 0}
                className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 hc-card"
              >
                <Copy className="h-3 w-3" />
                <span>Salin Tabel</span>
              </button>
            </div>
            {sketch.points.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Belum ada titik sudut yang ditambahkan.
              </p>
            ) : (
              <div className="workspace-scroll max-h-60 overflow-auto">
                <table className="w-full min-w-[340px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                      <th className="px-2 py-1.5">Titik</th>
                      <th className="px-2 py-1.5">
                        {sketch.mode === 'geo' ? 'Lintang (Lat)' : 'Y (m)'}
                      </th>
                      <th className="px-2 py-1.5">
                        {sketch.mode === 'geo' ? 'Bujur (Lon)' : 'X (m)'}
                      </th>
                      <th className="px-2 py-1.5">Sisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono-num text-[11px]">
                    {sketch.points.map((p, i) => {
                      const dir =
                        sketch.points.length >= 3
                          ? getEdgeCardinalDirection(sketch, i).code
                          : '-';
                      const len =
                        stats.sides[i] !== undefined ? formatLengthCompact(stats.sides[i]) : '-';
                      return (
                        <tr key={i}>
                          <td className="px-2 py-1.5 font-bold text-[#183a63]">P{i + 1}</td>
                          <td className="px-2 py-1.5">
                            {sketch.mode === 'geo' ? p.y.toFixed(6) : p.y.toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5">
                            {sketch.mode === 'geo' ? p.x.toFixed(6) : p.x.toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5">
                            {dir} ({len})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
            </div>
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
