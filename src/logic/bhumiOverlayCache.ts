export type BhumiAspectMode = 'auto' | 'full' | 'mini';
export type BhumiCaptureSource = 'live' | 'paste' | 'upload' | 'drop';

export interface BhumiOverlayCache {
  rawImage: string;
  imageWidth: number;
  imageHeight: number;
  centerLat: number;
  centerLng: number;
  anchorSource?: 'pinpoint' | 'fallback';
  /** Raw uncropped pixel coordinates of Bhumi's blue pin tip (mapped exactly to centerLat/centerLng) */
  anchorPixelX?: number;
  anchorPixelY?: number;
  anchorKind?: 'auto_blue_pin' | 'manual_pin' | 'center';
  /** Optional ground meters-per-pixel from 2-point / scale-bar / corner-drag calibration */
  customMpp?: number;
  /** Optional slippy-map zoom level Z used to derive crop-invariant Web Mercator m/px */
  bhumiZoom?: number;
  /** Device pixel ratio divider when computing m/px from Zoom Z (default: 1) */
  zoomDpr?: number;
  /** Keep calibrated scale (customMpp / bhumiZoom / zoomDpr) automatically on every new paste */
  scaleLocked?: boolean;
  deltaLat: number;
  refWidth: number;
  refHeight: number;
  aspectMode: BhumiAspectMode;
  capturedAt: string;
  source: BhumiCaptureSource;
  showOverlay: boolean;
  opacity: number;
  cropTopPx: number;
  cropBottomPx: number;
  cropLeftPx: number;
  cropRightPx: number;
  scalePct: number;
  offsetLatM: number;
  offsetLngM: number;
}

export interface BhumiRenderState {
  dataUrl: string;
  bounds: [[number, number], [number, number]];
  centerLat: number;
  centerLng: number;
  anchorSource: 'pinpoint' | 'fallback';
  anchorKind: 'auto_blue_pin' | 'manual_pin' | 'center';
  effectiveGroundMpp: number;
  scaleLocked: boolean;
  opacity: number;
  visible: boolean;
  isLive: boolean;
  capturedAt: string;
  croppedWidth: number;
  croppedHeight: number;
}

/**
 * Exact Web Mercator ground resolution (meters per pixel) at latitude and slippy-map zoom Z.
 * Divided by display DPR so cropped screenshots (e.g. Win+Shift+S on 125%/150% Windows scaling)
 * keep exact 1:1 ground scale regardless of how large or small the snippet is.
 */
export function mppFromZoom(zoom: number, latDeg: number, dpr = 1): number {
  const cosLat = Math.cos((latDeg * Math.PI) / 180) || 1;
  const safeDpr = Math.max(0.5, Math.min(4, dpr || 1));
  return (156543.03392 * cosLat) / (Math.pow(2, zoom) * safeDpr);
}

/**
 * Inverse of mppFromZoom: returns the equivalent Web Mercator zoom Z for a ground m/px value.
 */
export function zoomFromMpp(groundMpp: number, latDeg: number, dpr = 1): number {
  const cosLat = Math.cos((latDeg * Math.PI) / 180) || 1;
  const safeDpr = Math.max(0.5, Math.min(4, dpr || 1));
  const safeMpp = Math.max(0.001, groundMpp);
  return Math.log2((156543.03392 * cosLat) / (safeMpp * safeDpr));
}

export function computeEffectiveGroundMpp(cache: BhumiOverlayCache): number {
  const { sw, sh } = getCroppedDimensions(cache);
  const imgAspect = sw / Math.max(1, sh);
  const refW = Math.max(1, cache.refWidth || 443);
  const refH = Math.max(1, cache.refHeight || 809);
  const reqAspect = refW / refH;
  const cosLat = Math.cos((cache.centerLat * Math.PI) / 180) || 1;

  let baseGroundMpp: number;
  if (cache.customMpp && cache.customMpp > 0) {
    baseGroundMpp = cache.customMpp;
  } else if (Number.isFinite(cache.bhumiZoom) && (cache.bhumiZoom as number) > 0) {
    baseGroundMpp = mppFromZoom(cache.bhumiZoom as number, cache.centerLat, cache.zoomDpr || 1);
  } else {
    const baseNorthY = latToMercY(cache.centerLat + cache.deltaLat);
    const baseSouthY = latToMercY(cache.centerLat - cache.deltaLat);
    const reqHalfMercY = Math.abs(baseNorthY - baseSouthY) / 2;
    const reqHalfMercX = reqHalfMercY * reqAspect;
    let halfMercX = reqHalfMercX;
    if (cache.aspectMode === 'mini') {
      halfMercX = reqHalfMercY * (443 / 809);
    } else if (imgAspect >= reqAspect) {
      halfMercX = reqHalfMercY * imgAspect;
    }
    baseGroundMpp = ((halfMercX * 2) / Math.max(1, sw)) * cosLat;
  }

  const scale = Math.max(0.2, Math.min(5, (cache.scalePct || 100) / 100));
  return baseGroundMpp * scale;
}

