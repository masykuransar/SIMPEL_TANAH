import type { BasemapKey, CoordinateCrs, SketchOptions, SketchPoint, SketchState } from '../types';
import { parseKmlOrGpxText, tm3ToWgs84 } from './indonesiaCrs';

export interface MetricPoint {
  mx: number;
  my: number;
}

export interface SketchCentroid {
  lat: number;
  lon: number;
  cosLat: number;
  mPerDegLat: number;
  mPerDegLon: number;
}

export interface SketchStats {
  mpts: MetricPoint[];
  centroid: SketchCentroid | null;
  sides: number[];
  perim: number;
  area: number;
  selfIntersect: boolean;
  valid: boolean;
}

export interface CardinalDir {
  code: string;
  label: string;
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Inverse Transverse Mercator projection (WGS84 ellipsoid) to convert
 * Indonesian BPN TM-3° Zone 51.2 (example: CM 124.5°E, FE 200000, FN 1500000, k0 0.9999)
 * or UTM Zone 51N (CM 123°E, FE 500000, FN 0, k0 0.9996) into WGS84 Lat/Lon.
 */
export function projectedToWgs84(
  easting: number,
  northing: number,
  system: 'tm3_512' | 'utm_51n'
): { lat: number; lon: number } {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const e2 = 2 * f - f * f;
  const ePrime2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const isTm3 = system === 'tm3_512';
  const k0 = isTm3 ? 0.9999 : 0.9996;
  const fe = isTm3 ? 200000.0 : 500000.0;
  const fn = isTm3 ? 1500000.0 : 0.0;
  const lon0Deg = isTm3 ? 124.5 : 123.0;

  const x = easting - fe;
  const y = northing - fn;
  const M = y / k0;
  const mu =
    M /
    (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);

  const N1 = a / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = ePrime2 * cosP * cosP;
  const R1 = (a * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ePrime2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ePrime2 - 3 * C1 * C1) *
          Math.pow(D, 6)) /
          720);

  const lonRad =
    (lon0Deg * Math.PI) / 180 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ePrime2 + 24 * T1 * T1) *
        Math.pow(D, 5)) /
        120) /
      cosP;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

/**
 * Parse a DMS token supporting ASCII & Unicode quotes (°, º, ', ′, ’, ", ″, ”),
 * decimal comma or dot, and international/Indonesian hemispheres (N/S/E/W/LU/LS/BT/BB/U/T/B)
 * either before or after the number.
 */
export function parseDmsToken(tok: string): number | null {
  const s = String(tok || '')
    .trim()
    .replace(/[º]/g, '°')
    .replace(/[′’`]/g, "'")
    .replace(/[″”]/g, '"')
    .replace(/,/g, '.');

  // Optional prefix hemisphere + Deg° Min' [Sec"] + optional suffix hemisphere
  const m = s.match(
    /^(LU|LS|BT|BB|[NSEWUTB])?\s*([+-]?\d+(?:\.\d+)?)\s*[°d]\s*(\d+(?:\.\d+)?)\s*['m](?:\s*(\d+(?:\.\d+)?)\s*["s]?)?\s*(LU|LS|BT|BB|[NSEWUTB])?$/i
  );
  if (!m) return null;

  const hemiRaw = (m[5] || m[1] || '').toUpperCase();
  const degVal = parseFloat(m[2]);
  const minVal = parseFloat(m[3]);
  const secVal = m[4] ? parseFloat(m[4]) : 0;
  if (!Number.isFinite(degVal) || !Number.isFinite(minVal) || !Number.isFinite(secVal)) {
    return null;
  }

  let deg = Math.abs(degVal) + minVal / 60 + secVal / 3600;
  if (
    degVal < 0 ||
    hemiRaw === 'S' ||
    hemiRaw === 'W' ||
    hemiRaw === 'LS' ||
    hemiRaw === 'BB' ||
    hemiRaw === 'B'
  ) {
    deg = -deg;
  }
  return deg;
}

/**
 * Ultra-forgiving single-line coordinate parser supporting:
 * - Decimal Lat, Lon (dot or Indonesian comma with semicolon/tab/space)
 * - Prefixed labels: "P1: 1.4418, 125.1885", "1. 1.4418 125.1885", "Titik 1 = (...)"
 * - Google Maps links: "https://maps.google.com/?q=1.4418,125.1885" or "@1.4418,125.1885,18z"
 * - Full DMS (ASCII & Unicode, N/S/E/W & LU/LS/BT/BB)
 * - Auto Lat/Lon swap when |first| > 90 && |second| <= 90 (e.g. Lon, Lat from GIS)
 * - Projected TM-3° 51.2 / UTM 51N / Local Meter pairs
 */
export function parseLatLonLine(
  line: string,
  crs: CoordinateCrs = 'auto'
): { lat: number; lon: number; isProjectedOrLocal?: boolean } | null {
  const raw = String(line || '').trim();
  if (!raw || raw.startsWith('#') || raw.startsWith('//')) return null;

  // 1) Google Maps URL pattern (@lat,lon or q=lat,lon)
  const gmMatch = raw.match(/(?:@|[?&](?:q|ll|query)=)([+-]?\d+\.\d+)\s*,\s*([+-]?\d+\.\d+)/i);
  if (gmMatch) {
    const a = parseFloat(gmMatch[1]);
    const b = parseFloat(gmMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return { lat: a, lon: b };
    }
  }

  // 2) DMS pairs (supports Unicode ′ ″, Indonesian LU/LS/BT/BB, decimal commas)
  const dmsNorm = raw
    .replace(/[º]/g, '°')
    .replace(/[′’`]/g, "'")
    .replace(/[″”]/g, '"');
  const dmsRegex =
    /(?:(?:LU|LS|BT|BB|[NSEWUTB])\s*)?[+-]?\d+(?:[.,]\d+)?\s*[°d]\s*\d+(?:[.,]\d+)?\s*['m](?:\s*\d+(?:[.,]\d+)?\s*["s]?)?(?:\s*(?:LU|LS|BT|BB|[NSEWUTB]))?/gi;
  const dmsParts = dmsNorm.match(dmsRegex);
  if (dmsParts && dmsParts.length >= 2) {
    const a = parseDmsToken(dmsParts[0]);
    const b = parseDmsToken(dmsParts[1]);
    if (a !== null && b !== null) {
      if (Math.abs(a) > 90 && Math.abs(b) <= 90) return { lat: b, lon: a };
      return { lat: a, lon: b };
    }
  }

  // 3) Strip common leading labels like "P1:", "P1 ", "Titik 1 =", "Patok 2:", "1)", "1."
  let cleaned = raw
    .replace(/^(?:titik|patok|point|pt|no\.?|p)\s*\d*\s*(?:[:=.)\t\s]+|-(?=\s))/i, '')
    .replace(/^\d+\s*[.):]\s+/, '')
    .replace(/(?:lat(?:itude)?|lintang|lon(?:gitude)?|bujur|easting|northing|[xy])\s*[:=]\s*/gi, ' ')
    .replace(/[()[\]{}]/g, ' ')
    .trim();

  if (!/\d/.test(cleaned)) return null;

  // 4) Smart delimiter detection:
  // If line contains ';' or '\t' or '|', split by that first so Indonesian decimal commas ("1,4418; 125,1885") stay intact!
  let tokens: string[] = [];
  if (/[;\t|]/.test(cleaned)) {
    tokens = cleaned
      .split(/[;\t|]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => {
        // Convert Indonesian decimal comma ONLY if there's no dot already
        if (t.includes(',') && !t.includes('.')) {
          return t.replace(',', '.');
        }
        return t;
      });
  } else if (/^\s*[+-]?\d+,\d+\s+[+-]?\d+,\d+/.test(cleaned)) {
    // Space-separated Indonesian decimal commas: "1,441800 125,188500"
    tokens = cleaned
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(',', '.'));
  } else {
    // Standard comma or whitespace separated numbers: "1.441800, 125.188500"
    tokens = cleaned.split(/[\s,]+/).filter(Boolean);
  }

  // Extract valid numeric values (skip trailing non-numeric notes like "m" or "Patok Utara")
  const nums: number[] = [];
  for (const tok of tokens) {
    // Handle trailing N/S/E/W/LU/LS/BT/BB on decimal degrees like "1.4418N"
    const m = tok.match(/^([+-]?\d+(?:\.\d+)?)(LU|LS|BT|BB|[NSEW])?$/i);
    if (m) {
      let val = parseFloat(m[1]);
      const h = (m[2] || '').toUpperCase();
      if (h === 'S' || h === 'W' || h === 'LS' || h === 'BB') val = -Math.abs(val);
      if (Number.isFinite(val)) nums.push(val);
    }
    if (nums.length >= 2) break;
  }

  if (nums.length < 2) return null;

  const [v1, v2] = nums;

  // 5) Handle explicit CRS or smart auto-detection
  if (crs === 'local') {
    return { lat: v2, lon: v1, isProjectedOrLocal: true };
  }
  if (crs === 'tm3_512') {
    return projectedToWgs84(v1, v2, 'tm3_512');
  }
  if (typeof crs === 'string' && crs.startsWith('tm3_')) {
    const zoneId = crs.slice(4);
    return tm3ToWgs84(v1, v2, zoneId);
  }
  if (crs === 'utm_51n') {
    return projectedToWgs84(v1, v2, 'utm_51n');
  }

  // Auto-detect TM-3° Zone 51.2 (X ~ 100k–400k, Y ~ 1,500k–1,800k)
  if (crs === 'auto' && v1 > 50000 && v1 < 450000 && v2 > 1400000 && v2 < 1900000) {
    return projectedToWgs84(v1, v2, 'tm3_512');
  }
  // Auto-detect UTM Zone 51N (X ~ 650k–850k, Y ~ 100k–250k)
  if (crs === 'auto' && v1 > 500000 && v1 < 900000 && v2 > 50000 && v2 < 350000) {
    return projectedToWgs84(v1, v2, 'utm_51n');
  }

  // Standard Geographic Degrees (WGS84): swap if user pasted Lon, Lat (e.g. 125.188, 1.441)
  if (Math.abs(v1) <= 180 && Math.abs(v2) <= 180) {
    if (Math.abs(v1) > 90 && Math.abs(v2) <= 90) {
      return { lat: v2, lon: v1 };
    }
    return { lat: v1, lon: v2 };
  }

  // Fallback as local meter coordinates
  return { lat: v2, lon: v1, isProjectedOrLocal: true };
}

