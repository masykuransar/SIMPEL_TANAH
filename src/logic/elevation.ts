import type { SketchPoint } from '../types';
import { haversineM } from './geometry';

export type ElevationSource = 'aws_terrarium' | 'open_meteo';

export interface ParcelElevationSummary {
  vertexElevationsM: number[];
  centroidElevationM: number;
  minElevationM: number;
  maxElevationM: number;
  reliefM: number;
  avgSlopePct: number;
  maxSlopePct: number;
  slopeCategory: string;
  slopeTone: 'healthy' | 'info' | 'warning' | 'danger';
  source: ElevationSource;
}

export interface TerrainGrid3D {
  gridN: number; // 25 for AWS Terrarium (625 samples), 9 for Open-Meteo fallback (81 samples)
  groundSizeM: number;
  originElevationM: number;
  minElevationM: number;
  maxElevationM: number;
  reliefM: number;
  /** Row-major (iz * gridN + ix) elevation in meters relative to originElevationM */
  relHeightsM: number[];
  /** Absolute elevation in mdpl */
  absHeightsM: number[];
  source: ElevationSource;
}

const TERRARIUM_TILE_SIZE = 256;
const TERRARIUM_ZOOM = 14;
const TERRARIUM_BASE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const MAX_TERRARIUM_CACHE_TILES = 16;

// LRU cache of decoded 256x256 Float32 elevation tiles (each tile ≈ 256 KB)
const terrariumTileCache = new Map<string, Float32Array>();
const inFlightTerrariumTiles = new Map<string, Promise<Float32Array | null>>();
const elevCache = new Map<string, number[]>();

export function classifySlope(slopePct: number): {
  label: string;
  tone: 'healthy' | 'info' | 'warning' | 'danger';
} {
  if (slopePct < 3) return { label: 'Datar (0–3%) · Ideal Bangun', tone: 'healthy' };
  if (slopePct < 8) return { label: 'Landai (3–8%) · Sangat Layak', tone: 'healthy' };
  if (slopePct < 15) return { label: 'Miring (8–15%) · Perlu Cut & Fill Ringan', tone: 'info' };
  if (slopePct < 25) return { label: 'Agak Curam (15–25%) · Perlu Dinding Penahan', tone: 'warning' };
  return { label: 'Curam (> 25%) · Waspada Longsor / Terasering', tone: 'danger' };
}

function latLonToGlobalPixel(
  lat: number,
  lon: number,
  zoom: number
): { px: number; py: number } {
  const n = Math.pow(2, zoom);
  const scale = n * TERRARIUM_TILE_SIZE;
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const px = ((lon + 180) / 360) * scale;
  const py = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { px, py };
}

function cacheTerrariumTile(key: string, grid: Float32Array): void {
  if (terrariumTileCache.has(key)) {
    terrariumTileCache.delete(key);
  }
  terrariumTileCache.set(key, grid);
  if (terrariumTileCache.size > MAX_TERRARIUM_CACHE_TILES) {
    const oldest = terrariumTileCache.keys().next().value;
    if (oldest) terrariumTileCache.delete(oldest);
  }
}

function loadTerrariumTileInternal(z: number, tx: number, ty: number): Promise<Float32Array | null> {
  const n = Math.pow(2, z);
  const wrappedTx = ((tx % n) + n) % n;
  if (ty < 0 || ty >= n) return Promise.resolve(null);

  const key = `${z}/${wrappedTx}/${ty}`;
  const cached = terrariumTileCache.get(key);
  if (cached) {
    // Touch LRU order
    terrariumTileCache.delete(key);
    terrariumTileCache.set(key, cached);
    return Promise.resolve(cached);
  }

  const inFlight = inFlightTerrariumTiles.get(key);
  if (inFlight) return inFlight;

  const promise = new Promise<Float32Array | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    let settled = false;

    const finish = (result: Float32Array | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      inFlightTerrariumTiles.delete(key);
      if (result) {
        cacheTerrariumTile(key, result);
      } else {
        img.onload = null;
        img.onerror = null;
        img.src = '';
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), 6500);

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = TERRARIUM_TILE_SIZE;
        canvas.height = TERRARIUM_TILE_SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(img, 0, 0, TERRARIUM_TILE_SIZE, TERRARIUM_TILE_SIZE);
        const rgba = ctx.getImageData(0, 0, TERRARIUM_TILE_SIZE, TERRARIUM_TILE_SIZE).data;
        const heights = new Float32Array(TERRARIUM_TILE_SIZE * TERRARIUM_TILE_SIZE);

        for (let i = 0; i < heights.length; i++) {
          const off = i * 4;
          const r = rgba[off];
          const g = rgba[off + 1];
          const b = rgba[off + 2];
          // Official Mapzen/Tilezen Terrarium decoding formula (meters)
          const h = r * 256 + g + b / 256 - 32768;
          heights[i] = Number.isFinite(h) && h > -11000 && h < 9000 ? h : 0;
        }
        finish(heights);
      } catch {
        finish(null);
      }
    };

    img.onerror = () => finish(null);
    img.src = `${TERRARIUM_BASE_URL}/${z}/${wrappedTx}/${ty}.png`;
  });

  inFlightTerrariumTiles.set(key, promise);
  return promise;
}

function waitWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T | null> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.resolve(null);
  return new Promise((resolve) => {
    const onAbort = () => resolve(null);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      () => {
        signal.removeEventListener('abort', onAbort);
        resolve(null);
      }
    );
  });
}

function sampleTileGridBilinear(
  tiles: Map<string, Float32Array>,
  z: number,
  px: number,
  py: number
): number | null {
  const n = Math.pow(2, z);
  const maxPx = n * TERRARIUM_TILE_SIZE;
  const cx = px - 0.5;
  const cy = Math.max(0, Math.min(maxPx - 1, py - 0.5));

  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = x0 + 1;
  const y1 = Math.min(maxPx - 1, y0 + 1);
  const tx = cx - x0;
  const tz = cy - y0;

  const readPixel = (gx: number, gy: number): number | null => {
    const wrappedX = ((gx % maxPx) + maxPx) % maxPx;
    const tileX = Math.floor(wrappedX / TERRARIUM_TILE_SIZE);
    const tileY = Math.floor(gy / TERRARIUM_TILE_SIZE);
    const tile = tiles.get(`${z}/${tileX}/${tileY}`);
    if (!tile) return null;
    const lx = wrappedX % TERRARIUM_TILE_SIZE;
    const ly = gy % TERRARIUM_TILE_SIZE;
    return tile[ly * TERRARIUM_TILE_SIZE + lx];
  };

  const h00 = readPixel(x0, y0);
  const h10 = readPixel(x1, y0);
  const h01 = readPixel(x0, y1);
  const h11 = readPixel(x1, y1);

  if (h00 === null || h10 === null || h01 === null || h11 === null) return null;
  const top = h00 * (1 - tx) + h10 * tx;
  const bot = h01 * (1 - tx) + h11 * tx;
  return top * (1 - tz) + bot * tz;
}

/**
 * Fetches high-detail elevation (mdpl) from AWS Terrain Tiles (Terrarium PNG, CORS-safe, no API key)
 * with smooth sub-pixel bilinear interpolation across tile boundaries.
 */
export async function fetchTerrariumElevations(
  coords: Array<{ lat: number; lon: number }>,
  signal?: AbortSignal,
  zoom = TERRARIUM_ZOOM
): Promise<number[] | null> {
  if (coords.length === 0) return [];
  const n = Math.pow(2, zoom);
  const maxTileX = n;

  const globalPts = coords.map((c) => latLonToGlobalPixel(c.lat, c.lon, zoom));
  const neededKeys = new Map<string, { tx: number; ty: number }>();

  for (const pt of globalPts) {
    const x0 = Math.floor(pt.px - 0.5);
    const y0 = Math.floor(pt.py - 0.5);
    for (const gx of [x0, x0 + 1]) {
      for (const gy of [y0, y0 + 1]) {
        const tx = ((Math.floor(gx / TERRARIUM_TILE_SIZE) % maxTileX) + maxTileX) % maxTileX;
        const ty = Math.max(0, Math.min(n - 1, Math.floor(gy / TERRARIUM_TILE_SIZE)));
        const key = `${zoom}/${tx}/${ty}`;
        if (!neededKeys.has(key)) neededKeys.set(key, { tx, ty });
      }
    }
  }

  const entries = Array.from(neededKeys.entries());
  const loaded = await waitWithAbort(
    Promise.all(entries.map(([, { tx, ty }]) => loadTerrariumTileInternal(zoom, tx, ty))),
    signal
  );
  if (!loaded || signal?.aborted) return null;

  const tiles = new Map<string, Float32Array>();
  for (let i = 0; i < entries.length; i++) {
    const data = loaded[i];
    if (!data) return null; // Any missing tile triggers clean fallback
    tiles.set(entries[i][0], data);
  }

  const vals: number[] = [];
  for (const pt of globalPts) {
    const h = sampleTileGridBilinear(tiles, zoom, pt.px, pt.py);
    if (h === null || !Number.isFinite(h)) return null;
    vals.push(h);
  }
  return vals;
}

