import { KANTAH_DIRECTORY, type KantahEntry } from '../data/kantahDirectory';
import { haversineM } from './geometry';
import { buildWorkerGeocodeUrl } from './workerClient';

export type KantahOriginMode = 'by_kabkota' | 'nearest';

export type KantahResolutionSource =
  | 'directory_exact'
  | 'osm_kantah'
  | 'directory_city'
  | 'osm_city'
  | 'province_fallback';

export interface ResolvedKantahOrigin {
  name: string;
  kabKota: string;
  provinsi: string;
  lat: number;
  lon: number;
  source: KantahResolutionSource;
  sourceLabel: string;
  addressNote?: string;
}

const CACHE_KEY = 'sahabat_tanah_kantah_cache_v1';

interface CachedKantahMap {
  [key: string]: ResolvedKantahOrigin & { savedAt: number };
}

function normalizePlace(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/\b(kabupaten|kab\.?|kota|adm\.?|administrasi|provinsi|prov\.?)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function loadCache(): CachedKantahMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as CachedKantahMap;
  } catch {
    return {};
  }
}

function saveCacheEntry(key: string, entry: ResolvedKantahOrigin): void {
  try {
    const map = loadCache();
    map[key] = { ...entry, savedAt: Date.now() };
    // Keep cache compact (max 60 entries)
    const keys = Object.keys(map);
    if (keys.length > 60) {
      keys
        .sort((a, b) => (map[a].savedAt || 0) - (map[b].savedAt || 0))
        .slice(0, keys.length - 60)
        .forEach((k) => delete map[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function findDirectoryEntry(kabKota: string, provinsi?: string): KantahEntry | null {
  const rawK = String(kabKota || '').trim().toLowerCase();
  const normK = normalizePlace(kabKota);
  if (!normK) return null;
  const normP = normalizePlace(provinsi || '');

  // 1. Exact case-insensitive match on kabKota
  const exact = KANTAH_DIRECTORY.find(
    (e) =>
      e.kabKota.toLowerCase() === rawK &&
      (!normP || normalizePlace(e.provinsi) === normP)
  );
  if (exact) return exact;

  // 2. Normalized match (handles "Kab. Minahasa" vs "Kabupaten Minahasa", "Bitung" vs "Kota Bitung")
  const normalized = KANTAH_DIRECTORY.find((e) => {
    const eNorm = normalizePlace(e.kabKota);
    const samePlace = eNorm === normK;
    if (!samePlace) return false;
    return !normP || normalizePlace(e.provinsi) === normP;
  });
  if (normalized) return normalized;

  // 3. Relaxed normalized match without province filter
  return KANTAH_DIRECTORY.find((e) => normalizePlace(e.kabKota) === normK) || null;
}

function toResolvedFromDirectory(e: KantahEntry): ResolvedKantahOrigin {
  return {
    name: e.name,
    kabKota: e.kabKota,
    provinsi: e.provinsi,
    lat: e.lat,
    lon: e.lon,
    source: e.exact ? 'directory_exact' : 'directory_city',
    sourceLabel: e.exact ? 'Titik Kantah Terverifikasi' : 'Pusat Kab/Kota (Direktori)',
  };
}

export function findNearestDirectoryKantah(
  targetLat: number,
  targetLon: number
): { origin: ResolvedKantahOrigin; distanceKm: number } {
  let best = KANTAH_DIRECTORY[0];
  let bestM = Infinity;

  for (const item of KANTAH_DIRECTORY) {
    const d = haversineM(targetLat, targetLon, item.lat, item.lon);
    if (d < bestM) {
      bestM = d;
      best = item;
    }
  }

  // Also check any live-cached Kantah entries from earlier lookups
  const cached = loadCache();
  let bestResolved = toResolvedFromDirectory(best);
  for (const c of Object.values(cached)) {
    if (c.source !== 'osm_kantah') continue;
    const d = haversineM(targetLat, targetLon, c.lat, c.lon);
    if (d < bestM) {
      bestM = d;
      bestResolved = c;
    }
  }

  return { origin: bestResolved, distanceKm: bestM / 1000 };
}

/**
 * Synchronous instant origin lookup (no network delay) for immediate UI rendering.
 */
export function getInstantKantahOrigin(opts: {
  mode: KantahOriginMode;
  kabKota: string;
  provinsi: string;
  targetLat: number | null;
  targetLon: number | null;
  fallbackCenter: [number, number];
  fallbackName: string;
}): ResolvedKantahOrigin {
  const { mode, kabKota, provinsi, targetLat, targetLon, fallbackCenter, fallbackName } = opts;

  if (mode === 'nearest' && targetLat !== null && targetLon !== null) {
    return findNearestDirectoryKantah(targetLat, targetLon).origin;
  }

  const cacheKey = `kab::${normalizePlace(kabKota)}::${normalizePlace(provinsi)}`;
  const cached = loadCache()[cacheKey];
  if (cached && cached.source === 'osm_kantah') {
    return cached;
  }

  const dir = findDirectoryEntry(kabKota, provinsi);
  if (dir) {
    return toResolvedFromDirectory(dir);
  }

  if (cached) {
    return cached;
  }

  return {
    name: fallbackName,
    kabKota: kabKota || 'Wilayah belum dipilih',
    provinsi: provinsi || '',
    lat: fallbackCenter[0],
    lon: fallbackCenter[1],
    source: 'province_fallback',
    sourceLabel: provinsi ? `Pusat Prov. ${provinsi}` : 'Titik Tengah Indonesia',
  };
}

interface NominatimHit {
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
}

async function queryNominatim(params: Record<string, string>): Promise<NominatimHit[]> {
  const rawQuery = params.q || '';
  const limit = Number.parseInt(params.limit || '4', 10) || 4;

  // 1. Try Cloudflare Worker cached geocode proxy
  if (rawQuery) {
    const workerCtrl = new AbortController();
    const workerTimer = window.setTimeout(() => workerCtrl.abort(), 5000);
    try {
      const res = await fetch(buildWorkerGeocodeUrl(rawQuery, limit), {
        signal: workerCtrl.signal,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (Array.isArray(data)) return data as NominatimHit[];
      }
    } catch {
      // Fallback to direct Nominatim below
    } finally {
      window.clearTimeout(workerTimer);
    }
  }

  // 2. Direct Nominatim fallback
  const qs = new URLSearchParams({
    format: 'jsonv2',
    countrycodes: 'id',
    limit: '4',
    ...params,
  });
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as NominatimHit[]) : [];
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

function isKantahLikeResult(hit: NominatimHit): boolean {
  const txt = `${hit.name || ''} ${hit.display_name || ''}`.toLowerCase();
  return /pertanahan|atr\/?bpn|\bbpn\b|agraria/.test(txt);
}

/**
 * Resolves the Kantor Pertanahan coordinate for the selected Kab/Kota using:
 * 1. Verified exact directory entry (instant)
 * 2. LocalStorage cache from previous live lookups
 * 3. Live OpenStreetMap Nominatim search for "Kantor Pertanahan <KabKota>"
 * 4. Built-in Kab/Kota directory or OSM Kab/Kota center fallback
 */
export async function resolveKantahByKabKota(opts: {
  kabKota: string;
  provinsi: string;
  fallbackCenter: [number, number];
  fallbackName: string;
}): Promise<ResolvedKantahOrigin> {
  const { kabKota, provinsi, fallbackCenter, fallbackName } = opts;
  const cleanKab = String(kabKota || '').trim();
  const cleanProv = String(provinsi || '').trim();

  if (!cleanKab) {
    return {
      name: fallbackName,
      kabKota: '',
      provinsi: cleanProv,
      lat: fallbackCenter[0],
      lon: fallbackCenter[1],
      source: 'province_fallback',
      sourceLabel: cleanProv ? `Pusat Prov. ${cleanProv}` : 'Titik Tengah Indonesia',
    };
  }

  // 1. Verified exact Kantah pin in built-in directory
  const dir = findDirectoryEntry(cleanKab, cleanProv);
  if (dir?.exact) {
    return toResolvedFromDirectory(dir);
  }

  // 2. Cached live lookup
  const cacheKey = `kab::${normalizePlace(cleanKab)}::${normalizePlace(cleanProv)}`;
  const cached = loadCache()[cacheKey];
  if (cached && cached.source === 'osm_kantah') {
    return cached;
  }

  // 3. Live OSM lookup for exact Kantor Pertanahan office in that Kab/Kota
  const queries = [
    `Kantor Pertanahan ${cleanKab}${cleanProv ? `, ${cleanProv}` : ''}`,
    `BPN ${cleanKab}${cleanProv ? `, ${cleanProv}` : ''}`,
  ];
  for (const q of queries) {
    const hits = await queryNominatim({ q });
    const kantahHit = hits.find((h) => h.lat && h.lon && isKantahLikeResult(h));
    if (kantahHit?.lat && kantahHit?.lon) {
      const lat = parseFloat(kantahHit.lat);
      const lon = parseFloat(kantahHit.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const resolved: ResolvedKantahOrigin = {
          name: `Kantor Pertanahan ${cleanKab}`,
          kabKota: cleanKab,
          provinsi: cleanProv,
          lat,
          lon,
          source: 'osm_kantah',
          sourceLabel: 'Titik Kantah (OSM Live)',
          addressNote: kantahHit.display_name,
        };
        saveCacheEntry(cacheKey, resolved);
        return resolved;
      }
    }
  }

  // 4. Built-in directory city center if available
  if (dir) {
    return toResolvedFromDirectory(dir);
  }

  // 5. Cached city center or OSM city center lookup for any of Indonesia's 514 Kab/Kota
  if (cached) {
    return cached;
  }
  const cityHits = await queryNominatim({
    q: `${cleanKab}${cleanProv ? `, ${cleanProv}` : ''}, Indonesia`,
  });
  const firstCity = cityHits.find((h) => h.lat && h.lon);
  if (firstCity?.lat && firstCity?.lon) {
    const lat = parseFloat(firstCity.lat);
    const lon = parseFloat(firstCity.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const resolved: ResolvedKantahOrigin = {
        name: `Kantor Pertanahan ${cleanKab}`,
        kabKota: cleanKab,
        provinsi: cleanProv,
        lat,
        lon,
        source: 'osm_city',
        sourceLabel: 'Pusat Kab/Kota (OSM)',
        addressNote: firstCity.display_name,
      };
      saveCacheEntry(cacheKey, resolved);
      return resolved;
    }
  }

  return {
    name: fallbackName,
    kabKota: cleanKab,
    provinsi: cleanProv,
    lat: fallbackCenter[0],
    lon: fallbackCenter[1],
    source: 'province_fallback',
    sourceLabel: cleanProv ? `Pusat Prov. ${cleanProv}` : 'Titik Tengah Indonesia',
  };
}

/**
 * Finds the nearest Kantor Pertanahan from a parcel/pinpoint coordinate across Indonesia,
 * combining live bounded OSM Nominatim lookup (~65 km radius) with the built-in Kantah directory.
 */
export async function resolveNearestKantah(
  targetLat: number,
  targetLon: number
): Promise<{ origin: ResolvedKantahOrigin; distanceKm: number }> {
  let best = findNearestDirectoryKantah(targetLat, targetLon);

  // Bounded live search (~0.6 deg ≈ 65 km around parcel) for any nearby Kantor Pertanahan
  const delta = 0.6;
  const viewbox = `${(targetLon - delta).toFixed(4)},${(targetLat + delta).toFixed(4)},${(
    targetLon + delta
  ).toFixed(4)},${(targetLat - delta).toFixed(4)}`;

  for (const q of ['Kantor Pertanahan', 'Badan Pertanahan Nasional']) {
    const hits = await queryNominatim({ q, viewbox, bounded: '1' });
    for (const h of hits) {
      if (!h.lat || !h.lon || !isKantahLikeResult(h)) continue;
      const lat = parseFloat(h.lat);
      const lon = parseFloat(h.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const distKm = haversineM(targetLat, targetLon, lat, lon) / 1000;
      if (distKm < best.distanceKm) {
        const displayName = (h.name || '').trim();
        const friendlyName = /pertanahan|bpn/i.test(displayName)
          ? displayName
          : 'Kantor Pertanahan Terdekat (ATR/BPN)';
        const candidate: ResolvedKantahOrigin = {
          name: friendlyName,
          kabKota: '',
          provinsi: '',
          lat,
          lon,
          source: 'osm_kantah',
          sourceLabel: 'Kantah Terdekat (OSM Live)',
          addressNote: h.display_name,
        };
        best = { origin: candidate, distanceKm: distKm };
        saveCacheEntry(`near::${lat.toFixed(4)}::${lon.toFixed(4)}`, candidate);
      }
    }
    if (best.origin.source === 'osm_kantah' && best.distanceKm < 25) {
      break;
    }
  }

  return best;
}
