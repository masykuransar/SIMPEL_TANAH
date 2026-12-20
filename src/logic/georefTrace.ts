export type GeorefScaleMode = 'by_area' | 'by_edge' | 'by_map_scale';

export interface PixelPoint {
  x: number;
  y: number;
}

export interface ProjectedGeorefPoint {
  label: string;
  lat: number;
  lon: number;
  x: number; // lon
  y: number; // lat
}

export interface ComputeScaleParams {
  mode: GeorefScaleMode;
  pixelPoints: PixelPoint[];
  targetAreaM2?: number;
  edgeStartIdx?: number;
  edgeEndIdx?: number;
  edgeLengthM?: number;
  scaleDenom?: number;
  paperWidthCm?: number;
  imageWidthPx?: number;
}

export interface ProjectGeorefParams {
  pixelPoints: PixelPoint[];
  meterPerPixel: number;
  anchorLat: number;
  anchorLon: number;
  rotationDeg?: number;
  flipX?: boolean;
}

/**
 * 1. Luas poligon dalam satuan piksel² (Rumus Shoelace)
 */
export function shoelacePixelArea(pts: PixelPoint[]): number {
  if (!pts || pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * 2. Hitung faktor skala (meter per piksel) dari 3 mode kalibrasi
 */
export function computeMeterPerPixel({
  mode,
  pixelPoints,
  targetAreaM2 = 0,
  edgeStartIdx = 0,
  edgeEndIdx = 1,
  edgeLengthM = 0,
  scaleDenom = 500,
  paperWidthCm = 21,
  imageWidthPx = 1,
}: ComputeScaleParams): number {
  if (mode === 'by_area') {
    const pxArea = shoelacePixelArea(pixelPoints);
    if (pxArea <= 0 || targetAreaM2 <= 0) return 0;
    return Math.sqrt(targetAreaM2 / pxArea);
  }
  if (mode === 'by_edge') {
    const a = pixelPoints[edgeStartIdx];
    const b = pixelPoints[edgeEndIdx];
    if (!a || !b || edgeLengthM <= 0) return 0;
    const pxLen = Math.hypot(b.x - a.x, b.y - a.y);
    return pxLen > 0 ? edgeLengthM / pxLen : 0;
  }
  if (mode === 'by_map_scale') {
    if (scaleDenom <= 0 || paperWidthCm <= 0 || imageWidthPx <= 0) return 0;
    return ((paperWidthCm / 100) * scaleDenom) / imageWidthPx;
  }
  return 0;
}

/**
 * 3. Transformasi titik piksel → koordinat WGS84 (lat, lon) dengan rotasi kompas & cermin horizontal
 */
export function projectTracedPolygonToLatLng({
  pixelPoints,
  meterPerPixel,
  anchorLat,
  anchorLon,
  rotationDeg = 0,
  flipX = false,
}: ProjectGeorefParams): ProjectedGeorefPoint[] {
  if (!pixelPoints || pixelPoints.length < 3 || meterPerPixel <= 0) return [];

  // Centroid dalam koordinat piksel
  const cx = pixelPoints.reduce((s, p) => s + p.x, 0) / pixelPoints.length;
  const cy = pixelPoints.reduce((s, p) => s + p.y, 0) / pixelPoints.length;

  // Konversi rotasi searah jarum jam (kompas) ke radian standar trigonometri
  const rad = (-rotationDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);

  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((anchorLat * Math.PI) / 180);

  return pixelPoints.map((p, idx) => {
    // Lokal dalam meter; sumbu Y dibalik karena Y gambar ke bawah, Utara ke atas
    let dx = (p.x - cx) * meterPerPixel;
    let dy = -(p.y - cy) * meterPerPixel;
    if (flipX) dx = -dx;

    const xr = dx * cosR - dy * sinR;
    const yr = dx * sinR + dy * cosR;

    const lat = Number((anchorLat + yr / mPerDegLat).toFixed(7));
    const lon = Number((anchorLon + xr / mPerDegLon).toFixed(7));
    return { label: `P${idx + 1}`, lat, lon, x: lon, y: lat };
  });
}

function segmentsCross(a: PixelPoint, b: PixelPoint, c: PixelPoint, d: PixelPoint): boolean {
  const ccw = (p1: PixelPoint, p2: PixelPoint, p3: PixelPoint) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

/**
 * Deteksi garis berpotongan sendiri (self-intersection) pada poligon piksel
 */
export function hasPixelSelfIntersection(pts: PixelPoint[], isClosed: boolean): boolean {
  const n = pts.length;
  if (n < 4) return false;
  const edgeCount = isClosed ? n : n - 1;
  for (let i = 0; i < edgeCount; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 2; j < edgeCount; j++) {
      if (isClosed && i === 0 && j === n - 1) continue;
      const b1 = pts[j];
      const b2 = pts[(j + 1) % n];
      if (segmentsCross(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

/**
 * Hitung estimasi luas (m²), keliling (m), dan panjang tiap sisi (m) dari piksel + meterPerPixel
 */
export function computeGeorefRealMetrics(
  pixelPoints: PixelPoint[],
  meterPerPixel: number
): { areaM2: number; perimeterM: number; edgeLengthsM: number[] } {
  if (pixelPoints.length < 3 || meterPerPixel <= 0) {
    return { areaM2: 0, perimeterM: 0, edgeLengthsM: [] };
  }
  const areaM2 = shoelacePixelArea(pixelPoints) * meterPerPixel * meterPerPixel;
  const edgeLengthsM: number[] = [];
  let perimeterM = 0;
  for (let i = 0; i < pixelPoints.length; i++) {
    const a = pixelPoints[i];
    const b = pixelPoints[(i + 1) % pixelPoints.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) * meterPerPixel;
    edgeLengthsM.push(len);
    perimeterM += len;
  }
  return { areaM2, perimeterM, edgeLengthsM };
}

/**
 * Bangun dokumen GeoJSON untuk hasil jiplak & georeferensi dengan label Sketsa Indikatif
 */
export function buildGeorefPreviewGeoJson(
  projectedPoints: ProjectedGeorefPoint[],
  meta: {
    areaM2: number;
    perimeterM: number;
    scaleMode: GeorefScaleMode;
    meterPerPixel: number;
    rotationDeg: number;
    flipX: boolean;
    serviceId?: string;
    kel?: string;
    kec?: string;
    nama?: string;
  }
): string {
  const ring = projectedPoints.map((p) => [p.lon, p.lat]);
  if (ring.length >= 3) {
    ring.push(ring[0]);
  }
  const fc = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          status: 'Sketsa Indikatif (Hasil Jiplak Gambar/Kamera)',
          indicative: true,
          disclaimer:
            'Bersifat sketsa indikatif awal untuk membantu orientasi lokasi. Data fisik resmi mengacu pada pengukuran petugas ukur / Gambar Ukur / PBT.',
          luas_m2: Number(meta.areaM2.toFixed(2)),
          keliling_m: Number(meta.perimeterM.toFixed(2)),
          mode_skala: meta.scaleMode,
          meter_per_piksel: Number(meta.meterPerPixel.toFixed(6)),
          rotasi_derajat: meta.rotationDeg,
          cermin_horizontal: meta.flipX,
          layanan: meta.serviceId || '',
          kelurahan: meta.kel || '',
          kecamatan: meta.kec || '',
          pemohon: meta.nama || '',
          sumber: 'SIMPEL PERTANAHAN Kantor Pertanahan Kota Bitung',
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
  return JSON.stringify(fc, null, 2);
}
