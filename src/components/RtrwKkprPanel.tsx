import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, MapPin, Search, ShieldCheck, AlertTriangle } from 'lucide-react';
import { triggerDownload } from '../logic/exporters';
import {
  RTRW_DATA_URL,
  buildWorkerReverseUrl,
  readJsonCache,
  writeJsonCache,
} from '../logic/workerClient';

interface RtrwItem {
  no: number;
  provinsi: string;
  region: string;
  perda: string;
  status: string;
  perdaUrl: string;
  geoportalUrl: string;
  spatial: string;
  catatan: string;
}

interface RtrwCatalog {
  title?: string;
  updated?: string;
  items: RtrwItem[];
}

interface RtrwKkprPanelProps {
  mapCenter: { lat: number; lon: number };
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const RTRW_CACHE_KEY = 'sahabat_tanah_rtrw_catalog_v1';
const LOCAL_RTRW_URL = '/rtrw-catalog.json';

type DataSourceKind = 'edge' | 'cache' | 'local';

function statusTone(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('belum ditetapkan')) return 'border-red-300 bg-red-50 text-red-800';
  if (s.includes('dalam revisi')) return 'border-amber-300 bg-amber-50 text-amber-900';
  if (s.includes('pra-2022')) return 'border-slate-300 bg-slate-50 text-slate-800';
  return 'border-emerald-300 bg-emerald-50 text-emerald-900';
}

