export type BhumiAspectMode = 'auto' | 'full' | 'mini';
export type BhumiCaptureSource = 'live' | 'paste' | 'upload' | 'drop';

export interface BhumiOverlayCache {
  rawImage: string;
  imageWidth: number;
  imageHeight: number;
  centerLat: number;
  centerLng: number;
  anchorSource?: 'pinpoint' | 'fallback';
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
  opacity: number;
  visible: boolean;
  isLive: boolean;
  capturedAt: string;
  croppedWidth: number;
  croppedHeight: number;
}

const DB_NAME = 'simpel_tanah_cache';
const DB_VERSION = 1;
const STORE_NAME = 'bhumi_overlay';
const CACHE_KEY = 'active';
const EARTH_RADIUS_M = 6378137;

function latToMercY(latDeg: number): number {
  const rad = (Math.max(-85.05112878, Math.min(85.05112878, latDeg)) * Math.PI) / 180;
  return EARTH_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

function mercYToLat(y: number): number {
  return ((2 * Math.atan(Math.exp(y / EARTH_RADIUS_M)) - Math.PI / 2) * 180) / Math.PI;
}

function lngToMercX(lngDeg: number): number {
  return (lngDeg * Math.PI * EARTH_RADIUS_M) / 180;
}

function mercXToLng(x: number): number {
  return (x * 180) / (Math.PI * EARTH_RADIUS_M);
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
 * Keeps requested vertical span fixed when the actual window is wider than the requested bbox
 * (e.g. full widescreen capture of a 443x809 or 16:9 Bhumi link), eliminating horizontal squash.
 */
export function computeBhumiOverlayBounds(
  cache: BhumiOverlayCache
): [[number, number], [number, number]] {
  const { sw, sh } = getCroppedDimensions(cache);
  const imgAspect = sw / Math.max(1, sh);
  const refW = Math.max(1, cache.refWidth || 443);
  const refH = Math.max(1, cache.refHeight || 809);
  const reqAspect = refW / refH;

  const baseNorthY = latToMercY(cache.centerLat + cache.deltaLat);
  const baseSouthY = latToMercY(cache.centerLat - cache.deltaLat);
  const centerMercY = (baseNorthY + baseSouthY) / 2;
  const centerMercX = lngToMercX(cache.centerLng);

  const reqHalfMercY = Math.abs(baseNorthY - baseSouthY) / 2;
  const reqHalfMercX = reqHalfMercY * reqAspect;

  let halfMercY = reqHalfMercY;
  let halfMercX = reqHalfMercX;

  if (cache.aspectMode === 'mini') {
    halfMercX = reqHalfMercY * (443 / 809);
  } else if (imgAspect >= reqAspect) {
    // Wider viewport (e.g. full window): vertical scale locked, horizontal expands
    halfMercY = reqHalfMercY;
    halfMercX = halfMercY * imgAspect;
  } else {
    // Taller viewport: horizontal scale locked, vertical expands
    halfMercX = reqHalfMercX;
    halfMercY = halfMercX / Math.max(0.1, imgAspect);
  }

  const scale = Math.max(0.5, Math.min(2, (cache.scalePct || 100) / 100));
  halfMercX *= scale;
  halfMercY *= scale;

  const cosLat = Math.cos((cache.centerLat * Math.PI) / 180) || 1;
  const shiftedCenterX = centerMercX + (cache.offsetLngM || 0) / Math.max(0.1, cosLat);
  const shiftedCenterY = centerMercY + (cache.offsetLatM || 0) / Math.max(0.1, cosLat);

  const south = mercYToLat(shiftedCenterY - halfMercY);
  const north = mercYToLat(shiftedCenterY + halfMercY);
  const west = mercXToLng(shiftedCenterX - halfMercX);
  const east = mercXToLng(shiftedCenterX + halfMercX);

  return [
    [south, west],
    [north, east],
  ];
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
