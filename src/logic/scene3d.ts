import type { AppState, SketchPoint } from '../types';
import {
  computeSketchStats,
  getEdgeBoundaryText,
  getEdgeCardinalDirection,
} from './geometry';
import { WORKER_OVERPASS_URL } from './workerClient';

export interface LocalPointXZ {
  x: number;
  z: number;
}

export interface LocalProjector {
  originLat: number;
  originLon: number;
  latLonToLocal: (lat: number, lon: number) => LocalPointXZ;
  localToLatLon: (x: number, z: number) => { lat: number; lon: number };
  distanceFromOrigin: (x: number, z: number) => number;
}

export function createLocalProjector(originLat: number, originLon: number): LocalProjector {
  const mPerDegLat = 110574;
  const mPerDegLon = 111320 * Math.cos((originLat * Math.PI) / 180);

  return {
    originLat,
    originLon,
    latLonToLocal(lat: number, lon: number): LocalPointXZ {
      return {
        x: (lon - originLon) * mPerDegLon, // East = +X
        z: (originLat - lat) * mPerDegLat, // South = +Z, North = -Z
      };
    },
    localToLatLon(x: number, z: number): { lat: number; lon: number } {
      return {
        lat: originLat - z / mPerDegLat,
        lon: originLon + x / mPerDegLon,
      };
    },
    distanceFromOrigin(x: number, z: number): number {
      return Math.hypot(x, z);
    },
  };
}

export interface Vertex3D {
  index: number;
  label: string;
  x: number;
  z: number;
  lat: number | null;
  lon: number | null;
}

export interface Edge3D {
  index: number;
  from: LocalPointXZ;
  to: LocalPointXZ;
  midX: number;
  midZ: number;
  lengthM: number;
  cardinal: string;
  boundaryText: string;
}

export interface SubParcel3D {
  id: string;
  label: string;
  color: string;
  areaM2: number;
  perimM: number;
  points: LocalPointXZ[];
  centroid: LocalPointXZ;
}

export interface Parcel3DData {
  sourceKind: 'geo_parcel' | 'geo_pinpoint' | 'local_parcel' | 'demo_sample';
  isGeo: boolean;
  title: string;
  subtitle: string;
  originLat: number;
  originLon: number;
  areaM2: number;
  perimM: number;
  vertices: Vertex3D[];
  edges: Edge3D[];
  subParcels: SubParcel3D[];
  pinpoint: { x: number; z: number; lat: number; lon: number } | null;
  parcelSpanM: number;
  groundSizeM: number;
  gridSizeM: number;
  gridDivisions: number;
  projector: LocalProjector;
}

// Realistic demo parcel near Kawasan Medan Merdeka / Monas (Jakarta Pusat)
// Used only when the user hasn't plotted any points yet and clicks demo preview.
const DEMO_PARCEL_COORDS: Array<{ lat: number; lon: number }> = [
  { lat: -6.17605, lon: 106.82295 },
  { lat: -6.17605, lon: 106.82332 },
  { lat: -6.17638, lon: 106.82334 },
  { lat: -6.17640, lon: 106.82292 },
];

function computeSpanAndGrid(points: LocalPointXZ[]): {
  parcelSpanM: number;
  groundSizeM: number;
  gridSizeM: number;
  gridDivisions: number;
} {
  let maxRadius = 25;
  for (const p of points) {
    const r = Math.hypot(p.x, p.z);
    if (r > maxRadius) maxRadius = r;
  }
  const parcelSpanM = Math.max(30, maxRadius * 2);
  const groundSizeM = Math.min(1200, Math.max(420, Math.ceil((parcelSpanM * 5.2) / 50) * 50));

  // Choose clean metric grid step (10m, 25m, 50m, or 100m)
  const step = parcelSpanM < 80 ? 20 : parcelSpanM < 220 ? 50 : 100;
  const gridDivisions = Math.max(6, Math.round(groundSizeM / step));
  const gridSizeM = gridDivisions * step;

  return { parcelSpanM, groundSizeM, gridSizeM, gridDivisions };
}