/**
 * Fallback elevation provider: Open-Meteo Elevation API (Copernicus DEM 90m/30m),
 * up to 100 coordinates per request.
 */
export async function fetchOpenMeteoElevations(
  coords: Array<{ lat: number; lon: number }>,
  signal?: AbortSignal
): Promise<number[] | null> {
  if (coords.length === 0) return [];
  const safeCoords = coords.slice(0, 100);
  const key = safeCoords.map((c) => `${c.lat.toFixed(5)},${c.lon.toFixed(5)}`).join('|');
  const cached = elevCache.get(key);
  if (cached) return cached;

  const lats = safeCoords.map((c) => c.lat.toFixed(5)).join(',');
  const lons = safeCoords.map((c) => c.lon.toFixed(5)).join(',');
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;

  const timeoutCtrl = new AbortController();
  const timer = window.setTimeout(() => timeoutCtrl.abort(), 7500);
  const onOuterAbort = () => timeoutCtrl.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const res = await fetch(url, { signal: timeoutCtrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as { elevation?: unknown };
    if (!Array.isArray(json.elevation) || json.elevation.length !== safeCoords.length) {
      return null;
    }
    const vals = json.elevation.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
    elevCache.set(key, vals);
    if (elevCache.size > 24) {
      const oldest = elevCache.keys().next().value;
      if (oldest) elevCache.delete(oldest);
    }
    return vals;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

/**
 * Computes real elevation (mdpl) & slope (%) for all parcel vertices and centroid.
 * Primary: AWS Terrain Tiles (Terrarium PNG, cached in-memory).
 * Fallback: Open-Meteo Elevation API.
 */
export async function fetchParcelElevationSummary(
  points: SketchPoint[],
  centroid: { lat: number; lon: number },
  signal?: AbortSignal
): Promise<ParcelElevationSummary | null> {
  const queryCoords: Array<{ lat: number; lon: number }> = [
    { lat: centroid.lat, lon: centroid.lon },
    ...points.map((p) => ({ lat: p.y, lon: p.x })),
  ];

  let source: ElevationSource = 'aws_terrarium';
  let vals = await fetchTerrariumElevations(queryCoords, signal);
  if (signal?.aborted) return null;

  if (!vals || vals.length !== queryCoords.length) {
    source = 'open_meteo';
    vals = await fetchOpenMeteoElevations(queryCoords, signal);
  }
  if (!vals || vals.length === 0) return null;

  const centroidElevationM = vals[0];
  const vertexElevationsM = vals.slice(1);
  const all = vertexElevationsM.length > 0 ? vertexElevationsM : [centroidElevationM];
  const minElevationM = Math.min(...all, centroidElevationM);
  const maxElevationM = Math.max(...all, centroidElevationM);
  const reliefM = maxElevationM - minElevationM;

  let maxSlopePct = 0;
  let slopeSum = 0;
  let slopeCount = 0;

  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dist = haversineM(a.y, a.x, b.y, b.x);
    if (dist > 1 && i < vertexElevationsM.length && (i + 1) % points.length < vertexElevationsM.length) {
      const dh = Math.abs(
        vertexElevationsM[i] - vertexElevationsM[(i + 1) % vertexElevationsM.length]
      );
      const pct = (dh / dist) * 100;
      if (pct > maxSlopePct) maxSlopePct = pct;
      slopeSum += pct;
      slopeCount++;
    }
  }

  // Also check diagonal across parcel if small
  if (points.length >= 2) {
    let maxSpan = 0;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const d = haversineM(points[i].y, points[i].x, points[j].y, points[j].x);
        if (d > maxSpan) maxSpan = d;
      }
    }
    if (maxSpan > 1) {
      const overallPct = (reliefM / maxSpan) * 100;
      if (overallPct > maxSlopePct) maxSlopePct = overallPct;
    }
  }

  const avgSlopePct = slopeCount > 0 ? slopeSum / slopeCount : maxSlopePct;
  const cls = classifySlope(maxSlopePct);

  return {
    vertexElevationsM,
    centroidElevationM,
    minElevationM,
    maxElevationM,
    reliefM,
    avgSlopePct,
    maxSlopePct,
    slopeCategory: cls.label,
    slopeTone: cls.tone,
    source,
  };
}