/**
 * Parses an entire multi-line text block (including WKT POLYGON, GeoJSON,
 * single-line semicolon-separated pairs, DMS, Excel TSV, or Lat/Lon per line).
 */
export function parseCoordinateTextBlock(
  text: string,
  crs: CoordinateCrs = 'auto'
): { points: SketchPoint[]; isGeo: boolean; detectedNote?: string } {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { points: [], isGeo: true };

  // 0) Inline KML or GPX
  if (trimmed.startsWith('<')) {
    const kg = parseKmlOrGpxText(trimmed);
    if (kg && kg.points.length) {
      return { points: kg.points, isGeo: true, detectedNote: kg.detectedFormat };
    }
  }

  // 1) Inline GeoJSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const res = parseUploadedCoordText(trimmed);
    if (res.points.length) {
      return { ...res, detectedNote: 'GeoJSON' };
    }
  }

  // 2) WKT POLYGON / LINESTRING / MULTIPOINT
  const wktMatch = trimmed.match(/(?:POLYGON|LINESTRING|MULTIPOINT)\s*\(\s*\(?([^()]+)\)?\s*\)/i);
  if (wktMatch) {
    const pairs = wktMatch[1].split(',');
    const pts: SketchPoint[] = [];
    for (const pair of pairs) {
      const parsed = parseLatLonLine(pair, crs);
      if (parsed) pts.push({ x: parsed.lon, y: parsed.lat });
    }
    if (pts.length > 1) {
      const f = pts[0];
      const l = pts[pts.length - 1];
      if (Math.abs(f.x - l.x) < 1e-7 && Math.abs(f.y - l.y) < 1e-7) pts.pop();
    }
    if (pts.length) {
      const isGeo = crs !== 'local' && pts.every((p) => Math.abs(p.y) <= 90 && Math.abs(p.x) <= 180);
      return { points: pts, isGeo, detectedNote: 'WKT' };
    }
  }

  // 3) Split lines; also allow single line with multiple pairs separated by ';' if each side has 2 numbers
  const rawLines = trimmed.split(/\r?\n/);
  const expandedLines: string[] = [];
  for (const line of rawLines) {
    const segs = line.split(';').map((s) => s.trim()).filter(Boolean);
    // If line has ';' and EVERY segment itself contains at least 2 numbers (e.g. "1.44, 125.18; 1.44, 125.19"), split them!
    if (
      segs.length >= 2 &&
      segs.every((s) => (s.match(/[+-]?\d+(?:[.,]\d+)?/g) || []).length >= 2)
    ) {
      expandedLines.push(...segs);
    } else {
      expandedLines.push(line);
    }
  }

  const parsedPts: SketchPoint[] = [];
  let hasLocal = false;
  for (const line of expandedLines) {
    const pt = parseLatLonLine(line, crs);
    if (pt) {
      parsedPts.push({ x: pt.lon, y: pt.lat });
      if (pt.isProjectedOrLocal) hasLocal = true;
    }
  }

  // Remove closing duplicate vertex if user pasted closed ring (P1 repeated at end)
  if (parsedPts.length >= 4) {
    const first = parsedPts[0];
    const last = parsedPts[parsedPts.length - 1];
    if (Math.abs(first.x - last.x) < 1e-7 && Math.abs(first.y - last.y) < 1e-7) {
      parsedPts.pop();
    }
  }

  const isGeo =
    crs !== 'local' &&
    !hasLocal &&
    parsedPts.length > 0 &&
    parsedPts.every((p) => Math.abs(p.y) <= 90 && Math.abs(p.x) <= 180);

  return { points: parsedPts, isGeo };
}

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getSketchMetricPoints(sketch: SketchState): {
  mpts: MetricPoint[];
  centroid: SketchCentroid | null;
} {
  const pts = sketch.points || [];
  if (!pts.length) return { mpts: [], centroid: null };
  if (sketch.mode === 'geo') {
    const lat0 = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const lon0 = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cosLat = Math.cos((lat0 * Math.PI) / 180);
    const mPerDegLat = 111132.92;
    const mPerDegLon = 111412.84 * cosLat;
    return {
      mpts: pts.map((p) => ({
        mx: (p.x - lon0) * mPerDegLon,
        my: (p.y - lat0) * mPerDegLat,
      })),
      centroid: { lat: lat0, lon: lon0, cosLat, mPerDegLat, mPerDegLon },
    };
  }
  return {
    mpts: pts.map((p) => ({ mx: p.x, my: p.y })),
    centroid: null,
  };
}

export function segmentsIntersect(
  a: MetricPoint,
  b: MetricPoint,
  c: MetricPoint,
  d: MetricPoint
): boolean {
  const orient = (p: MetricPoint, q: MetricPoint, r: MetricPoint) =>
    (q.mx - p.mx) * (r.my - p.my) - (q.my - p.my) * (r.mx - p.mx);
  const onSeg = (p: MetricPoint, q: MetricPoint, r: MetricPoint) =>
    Math.min(p.mx, r.mx) <= q.mx + 1e-9 &&
    q.mx <= Math.max(p.mx, r.mx) + 1e-9 &&
    Math.min(p.my, r.my) <= q.my + 1e-9 &&
    q.my <= Math.max(p.my, r.my) + 1e-9;

  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return true;
  }
  if (Math.abs(o1) < 1e-9 && onSeg(a, c, b)) return true;
  if (Math.abs(o2) < 1e-9 && onSeg(a, d, b)) return true;
  if (Math.abs(o3) < 1e-9 && onSeg(c, a, d)) return true;
  if (Math.abs(o4) < 1e-9 && onSeg(c, b, d)) return true;
  return false;
}

export function formatLengthCompact(meters: number): string {
  if (!Number.isFinite(meters)) return '0 m';
  if (meters >= 1000) {
    return `${(meters / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} km`;
  }
  return `${meters.toFixed(1)} m`;
}

export function formatAreaCompact(areaM2: number): string {
  if (!Number.isFinite(areaM2)) return '0 m²';
  if (areaM2 >= 1_000_000) {
    const km2 = areaM2 / 1_000_000;
    const ha = areaM2 / 10_000;
    return `${km2.toLocaleString('id-ID', { maximumFractionDigits: 2 })} km² (${ha.toLocaleString(
      'id-ID',
      { maximumFractionDigits: 1 }
    )} Ha)`;
  }
  if (areaM2 >= 10_000) {
    return `${areaM2.toLocaleString('id-ID', { maximumFractionDigits: 1 })} m² (${(
      areaM2 / 10_000
    ).toFixed(3)} Ha)`;
  }
  return `${areaM2.toLocaleString('id-ID', { maximumFractionDigits: 1 })} m²`;
}

