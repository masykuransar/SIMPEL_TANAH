import type { DividedSubParcel, SketchPoint, SketchState } from '../types';
import { getSketchMetricPoints, type MetricPoint } from './geometry';

export type DivideOrientation = 'parallel' | 'perpendicular';
export type DivideStartSide = 'from_ref' | 'from_opposite';

export const SUB_PARCEL_COLORS = [
  '#2563eb', // Blue
  '#059669', // Emerald
  '#d97706', // Amber
  '#7c3aed', // Violet
  '#db2777', // Pink
  '#0891b2', // Cyan
  '#65a30d', // Lime
  '#ea580c', // Orange
];

function polygonSignedArea(pts: MetricPoint[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.mx * b.my - b.mx * a.my;
  }
  return sum / 2;
}

export function polygonAreaM2(pts: MetricPoint[]): number {
  return Math.abs(polygonSignedArea(pts));
}

export function polygonPerimM(pts: MetricPoint[]): number {
  if (pts.length < 2) return 0;
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    perim += Math.hypot(b.mx - a.mx, b.my - a.my);
  }
  return perim;
}

/**
 * Clean near-duplicate consecutive vertices.
 */
function cleanRing(pts: MetricPoint[], eps = 1e-5): MetricPoint[] {
  const out: MetricPoint[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p.mx - prev.mx, p.my - prev.my) > eps) {
      out.push(p);
    }
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first.mx - last.mx, first.my - last.my) <= eps) {
      out.pop();
    }
  }
  return out;
}

/**
 * Clips a polygon by half-plane: dot(P, normal) <= threshold (if keepLess = true)
 * or dot(P, normal) >= threshold (if keepLess = false).
 * Works cleanly for convex and mildly concave cadastral parcels.
 */
function clipPolygonByHalfPlane(
  poly: MetricPoint[],
  nx: number,
  ny: number,
  threshold: number,
  keepLess: boolean
): MetricPoint[] {
  if (poly.length < 3) return [];
  const evalFn = (p: MetricPoint) => {
    const d = p.mx * nx + p.my * ny - threshold;
    return keepLess ? -d : d; // >= 0 means inside
  };

  const output: MetricPoint[] = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const next = poly[(i + 1) % poly.length];
    const valCurr = evalFn(curr);
    const valNext = evalFn(next);
    const inCurr = valCurr >= -1e-9;
    const inNext = valNext >= -1e-9;

    if (inCurr && inNext) {
      output.push(next);
    } else if (inCurr && !inNext) {
      const t = valCurr / (valCurr - valNext);
      output.push({
        mx: curr.mx + t * (next.mx - curr.mx),
        my: curr.my + t * (next.my - curr.my),
      });
    } else if (!inCurr && inNext) {
      const t = valCurr / (valCurr - valNext);
      output.push({
        mx: curr.mx + t * (next.mx - curr.mx),
        my: curr.my + t * (next.my - curr.my),
      });
      output.push(next);
    }
  }

  return cleanRing(output);
}

/**
 * Convert metric points back to SketchPoint (Geo WGS84 or Local Meter).
 */
function metricToSketchPoints(
  mpts: MetricPoint[],
  sketch: SketchState,
  centroid: { lat: number; lon: number; mPerDegLat: number; mPerDegLon: number } | null
): SketchPoint[] {
  if (sketch.mode === 'geo' && centroid) {
    return mpts.map((p) => ({
      x: centroid.lon + p.mx / centroid.mPerDegLon,
      y: centroid.lat + p.my / centroid.mPerDegLat,
    }));
  }
  return mpts.map((p) => ({
    x: Number(p.mx.toFixed(3)),
    y: Number(p.my.toFixed(3)),
  }));
}