export function extractParcel3DData(state: AppState, useDemoIfEmpty = false): Parcel3DData | null {
  const sketch = state.sketch;
  const stats = computeSketchStats(sketch);
  const locationParts = [state.form.kel, state.form.kec, state.form.kabKota]
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  const locationTitle =
    locationParts.length > 0 ? locationParts.join(', ') : 'Bidang Tanah Terplot';

  // Case 1: Real geo polygon (>= 3 points)
  if (sketch.mode === 'geo' && sketch.points.length >= 3 && stats.centroid) {
    const originLat = stats.centroid.lat;
    const originLon = stats.centroid.lon;
    const projector = createLocalProjector(originLat, originLon);

    const vertices: Vertex3D[] = sketch.points.map((pt, idx) => {
      const local = projector.latLonToLocal(pt.y, pt.x);
      return {
        index: idx,
        label: `P${idx + 1}`,
        x: local.x,
        z: local.z,
        lat: pt.y,
        lon: pt.x,
      };
    });

    const edges: Edge3D[] = vertices.map((v, idx) => {
      const next = vertices[(idx + 1) % vertices.length];
      const dir = getEdgeCardinalDirection(sketch, idx);
      const formFallback =
        dir.code === 'U'
          ? state.form.batasU
          : dir.code === 'T'
          ? state.form.batasT
          : dir.code === 'S'
          ? state.form.batasS
          : dir.code === 'B'
          ? state.form.batasB
          : '';
      const boundaryText = getEdgeBoundaryText(sketch, idx) || String(formFallback || '').trim();
      const lengthM = stats.sides[idx] ?? Math.hypot(next.x - v.x, next.z - v.z);
      return {
        index: idx,
        from: { x: v.x, z: v.z },
        to: { x: next.x, z: next.z },
        midX: (v.x + next.x) / 2,
        midZ: (v.z + next.z) / 2,
        lengthM,
        cardinal: dir.label,
        boundaryText,
      };
    });

    const subParcels: SubParcel3D[] = (sketch.subParcels || [])
      .filter((sp) => sp.points.length >= 3)
      .map((sp) => {
        const pts = sp.points.map((pt) => projector.latLonToLocal(pt.y, pt.x));
        const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
        const cz = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
        return {
          id: sp.id,
          label: sp.label,
          color: sp.color,
          areaM2: sp.area,
          perimM: sp.perim,
          points: pts,
          centroid: { x: cx, z: cz },
        };
      });

    const pinpoint = sketch.pinpoint
      ? {
          ...projector.latLonToLocal(sketch.pinpoint.lat, sketch.pinpoint.lon),
          lat: sketch.pinpoint.lat,
          lon: sketch.pinpoint.lon,
        }
      : null;

    const sizing = computeSpanAndGrid(vertices);

    return {
      sourceKind: 'geo_parcel',
      isGeo: true,
      title: locationTitle,
      subtitle: `WGS84 → Meter Lokal (1:1) · ${vertices.length} Titik Patok`,
      originLat,
      originLon,
      areaM2: stats.area,
      perimM: stats.perim,
      vertices,
      edges,
      subParcels,
      pinpoint,
      ...sizing,
      projector,
    };
  }

  // Case 2: Geo pinpoint only
  if (sketch.mode === 'geo' && sketch.pinpoint) {
    const originLat = sketch.pinpoint.lat;
    const originLon = sketch.pinpoint.lon;
    const projector = createLocalProjector(originLat, originLon);
    const sizing = computeSpanAndGrid([]);
    return {
      sourceKind: 'geo_pinpoint',
      isGeo: true,
      title: locationTitle,
      subtitle: 'Titik Pinpoint Aktif · Tambahkan poligon di Peta 2D untuk bidang penuh',
      originLat,
      originLon,
      areaM2: 0,
      perimM: 0,
      vertices: [],
      edges: [],
      subParcels: [],
      pinpoint: { x: 0, z: 0, lat: originLat, lon: originLon },
      ...sizing,
      projector,
    };
  }

  // Case 3: Local offline meter polygon (>= 3 points)
  if (sketch.mode === 'local' && sketch.points.length >= 3) {
    const cx = sketch.points.reduce((acc, p) => acc + p.x, 0) / sketch.points.length;
    const cy = sketch.points.reduce((acc, p) => acc + p.y, 0) / sketch.points.length;
    const projector = createLocalProjector(0, 0);

    const vertices: Vertex3D[] = sketch.points.map((pt, idx) => ({
      index: idx,
      label: `P${idx + 1}`,
      x: pt.x - cx,
      z: -(pt.y - cy), // Local +Y is North -> -Z in Three.js
      lat: null,
      lon: null,
    }));

    const edges: Edge3D[] = vertices.map((v, idx) => {
      const next = vertices[(idx + 1) % vertices.length];
      const dir = getEdgeCardinalDirection(sketch, idx);
      const formFallback =
        dir.code === 'U'
          ? state.form.batasU
          : dir.code === 'T'
          ? state.form.batasT
          : dir.code === 'S'
          ? state.form.batasS
          : dir.code === 'B'
          ? state.form.batasB
          : '';
      const boundaryText = getEdgeBoundaryText(sketch, idx) || String(formFallback || '').trim();
      const lengthM = stats.sides[idx] ?? Math.hypot(next.x - v.x, next.z - v.z);
      return {
        index: idx,
        from: { x: v.x, z: v.z },
        to: { x: next.x, z: next.z },
        midX: (v.x + next.x) / 2,
        midZ: (v.z + next.z) / 2,
        lengthM,
        cardinal: dir.label,
        boundaryText,
      };
    });

    const subParcels: SubParcel3D[] = (sketch.subParcels || [])
      .filter((sp) => sp.points.length >= 3)
      .map((sp) => {
        const pts = sp.points.map((pt) => ({ x: pt.x - cx, z: -(pt.y - cy) }));
        const scx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
        const scz = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
        return {
          id: sp.id,
          label: sp.label,
          color: sp.color,
          areaM2: sp.area,
          perimM: sp.perim,
          points: pts,
          centroid: { x: scx, z: scz },
        };
      });

    const sizing = computeSpanAndGrid(vertices);

    return {
      sourceKind: 'local_parcel',
      isGeo: false,
      title: locationTitle,
      subtitle: `Koordinat Meter Lokal (Offline) · ${vertices.length} Titik Patok`,
      originLat: 0,
      originLon: 0,
      areaM2: stats.area,
      perimM: stats.perim,
      vertices,
      edges,
      subParcels,
      pinpoint: null,
      ...sizing,
      projector,
    };
  }

  // Case 4: Optional demo preview
  if (useDemoIfEmpty) {
    const originLat =
      DEMO_PARCEL_COORDS.reduce((a, b) => a + b.lat, 0) / DEMO_PARCEL_COORDS.length;
    const originLon =
      DEMO_PARCEL_COORDS.reduce((a, b) => a + b.lon, 0) / DEMO_PARCEL_COORDS.length;
    const projector = createLocalProjector(originLat, originLon);

    const vertices: Vertex3D[] = DEMO_PARCEL_COORDS.map((c, idx) => {
      const local = projector.latLonToLocal(c.lat, c.lon);
      return {
        index: idx,
        label: `P${idx + 1}`,
        x: local.x,
        z: local.z,
        lat: c.lat,
        lon: c.lon,
      };
    });

    // Compute exact shoelace area in m²
    let area2 = 0;
    let perimM = 0;
    const demoPoints: SketchPoint[] = DEMO_PARCEL_COORDS.map((c) => ({ x: c.lon, y: c.lat }));
    const demoSketch = { ...sketch, mode: 'geo' as const, points: demoPoints };
    const edges: Edge3D[] = vertices.map((v, idx) => {
      const next = vertices[(idx + 1) % vertices.length];
      area2 += v.x * next.z - next.x * v.z;
      const lengthM = Math.hypot(next.x - v.x, next.z - v.z);
      perimM += lengthM;
      const dir = getEdgeCardinalDirection(demoSketch, idx);
      return {
        index: idx,
        from: { x: v.x, z: v.z },
        to: { x: next.x, z: next.z },
        midX: (v.x + next.x) / 2,
        midZ: (v.z + next.z) / 2,
        lengthM,
        cardinal: dir.label,
        boundaryText: `Batas ${dir.label}`,
      };
    });

    const sizing = computeSpanAndGrid(vertices);

    return {
      sourceKind: 'demo_sample',
      isGeo: true,
      title: 'Contoh Bidang 3D · Kawasan Medan Merdeka',
      subtitle: 'Mode Pratinjau Contoh · Plot bidang Anda di Peta 2D untuk lokasi asli',
      originLat,
      originLon,
      areaM2: Math.abs(area2) / 2,
      perimM,
      vertices,
      edges,
      subParcels: [],
      pinpoint: { x: 0, z: 0, lat: originLat, lon: originLon },
      ...sizing,
      projector,
    };
  }

  return null;
}