export function computeSketchStats(sketch: SketchState): SketchStats {
  const { mpts, centroid } = getSketchMetricPoints(sketch);
  const pts = sketch.points || [];
  const n = mpts.length;
  const sides: number[] = [];
  let perim = 0;

  // Detect regional / island-scale geographic plots (>= 0.25° span ≈ 28 km)
  let useGeodesic = false;
  if (sketch.mode === 'geo' && pts.length >= 2) {
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    for (const p of pts) {
      if (p.y < minLat) minLat = p.y;
      if (p.y > maxLat) maxLat = p.y;
      if (p.x < minLon) minLon = p.x;
      if (p.x > maxLon) maxLon = p.x;
    }
    if (maxLat - minLat >= 0.25 || maxLon - minLon >= 0.25) {
      useGeodesic = true;
    }
  }

  for (let i = 0; i < n; i++) {
    if (n < 2) break;
    if (n === 2 && i === 1) break;
    const len = useGeodesic
      ? haversineM(pts[i].y, pts[i].x, pts[(i + 1) % n].y, pts[(i + 1) % n].x)
      : Math.hypot(mpts[(i + 1) % n].mx - mpts[i].mx, mpts[(i + 1) % n].my - mpts[i].my);
    sides.push(len);
    perim += len;
  }

  let area = 0;
  if (n >= 3) {
    if (useGeodesic) {
      const R = 6371008.8;
      const toRad = (d: number) => (d * Math.PI) / 180;
      let ringSum = 0;
      for (let i = 0; i < n; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        ringSum +=
          (toRad(p2.x) - toRad(p1.x)) * (2 + Math.sin(toRad(p1.y)) + Math.sin(toRad(p2.y)));
      }
      area = Math.abs((ringSum * R * R) / 2);
    } else {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const a = mpts[i];
        const b = mpts[(i + 1) % n];
        sum += a.mx * b.my - b.mx * a.my;
      }
      area = Math.abs(sum) / 2;
    }
  }

  let selfIntersect = false;
  if (n >= 4) {
    for (let i = 0; i < n; i++) {
      const a = mpts[i];
      const b = mpts[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const c = mpts[j];
        const d = mpts[(j + 1) % n];
        if (segmentsIntersect(a, b, c, d)) {
          selfIntersect = true;
          break;
        }
      }
      if (selfIntersect) break;
    }
  }

  return {
    mpts,
    centroid,
    sides,
    perim,
    area,
    selfIntersect,
    valid: n >= 3 && area > 0.01 && !selfIntersect,
  };
}

export function mapSketchToViewport(
  sketch: SketchState,
  mpts: MetricPoint[],
  w: number,
  h: number,
  pad: number
): {
  toSvg: (mx: number, my: number) => [number, number];
  fromSvg: (sx: number, sy: number) => [number, number];
  scale: number;
} {
  if (!mpts.length) {
    if (sketch.mode === 'local') {
      const spanM = 20 * (sketch.scaleM || 5);
      const minDim = Math.min(w, h) - pad * 2;
      const pxPerM = minDim / spanM;
      const cx = w / 2;
      const cy = h / 2;
      return {
        toSvg: (mx, my) => [cx + mx * pxPerM, cy - my * pxPerM],
        fromSvg: (sx, sy) => [(sx - cx) / pxPerM, (cy - sy) / pxPerM],
        scale: pxPerM,
      };
    }
    return {
      toSvg: () => [w / 2, h / 2],
      fromSvg: () => [0, 0],
      scale: 1,
    };
  }
  if (sketch.mode === 'local') {
    const spanM = 20 * (sketch.scaleM || 5);
    const minDim = Math.min(w, h) - pad * 2;
    const pxPerM = minDim / spanM;
    const cx = w / 2;
    const cy = h / 2;
    return {
      toSvg: (mx, my) => [cx + mx * pxPerM, cy - my * pxPerM],
      fromSvg: (sx, sy) => [(sx - cx) / pxPerM, (cy - sy) / pxPerM],
      scale: pxPerM,
    };
  }
  const xs = mpts.map((p) => p.mx);
  const ys = mpts.map((p) => p.my);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const dx = Math.max(maxX - minX, 5);
  const dy = Math.max(maxY - minY, 5);
  const pxPerM = Math.min((w - pad * 2) / dx, (h - pad * 2) / dy);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return {
    toSvg: (mx, my) => [w / 2 + (mx - midX) * pxPerM, h / 2 - (my - midY) * pxPerM],
    fromSvg: (sx, sy) => [midX + (sx - w / 2) / pxPerM, midY - (sy - h / 2) / pxPerM],
    scale: pxPerM,
  };
}

export function getEdgeCardinalDirection(sketch: SketchState, idx: number): CardinalDir {
  const { mpts } = getSketchMetricPoints(sketch);
  const n = mpts.length;
  if (n < 3) return { code: '-', label: '-' };

  let sArea = 0;
  for (let i = 0; i < n; i++) {
    const a = mpts[i];
    const b = mpts[(i + 1) % n];
    sArea += a.mx * b.my - b.mx * a.my;
  }
  const a = mpts[idx];
  const b = mpts[(idx + 1) % n];
  const dx = b.mx - a.mx;
  const dy = b.my - a.my;
  const nx = sArea >= 0 ? dy : -dy;
  const ny = sArea >= 0 ? -dx : dx;
  const deg = ((Math.atan2(nx, ny) * 180) / Math.PI + 360) % 360;

  if (deg >= 337.5 || deg < 22.5) return { code: 'U', label: 'Utara' };
  if (deg < 67.5) return { code: 'TL', label: 'Timur Laut' };
  if (deg < 112.5) return { code: 'T', label: 'Timur' };
  if (deg < 157.5) return { code: 'TG', label: 'Tenggara' };
  if (deg < 202.5) return { code: 'S', label: 'Selatan' };
  if (deg < 247.5) return { code: 'BD', label: 'Barat Daya' };
  if (deg < 292.5) return { code: 'B', label: 'Barat' };
  return { code: 'BL', label: 'Barat Laut' };
}

export function getEdgeBoundaryText(sketch: SketchState, idx: number): string {
  const custom = sketch.edgeBoundaries?.[idx];
  return typeof custom === 'string' ? custom.trim() : '';
}

export function getSketchOpts(sketch: SketchState): SketchOptions {
  const o = sketch.opts;
  return {
    includeBasemap: o?.includeBasemap ?? true,
    showEdgeBoundaries: o?.showEdgeBoundaries ?? true,
    showSideLengths: o?.showSideLengths ?? true,
    showCoordTable: o?.showCoordTable ?? false,
    showVertexLabels: o?.showVertexLabels ?? true,
    labelScale: o?.labelScale ?? 'md',
    labelOffset: o?.labelOffset ?? 'auto',
  };
}

export interface PlacedEdgeLabel {
  idx: number;
  text: string;
  anchorX: number;
  anchorY: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  fontSize: number;
  leaderX: number;
  leaderY: number;
}

export interface PlacedVertexLabel {
  idx: number;
  text: string;
  x: number;
  y: number;
  fontSize: number;
}

/**
 * Computes screen-space (Y-down) outward unit offset vector (px) for edge `idx`
 * using metric coordinates (where my increases northward / upward on screen).
 */
export function computeEdgeOutwardOffsetPx(
  mpts: MetricPoint[],
  idx: number,
  distancePx: number
): [number, number] {
  const n = mpts.length;
  if (n < 3) return [0, -distancePx];
  let sArea = 0;
  for (let i = 0; i < n; i++) {
    const a = mpts[i];
    const b = mpts[(i + 1) % n];
    sArea += a.mx * b.my - b.mx * a.my;
  }
  const a = mpts[idx];
  const b = mpts[(idx + 1) % n];
  const dx = b.mx - a.mx;
  const dy = b.my - a.my;
  const len = Math.hypot(dx, dy) || 1;
  // In metric space (Y-up): CCW (sArea > 0) has outward normal (dy, -dx)
  const nxMetric = (sArea >= 0 ? dy : -dy) / len;
  const nyMetric = (sArea >= 0 ? -dx : dx) / len;
  // Convert to screen space (Y-down): negate Y
  return [nxMetric * distancePx, -nyMetric * distancePx];
}

/**
 * Cartographic dynamic label layout engine:
 * - Places edge labels cleanly OUTSIDE the polygon along each edge's outward normal
 * - Places vertex labels (P1..Pn) along each corner's outward bisector
 * - Resolves label-vs-label, label-vs-vertex, and label-vs-north-arrow collisions
 * - Keeps all geometry lines and vertex markers unobstructed with crisp leader lines
 */