function kkprAdvice(item: RtrwItem | null): string {
  if (!item) return '';
  const s = item.status.toLowerCase();
  if (s.includes('belum ditetapkan')) {
    return 'Perda RTRW belum ditetapkan. KKPR tidak dapat diajukan berbasis RTRW provinsi ini; gunakan RTRW kab/kota atau tunggu penetapan. Konsultasi ke DPMPTSP/BPN setempat.';
  }
  if (s.includes('dalam revisi')) {
    return 'RTRW sedang direvisi. Pra-asesmen berbasis Perda lama; verifikasi zonasi terbaru di geoportal sebelum pengajuan KKPR.';
  }
  if (s.includes('pra-2022')) {
    return 'RTRW pra-2022 masih berlaku. Cek kesesuaian dengan peraturan terbaru dan Perda kab/kota.';
  }
  return 'RTRW berlaku. Lakukan cek zonasi di geoportal provinsi, lalu ajukan KKPR dengan dokumen sitasi Perda.';
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const RtrwKkprPanel: React.FC<RtrwKkprPanelProps> = ({ mapCenter, onNotify }) => {
  const [catalog, setCatalog] = useState<RtrwCatalog | null>(null);
  const [sourceKind, setSourceKind] = useState<DataSourceKind>('edge');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>('');
  const [searchQ, setSearchQ] = useState('');
  const [detecting, setDetecting] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    // 1. Try Cloudflare Worker / configured remote URL
    try {
      const data = await fetchJsonWithTimeout<RtrwCatalog>(RTRW_DATA_URL, 6500);
      if (Array.isArray(data?.items) && data.items.length > 0) {
        setCatalog(data);
        setSourceKind('edge');
        setSelected((prev) => prev || data.items[0].provinsi || '');
        writeJsonCache(RTRW_CACHE_KEY, data);
        setLoading(false);
        return;
      }
    } catch {
      // Fallback below
    }

    // 2. Try localStorage cache
    const cached = readJsonCache<RtrwCatalog>(RTRW_CACHE_KEY);
    if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
      setCatalog(cached);
      setSourceKind('cache');
      setSelected((prev) => prev || cached.items[0].provinsi || '');
      setLoading(false);
      return;
    }

    // 3. Try bundled /rtrw-catalog.json (cached by SW offline)
    try {
      const data = await fetchJsonWithTimeout<RtrwCatalog>(LOCAL_RTRW_URL, 5000);
      if (Array.isArray(data?.items) && data.items.length > 0) {
        setCatalog(data);
        setSourceKind('local');
        setSelected((prev) => prev || data.items[0].provinsi || '');
        writeJsonCache(RTRW_CACHE_KEY, data);
        setLoading(false);
        return;
      }
    } catch {
      // Fall through to error
    }

    setError('Gagal memuat katalog RTRW. Periksa koneksi internet.');
    onNotify('Gagal memuat katalog RTRW.', 'warning');
    setLoading(false);
  }, [onNotify]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const items = catalog?.items || [];
  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => it.provinsi.toLowerCase().includes(q) || it.region.toLowerCase().includes(q));
  }, [items, searchQ]);

  const current = useMemo(() => items.find((it) => it.provinsi === selected) || null, [items, selected]);

  const detectProvince = useCallback(async () => {
    setDetecting(true);
    try {
      let data: { address?: { state?: string; province?: string } } | null = null;
      // 1. Try Cloudflare Edge reverse geocode proxy (cached 24h)
      try {
        data = await fetchJsonWithTimeout(
          buildWorkerReverseUrl(mapCenter.lat, mapCenter.lon, 5),
          6000
        );
      } catch {
        // 2. Direct Nominatim fallback
        const directUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${mapCenter.lat}&lon=${mapCenter.lon}&zoom=5&addressdetails=1`;
        data = await fetchJsonWithTimeout(directUrl, 6000);
      }
      const state = data?.address?.state || data?.address?.province || '';
      // match to catalog (normalize)
      const norm = (s: string) => s.toLowerCase().replace(/^(provinsi|daerah istimewa|di)\s*/i, '').trim();
      const match = items.find(
        (it) => norm(it.provinsi) === norm(state) || (norm(state).length > 0 && it.provinsi.toLowerCase().includes(norm(state)))
      );
      if (match) {
        setSelected(match.provinsi);
        onNotify(`Provinsi terdeteksi: ${match.provinsi}`, 'success');
      } else {
        onNotify(`Provinsi tidak ditemukan di katalog: ${state || 'tidak diketahui'}. Pilih manual.`, 'warning');
      }
    } catch {
      onNotify('Gagal deteksi provinsi. Pilih manual.', 'warning');
    } finally {
      setDetecting(false);
    }
  }, [items, mapCenter, onNotify]);

  const exportCatalog = useCallback(() => {
    if (!catalog) return;
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'rtrw-catalog-38-provinsi.json');
    onNotify('Katalog RTRW diekspor ke JSON.', 'success');
  }, [catalog, onNotify]);

  const sourceBadge =
    sourceKind === 'edge'
      ? { label: 'Cloudflare Edge', cls: 'border-sky-200 bg-sky-50 text-sky-800' }
      : sourceKind === 'cache'
      ? { label: 'Cache Offline', cls: 'border-amber-200 bg-amber-50 text-amber-800' }
      : { label: 'Lokal', cls: 'border-slate-200 bg-slate-50 text-slate-700' };

  return (
    <div className="space-y-3 text-xs">
      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--action-primary)]" aria-hidden="true" />
            <span>Cek RTRW &amp; Pra-asesmen KKPR</span>
          </div>
          <span className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hc-card">
            {items.length || 38} Prov
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-600 hc-muted">
          Pra-asesmen: status Perda RTRW, geoportal, dan ketersediaan data spasial per provinsi.
        </p>
        <div className="mt-1.5 flex items-center gap-1.5">
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold hc-card ${sourceBadge.cls}`}
            title={sourceKind === 'edge' ? RTRW_DATA_URL : LOCAL_RTRW_URL}
          >
            {sourceBadge.label}
          </span>
          {catalog?.updated && (
            <span className="text-[10px] text-slate-500 hc-muted">Pembaruan: {catalog.updated}</span>
          )}
        </div>

        <div className="mt-2 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari provinsi/region..."
              className="h-8 w-full rounded border border-slate-300 pl-7 pr-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => void detectProvince()}
            disabled={detecting || items.length === 0}
            className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--action-primary)] bg-white px-2 text-[11px] font-bold text-[var(--action-primary)] hover:bg-slate-50 disabled:opacity-60 hc-card"
          >
            {detecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <MapPin className="h-3 w-3" />}
            <span>Deteksi</span>
          </button>
        </div>

        <div className="mt-2">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900"
          >
            {filtered.map((it) => (
              <option key={it.no} value={it.provinsi}>
                {it.no}. {it.provinsi} ({it.region})
              </option>
            ))}
          </select>
        </div>

        {loading && (
          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat katalog...
          </div>
        )}
        {error && (
          <div className="mt-2 flex items-center gap-2 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
            <button type="button" onClick={() => void loadCatalog()} className="ml-auto underline">
              Coba lagi
            </button>
          </div>
        )}
      </div>

      {current && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 hc-card">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-slate-900">{current.provinsi}</div>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusTone(current.status)}`}>
              {current.status}
            </span>
          </div>
          <div className="text-[11px] text-slate-700">
            <span className="font-semibold">Perda: </span>
            {current.perda}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {current.perdaUrl && (
              <a
                href={current.perdaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 hc-card"
              >
                <ExternalLink className="h-3 w-3" /> Perda/JDIH
              </a>
            )}
            {current.geoportalUrl && (
              <a
                href={current.geoportalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--action-primary)] bg-sky-50 px-2 text-[11px] font-semibold text-[var(--action-primary)] hover:bg-sky-100 hc-card"
              >
                <ExternalLink className="h-3 w-3" /> Geoportal
              </a>
            )}
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px] hc-surface">
            <div className="font-semibold text-slate-700">Ketersediaan Data Spasial / SHP:</div>
            <div className="mt-0.5 text-slate-600 hc-muted">{current.spatial}</div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900 hc-alert">
            <div className="font-semibold">Pra-asesmen KKPR:</div>
            <div className="mt-0.5">{kkprAdvice(current)}</div>
          </div>
          {current.catatan && (
            <div className="text-[10px] text-slate-500 hc-muted">
              <span className="font-semibold">Catatan: </span>
              {current.catatan}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={exportCatalog}
          className="inline-flex min-h-[30px] items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hc-card"
        >
          Ekspor Katalog JSON
        </button>
      </div>
    </div>
  );
};

export default RtrwKkprPanel;