// =========================================================================
// GROUND BASEMAP TILE STITCHER (HD CORS-safe CanvasTexture for Three.js)
// =========================================================================
export type GroundBasemapMode =
  | 'google_hybrid'
  | 'google_sat'
  | 'google_street'
  | 'google_terrain'
  | 'esri_sat'
  | 'osm'
  | 'schematic';

export interface GroundBasemapOption {
  id: GroundBasemapMode;
  label: string;
  shortLabel: string;
  hd?: boolean;
  description: string;
}

export const GROUND_BASEMAP_OPTIONS: GroundBasemapOption[] = [
  {
    id: 'google_hybrid',
    label: 'Google Hybrid HD',
    shortLabel: 'Google Hybrid',
    hd: true,
    description: 'Citra satelit HD Google + nama jalan & bangunan',
  },
  {
    id: 'google_sat',
    label: 'Google Satelit HD',
    shortLabel: 'Google Satelit',
    hd: true,
    description: 'Citra satelit udara HD Google murni tanpa label',
  },
  {
    id: 'google_street',
    label: 'Google Peta HD',
    shortLabel: 'Google Peta',
    hd: true,
    description: 'Peta jalan & fasilitas umum Google HD',
  },
  {
    id: 'google_terrain',
    label: 'Google Medan HD',
    shortLabel: 'Google Medan',
    hd: true,
    description: 'Peta kontur & topografi medan Google HD',
  },
  {
    id: 'esri_sat',
    label: 'Esri Satelit',
    shortLabel: 'Esri Satelit',
    description: 'Citra satelit ArcGIS World Imagery',
  },
  {
    id: 'osm',
    label: 'OpenStreetMap',
    shortLabel: 'OSM',
    description: 'Peta jalan standar OpenStreetMap',
  },
  {
    id: 'schematic',
    label: 'Polos (Skematik)',
    shortLabel: 'Polos',
    description: 'Permukaan polos tanpa citra peta',
  },
];