function computeDynamicMapLabels(
  sketch: SketchState,
  stats: SketchStats,
  pxs: Array<[number, number]>,
  W: number,
  H: number,
  footerH: number,
  baseFontPx: number,
  measureWidth?: (text: string, fontSize: number) => number
): { edges: PlacedEdgeLabel[]; vertices: PlacedVertexLabel[] } {
  const opts = getSketchOpts(sketch);
  const n = pxs.length;
  if (n < 2) return { edges: [], vertices: [] };

  const scaleMul = opts.labelScale === 'sm' ? 0.82 : opts.labelScale === 'lg' ? 1.15 : 0.96;
  const fontSize = Math.max(6.8, Number((baseFontPx * scaleMul).toFixed(1)));
  const vertFontSize = Math.max(7.2, Number((baseFontPx * scaleMul * 1.02).toFixed(1)));
  const gapBase =
    opts.labelOffset === 'compact' ? 11 : opts.labelOffset === 'far' ? 28 : 18;
  const gapPx = gapBase * (baseFontPx / 10);

  // Polygon signed area in screen space (Y increases downward)
  let signedArea2 = 0;
  let centX = 0;
  let centY = 0;
  for (let i = 0; i < n; i++) {
    const a = pxs[i];
    const b = pxs[(i + 1) % n];
    signedArea2 += a[0] * b[1] - b[0] * a[1];
    centX += a[0];
    centY += a[1];
  }
  centX /= n;
  centY /= n;

  // Outward unit normal for each edge in screen space (Y-down)
  const edgeNormals: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = pxs[i];
    const b = pxs[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      const rx = a[0] - centX;
      const ry = a[1] - centY;
      const rl = Math.hypot(rx, ry) || 1;
      edgeNormals.push([rx / rl, ry / rl]);
    } else if (signedArea2 >= 0) {
      edgeNormals.push([dy / len, -dx / len]);
    } else {
      edgeNormals.push([-dy / len, dx / len]);
    }
  }

  const minXBound = 6;
  const maxXBound = W - 6;
  const minYBound = 6;
  const maxYBound = H - footerH - 6;

  // 1) Vertex labels placed outward along angle bisector
  const vertices: PlacedVertexLabel[] = [];
  if (opts.showVertexLabels !== false) {
    const denseVerts = n > 18;
    const labelStep = denseVerts ? Math.ceil(n / 12) : 1;
    const vDist = Math.max(12, vertFontSize * 1.35 + 4);
    for (let i = 0; i < n; i++) {
      if (!(i === 0 || i % labelStep === 0)) continue;
      const prevN = edgeNormals[(i - 1 + n) % n];
      const currN = edgeNormals[i];
      let vx = prevN[0] + currN[0];
      let vy = prevN[1] + currN[1];
      const vl = Math.hypot(vx, vy);
      if (vl < 0.25) {
        const rx = pxs[i][0] - centX;
        const ry = pxs[i][1] - centY;
        const rl = Math.hypot(rx, ry) || 1;
        vx = rx / rl;
        vy = ry / rl;
      } else {
        vx /= vl;
        vy /= vl;
      }
      const lx = Math.max(minXBound + 10, Math.min(maxXBound - 10, pxs[i][0] + vx * vDist));
      const ly = Math.max(minYBound + 8, Math.min(maxYBound - 8, pxs[i][1] + vy * vDist));
      vertices.push({
        idx: i,
        text: `P${i + 1}`,
        x: lx,
        y: ly,
        fontSize: vertFontSize,
      });
    }
  }

  // 2) Edge labels placed cleanly OUTSIDE the polygon along outward normal
  const edges: PlacedEdgeLabel[] = [];
  const edgeNormalList: Array<[number, number]> = [];
  const padX = Math.max(4.5, fontSize * 0.52);
  const boxH = Math.max(13, Math.round(fontSize * 1.65));

  stats.sides.forEach((len, i) => {
    const a = pxs[i];
    const b = pxs[(i + 1) % n];
    const segPx = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n > 8 && segPx < 24) return;

    const dir = getEdgeCardinalDirection(sketch, i);
    const bTxt = opts.showEdgeBoundaries ? getEdgeBoundaryText(sketch, i) : '';
    const parts: string[] = [];
    if (opts.showSideLengths) parts.push(formatLengthCompact(len));
    if (bTxt) parts.push(`${dir.code}: ${bTxt.slice(0, 22)}`);
    if (!parts.length) return;

    const text = parts.join(' · ');
    const textW = measureWidth ? measureWidth(text, fontSize) : text.length * fontSize * 0.56;
    const w = Math.min(W * 0.44, Math.max(36, textW + padX * 2));

    const anchorX = (a[0] + b[0]) / 2;
    const anchorY = (a[1] + b[1]) / 2;
    const [nx, ny] = edgeNormals[i];

    // Push completely clear of edge line + vertex dots using projected half-extent
    const halfProj = Math.abs(nx) * (w / 2) + Math.abs(ny) * (boxH / 2);
    const cx = anchorX + nx * (halfProj + gapPx);
    const cy = anchorY + ny * (halfProj + gapPx);

    edges.push({
      idx: i,
      text,
      anchorX,
      anchorY,
      cx,
      cy,
      w,
      h: boxH,
      fontSize,
      leaderX: cx,
      leaderY: cy,
    });
    edgeNormalList.push([nx, ny]);
  });

  // North arrow exclusion zone (top-right)
  const northZone = { x1: W - 56, y1: 4, x2: W, y2: 64 };
  const clampBox = (item: PlacedEdgeLabel) => {
    item.cx = Math.max(minXBound + item.w / 2, Math.min(maxXBound - item.w / 2, item.cx));
    item.cy = Math.max(minYBound + item.h / 2, Math.min(maxYBound - item.h / 2, item.cy));
  };

  // 3) Iterative collision avoidance: vertices, north arrow, and pairwise label overlap
  for (let pass = 0; pass < 18; pass++) {
    for (let i = 0; i < edges.length; i++) {
      const item = edges[i];
      const [nx, ny] = edgeNormalList[i];
      clampBox(item);

      // Avoid north arrow zone
      if (
        item.cx + item.w / 2 > northZone.x1 &&
        item.cx - item.w / 2 < northZone.x2 &&
        item.cy + item.h / 2 > northZone.y1 &&
        item.cy - item.h / 2 < northZone.y2
      ) {
        item.cx = Math.min(item.cx, northZone.x1 - item.w / 2 - 4);
        clampBox(item);
      }

      // Avoid overlapping vertex markers and vertex labels
      for (let v = 0; v < n; v++) {
        const vp = pxs[v];
        const padV = 11;
        const dx = item.cx - vp[0];
        const dy = item.cy - vp[1];
        const minDx = item.w / 2 + padV;
        const minDy = item.h / 2 + padV;
        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          item.cx += nx * 6;
          item.cy += ny * 6;
          clampBox(item);
        }
      }
      for (const vl of vertices) {
        const vw = vl.text.length * vl.fontSize * 0.65 + 6;
        const vh = vl.fontSize + 5;
        const ox = item.w / 2 + vw / 2 + 3 - Math.abs(item.cx - vl.x);
        const oy = item.h / 2 + vh / 2 + 3 - Math.abs(item.cy - vl.y);
        if (ox > 0 && oy > 0) {
          item.cx += nx * Math.min(ox, 8);
          item.cy += ny * Math.min(oy, 8);
          clampBox(item);
        }
      }
    }

    // Resolve pairwise edge-label overlaps
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const a = edges[i];
        const b = edges[j];
        const pad = 4;
        const ox = a.w / 2 + b.w / 2 + pad - Math.abs(a.cx - b.cx);
        const oy = a.h / 2 + b.h / 2 + pad - Math.abs(a.cy - b.cy);
        if (ox > 0 && oy > 0) {
          if (oy <= ox) {
            const dir = a.cy <= b.cy ? -1 : 1;
            const shift = oy / 2 + 0.5;
            a.cy += dir * shift;
            b.cy -= dir * shift;
          } else {
            const dir = a.cx <= b.cx ? -1 : 1;
            const shift = ox / 2 + 0.5;
            a.cx += dir * shift;
            b.cx -= dir * shift;
          }
          clampBox(a);
          clampBox(b);
        }
      }
    }
  }

  // 4) Compute closest perimeter point on each label box for crisp leader line
  for (const item of edges) {
    clampBox(item);
    item.leaderX = Math.max(item.cx - item.w / 2, Math.min(item.anchorX, item.cx + item.w / 2));
    item.leaderY = Math.max(item.cy - item.h / 2, Math.min(item.anchorY, item.cy + item.h / 2));
  }

  return { edges, vertices };
}