function buildGridCoords(
  originLat: number,
  originLon: number,
  groundSizeM: number,
  gridN: number
): Array<{ lat: number; lon: number }> {
  const halfM = groundSizeM / 2;
  const mPerDegLat = 110574;
  const mPerDegLon = 111320 * Math.cos((originLat * Math.PI) / 180) || 111320;
  const coords: Array<{ lat: number; lon: number }> = [];

  for (let iz = 0; iz < gridN; iz++) {
    // iz = 0 -> North (-halfM in Z -> +halfM in lat)
    const z = -halfM + (iz / (gridN - 1)) * groundSizeM;
    const lat = originLat - z / mPerDegLat;
    for (let ix = 0; ix < gridN; ix++) {
      const x = -halfM + (ix / (gridN - 1)) * groundSizeM;
      const lon = originLon + x / mPerDegLon;
      coords.push({ lat, lon });
    }
  }
  return coords;
}

function finalizeTerrainGrid(
  absHeightsM: number[],
  gridN: number,
  groundSizeM: number,
  source: ElevationSource
): TerrainGrid3D {
  const centerIdx = Math.floor(gridN / 2) * gridN + Math.floor(gridN / 2);
  const originElevationM = absHeightsM[centerIdx];
  const minElevationM = Math.min(...absHeightsM);
  const maxElevationM = Math.max(...absHeightsM);
  const relHeightsM = absHeightsM.map((h) => h - originElevationM);

  return {
    gridN,
    groundSizeM,
    originElevationM,
    minElevationM,
    maxElevationM,
    reliefM: maxElevationM - minElevationM,
    relHeightsM,
    absHeightsM,
    source,
  };
}

/**
 * Fetches a high-detail elevation grid across `groundSizeM × groundSizeM`:
 * - Primary: AWS Terrain Tiles (Terrarium PNG, z=14) sampled to a crisp 25×25 (625-point) grid
 *   entirely in browser memory from 1–4 cached PNG tiles.
 * - Fallback: Open-Meteo Elevation API (9×9 = 81 points) if AWS tiles cannot be reached.
 */
export async function fetchTerrainGrid3D(
  originLat: number,
  originLon: number,
  groundSizeM: number,
  signal?: AbortSignal
): Promise<TerrainGrid3D | null> {
  // Primary: 25×25 grid from AWS Terrarium PNG
  const hiGridN = 25;
  const hiCoords = buildGridCoords(originLat, originLon, groundSizeM, hiGridN);
  const terrariumVals = await fetchTerrariumElevations(hiCoords, signal);
  if (signal?.aborted) return null;

  if (terrariumVals && terrariumVals.length === hiGridN * hiGridN) {
    return finalizeTerrainGrid(terrariumVals, hiGridN, groundSizeM, 'aws_terrarium');
  }

  // Fallback: 9×9 grid from Open-Meteo DEM
  const fbGridN = 9;
  const fbCoords = buildGridCoords(originLat, originLon, groundSizeM, fbGridN);
  const meteoVals = await fetchOpenMeteoElevations(fbCoords, signal);
  if (!meteoVals || meteoVals.length !== fbGridN * fbGridN) return null;

  return finalizeTerrainGrid(meteoVals, fbGridN, groundSizeM, 'open_meteo');
}

/**
 * Smooth bilinear interpolation of terrain elevation at local 3D world coordinate (x, z).
 * Returns relative height in meters (scaled by `exaggeration`).
 */