/**
 * Compute unit sweep normal vector from chosen reference edge (P[edgeIdx] -> P[(edgeIdx+1)%n]).
 * - If orientation === 'parallel': cut lines are PARALLEL to the reference edge,
 *   so we sweep along the vector PERPENDICULAR to the edge (pointing into the polygon).
 * - If orientation === 'perpendicular': cut lines are PERPENDICULAR to the reference edge,
 *   so we sweep ALONG the reference edge direction (from P[edgeIdx] toward P[edgeIdx+1]).
 */
function getSweepNormal(
  mpts: MetricPoint[],
  edgeIdx: number,
  orientation: DivideOrientation,
  startSide: DivideStartSide
): { nx: number; ny: number } {
  const n = mpts.length;
  const idx = ((edgeIdx % n) + n) % n;
  const a = mpts[idx];
  const b = mpts[(idx + 1) % n];
  const dx = b.mx - a.mx;
  const dy = b.my - a.my;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  let nx: number;
  let ny: number;

  if (orientation === 'perpendicular') {
    // Sweep along edge direction A -> B
    nx = ux;
    ny = uy;
  } else {
    // Cut lines parallel to edge AB -> sweep perpendicular into the polygon interior
    const sArea = polygonSignedArea(mpts);
    // For CCW (sArea > 0), inward normal is (-uy, ux); for CW (sArea < 0), inward normal is (uy, -ux)
    nx = sArea >= 0 ? -uy : uy;
    ny = sArea >= 0 ? ux : -ux;
  }

  if (startSide === 'from_opposite') {
    nx = -nx;
    ny = -ny;
  }

  return { nx, ny };
}

/**
 * Binary search threshold t along (nx, ny) such that clipPolygonByHalfPlane(poly, nx, ny, t, true)
 * has area equal to targetArea.
 */