export function buildPrintableCoordTableHtml(sketch: SketchState): string {
  const pts = sketch.points || [];
  const stats = computeSketchStats(sketch);
  if (!pts.length) return '';
  const isGeo = sketch.mode === 'geo';
  const rows = pts
    .map((p, i) => {
      const dir = pts.length >= 3 ? getEdgeCardinalDirection(sketch, i).label : '-';
      const len = stats.sides[i] !== undefined ? formatLengthCompact(stats.sides[i]) : '-';
      const yTxt = isGeo ? p.y.toFixed(6) : p.y.toFixed(2);
      const xTxt = isGeo ? p.x.toFixed(6) : p.x.toFixed(2);
      return `<tr><td style="text-align:center;">P${i + 1}</td><td style="font-family:monospace;">${yTxt}</td><td style="font-family:monospace;">${xTxt}</td><td>${dir} (${len})</td></tr>`;
    })
    .join('');

  return `
    <div class="doc-table-scroll">
      <table class="doc-border-table doc-table-cols-4" style="width:100%; font-size:8pt; margin-top:5pt;">
        <thead><tr style="background:#f2f2f2;"><th style="width:12%;">Titik</th><th style="width:24%;">${
          isGeo ? 'Lintang (Lat)' : 'Y (m)'
        }</th><th style="width:24%;">${isGeo ? 'Bujur (Lon)' : 'X (m)'}</th><th style="width:40%;">Arah &amp; Panjang Sisi</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function buildPrintableSubParcelsTableHtml(sketch: SketchState): string {
  const subs = sketch.subParcels || [];
  if (subs.length < 2) return '';
  const total = subs.reduce((s, p) => s + p.area, 0) || 1;
  const rows = subs
    .map(
      (sp, idx) =>
        `<tr><td style="text-align:center;">${idx + 1}</td><td><strong>${escapeHtml(
          sp.label
        )}</strong></td><td style="text-align:right; font-family:monospace;">${sp.area.toLocaleString(
          'id-ID',
          { maximumFractionDigits: 1 }
        )} m² (${((sp.area / total) * 100).toFixed(1)}%)</td><td style="text-align:right; font-family:monospace;">${sp.perim.toFixed(
          1
        )} m</td></tr>`
    )
    .join('');
  return `
    <div class="doc-table-scroll">
      <table class="doc-border-table doc-table-cols-4" style="width:100%; font-size:8pt; margin-top:5pt;">
        <thead><tr style="background:#f2f2f2;"><th style="width:10%;">No</th><th style="width:36%;">Rencana Pembagian / Kavling</th><th style="width:34%;">Luas Hasil Bagi</th><th style="width:20%;">Keliling</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function getTileProviderSpec(basemap: string): {
  maxZ: number;
  label: string;
  url: (z: number, x: number, y: number) => string;
} {
  if (basemap === 'google_hybrid') {
    return {
      maxZ: 19,
      label: 'Google Maps Hybrid',
      url: (z, x, y) => `https://mt1.google.com/vt/lyrs=y&x=${x}&y=${y}&z=${z}`,
    };
  }
  if (basemap === 'google_streets') {
    return {
      maxZ: 19,
      label: 'Google Maps Jalan',
      url: (z, x, y) => `https://mt1.google.com/vt/lyrs=m&x=${x}&y=${y}&z=${z}`,
    };
  }
  if (basemap === 'osm') {
    return {
      maxZ: 19,
      label: 'OpenStreetMap',
      url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    };
  }
  return {
    maxZ: 18,
    label: 'Esri Satelit',
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  };
}

function computeBestTileViewport(
  pts: SketchPoint[],
  W: number,
  H: number,
  maxZ: number,
  minZ = 1
): {
  z: number;
  cTx: number;
  cTy: number;
  minTx: number;
  maxTx: number;
  minTy: number;
  maxTy: number;
  numTiles: number;
} {
  const lats = pts.map((p) => clampLatMercator(p.y));
  const lons = pts.map((p) => p.x);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  let z = maxZ;
  while (z > minZ) {
    const pxW = Math.abs(lonToTileX(maxLon, z) - lonToTileX(minLon, z)) * 256;
    const pxH = Math.abs(latToTileY(minLat, z) - latToTileY(maxLat, z)) * 256;
    if (pxW <= W * 0.64 && pxH <= H * 0.56) break;
    z--;
  }

  const minTxPts = lonToTileX(minLon, z);
  const maxTxPts = lonToTileX(maxLon, z);
  const minTyPts = latToTileY(maxLat, z);
  const maxTyPts = latToTileY(minLat, z);
  const cTx = (minTxPts + maxTxPts) / 2;
  const cTy = (minTyPts + maxTyPts) / 2;

  const numTiles = Math.pow(2, z);
  const minTx = Math.floor(cTx - W / 512);
  const maxTx = Math.floor(cTx + W / 512);
  const minTy = Math.max(0, Math.floor(cTy - H / 512));
  const maxTy = Math.min(numTiles - 1, Math.floor(cTy + H / 512));

  return { z, cTx, cTy, minTx, maxTx, minTy, maxTy, numTiles };
}

function buildLiveBasemapCompositeHtml(sketch: SketchState): string {
  const pts = sketch.points || [];
  if (sketch.mode !== 'geo' || pts.length < 3) return '';
  const opts = getSketchOpts(sketch);
  const stats = computeSketchStats(sketch);

  const W = 720;
  const H = 360;
  const spec = getTileProviderSpec(sketch.basemap || 'google_hybrid');
  const vp = computeBestTileViewport(pts, W, H, spec.maxZ, 1);
  const { z, cTx, cTy, minTx, maxTx, minTy, maxTy, numTiles } = vp;

  const toPx = (lat: number, lon: number): [number, number] => [
    W / 2 + (lonToTileX(lon, z) - cTx) * 256,
    H / 2 + (latToTileY(lat, z) - cTy) * 256,
  ];

  const tileImgs: string[] = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    const wrappedTx = ((tx % numTiles) + numTiles) % numTiles;
    for (let ty = minTy; ty <= maxTy; ty++) {
      const url = spec.url(z, wrappedTx, ty);
      const dxPct = ((W / 2 + (tx - cTx) * 256) / W) * 100;
      const dyPct = ((H / 2 + (ty - cTy) * 256) / H) * 100;
      const wPct = (256 / W) * 100;
      const hPct = (256 / H) * 100;
      tileImgs.push(
        `<img src="${url}" alt="" referrerpolicy="no-referrer" style="position:absolute;left:${dxPct.toFixed(
          3
        )}%;top:${dyPct.toFixed(3)}%;width:${wPct.toFixed(3)}%;height:${hPct.toFixed(
          3
        )}%;max-width:none;margin:0;padding:0;border:0;display:block;pointer-events:none;" />`
      );
    }
  }

  const pxs = pts.map((p) => toPx(p.y, p.x));
  const polyStr = pxs.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const subParcelsSvg = (sketch.subParcels || [])
    .map((sp) => {
      const spPxs = sp.points.map((p) => toPx(p.y, p.x));
      const spStr = spPxs.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      const cx = spPxs.reduce((s, p) => s + p[0], 0) / (spPxs.length || 1);
      const cy = spPxs.reduce((s, p) => s + p[1], 0) / (spPxs.length || 1);
      const lbl = `${escapeHtml(sp.label)}: ${formatAreaCompact(sp.area)}`;
      const estW = Math.max(54, lbl.length * 6.0 + 10);
      return (
        `<polygon points="${spStr}" fill="${sp.color}55" stroke="#ffffff" stroke-width="2" />` +
        `<rect x="${(cx - estW / 2).toFixed(1)}" y="${(cy - 9).toFixed(1)}" width="${estW.toFixed(
          1
        )}" height="18" rx="2" fill="rgba(15,23,42,0.82)" />` +
        `<text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(
          1
        )}" text-anchor="middle" font-size="10" font-weight="bold" font-family="sans-serif" fill="#ffffff">${lbl}</text>`
      );
    })
    .join('');

  const layout = computeDynamicMapLabels(sketch, stats, pxs, W, H, 24, 9.8);

  const edgeLabels = layout.edges
    .map((lbl) => {
      const dist = Math.hypot(lbl.leaderX - lbl.anchorX, lbl.leaderY - lbl.anchorY);
      const leaderSvg =
        dist > 4
          ? `<line x1="${lbl.anchorX.toFixed(1)}" y1="${lbl.anchorY.toFixed(1)}" x2="${lbl.leaderX.toFixed(
              1
            )}" y2="${lbl.leaderY.toFixed(
              1
            )}" stroke="#161616" stroke-width="2.2" stroke-opacity="0.7" />` +
            `<line x1="${lbl.anchorX.toFixed(1)}" y1="${lbl.anchorY.toFixed(1)}" x2="${lbl.leaderX.toFixed(
              1
            )}" y2="${lbl.leaderY.toFixed(1)}" stroke="#ffffff" stroke-width="1" stroke-dasharray="3,2" />` +
            `<circle cx="${lbl.anchorX.toFixed(1)}" cy="${lbl.anchorY.toFixed(
              1
            )}" r="2.2" fill="#ffd54f" stroke="#161616" stroke-width="0.9" />`
          : '';
      return (
        leaderSvg +
        `<rect x="${(lbl.cx - lbl.w / 2).toFixed(1)}" y="${(lbl.cy - lbl.h / 2).toFixed(
          1
        )}" width="${lbl.w.toFixed(1)}" height="${lbl.h.toFixed(
          1
        )}" rx="2" fill="rgba(255,255,255,0.93)" stroke="#161616" stroke-width="0.8"/>` +
        `<text x="${lbl.cx.toFixed(1)}" y="${(lbl.cy + lbl.fontSize * 0.34).toFixed(
          1
        )}" text-anchor="middle" font-size="${lbl.fontSize}" font-weight="bold" font-family="sans-serif" fill="#161616">${escapeHtml(
          lbl.text
        )}</text>`
      );
    })
    .join('');

  const denseVerts = pxs.length > 18;
  const vertRadius = denseVerts ? 3.2 : 4.6;
  const vertDots = pxs
    .map(
      (p) =>
        `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(
          1
        )}" r="${vertRadius}" fill="#c9972c" stroke="#161616" stroke-width="1.4"/>`
    )
    .join('');
  const vertTexts = layout.vertices
    .map(
      (v) =>
        `<text x="${v.x.toFixed(1)}" y="${(v.y + v.fontSize * 0.34).toFixed(
          1
        )}" text-anchor="middle" font-size="${
          v.fontSize
        }" font-weight="bold" font-family="monospace" fill="#ffffff" stroke="#161616" stroke-width="3" paint-order="stroke">${escapeHtml(
          v.text
        )}</text>`
    )
    .join('');

  const areaTxt = formatAreaCompact(stats.area);
  const perimTxt = formatLengthCompact(stats.perim);

  const hasSub = Boolean(sketch.subParcels && sketch.subParcels.length >= 2);
  const polyFill = hasSub
    ? 'none'
    : stats.selfIntersect
    ? 'rgba(218,30,40,0.22)'
    : 'rgba(201,151,44,0.26)';
  const polyStroke = stats.selfIntersect ? '#da1e28' : '#ffd54f';

  return `
    <div class="print-sketch-composite" style="position:relative; width:100%; max-width:165mm; aspect-ratio:2/1; margin:4pt auto; overflow:hidden; border:0.75pt solid #666; background:#e5e7eb;">
      ${tileImgs.join('')}
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="position:absolute; inset:0; width:100%; height:100%; display:block;">
        ${subParcelsSvg}
        <polygon points="${polyStr}" fill="${polyFill}" stroke="${polyStroke}" stroke-width="3" />
        ${vertDots}
        ${edgeLabels}
        ${vertTexts}
        <rect x="${W - 44}" y="10" width="34" height="42" fill="rgba(22,22,22,0.82)" />
        <text x="${W - 27}" y="25" text-anchor="middle" font-size="12" font-weight="bold" font-family="sans-serif" fill="#ffffff">U</text>
        <polygon points="${W - 27},28 ${W - 33},44 ${W - 21},44" fill="#c9972c" />
        <rect x="0" y="${H - 24}" width="${W}" height="24" fill="rgba(22,22,22,0.82)" />
        <text x="10" y="${H - 8}" font-size="10.5" font-family="monospace" fill="#ffffff">Luas ≈ ${areaTxt} · Keliling ≈ ${perimTxt} · ${escapeHtml(spec.label)} (z${z})</text>
      </svg>
    </div>
  `;
}