const DB_NAME = 'simpel_tanah_cache';
const DB_VERSION = 1;
const STORE_NAME = 'bhumi_overlay';
const CACHE_KEY = 'active';
const EARTH_RADIUS_M = 6378137;

export function latToMercY(latDeg: number): number {
  const rad = (Math.max(-85.05112878, Math.min(85.05112878, latDeg)) * Math.PI) / 180;
  return EARTH_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

export function mercYToLat(y: number): number {
  return ((2 * Math.atan(Math.exp(y / EARTH_RADIUS_M)) - Math.PI / 2) * 180) / Math.PI;
}

export function lngToMercX(lngDeg: number): number {
  return (lngDeg * Math.PI * EARTH_RADIUS_M) / 180;
}

export function mercXToLng(x: number): number {
  return (x * 180) / (Math.PI * EARTH_RADIUS_M);
}

export function parseBhumiCoordText(text: string): { lat: number; lng: number } | null {
  const matches = text.match(/-?\d{1,3}\.\d+/g);
  if (!matches || matches.length < 2) return null;
  const a = parseFloat(matches[0]);
  const b = parseFloat(matches[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) <= 90 && Math.abs(b) <= 180) {
    return { lat: a, lng: b };
  }
  if (Math.abs(b) <= 90 && Math.abs(a) <= 180) {
    return { lat: b, lng: a };
  }
  return null;
}

export function getSuggestedWindowSize(mode: BhumiAspectMode): { width: number; height: number } {
  if (mode === 'mini') {
    return { width: 443, height: 809 };
  }
  const sw = typeof window !== 'undefined' ? window.screen?.availWidth || window.innerWidth : 1440;
  const sh = typeof window !== 'undefined' ? window.screen?.availHeight || window.innerHeight : 900;
  return {
    width: Math.max(640, Math.round(sw)),
    height: Math.max(480, Math.round(sh - 110)),
  };
}

export function buildBhumiUrl(
  lat: number,
  lng: number,
  deltaLat = 0.00114,
  width = 443,
  height = 809
): string {
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const deltaLng = (deltaLat * (width / height)) / cosLat;

  const minLng = Number((lng - deltaLng).toFixed(7));
  const maxLng = Number((lng + deltaLng).toFixed(7));
  const minLat = Number((lat - deltaLat).toFixed(7));
  const maxLat = Number((lat + deltaLat).toFixed(7));
  const safeLat = Number(lat.toFixed(6));
  const safeLng = Number(lng.toFixed(6));

  // Raw commas keep compatibility with Bhumi ATR/BPN query parser
  const query = [
    `bbox=${minLng},${minLat},${maxLng},${maxLat}`,
    `height=${Math.round(height)}`,
    `width=${Math.round(width)}`,
    `x=${Math.round(width / 2)}`,
    `y=${Math.round(height / 2)}`,
    `latitude=${safeLat}`,
    `longitude=${safeLng}`,
    `recenter=1`,
  ].join('&');

  return `https://bhumi.atrbpn.go.id/?${query}`;
}

export function getCroppedDimensions(
  cache: Pick<
    BhumiOverlayCache,
    'imageWidth' | 'imageHeight' | 'cropTopPx' | 'cropBottomPx' | 'cropLeftPx' | 'cropRightPx'
  >
): { sx: number; sy: number; sw: number; sh: number } {
  const w = Math.max(1, cache.imageWidth || 1);
  const h = Math.max(1, cache.imageHeight || 1);
  const sx = Math.max(0, Math.min(cache.cropLeftPx, Math.max(0, w - 50)));
  const sy = Math.max(0, Math.min(cache.cropTopPx, Math.max(0, h - 50)));
  const maxW = Math.max(1, w - sx);
  const maxH = Math.max(1, h - sy);
  const sw = Math.max(Math.min(50, maxW), maxW - Math.max(0, cache.cropRightPx));
  const sh = Math.max(Math.min(50, maxH), maxH - Math.max(0, cache.cropBottomPx));
  return { sx, sy, sw, sh };
}

/**
 * Computes Web Mercator bounds for a captured/cropped Bhumi image of ANY aspect ratio.
 * If anchorPixelX/Y (in RAW uncropped pixels) is set, that EXACT pixel (e.g. Bhumi's blue pin tip)
 * lands strictly on (centerLat, centerLng) even with browser bars or bottom popups present.
 */
export function computeBhumiOverlayBounds(
  cache: BhumiOverlayCache
): [[number, number], [number, number]] {
  const { sx, sy, sw, sh } = getCroppedDimensions(cache);
  const cosLat = Math.cos((cache.centerLat * Math.PI) / 180) || 1;
  const centerMercY = latToMercY(cache.centerLat);
  const centerMercX = lngToMercX(cache.centerLng);

  const groundMpp = computeEffectiveGroundMpp(cache);
  const mppMerc = groundMpp / Math.max(0.1, cosLat);

  const hasAnchorPx =
    Number.isFinite(cache.anchorPixelX) && Number.isFinite(cache.anchorPixelY);
  const ax = hasAnchorPx ? (cache.anchorPixelX as number) - sx : sw / 2;
  const ay = hasAnchorPx ? (cache.anchorPixelY as number) - sy : sh / 2;

  const shiftedAnchorX = centerMercX + (cache.offsetLngM || 0) / Math.max(0.1, cosLat);
  const shiftedAnchorY = centerMercY + (cache.offsetLatM || 0) / Math.max(0.1, cosLat);

  const westMercX = shiftedAnchorX - ax * mppMerc;
  const eastMercX = shiftedAnchorX + (sw - ax) * mppMerc;
  const northMercY = shiftedAnchorY + ay * mppMerc;
  const southMercY = shiftedAnchorY - (sh - ay) * mppMerc;

  return [
    [mercYToLat(southMercY), mercXToLng(westMercX)],
    [mercYToLat(northMercY), mercXToLng(eastMercX)],
  ];
}

/**
 * Pure-canvas detector for Bhumi ATR/BPN's dark-blue teardrop pin marker (#004a77..#0e7490)
 * containing a white hollow inner dot. Returns the bottom TIP pixel in image coordinates.
 */
export function detectBhumiBluePinTip(
  imageData: ImageData
): { x: number; y: number; confidence: number } | null {
  const { width, height, data } = imageData;
  if (width < 40 || height < 40) return null;

  // Tuned from real Bhumi ATR/BPN screenshots (both full-res PNG and 65%-opacity JPEG over water)
  const isPinBlue = (r: number, g: number, b: number): boolean =>
    b >= 60 && b <= 190 && g >= 35 && g <= 150 && r <= 80 && b - r >= 38 && b >= g;

  const stride = width >= 900 || height >= 900 ? 2 : 1;
  const gw = Math.ceil(width / stride);
  const gh = Math.ceil(height / stride);
  const visited = new Uint8Array(gw * gh);

  let best: { x: number; y: number; confidence: number } | null = null;
  const stack: number[] = [];

  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (visited[idx]) continue;
      const px = gx * stride;
      const py = gy * stride;
      const di = (py * width + px) * 4;
      if (!isPinBlue(data[di], data[di + 1], data[di + 2])) continue;

      visited[idx] = 1;
      stack.length = 0;
      stack.push(idx);

      let minX = px;
      let maxX = px;
      let minY = py;
      let maxY = py;
      let count = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      while (stack.length > 0) {
        const cur = stack.pop()!;
        const cx = cur % gw;
        const cy = (cur - cx) / gw;
        const rx = cx * stride;
        const ry = cy * stride;
        const cDi = (ry * width + rx) * 4;
        sumR += data[cDi];
        sumG += data[cDi + 1];
        sumB += data[cDi + 2];
        count++;
        if (rx < minX) minX = rx;
        if (rx > maxX) maxX = rx;
        if (ry < minY) minY = ry;
        if (ry > maxY) maxY = ry;

        if (count > 8000) break;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= gh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= gw) continue;
            const nIdx = ny * gw + nx;
            if (visited[nIdx]) continue;
            const nDi = (ny * stride * width + nx * stride) * 4;
            if (isPinBlue(data[nDi], data[nDi + 1], data[nDi + 2])) {
              visited[nIdx] = 1;
              stack.push(nIdx);
            }
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (count < 14 || count > 6000) continue;
      if (bw < 12 || bw > 120 || bh < 15 || bh > 150) continue;
      const ratio = bh / bw;
      if (ratio < 0.95 || ratio > 1.95) continue;

      const meanLum = (sumR + sumG + sumB) / (3 * count);

      // Inner hole is noticeably brighter than the dark-blue ring (handles anti-aliased cyan-white & low opacity)
      let holeBright = 0;
      let holeSamples = 0;
      let holeMax = 0;
      const hx0 = Math.round(minX + bw * 0.28);
      const hx1 = Math.round(maxX - bw * 0.28);
      const hy0 = Math.round(minY + bh * 0.18);
      const hy1 = Math.round(minY + bh * 0.6);
      for (let y = hy0; y <= hy1; y += stride) {
        for (let x = hx0; x <= hx1; x += stride) {
          const hDi = (y * width + x) * 4;
          const lum = (data[hDi] + data[hDi + 1] + data[hDi + 2]) / 3;
          holeSamples++;
          if (lum > holeMax) holeMax = lum;
          if (lum >= meanLum + 55 || lum >= 195) holeBright++;
        }
      }
      const holeRatio = holeSamples > 0 ? holeBright / holeSamples : 0;
      if (holeRatio < 0.08 || holeRatio > 0.78 || holeMax < 175) continue;

      // Require teardrop shape: upper head wider than bottom tip
      const topRow = Math.min(height - 1, Math.round(minY + bh * 0.3));
      const botRow = Math.min(height - 1, Math.max(minY, maxY - stride));
      let topW = 0;
      let botW = 0;
      for (let x = minX; x <= maxX; x += stride) {
        const tDi = (topRow * width + x) * 4;
        const bDi = (botRow * width + x) * 4;
        if (isPinBlue(data[tDi], data[tDi + 1], data[tDi + 2])) topW++;
        if (isPinBlue(data[bDi], data[bDi + 1], data[bDi + 2])) botW++;
      }
      if (botW > Math.max(1, topW * 0.75)) continue;

      let sumTipX = 0;
      let tipCount = 0;
      for (let y = Math.max(minY, maxY - Math.max(2, stride * 2)); y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const tDi = (y * width + x) * 4;
          if (isPinBlue(data[tDi], data[tDi + 1], data[tDi + 2])) {
            sumTipX += x;
            tipCount++;
          }
        }
      }
      const tipX = tipCount > 0 ? Math.round(sumTipX / tipCount) : Math.round((minX + maxX) / 2);
      const tipY = maxY;

      const distCenter =
        Math.hypot(tipX - width / 2, tipY - height / 2) / Math.hypot(width, height);
      const confidence = Math.max(
        0,
        1 - Math.abs(ratio - 1.25) * 0.6 - distCenter * 0.5 + Math.min(0.3, holeRatio)
      );
      if (!best || confidence > best.confidence) {
        best = { x: tipX, y: tipY, confidence };
      }
    }
  }

  return best && best.confidence >= 0.45 ? best : null;
}

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
  });
}

export async function loadBhumiCache(): Promise<BhumiOverlayCache | null> {
  try {
    const db = await openCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(CACHE_KEY);
      req.onsuccess = () => resolve((req.result as BhumiOverlayCache) || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveBhumiCache(data: BhumiOverlayCache): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, CACHE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore cache write error on restricted environments
  }
}

export async function clearBhumiCache(): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(CACHE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore
  }
}