function lon2tileX(lon: number, zoom: number): number {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
}

function lat2tileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom)
  );
}

function tile2lon(x: number, zoom: number): number {
  return (x / Math.pow(2, zoom)) * 360 - 180;
}

function tile2lat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, zoom);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function isGoogleBasemap(mode: GroundBasemapMode): boolean {
  return (
    mode === 'google_hybrid' ||
    mode === 'google_sat' ||
    mode === 'google_street' ||
    mode === 'google_terrain'
  );
}

function getTileUrl(
  mode: Exclude<GroundBasemapMode, 'schematic'>,
  z: number,
  x: number,
  y: number
): string {
  const sub = Math.abs(x + y) % 4;
  switch (mode) {
    case 'google_hybrid':
      return `https://mt${sub}.google.com/vt/lyrs=y&hl=id&x=${x}&y=${y}&z=${z}&scale=2`;
    case 'google_sat':
      return `https://mt${sub}.google.com/vt/lyrs=s&hl=id&x=${x}&y=${y}&z=${z}&scale=2`;
    case 'google_street':
      return `https://mt${sub}.google.com/vt/lyrs=m&hl=id&x=${x}&y=${y}&z=${z}&scale=2`;
    case 'google_terrain':
      return `https://mt${sub}.google.com/vt/lyrs=p&hl=id&x=${x}&y=${y}&z=${z}&scale=2`;
    case 'esri_sat':
      return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
    case 'osm':
      return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  }
}