export function buildPrintableSketchSvg(
  sketch: SketchState,
  exportPngOverride?: string
): string {
  const pts = sketch.points || [];
  if (pts.length < 3) {
    return '<div style="height:65pt; text-align:center; padding-top:24pt; color:#666; font-size:8.5pt; font-style:italic;">(Belum ada sketsa otomatis — gambar atau tempel koordinat di Tab 4 "Peta &amp; Sketsa")</div>';
  }
  const opts = getSketchOpts(sketch);
  const tblHtml = opts.showCoordTable ? buildPrintableCoordTableHtml(sketch) : '';
  const subTblHtml = buildPrintableSubParcelsTableHtml(sketch);

  if (exportPngOverride) {
    return `<img class="print-sketch-img" src="${exportPngOverride}" width="585" style="display:block; width:100%; max-width:162mm; height:auto; margin:6pt auto; border:0.75pt solid #444;" alt="Sketsa Bidang Tanah" />${subTblHtml}${tblHtml}`;
  }

  if (opts.includeBasemap && sketch.mode === 'geo') {
    const isGoogleBm = sketch.basemap === 'google_hybrid' || sketch.basemap === 'google_streets';
    // Untuk Google Maps, gunakan komposit tile HTML+SVG langsung agar tidak pernah gagal CORS;
    // untuk Esri/OSM, pakai snapshot PNG jika sudah ada, atau fallback ke komposit tile langsung.
    if (!isGoogleBm && sketch.rasterDataUrl) {
      return `<img class="print-sketch-img" src="${sketch.rasterDataUrl}" alt="Sketsa Bidang Tanah dengan Citra Peta" />${subTblHtml}${tblHtml}`;
    }
    return `${buildLiveBasemapCompositeHtml(sketch)}${subTblHtml}${tblHtml}`;
  }

  const stats = computeSketchStats(sketch);
  const W = 520;
  const H = 250;
  const PAD = 60;
  const proj = mapSketchToViewport(sketch, stats.mpts, W, H - 20, PAD);
  const spts = stats.mpts.map((p) => proj.toSvg(p.mx, p.my));
  const polyStr = spts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  // Draw divided sub-parcels if present
  const subParcelsSvg = (sketch.subParcels || [])
    .map((sp) => {
      const spMpts = sp.points.map((p) =>
        sketch.mode === 'geo' && stats.centroid
          ? {
              mx: (p.x - stats.centroid.lon) * stats.centroid.mPerDegLon,
              my: (p.y - stats.centroid.lat) * stats.centroid.mPerDegLat,
            }
          : { mx: p.x, my: p.y }
      );
      const spSvg = spMpts.map((p) => proj.toSvg(p.mx, p.my));
      const pStr = spSvg.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      const cx = spSvg.reduce((s, p) => s + p[0], 0) / (spSvg.length || 1);
      const cy = spSvg.reduce((s, p) => s + p[1], 0) / (spSvg.length || 1);
      return (
        `<polygon points="${pStr}" fill="${sp.color}22" stroke="${sp.color}" stroke-width="1.3" stroke-dasharray="4,2"/>` +
        `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" font-size="8" font-weight="bold" font-family="sans-serif" fill="#111">${escapeHtml(
          sp.label
        )} (${sp.area.toFixed(0)}m²)</text>`
      );
    })
    .join('');

  const layout = computeDynamicMapLabels(sketch, stats, spts, W, H, 20, 7.8);

  const edgeLabels = layout.edges
    .map((lbl) => {
      const dist = Math.hypot(lbl.leaderX - lbl.anchorX, lbl.leaderY - lbl.anchorY);
      const leaderSvg =
        dist > 4
          ? `<line x1="${lbl.anchorX.toFixed(1)}" y1="${lbl.anchorY.toFixed(1)}" x2="${lbl.leaderX.toFixed(
              1
            )}" y2="${lbl.leaderY.toFixed(1)}" stroke="#64748b" stroke-width="0.8" stroke-dasharray="2.5,1.5" />` +
            `<circle cx="${lbl.anchorX.toFixed(1)}" cy="${lbl.anchorY.toFixed(1)}" r="1.6" fill="#000" />`
          : '';
      return (
        leaderSvg +
        `<rect x="${(lbl.cx - lbl.w / 2).toFixed(1)}" y="${(lbl.cy - lbl.h / 2).toFixed(
          1
        )}" width="${lbl.w.toFixed(1)}" height="${lbl.h.toFixed(
          1
        )}" rx="1.5" fill="rgba(255,255,255,0.95)" stroke="#666" stroke-width="0.6"/>` +
        `<text x="${lbl.cx.toFixed(1)}" y="${(lbl.cy + lbl.fontSize * 0.34).toFixed(
          1
        )}" text-anchor="middle" font-size="${lbl.fontSize}" font-family="sans-serif" fill="#000">${escapeHtml(
          lbl.text
        )}</text>`
      );
    })
    .join('');

  const denseVerts = spts.length > 18;
  const vertDots = spts
    .map(
      (p) =>
        `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${denseVerts ? 2.2 : 3}" fill="#000"/>`
    )
    .join('');
  const vertTexts = layout.vertices
    .map(
      (v) =>
        `<text x="${v.x.toFixed(1)}" y="${(v.y + v.fontSize * 0.34).toFixed(
          1
        )}" text-anchor="middle" font-size="${
          v.fontSize
        }" font-weight="bold" font-family="monospace" fill="#000" stroke="#fff" stroke-width="2.2" paint-order="stroke">${escapeHtml(
          v.text
        )}</text>`
    )
    .join('');

  const areaTxt = formatAreaCompact(stats.area);
  const perimTxt = formatLengthCompact(stats.perim);

  return `
    <svg class="print-sketch-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="border:0.75pt solid #bbb; background:#fff;">
      <polygon points="${polyStr}" fill="#f0f0f0" stroke="#000" stroke-width="1.8" />
      ${subParcelsSvg}
      ${vertDots}
      ${edgeLabels}
      ${vertTexts}
      <text x="12" y="${H - 8}" font-size="8" font-family="monospace" fill="#161616">Luas ≈ ${areaTxt} · Keliling ≈ ${perimTxt} (${pts.length} titik)</text>
    </svg>
    ${subTblHtml}
    ${tblHtml}
  `;
}