export function sampleTerrainHeight(
  grid: TerrainGrid3D | null,
  x: number,
  z: number,
  exaggeration = 1
): number {
  if (!grid || exaggeration <= 0) return 0;
  const { gridN, groundSizeM, relHeightsM } = grid;
  const half = groundSizeM / 2;

  const u = Math.max(0, Math.min(1, (x + half) / groundSizeM)) * (gridN - 1);
  const v = Math.max(0, Math.min(1, (z + half) / groundSizeM)) * (gridN - 1);

  const ix0 = Math.min(gridN - 2, Math.floor(u));
  const iz0 = Math.min(gridN - 2, Math.floor(v));
  const tx = u - ix0;
  const tz = v - iz0;

  const h00 = relHeightsM[iz0 * gridN + ix0];
  const h10 = relHeightsM[iz0 * gridN + (ix0 + 1)];
  const h01 = relHeightsM[(iz0 + 1) * gridN + ix0];
  const h11 = relHeightsM[(iz0 + 1) * gridN + (ix0 + 1)];

  const top = h00 * (1 - tx) + h10 * tx;
  const bot = h01 * (1 - tx) + h11 * tx;
  return (top * (1 - tz) + bot * tz) * exaggeration;
}

export interface ContourSegment3D {
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  isMajor: boolean;
}

/**
 * Marching-squares contour extractor over a 48×48 (AWS Terrarium) or 28×28 (fallback) terrain grid
 * to draw crisp topographic contour lines directly draped over the 3D terrain mesh.
 */
export function buildContourSegments3D(
  grid: TerrainGrid3D,
  exaggeration = 1
): ContourSegment3D[] {
  if (grid.reliefM < 0.8) return [];

  // Choose clean contour interval (1m, 2m, 5m, 10m, or 20m)
  const interval =
    grid.reliefM <= 8 ? 1 : grid.reliefM <= 20 ? 2 : grid.reliefM <= 55 ? 5 : grid.reliefM <= 120 ? 10 : 20;

  const res = grid.gridN >= 25 ? 48 : 28;
  const half = grid.groundSizeM / 2;
  const step = grid.groundSizeM / res;
  const absGrid: number[][] = [];
  for (let r = 0; r <= res; r++) {
    const row: number[] = [];
    const z = -half + r * step;
    for (let c = 0; c <= res; c++) {
      const x = -half + c * step;
      row.push(grid.originElevationM + sampleTerrainHeight(grid, x, z, 1));
    }
    absGrid.push(row);
  }

  const startLevel = Math.ceil(grid.minElevationM / interval) * interval;
  const endLevel = Math.floor(grid.maxElevationM / interval) * interval;
  const segments: ContourSegment3D[] = [];

  for (let level = startLevel; level <= endLevel; level += interval) {
    const isMajor = Math.round(level / interval) % 5 === 0;
    const relY = (level - grid.originElevationM) * exaggeration + 0.14;

    for (let r = 0; r < res; r++) {
      const z0 = -half + r * step;
      const z1 = z0 + step;
      for (let c = 0; c < res; c++) {
        const x0 = -half + c * step;
        const x1 = x0 + step;

        const v00 = absGrid[r][c];
        const v10 = absGrid[r][c + 1];
        const v11 = absGrid[r + 1][c + 1];
        const v01 = absGrid[r + 1][c];

        const crossings: Array<{ x: number; z: number }> = [];
        const checkEdge = (
          ax: number,
          az: number,
          va: number,
          bx: number,
          bz: number,
          vb: number
        ) => {
          if ((va < level && vb >= level) || (vb < level && va >= level)) {
            const t = (level - va) / (vb - va || 1e-6);
            crossings.push({ x: ax + t * (bx - ax), z: az + t * (bz - az) });
          }
        };

        checkEdge(x0, z0, v00, x1, z0, v10);
        checkEdge(x1, z0, v10, x1, z1, v11);
        checkEdge(x1, z1, v11, x0, z1, v01);
        checkEdge(x0, z1, v01, x0, z0, v00);

        if (crossings.length >= 2) {
          segments.push({
            x1: crossings[0].x,
            y1: relY,
            z1: crossings[0].z,
            x2: crossings[1].x,
            y2: relY,
            z2: crossings[1].z,
            isMajor,
          });
        }
      }
    }
  }

  return segments;
}
