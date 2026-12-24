import type { SketchPoint } from '../types';
import { haversineM } from './geometry';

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
}

export interface TerrainGrid3D {
  gridN: number; // e.g. 9 -> 9x9 = 81 samples
  groundSizeM: number;
  originElevationM: number;
  minElevationM: number;
  maxElevationM: number;
  reliefM: number;
  /** Row-major (iz * gridN + ix) elevation in meters relative to originElevationM */
  relHeightsM: number[];
  /** Absolute elevation in mdpl */
  absHeightsM: number[];
}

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

/**
 * Fetches elevation (mdpl) for up to 100 lat/lon coordinates in ONE free CORS-safe request
 * via Open-Meteo Elevation API (Copernicus DEM 90m/30m).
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
  const vals = await fetchOpenMeteoElevations(queryCoords, signal);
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

  // Also check diagonal across parcel if small (< 40m DEM grid may show same elevation on tiny parcels)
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
  };
}

/**
 * Fetches a 9×9 (81-point) elevation grid across `groundSizeM × groundSizeM` in ONE API call
 * for real 3D terrain mesh deformation and contour line generation.
 */
export async function fetchTerrainGrid3D(
  originLat: number,
  originLon: number,
  groundSizeM: number,
  signal?: AbortSignal
): Promise<TerrainGrid3D | null> {
  const gridN = 9;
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

  const absHeightsM = await fetchOpenMeteoElevations(coords, signal);
  if (!absHeightsM || absHeightsM.length !== gridN * gridN) return null;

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
  };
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
 * Marching-squares contour extractor over a resampled 28×28 terrain grid
 * to draw crisp topographic contour lines directly draped over the 3D terrain.
 */
export function buildContourSegments3D(
  grid: TerrainGrid3D,
  exaggeration = 1
): ContourSegment3D[] {
  if (grid.reliefM < 0.8) return [];

  // Choose clean contour interval (1m, 2m, 5m, 10m, or 20m)
  const interval =
    grid.reliefM <= 8 ? 1 : grid.reliefM <= 20 ? 2 : grid.reliefM <= 55 ? 5 : grid.reliefM <= 120 ? 10 : 20;

  const res = 28;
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