function clampLatMercator(lat: number): number {
  return Math.max(-85.0511, Math.min(85.0511, lat));
}

function lonToTileX(lon: number, z: number): number {
  return ((lon + 180) / 360) * Math.pow(2, z);
}

function latToTileY(lat: number, z: number): number {
  const safeLat = clampLatMercator(lat);
  const rad = (safeLat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, z);
}

function loadCorsImage(url: string, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (res: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(res);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = url;
  });
}

export async function generateBasemapSnapshotPng(sketch: SketchState): Promise<string> {
  const pts = sketch.points || [];
  if (sketch.mode !== 'geo' || pts.length < 3) return '';
  const opts = getSketchOpts(sketch);
  const stats = computeSketchStats(sketch);

  const W = 720;
  const H = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Google Maps tile servers do not send CORS headers, so canvas snapshot
  // immediately uses CORS-enabled Esri Satelit (for hybrid) or OpenStreetMap (for streets).
  const requestedBm: BasemapKey = sketch.basemap || 'esri_sat';
  let bmKey: BasemapKey =
    requestedBm === 'google_hybrid'
      ? 'esri_sat'
      : requestedBm === 'google_streets'
      ? 'osm'
      : requestedBm;
  let z = 18;
  let cTx = 0;
  let cTy = 0;

  const drawTilesForKey = async (key: BasemapKey): Promise<number> => {
    const spec = getTileProviderSpec(key);
    const vp = computeBestTileViewport(pts, W, H, spec.maxZ, 1);
    const { z: candZ, cTx: candCTx, cTy: candCTy, minTx, maxTx, minTy, maxTy, numTiles } = vp;

    const jobs: Array<Promise<{ img: HTMLImageElement | null; dx: number; dy: number }>> = [];
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedTx = ((tx % numTiles) + numTiles) % numTiles;
      for (let ty = minTy; ty <= maxTy; ty++) {
        const url = spec.url(candZ, wrappedTx, ty);
        const dx = W / 2 + (tx - candCTx) * 256;
        const dy = H / 2 + (ty - candCTy) * 256;
        jobs.push(loadCorsImage(url, 4500).then((img) => ({ img, dx, dy })));
      }
    }
    const tiles = await Promise.all(jobs);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(0, 0, W, H);
    let drawn = 0;
    tiles.forEach((t) => {
      if (t.img) {
        ctx.drawImage(t.img, t.dx, t.dy, 256, 256);
        drawn++;
      }
    });
    if (drawn > 0) {
      z = candZ;
      cTx = candCTx;
      cTy = candCTy;
      bmKey = key;
    }
    return drawn;
  };

  let drawnCount = await drawTilesForKey(bmKey);
  if (drawnCount === 0 && bmKey !== 'esri_sat') {
    drawnCount = await drawTilesForKey('esri_sat');
  }
  if (drawnCount === 0 && bmKey !== 'osm') {
    drawnCount = await drawTilesForKey('osm');
  }
  if (drawnCount === 0) return '';

  const toPx = (lat: number, lon: number): [number, number] => [
    W / 2 + (lonToTileX(lon, z) - cTx) * 256,
    H / 2 + (latToTileY(lat, z) - cTy) * 256,
  ];

  // Draw divided sub-parcels on raster snapshot if present
  if (sketch.subParcels && sketch.subParcels.length >= 2) {
    sketch.subParcels.forEach((sp) => {
      const spPxs = sp.points.map((p) => toPx(p.y, p.x));
      ctx.beginPath();
      spPxs.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = `${sp.color}44`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      const cx = spPxs.reduce((s, p) => s + p[0], 0) / (spPxs.length || 1);
      const cy = spPxs.reduce((s, p) => s + p[1], 0) / (spPxs.length || 1);
      const lbl = `${sp.label}: ${formatAreaCompact(sp.area)}`;
      ctx.font = 'bold 10.5px sans-serif';
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.fillRect(cx - tw / 2, cy - 9, tw, 18);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, cx, cy);
    });
  }

  const pxs = pts.map((p) => toPx(p.y, p.x));
  ctx.beginPath();
  pxs.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  if (!sketch.subParcels || sketch.subParcels.length < 2) {
    ctx.fillStyle = stats.selfIntersect ? 'rgba(218,30,40,0.22)' : 'rgba(201,151,44,0.26)';
    ctx.fill();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = stats.selfIntersect ? '#da1e28' : '#ffd54f';
  ctx.stroke();

  const denseVerts = pxs.length > 18;
  const vertRadius = denseVerts ? 3.2 : 4.6;
  pxs.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p[0], p[1], vertRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#c9972c';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#161616';
    ctx.stroke();
  });

  const layout = computeDynamicMapLabels(sketch, stats, pxs, W, H, 24, 9.8, (text, fs) => {
    ctx.font = `bold ${fs}px sans-serif`;
    return ctx.measureText(text).width;
  });

  // Edge callout labels placed cleanly outside polygon
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  layout.edges.forEach((lbl) => {
    const dist = Math.hypot(lbl.leaderX - lbl.anchorX, lbl.leaderY - lbl.anchorY);
    if (dist > 4) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lbl.anchorX, lbl.anchorY);
      ctx.lineTo(lbl.leaderX, lbl.leaderY);
      ctx.strokeStyle = 'rgba(22,22,22,0.75)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(lbl.anchorX, lbl.anchorY, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd54f';
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = '#161616';
      ctx.stroke();
    }

    ctx.font = `bold ${lbl.fontSize}px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.93)';
    ctx.fillRect(lbl.cx - lbl.w / 2, lbl.cy - lbl.h / 2, lbl.w, lbl.h);
    ctx.strokeStyle = '#161616';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(lbl.cx - lbl.w / 2, lbl.cy - lbl.h / 2, lbl.w, lbl.h);
    ctx.fillStyle = '#161616';
    ctx.fillText(lbl.text, lbl.cx, lbl.cy);
  });

  // Outward vertex labels (P1..Pn)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  layout.vertices.forEach((v) => {
    ctx.font = `bold ${v.fontSize}px monospace`;
    ctx.strokeStyle = '#161616';
    ctx.lineWidth = 3;
    ctx.strokeText(v.text, v.x, v.y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(v.text, v.x, v.y);
  });

  ctx.fillStyle = 'rgba(22,22,22,0.82)';
  ctx.fillRect(W - 44, 10, 34, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('U', W - 27, 22);
  ctx.beginPath();
  ctx.moveTo(W - 27, 28);
  ctx.lineTo(W - 33, 44);
  ctx.lineTo(W - 21, 44);
  ctx.closePath();
  ctx.fillStyle = '#c9972c';
  ctx.fill();

  const areaTxt = formatAreaCompact(stats.area);
  const perimTxt = formatLengthCompact(stats.perim);
  ctx.fillStyle = 'rgba(22,22,22,0.82)';
  ctx.fillRect(0, H - 24, W, 24);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = '10.5px monospace';
  const bmLabel = bmKey === 'osm' ? 'OSM' : bmKey === 'esri_sat' ? 'Esri Satelit' : 'Google Maps';
  ctx.fillText(`Luas ≈ ${areaTxt} · Keliling ≈ ${perimTxt} · ${bmLabel} (z${z})`, 10, H - 12);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Generates a crisp, self-contained high-resolution PNG of the parcel sketch
 * on a clean white background (works offline, in local mode, and in Polos mode,
 * and embeds reliably in both Microsoft Word and PDF exports).
 */
export function generatePlainSketchPng(sketch: SketchState): string {
  const pts = sketch.points || [];
  if (pts.length < 3) return '';
  const opts = getSketchOpts(sketch);
  const stats = computeSketchStats(sketch);

  const W = 900;
  const H = 430;
  const PAD = 84;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean white sheet background with subtle grid
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H - 32);
    ctx.stroke();
  }
  for (let gy = 40; gy < H - 32; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  const proj = mapSketchToViewport(sketch, stats.mpts, W, H - 32, PAD);
  const spts = stats.mpts.map((p) => proj.toSvg(p.mx, p.my));

  // Main parcel polygon
  ctx.beginPath();
  spts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.fillStyle = stats.selfIntersect ? 'rgba(218,30,40,0.12)' : '#f1f5f9';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = stats.selfIntersect ? '#da1e28' : '#111827';
  ctx.stroke();

  // Divided sub-parcels
  if (sketch.subParcels && sketch.subParcels.length >= 2) {
    sketch.subParcels.forEach((sp) => {
      const spMpts = sp.points.map((p) =>
        sketch.mode === 'geo' && stats.centroid
          ? {
              mx: (p.x - stats.centroid.lon) * stats.centroid.mPerDegLon,
              my: (p.y - stats.centroid.lat) * stats.centroid.mPerDegLat,
            }
          : { mx: p.x, my: p.y }
      );
      const spSvg = spMpts.map((p) => proj.toSvg(p.mx, p.my));
      ctx.save();
      ctx.beginPath();
      spSvg.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = `${sp.color}28`;
      ctx.fill();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = sp.color;
      ctx.stroke();
      ctx.restore();

      const cx = spSvg.reduce((s, p) => s + p[0], 0) / (spSvg.length || 1);
      const cy = spSvg.reduce((s, p) => s + p[1], 0) / (spSvg.length || 1);
      const lbl = `${sp.label} (${formatAreaCompact(sp.area)})`;
      ctx.font = 'bold 12px sans-serif';
      const tw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(cx - tw / 2, cy - 10, tw, 20);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cx - tw / 2, cy - 10, tw, 20);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, cx, cy);
    });
  }

  // Vertices dots
  const denseVerts = spts.length > 18;
  const vertRadius = denseVerts ? 3.5 : 5;
  spts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p[0], p[1], vertRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#183a63';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });

  const layout = computeDynamicMapLabels(sketch, stats, spts, W, H, 32, 11.2, (text, fs) => {
    ctx.font = `bold ${fs}px sans-serif`;
    return ctx.measureText(text).width;
  });

  // Edge distance & boundary callout labels outside polygon
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  layout.edges.forEach((lbl) => {
    const dist = Math.hypot(lbl.leaderX - lbl.anchorX, lbl.leaderY - lbl.anchorY);
    if (dist > 4) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lbl.anchorX, lbl.anchorY);
      ctx.lineTo(lbl.leaderX, lbl.leaderY);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(lbl.anchorX, lbl.anchorY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#183a63';
      ctx.fill();
    }

    ctx.font = `bold ${lbl.fontSize}px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fillRect(lbl.cx - lbl.w / 2, lbl.cy - lbl.h / 2, lbl.w, lbl.h);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(lbl.cx - lbl.w / 2, lbl.cy - lbl.h / 2, lbl.w, lbl.h);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(lbl.text, lbl.cx, lbl.cy);
  });

  // Outward vertex labels (P1..Pn)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  layout.vertices.forEach((v) => {
    ctx.font = `bold ${v.fontSize}px monospace`;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.strokeText(v.text, v.x, v.y);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(v.text, v.x, v.y);
  });

  // North arrow top-right
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(W - 50, 12, 38, 46);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(W - 50, 12, 38, 46);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('U', W - 31, 25);
  ctx.beginPath();
  ctx.moveTo(W - 31, 32);
  ctx.lineTo(W - 38, 50);
  ctx.lineTo(W - 24, 50);
  ctx.closePath();
  ctx.fillStyle = '#183a63';
  ctx.fill();

  // Bottom summary bar
  const areaTxt = formatAreaCompact(stats.area);
  const perimTxt = formatLengthCompact(stats.perim);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, H - 32, W, 32);
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(0, H - 32);
  ctx.lineTo(W, H - 32);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(
    `Luas ≈ ${areaTxt} · Keliling ≈ ${perimTxt} · ${pts.length} titik (${
      sketch.mode === 'geo' ? 'Sketsa Polos WGS84' : 'Sketsa Lokal Meter'
    })`,
    14,
    H - 16
  );

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Produces a guaranteed self-contained PNG data URL for PDF and Word export:
 * - Uses basemap satellite/OSM canvas snapshot when includeBasemap is enabled in geo mode
 * - Automatically falls back to crisp plain vector PNG when offline, in Polos mode, or in local mode
 */