function loadCorsImage(
  url: string,
  signal?: AbortSignal,
  timeoutMs = 5500
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (!result) {
        img.onload = null;
        img.onerror = null;
        img.src = '';
      }
      resolve(result);
    };

    const onAbort = () => finish(null);
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    signal?.addEventListener('abort', onAbort, { once: true });

    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

// Small LRU cache of stitched basemap canvases so switching basemaps is instant without unbounded RAM growth
const groundCanvasCache = new Map<string, HTMLCanvasElement>();

function cacheGroundCanvas(key: string, canvas: HTMLCanvasElement): void {
  if (groundCanvasCache.has(key)) {
    groundCanvasCache.delete(key);
  }
  groundCanvasCache.set(key, canvas);
  if (groundCanvasCache.size > 4) {
    const oldestKey = groundCanvasCache.keys().next().value;
    if (oldestKey) groundCanvasCache.delete(oldestKey);
  }
}

async function stitchTilesAtZoom(
  mode: Exclude<GroundBasemapMode, 'schematic'>,
  zoom: number,
  westLon: number,
  eastLon: number,
  northLat: number,
  southLat: number,
  canvasSize: number,
  signal?: AbortSignal
): Promise<{ canvas: HTMLCanvasElement | null; successCount: number }> {
  const minTx = lon2tileX(westLon, zoom);
  const maxTx = lon2tileX(eastLon, zoom);
  const minTy = lat2tileY(northLat, zoom);
  const maxTy = lat2tileY(southLat, zoom);

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas: null, successCount: 0 };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const isDarkBasemap = mode === 'google_hybrid' || mode === 'google_sat' || mode === 'esri_sat';
  ctx.fillStyle = isDarkBasemap ? '#233126' : '#e5e7eb';
  ctx.fillRect(0, 0, canvasSize, canvasSize);

  const tasks: Array<{ tx: number; ty: number; promise: Promise<HTMLImageElement | null> }> = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      tasks.push({
        tx,
        ty,
        promise: loadCorsImage(getTileUrl(mode, zoom, tx, ty), signal),
      });
    }
  }

  const loaded = await Promise.all(
    tasks.map(async (t) => ({ tx: t.tx, ty: t.ty, img: await t.promise }))
  );
  if (signal?.aborted) return { canvas: null, successCount: 0 };

  let successCount = 0;
  const lonSpan = eastLon - westLon;
  const latSpan = northLat - southLat;

  for (const item of loaded) {
    if (!item.img) continue;
    successCount++;
    const tWest = tile2lon(item.tx, zoom);
    const tEast = tile2lon(item.tx + 1, zoom);
    const tNorth = tile2lat(item.ty, zoom);
    const tSouth = tile2lat(item.ty + 1, zoom);

    const dx = ((tWest - westLon) / lonSpan) * canvasSize;
    const dy = ((northLat - tNorth) / latSpan) * canvasSize;
    const dw = ((tEast - tWest) / lonSpan) * canvasSize;
    const dh = ((tNorth - tSouth) / latSpan) * canvasSize;

    // Slight +0.8px bleed eliminates hairline seams between tiles at 2048px HD
    ctx.drawImage(item.img, dx, dy, dw + 0.8, dh + 0.8);
  }

  return { canvas: successCount > 0 ? canvas : null, successCount };
}

/**
 * Stitches HD CORS-safe Google Maps (@2x 512px), Esri, or OSM map tiles onto a 2048px
 * HTMLCanvasElement aligned precisely to the Three.js tangent-plane ground square.
 */
