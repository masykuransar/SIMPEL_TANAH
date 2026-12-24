import type { SketchPoint } from '../types';

export interface SurveyLegInput {
  id: string;
  lengthM: number;
  azimuthDeg: number; // 0 = Utara, 90 = Timur, 180 = Selatan, 270 = Barat
}

export interface BearingTraversalResult {
  points: SketchPoint[]; // WGS84 { x: lon, y: lat }
  localPoints: Array<{ x: number; y: number }>; // Meters (+X East, +Y North)
  closureErrorM: number;
  perimeterM: number;
  areaM2: number;
  closureRatioText: string;
}

/**
 * Rekonstruksi poligon bidang tanah dari tabel Jarak (m) & Azimuth (°) pada Surat Ukur / GS,
 * lengkap dengan opsi koreksi tutup poligon (Bowditch Compass Rule) dan rotasi/anchor ke WGS84.
 */
export function buildPolygonFromBearingDistances(
  legs: SurveyLegInput[],
  anchor: { lat: number; lon: number },
  opts: { rotationDeg?: number; applyBowditchClosure?: boolean } = {}
): BearingTraversalResult | null {
  const validLegs = legs.filter(
    (l) => Number.isFinite(l.lengthM) && l.lengthM > 0.05 && Number.isFinite(l.azimuthDeg)
  );
  if (validLegs.length < 3) return null;

  const rot = opts.rotationDeg ?? 0;
  const applyClosure = opts.applyBowditchClosure ?? true;

  const rawPts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let totalPerim = 0;

  for (const leg of validLegs) {
    const azRad = (((leg.azimuthDeg + rot) % 360) * Math.PI) / 180;
    const prev = rawPts[rawPts.length - 1];
    // Azimuth clockwise from North (+Y)
    const dx = leg.lengthM * Math.sin(azRad);
    const dy = leg.lengthM * Math.cos(azRad);
    rawPts.push({ x: prev.x + dx, y: prev.y + dy });
    totalPerim += leg.lengthM;
  }

  const endPt = rawPts[rawPts.length - 1];
  const closureErrorM = Math.hypot(endPt.x, endPt.y);

  // Drop closing vertex (which should match P1) and distribute closure error proportionally (Bowditch)
  let localPoints: Array<{ x: number; y: number }>;
  if (applyClosure && totalPerim > 0 && closureErrorM > 1e-6) {
    localPoints = [{ x: 0, y: 0 }];
    let cumDist = 0;
    for (let i = 0; i < validLegs.length - 1; i++) {
      cumDist += validLegs[i].lengthM;
      const frac = cumDist / totalPerim;
      localPoints.push({
        x: rawPts[i + 1].x - endPt.x * frac,
        y: rawPts[i + 1].y - endPt.y * frac,
      });
    }
  } else {
    localPoints = rawPts.slice(0, validLegs.length);
  }

  // Center polygon around anchor so dragging/rotating pivots cleanly around centroid
  const cx = localPoints.reduce((a, p) => a + p.x, 0) / localPoints.length;
  const cy = localPoints.reduce((a, p) => a + p.y, 0) / localPoints.length;
  const centered = localPoints.map((p) => ({ x: p.x - cx, y: p.y - cy }));

  // Compute area
  let area2 = 0;
  for (let i = 0; i < centered.length; i++) {
    const a = centered[i];
    const b = centered[(i + 1) % centered.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  const areaM2 = Math.abs(area2) / 2;

  const mPerDegLat = 110574;
  const mPerDegLon = 111320 * Math.cos((anchor.lat * Math.PI) / 180) || 111320;
  const points: SketchPoint[] = centered.map((p) => ({
    x: anchor.lon + p.x / mPerDegLon,
    y: anchor.lat + p.y / mPerDegLat,
  }));

  const closureRatioText =
    closureErrorM < 0.01
      ? 'Tertutup Sempurna (0.00 m)'
      : `Salah Penutup ${closureErrorM.toFixed(2)} m (1 : ${Math.max(
          1,
          Math.round(totalPerim / closureErrorM)
        ).toLocaleString('id-ID')})`;

  return {
    points,
    localPoints: centered,
    closureErrorM,
    perimeterM: totalPerim,
    areaM2,
    closureRatioText,
  };
}

// =========================================================================
// POLYGON SETBACK / GSB & KDB CALCULATOR + SELF-INTERSECTION CHECK
// =========================================================================
export interface MetricXY {
  x: number;
  y: number;
}

export function polygonSignedArea(pts: MetricXY[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

function segmentsProperlyIntersect(a: MetricXY, b: MetricXY, c: MetricXY, d: MetricXY): boolean {
  const cross = (p: MetricXY, q: MetricXY, r: MetricXY) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return ((d1 > 1e-7 && d2 < -1e-7) || (d1 < -1e-7 && d2 > 1e-7)) &&
    ((d3 > 1e-7 && d4 < -1e-7) || (d3 < -1e-7 && d4 > 1e-7));
}

export function hasSelfIntersection(pts: MetricXY[]): boolean {
  const n = pts.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (segmentsProperlyIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

/**
 * Sutherland-Hodgman half-plane clipping for inward polygon offset (GSB / Setback).
 * For convex & near-convex parcels this guarantees a clean, non-self-intersecting inset polygon
 * with per-edge setback distances (e.g. deeper front GSB along road edge, smaller side/rear setbacks).
 */
export function computeSetbackPolygonMetric(
  pts: MetricXY[],
  edgeSetbacksM: number[]
): MetricXY[] {
  if (pts.length < 3) return [];
  const signed = polygonSignedArea(pts);
  if (Math.abs(signed) < 0.5) return [];

  // Normalize to CCW winding so inward normal of edge (a -> b) is (-dy, dx) / len
  const ccw = signed > 0 ? [...pts] : [...pts].reverse();
  const mappedSetbacks =
    signed > 0
      ? edgeSetbacksM
      : edgeSetbacksM
          .slice()
          .reverse()
          .map((_, idx, arr) => arr[(idx + 1) % arr.length]);

  let clipped: MetricXY[] = [...ccw];

  for (let i = 0; i < ccw.length; i++) {
    const a = ccw[i];
    const b = ccw[(i + 1) % ccw.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;

    const d = Math.max(0, mappedSetbacks[i] ?? 0);
    // Inward unit normal (for CCW)
    const nx = -dy / len;
    const ny = dx / len;
    // Shifted point on inward half-plane boundary
    const px = a.x + nx * d;
    const py = a.y + ny * d;

    const isInside = (p: MetricXY) => (p.x - px) * nx + (p.y - py) * ny >= -1e-6;
    const intersect = (p1: MetricXY, p2: MetricXY): MetricXY => {
      const s1 = (p1.x - px) * nx + (p1.y - py) * ny;
      const s2 = (p2.x - px) * nx + (p2.y - py) * ny;
      const denom = s1 - s2;
      if (Math.abs(denom) < 1e-9) return p1;
      const t = s1 / denom;
      return {
        x: p1.x + t * (p2.x - p1.x),
        y: p1.y + t * (p2.y - p1.y),
      };
    };

    const nextPoly: MetricXY[] = [];
    for (let k = 0; k < clipped.length; k++) {
      const curr = clipped[k];
      const prev = clipped[(k + clipped.length - 1) % clipped.length];
      const currIn = isInside(curr);
      const prevIn = isInside(prev);

      if (currIn) {
        if (!prevIn) nextPoly.push(intersect(prev, curr));
        nextPoly.push(curr);
      } else if (prevIn) {
        nextPoly.push(intersect(prev, curr));
      }
    }
    clipped = nextPoly;
    if (clipped.length < 3) return [];
  }

  return Math.abs(polygonSignedArea(clipped)) > 0.5 ? clipped : [];
}

export function isConcavePolygon(pts: MetricXY[]): boolean {
  const n = pts.length;
  if (n < 4) return false;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = pts[(i + 2) % n];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) continue;
    const curSign = cross > 0 ? 1 : -1;
    if (sign === 0) sign = curSign;
    else if (sign !== curSign) return true;
  }
  return false;
}

export interface GsbAnalysisResult {
  insetGeoPoints: SketchPoint[];
  insetMetricPoints: MetricXY[];
  parcelAreaM2: number;
  buildableAreaM2: number;
  kdbPercent: number;
  selfIntersects: boolean;
  isConcave: boolean;
}

export function analyzeParcelGsb(
  points: SketchPoint[],
  isGeo: boolean,
  opts: { frontEdgeIdx: number; frontGsbM: number; sideSetbackM: number }
): GsbAnalysisResult | null {
  if (points.length < 3) return null;

  let originLat = 0;
  let originLon = 0;
  let mPerDegLat = 1;
  let mPerDegLon = 1;
  let metricPts: MetricXY[];

  if (isGeo) {
    originLat = points.reduce((a, p) => a + p.y, 0) / points.length;
    originLon = points.reduce((a, p) => a + p.x, 0) / points.length;
    mPerDegLat = 110574;
    mPerDegLon = 111320 * Math.cos((originLat * Math.PI) / 180) || 111320;
    metricPts = points.map((p) => ({
      x: (p.x - originLon) * mPerDegLon,
      y: (p.y - originLat) * mPerDegLat,
    }));
  } else {
    metricPts = points.map((p) => ({ x: p.x, y: p.y }));
  }

  const parcelAreaM2 = Math.abs(polygonSignedArea(metricPts));
  const selfIntersects = hasSelfIntersection(metricPts);
  const isConcave = isConcavePolygon(metricPts);

  const safeFront = Math.max(0, Math.min(points.length - 1, opts.frontEdgeIdx));
  const setbacks = points.map((_, idx) =>
    idx === safeFront ? Math.max(0, opts.frontGsbM) : Math.max(0, opts.sideSetbackM)
  );

  const insetMetric = computeSetbackPolygonMetric(metricPts, setbacks);
  const buildableAreaM2 = insetMetric.length >= 3 ? Math.abs(polygonSignedArea(insetMetric)) : 0;
  const kdbPercent = parcelAreaM2 > 0 ? Math.min(100, (buildableAreaM2 / parcelAreaM2) * 100) : 0;

  const insetGeoPoints: SketchPoint[] = isGeo
    ? insetMetric.map((p) => ({
        x: originLon + p.x / mPerDegLon,
        y: originLat + p.y / mPerDegLat,
      }))
    : insetMetric.map((p) => ({ x: p.x, y: p.y }));

  return {
    insetGeoPoints,
    insetMetricPoints: insetMetric,
    parcelAreaM2,
    buildableAreaM2,
    kdbPercent,
    selfIntersects,
    isConcave,
  };
}