export async function generateExportSketchPng(sketch: SketchState): Promise<string> {
  const pts = sketch.points || [];
  if (pts.length < 3) return '';
  const opts = getSketchOpts(sketch);

  if (sketch.mode === 'geo' && opts.includeBasemap) {
    const isGoogleBm = sketch.basemap === 'google_hybrid' || sketch.basemap === 'google_streets';
    if (!isGoogleBm && sketch.rasterDataUrl && sketch.rasterDataUrl.startsWith('data:image/')) {
      return sketch.rasterDataUrl;
    }
    const snap = await generateBasemapSnapshotPng(sketch);
    if (snap) return snap;
  }

  return generatePlainSketchPng(sketch);
}

export function buildGeoJson(
  sketch: SketchState,
  meta: { nama?: string; kel?: string; kec?: string; noHak?: string; serviceId?: string }
): string {
  const pts = sketch.points || [];
  const stats = computeSketchStats(sketch);
  const ring = pts.map((p) => [p.x, p.y]);
  if (ring.length >= 3) ring.push(ring[0]);
  const geojson = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          pemohon: meta.nama || '-',
          kelurahan: meta.kel || '-',
          kecamatan: meta.kec || '-',
          no_hak: meta.noHak || '-',
          layanan: meta.serviceId || '-',
          mode: sketch.mode,
          luas_m2: Number(stats.area.toFixed(2)),
          keliling_m: Number(stats.perim.toFixed(2)),
        },
        geometry:
          ring.length >= 4
            ? { type: 'Polygon', coordinates: [ring] }
            : { type: 'LineString', coordinates: ring },
      },
    ],
  };
  return JSON.stringify(geojson, null, 2);
}

export function parseUploadedCoordText(
  text: string,
  crs: CoordinateCrs = 'auto'
): { points: SketchPoint[]; isGeo: boolean } {
  const trimmed = text.trim();
  if (trimmed.startsWith('<')) {
    const kg = parseKmlOrGpxText(trimmed);
    if (kg && kg.points.length) {
      return { points: kg.points, isGeo: true };
    }
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const obj = JSON.parse(trimmed);
      const feat =
        obj.type === 'FeatureCollection'
          ? obj.features?.[0]
          : obj.type === 'Feature'
          ? obj
          : { geometry: obj };
      const geom = feat?.geometry;
      let coords: number[][] = [];
      if (geom?.type === 'Polygon') coords = geom.coordinates?.[0] || [];
      else if (geom?.type === 'MultiPolygon') coords = geom.coordinates?.[0]?.[0] || [];
      else if (geom?.type === 'LineString') coords = geom.coordinates || [];
      else if (geom?.type === 'Point') coords = [geom.coordinates];
      if (coords.length > 1) {
        const first = coords[0];
        const last = coords[coords.length - 1];
        if (first[0] === last[0] && first[1] === last[1]) coords = coords.slice(0, -1);
      }
      const pts: SketchPoint[] = coords
        .filter((c) => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]))
        .map((c) => ({ x: c[0], y: c[1] }));
      return { points: pts, isGeo: true };
    } catch {
      return { points: [], isGeo: true };
    }
  }

  return parseCoordinateTextBlock(trimmed, crs);
}

export function buildCoordTableTsv(sketch: SketchState): string {
  const pts = sketch.points || [];
  const stats = computeSketchStats(sketch);
  const isGeo = sketch.mode === 'geo';
  const header = isGeo ? 'Titik\tLintang(Lat)\tBujur(Lon)\tArah_Sisi\tPanjang_m' : 'Titik\tY(m)\tX(m)\tArah_Sisi\tPanjang_m';
  const lines = [header];
  pts.forEach((p, i) => {
    const dir = pts.length >= 3 ? getEdgeCardinalDirection(sketch, i).label : '-';
    const len = stats.sides[i] !== undefined ? stats.sides[i].toFixed(2) : '-';
    const yTxt = isGeo ? p.y.toFixed(6) : p.y.toFixed(2);
    const xTxt = isGeo ? p.x.toFixed(6) : p.x.toFixed(2);
    lines.push(`P${i + 1}\t${yTxt}\t${xTxt}\t${dir}\t${len}`);
  });
  return lines.join('\n');
}