export async function buildGroundTextureCanvas(
  originLat: number,
  originLon: number,
  groundSizeM: number,
  mode: Exclude<GroundBasemapMode, 'schematic'>,
  signal?: AbortSignal,
  maxTextureSize = 2048
): Promise<HTMLCanvasElement | null> {
  const canvasSize = maxTextureSize >= 2048 ? 2048 : 1024;
  const cacheKey = `${mode}|${originLat.toFixed(5)}|${originLon.toFixed(5)}|${Math.round(
    groundSizeM
  )}|${canvasSize}`;
  const cached = groundCanvasCache.get(cacheKey);
  if (cached) return cached;

  const mPerDegLat = 110574;
  const mPerDegLon = 111320 * Math.cos((originLat * Math.PI) / 180);
  const halfM = groundSizeM / 2;

  const westLon = originLon - halfM / mPerDegLon;
  const eastLon = originLon + halfM / mPerDegLon;
  const northLat = originLat + halfM / mPerDegLat;
  const southLat = originLat - halfM / mPerDegLat;

  // Choose HD zoom level: Google scale=2 tiles are 512×512px so 5x5–7x7 tiles exceed 2048px natively
  const maxTiles = isGoogleBasemap(mode) ? 49 : 64;
  let zoom = isGoogleBasemap(mode)
    ? groundSizeM <= 460
      ? 19
      : groundSizeM <= 820
      ? 18
      : 17
    : groundSizeM <= 550
    ? 18
    : groundSizeM <= 900
    ? 17
    : 16;

  while (zoom > 14) {
    const countX = lon2tileX(eastLon, zoom) - lon2tileX(westLon, zoom) + 1;
    const countY = lat2tileY(southLat, zoom) - lat2tileY(northLat, zoom) + 1;
    if (countX * countY <= maxTiles) break;
    zoom--;
  }

  let result = await stitchTilesAtZoom(
    mode,
    zoom,
    westLon,
    eastLon,
    northLat,
    southLat,
    canvasSize,
    signal
  );

  // Automatic fallback to zoom - 1 if high zoom imagery is unavailable in remote areas
  if (!signal?.aborted && !result.canvas && zoom > 15) {
    result = await stitchTilesAtZoom(
      mode,
      zoom - 1,
      westLon,
      eastLon,
      northLat,
      southLat,
      canvasSize,
      signal
    );
  }

  // Provider fallback if Google tiles fail CORS or rate-limit on kiosk/corporate networks
  if (!signal?.aborted && !result.canvas && isGoogleBasemap(mode)) {
    const fallbackMode: Exclude<GroundBasemapMode, 'schematic'> =
      mode === 'google_street' || mode === 'google_terrain' ? 'osm' : 'esri_sat';
    const fallbackZoom = Math.min(zoom, 17);
    result = await stitchTilesAtZoom(
      fallbackMode,
      fallbackZoom,
      westLon,
      eastLon,
      northLat,
      southLat,
      canvasSize,
      signal
    );
  }

  if (result.canvas && !signal?.aborted) {
    cacheGroundCanvas(cacheKey, result.canvas);
  }
  return result.canvas;
}

// =========================================================================
// REAL OPENSTREETMAP 3D CONTEXT LOADER (Buildings & Roads via Overpass API)
// =========================================================================
export interface OsmBuilding3D {
  id: number;
  name: string | null;
  points: LocalPointXZ[];
  heightM: number;
  isLandmark: boolean;
}

export interface OsmRoad3D {
  id: number;
  points: LocalPointXZ[];
  widthM: number;
}

export interface OsmContext3D {
  buildings: OsmBuilding3D[];
  roads: OsmRoad3D[];
  source: 'overpass' | 'empty';
}

const osmCache = new Map<string, OsmContext3D>();

