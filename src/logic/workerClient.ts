export const DEFAULT_WORKER_BASE_URL = 'https://sahabat-tanah-rtrw.masykuransar.workers.dev';

function normalizeBaseUrl(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return DEFAULT_WORKER_BASE_URL;
  return trimmed
    .replace(/\/api\/(rtrw|kamus|geocode|reverse|overpass|health)\/?$/i, '')
    .replace(/\/rtrw-catalog\.json$/i, '')
    .replace(/\/+$/, '');
}

export const WORKER_BASE_URL = normalizeBaseUrl(
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_WORKER_URL ||
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_RTRW_DATA_URL
);

export const RTRW_DATA_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_RTRW_DATA_URL ||
  `${WORKER_BASE_URL}/api/rtrw`;

export const KAMUS_API_URL = `${WORKER_BASE_URL}/api/kamus`;

export function buildWorkerGeocodeUrl(query: string, limit = 5): string {
  const qs = new URLSearchParams({
    q: query,
    limit: String(limit),
  });
  return `${WORKER_BASE_URL}/api/geocode?${qs.toString()}`;
}

export function buildWorkerReverseUrl(lat: number, lon: number, zoom = 5): string {
  const qs = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    zoom: String(zoom),
  });
  return `${WORKER_BASE_URL}/api/reverse?${qs.toString()}`;
}

export const WORKER_OVERPASS_URL = `${WORKER_BASE_URL}/api/overpass`;

export function readJsonCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJsonCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