function findCutThresholdForArea(
  poly: MetricPoint[],
  nx: number,
  ny: number,
  targetArea: number
): number {
  const projs = poly.map((p) => p.mx * nx + p.my * ny);
  let lo = Math.min(...projs);
  let hi = Math.max(...projs);

  for (let iter = 0; iter < 48; iter++) {
    const mid = (lo + hi) / 2;
    const leftPoly = clipPolygonByHalfPlane(poly, nx, ny, mid, true);
    const area = polygonAreaM2(leftPoly);
    if (Math.abs(area - targetArea) < 0.005) {
      return mid;
    }
    if (area < targetArea) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

export interface DivideResult {
  ok: boolean;
  error?: string;
  subParcels: DividedSubParcel[];
}

/**
 * Divide polygon into N equal-area sub-parcels using a chosen reference edge.
 */
export function divideParcelEqualParts(
  sketch: SketchState,
  edgeIdx: number,
  partsCount: number,
  orientation: DivideOrientation,
  startSide: DivideStartSide = 'from_ref'
): DivideResult {
  const { mpts, centroid } = getSketchMetricPoints(sketch);
  if (mpts.length < 3) {
    return { ok: false, error: 'Poligon membutuhkan minimal 3 titik sudut.', subParcels: [] };
  }
  const n = Math.max(2, Math.min(50, Math.floor(partsCount)));
  const totalArea = polygonAreaM2(mpts);
  if (totalArea < 0.5) {
    return { ok: false, error: 'Luas poligon terlalu kecil untuk dibagi.', subParcels: [] };
  }

  const targetAreas = Array.from({ length: n }, () => totalArea / n);
  return divideParcelByTargetAreas(sketch, edgeIdx, targetAreas, orientation, startSide, false);
}

/**
 * Divide polygon into sub-parcels matching explicit target areas (in m²).
 * If includeRemainder is true and sum(areas) < totalArea, appends a final "Sisa" sub-parcel.
 */
export function divideParcelByTargetAreas(
  sketch: SketchState,
  edgeIdx: number,
  targetAreasM2: number[],
  orientation: DivideOrientation,
  startSide: DivideStartSide = 'from_ref',
  includeRemainder = true
): DivideResult {
  const { mpts, centroid } = getSketchMetricPoints(sketch);
  if (mpts.length < 3) {
    return { ok: false, error: 'Poligon membutuhkan minimal 3 titik sudut.', subParcels: [] };
  }

  const totalArea = polygonAreaM2(mpts);
  const validTargets = targetAreasM2.filter((a) => Number.isFinite(a) && a > 0.1);
  if (!validTargets.length) {
    return { ok: false, error: 'Masukkan minimal satu target luas (m²) yang valid.', subParcels: [] };
  }

  const requestedSum = validTargets.reduce((s, v) => s + v, 0);
  if (requestedSum > totalArea + 0.5) {
    return {
      ok: false,
      error: `Total luas yang diminta (${requestedSum.toFixed(1)} m²) melebihi luas bidang induk (${totalArea.toFixed(1)} m²).`,
      subParcels: [],
    };
  }

  const { nx, ny } = getSweepNormal(mpts, edgeIdx, orientation, startSide);

  let remaining: MetricPoint[] = [...mpts];
  const results: DividedSubParcel[] = [];

  for (let i = 0; i < validTargets.length; i++) {
    const reqArea = validTargets[i];
    const remArea = polygonAreaM2(remaining);
    if (remArea < 0.2) break;

    const isLastExact =
      i === validTargets.length - 1 && (!includeRemainder || Math.abs(remArea - reqArea) < 0.5);

    if (isLastExact || reqArea >= remArea - 0.1) {
      results.push({
        id: `kav_${i + 1}`,
        label: `Kavling ${i + 1}`,
        points: metricToSketchPoints(remaining, sketch, centroid),
        area: remArea,
        perim: polygonPerimM(remaining),
        color: SUB_PARCEL_COLORS[i % SUB_PARCEL_COLORS.length],
      });
      remaining = [];
      break;
    }

    const threshold = findCutThresholdForArea(remaining, nx, ny, reqArea);
    const slice = clipPolygonByHalfPlane(remaining, nx, ny, threshold, true);
    const nextRem = clipPolygonByHalfPlane(remaining, nx, ny, threshold, false);

    if (slice.length >= 3) {
      results.push({
        id: `kav_${i + 1}`,
        label: `Kavling ${i + 1}`,
        points: metricToSketchPoints(slice, sketch, centroid),
        area: polygonAreaM2(slice),
        perim: polygonPerimM(slice),
        color: SUB_PARCEL_COLORS[i % SUB_PARCEL_COLORS.length],
      });
    }
    remaining = nextRem;
  }

  if (includeRemainder && remaining.length >= 3 && polygonAreaM2(remaining) >= 0.5) {
    const idx = results.length;
    results.push({
      id: `kav_sisa`,
      label: `Sisa (Kavling ${idx + 1})`,
      points: metricToSketchPoints(remaining, sketch, centroid),
      area: polygonAreaM2(remaining),
      perim: polygonPerimM(remaining),
      color: SUB_PARCEL_COLORS[idx % SUB_PARCEL_COLORS.length],
    });
  }

  if (results.length < 2) {
    return {
      ok: false,
      error: 'Pembagian tidak menghasilkan minimal 2 bagian. Periksa target luas terhadap luas total bidang.',
      subParcels: [],
    };
  }

  return { ok: true, subParcels: results };
}

/**
 * Split a polygon (or existing sub-parcels) manually using a 2+ point line drawn on the map.
 * Uses the line direction from first to last drawn cut point as an infinite cutting line
 * (or chained cuts for multi-segment polylines).
 */
export function divideParcelByManualLine(
  sketch: SketchState,
  cutLinePoints: SketchPoint[],
  splitExistingSubParcels = true
): DivideResult {
  if (sketch.points.length < 3) {
    return { ok: false, error: 'Poligon bidang induk membutuhkan minimal 3 titik.', subParcels: [] };
  }
  if (cutLinePoints.length < 2) {
    return { ok: false, error: 'Gambar minimal 2 titik garis potong melintasi bidang.', subParcels: [] };
  }

  const { mpts, centroid } = getSketchMetricPoints(sketch);
  const toMetric = (p: SketchPoint): MetricPoint => {
    if (sketch.mode === 'geo' && centroid) {
      return {
        mx: (p.x - centroid.lon) * centroid.mPerDegLon,
        my: (p.y - centroid.lat) * centroid.mPerDegLat,
      };
    }
    return { mx: p.x, my: p.y };
  };

  // Start either from existing sub-parcels (so user can make multiple manual cuts!) or parent polygon
  let workingPolys: MetricPoint[][] =
    splitExistingSubParcels && sketch.subParcels && sketch.subParcels.length >= 2
      ? sketch.subParcels.map((sp) => sp.points.map(toMetric))
      : [mpts];

  // Cut using the overall line from first to last point (or each segment if 2 points)
  const pStart = toMetric(cutLinePoints[0]);
  const pEnd = toMetric(cutLinePoints[cutLinePoints.length - 1]);
  const dx = pEnd.mx - pStart.mx;
  const dy = pEnd.my - pStart.my;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) {
    return { ok: false, error: 'Garis potong terlalu pendek. Klik dua titik yang berjauhan melintasi bidang.', subParcels: [] };
  }

  const nx = -dy / len;
  const ny = dx / len;
  const threshold = pStart.mx * nx + pStart.my * ny;

  const nextPolys: MetricPoint[][] = [];
  let didSplitAny = false;

  for (const poly of workingPolys) {
    const left = clipPolygonByHalfPlane(poly, nx, ny, threshold, true);
    const right = clipPolygonByHalfPlane(poly, nx, ny, threshold, false);
    const aL = polygonAreaM2(left);
    const aR = polygonAreaM2(right);

    if (left.length >= 3 && right.length >= 3 && aL >= 0.2 && aR >= 0.2) {
      nextPolys.push(left, right);
      didSplitAny = true;
    } else {
      nextPolys.push(poly);
    }
  }

  if (!didSplitAny) {
    return {
      ok: false,
      error: 'Garis potong tidak membelah bidang. Pastikan garis potong melintasi area di dalam poligon.',
      subParcels: [],
    };
  }

  const results: DividedSubParcel[] = nextPolys.map((poly, idx) => ({
    id: `kav_manual_${idx + 1}`,
    label: `Kavling ${idx + 1}`,
    points: metricToSketchPoints(poly, sketch, centroid),
    area: polygonAreaM2(poly),
    perim: polygonPerimM(poly),
    color: SUB_PARCEL_COLORS[idx % SUB_PARCEL_COLORS.length],
  }));

  return { ok: true, subParcels: results };
}

/**
 * Build a multi-feature GeoJSON containing all divided sub-parcels.
 */
export function buildSubParcelsGeoJson(
  subParcels: DividedSubParcel[],
  meta: { nama?: string; kel?: string; kec?: string; noHak?: string; serviceId?: string }
): string {
  const totalArea = subParcels.reduce((s, p) => s + p.area, 0);
  const features = subParcels.map((sp, idx) => {
    const ring = sp.points.map((p) => [p.x, p.y]);
    if (ring.length >= 3) ring.push(ring[0]);
    return {
      type: 'Feature',
      properties: {
        nomor: idx + 1,
        kavling: sp.label,
        luas_m2: Number(sp.area.toFixed(2)),
        persen_luas: totalArea > 0 ? Number(((sp.area / totalArea) * 100).toFixed(2)) : 0,
        keliling_m: Number(sp.perim.toFixed(2)),
        pemohon: meta.nama || '-',
        kelurahan: meta.kel || '-',
        kecamatan: meta.kec || '-',
        no_hak: meta.noHak || '-',
        layanan: meta.serviceId || '-',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
    };
  });

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      features,
    },
    null,
    2
  );
}