const OVERPASS_ENDPOINTS = [
  WORKER_OVERPASS_URL,
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function estimateBuildingHeight(tags: Record<string, string>, points: LocalPointXZ[]): number {
  const rawHeight = tags['height'] || tags['building:height'];
  if (rawHeight) {
    const parsed = Number.parseFloat(rawHeight.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 260) {
      return parsed;
    }
  }
  const rawLevels = tags['building:levels'];
  if (rawLevels) {
    const levels = Number.parseFloat(rawLevels.replace(',', '.'));
    if (Number.isFinite(levels) && levels >= 1 && levels <= 75) {
      return Math.max(3.6, levels * 3.4);
    }
  }

  // Estimate modest realistic Indonesian building height from footprint area
  let area2 = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area2 += a.x * b.z - b.x * a.z;
  }
  const area = Math.abs(area2) / 2;
  const bType = (tags['building'] || '').toLowerCase();
  if (bType === 'commercial' || bType === 'office' || bType === 'hotel' || bType === 'apartments') {
    return area > 600 ? 18 : 11;
  }
  if (bType === 'mosque' || bType === 'church' || bType === 'public' || bType === 'school') {
    return 8.5;
  }
  if (area > 900) return 12;
  if (area > 300) return 7.5;
  return 4.8;
}

function estimateRoadWidth(highway: string): number {
  switch (highway) {
    case 'motorway':
    case 'trunk':
      return 12;
    case 'primary':
      return 9.5;
    case 'secondary':
      return 7.5;
    case 'tertiary':
      return 6;
    case 'residential':
    case 'unclassified':
      return 4.5;
    case 'service':
    case 'living_street':
      return 3.2;
    default:
      return 2.4;
  }
}

interface OverpassGeomPt {
  lat: number;
  lon: number;
}

interface OverpassElement {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: OverpassGeomPt[];
}

export async function fetchOsmContext3D(
  originLat: number,
  originLon: number,
  radiusM: number,
  signal?: AbortSignal
): Promise<OsmContext3D> {
  const safeRadius = Math.min(320, Math.max(150, Math.round(radiusM)));
  const cacheKey = `${originLat.toFixed(4)},${originLon.toFixed(4)},${safeRadius}`;
  const cached = osmCache.get(cacheKey);
  if (cached) return cached;

  const query = `[out:json][timeout:9];(way["building"](around:${safeRadius},${originLat},${originLon});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"](around:${safeRadius},${originLat},${originLon}););out body geom 280;`;

  const projector = createLocalProjector(originLat, originLon);

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) break;
    const timeoutCtrl = new AbortController();
    const timer = window.setTimeout(() => timeoutCtrl.abort(), 9500);
    const onOuterAbort = () => timeoutCtrl.abort();
    signal?.addEventListener('abort', onOuterAbort, { once: true });

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: timeoutCtrl.signal,
      });

      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: OverpassElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];

      const buildings: OsmBuilding3D[] = [];
      const roads: OsmRoad3D[] = [];

      for (const el of elements) {
        if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) {
          continue;
        }
        const tags = el.tags || {};
        if (tags['building'] && el.geometry.length >= 3) {
          const pts = el.geometry.map((g) => projector.latLonToLocal(g.lat, g.lon));
          // Drop duplicate closing point if identical to first
          if (
            pts.length > 3 &&
            Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
          ) {
            pts.pop();
          }
          if (pts.length >= 3) {
            const name = tags['name'] || null;
            buildings.push({
              id: el.id,
              name,
              points: pts,
              heightM: estimateBuildingHeight(tags, pts),
              isLandmark: Boolean(name),
            });
          }
        } else if (tags['highway']) {
          const pts = el.geometry.map((g) => projector.latLonToLocal(g.lat, g.lon));
          roads.push({
            id: el.id,
            points: pts,
            widthM: estimateRoadWidth(tags['highway']),
          });
        }
      }

      const result: OsmContext3D = {
        buildings: buildings.slice(0, 220),
        roads: roads.slice(0, 120),
        source: buildings.length > 0 || roads.length > 0 ? 'overpass' : 'empty',
      };
      if (osmCache.has(cacheKey)) osmCache.delete(cacheKey);
      osmCache.set(cacheKey, result);
      if (osmCache.size > 25) {
        const oldestKey = osmCache.keys().next().value;
        if (oldestKey) osmCache.delete(oldestKey);
      }
      return result;
    } catch {
      // Try next Overpass mirror
    } finally {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
    }
  }

  return { buildings: [], roads: [], source: 'empty' };
}
