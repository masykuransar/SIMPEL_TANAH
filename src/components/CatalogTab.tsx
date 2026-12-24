import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FilterX,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  isMapEnabledService,
  SERVICE_GROUPS,
  SERVICES,
} from '../data/services';
import {
  getOptimizationsForService,
  NOTEBOOK_OPT_BY_SERVICE,
  OPTIMASI_REGULASI_V211,
} from '../data/rulesV211';
import { PENGERTIAN_UMUM_MAP } from '../data/pengertianUmumV212';
import { resolveCompanionDocs } from '../logic/serviceResolver';

interface CatalogTabProps {
  activeServiceId: string;
  onSelectService: (serviceId: string) => void;
  onOpenMapForService: (serviceId: string) => void;
}

export const CatalogTab: React.FC<CatalogTabProps> = ({
  activeServiceId,
  onSelectService,
  onOpenMapForService,
}) => {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [onlyV211Opt, setOnlyV211Opt] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const groupMap = useMemo(() => {
    const m: Record<string, string> = {};
    SERVICE_GROUPS.forEach((g) => {
      m[g.id] = g.name;
    });
    return m;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICES.filter((s) => {
      if (groupFilter !== 'all' && s.group !== groupFilter) return false;
      if (onlyV211Opt && !NOTEBOOK_OPT_BY_SERVICE[s.id]) return false;
      if (!q) return true;
      const optNote = NOTEBOOK_OPT_BY_SERVICE[s.id] || '';
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.dasar.toLowerCase().includes(q) ||
        s.sla.toLowerCase().includes(q) ||
        optNote.toLowerCase().includes(q) ||
        (groupMap[s.group] || '').toLowerCase().includes(q)
      );
    });
  }, [query, groupFilter, onlyV211Opt, groupMap]);

  const allFilteredExpanded =
    filtered.length > 0 && filtered.every((s) => Boolean(expandedIds[s.id]));

  const hasActiveFilter = query.trim().length > 0 || groupFilter !== 'all' || onlyV211Opt;

  const handleToggleExpandAll = () => {
    if (allFilteredExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      filtered.forEach((s) => {
        next[s.id] = true;
      });
      setExpandedIds(next);
    }
  };

  const handleResetFilters = () => {
    setQuery('');
    setGroupFilter('all');
    setOnlyV211Opt(false);
  };

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="workspace-scroll h-[calc(100dvh-112px)] overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Katalog 73 Layanan Pertanahan (v2.12)
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 hc-muted">
              14 kelompok induk dengan SLA, jumlah templat, dan uraian aturan terbaru 2026.
            </p>
          </div>
          <span className="font-mono-num rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hc-card">
            Menampilkan {filtered.length} dari {SERVICES.length} layanan
          </span>
        </div>

        {/* 3-Zone Summary Cards for v2.12 Optimizations */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {OPTIMASI_REGULASI_V211.map((opt) => (
            <div
              key={opt.id}
              className="flex flex-col overflow-hidden rounded-lg border border-amber-300 bg-white hc-card"
            >
              <div className="flex items-start justify-between gap-2 border-b border-amber-200 bg-amber-50/80 px-3.5 py-2.5 hc-alert">
                <span className="text-sm font-bold leading-snug text-amber-950">
                  {opt.judul}
                </span>
                <span className="font-mono-num shrink-0 rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                  v2.12
                </span>
              </div>
              <div className="flex-1 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 hc-muted">
                {opt.regulasi}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3.5 py-2 text-xs hc-surface">
                <span className="font-mono-num truncate font-semibold text-slate-700">
                  {opt.serviceIds.join(', ')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGroupFilter('all');
                    setOnlyV211Opt(true);
                    setQuery(opt.serviceIds[0] || '');
                  }}
                  className="shrink-0 font-semibold text-[var(--action-primary)] hover:underline"
                >
                  Filter
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Filter & Controls Bar */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-slate-50 p-3 hc-surface">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Cari layanan pertanahan"
                placeholder="Cari layanan, kode (s51, s59), pasal PP 34/2026..."
                className="h-11 w-full rounded-md border border-slate-300 bg-white pr-9 pl-9 text-sm text-slate-900 focus:border-[var(--action-primary)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Hapus kata kunci"
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:text-slate-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              aria-label="Filter kelompok layanan"
              className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 sm:w-72"
            >
              <option value="all">Semua Kelompok (14 Kelompok, 73 Layanan)</option>
              {SERVICE_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyV211Opt((v) => !v)}
              aria-pressed={onlyV211Opt}
              className={`inline-flex h-11 items-center gap-1.5 rounded-md border px-3.5 text-sm font-semibold transition-colors ${
                onlyV211Opt
                  ? 'border-amber-500 bg-amber-100 text-amber-950 hc-active'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#b5851d]" aria-hidden="true" />
              <span>Optimasi v2.12</span>
            </button>

            <button
              type="button"
              onClick={handleToggleExpandAll}
              className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
            >
              {allFilteredExpanded ? (
                <>
                  <ChevronsDownUp className="h-4 w-4" aria-hidden="true" />
                  <span>Tutup Semua</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Semua</span>
                </>
              )}
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-[var(--action-primary)] hover:bg-slate-100 hc-card"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* 4-Column Combined Table (UX Movement §4.1: eliminates horizontal zig-zag) */}
          <div className="workspace-scroll overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
                  <th className="px-4 py-3">Layanan &amp; Kelompok</th>
                  <th className="w-44 px-3 py-3">SLA &amp; Lampiran</th>
                  <th className="w-52 px-3 py-3">Aturan</th>
                  <th className="w-40 px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((srv) => {
                  const isActive = srv.id === activeServiceId;
                  const mapReady = isMapEnabledService(srv.id);
                  const docs = resolveCompanionDocs(srv.id, {}, {});
                  const optShort = NOTEBOOK_OPT_BY_SERVICE[srv.id];
                  const optDetails = getOptimizationsForService(srv.id);
                  const pengertianUmum = PENGERTIAN_UMUM_MAP[srv.id];
                  const isOpen = Boolean(expandedIds[srv.id]);

                  return (
                    <React.Fragment key={srv.id}>
                      <tr
                        className={
                          isActive ? 'bg-[var(--action-primary)]/[0.05]' : 'hover:bg-slate-50/80'
                        }
                      >
                        {/* Col 1: Layanan & Kelompok */}
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num rounded bg-[var(--action-primary)] px-1.5 py-0.5 text-[11px] font-bold uppercase text-[#f3d17c]">
                              {srv.id}
                            </span>
                            <span className="font-bold text-slate-900">{srv.name}</span>
                            {optShort && (
                              <span className="font-mono-num rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                v2.12
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-medium text-slate-700 hc-muted">
                            {groupMap[srv.group] || srv.group}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 hc-muted">
                            {srv.dasar}
                          </div>
                        </td>

                        {/* Col 2: SLA & Lampiran */}
                        <td className="px-3 py-3 align-top">
                          <div className="text-sm font-semibold text-slate-900">{srv.sla}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-mono-num text-slate-600 hc-muted">
                              {docs.length} templat
                            </span>
                            {mapReady && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 hc-card">
                                <MapPin className="h-3 w-3" aria-hidden="true" />
                                <span>Siap Peta</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Col 3: Aturan Accordion Toggle */}
                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => toggleRow(srv.id)}
                            aria-expanded={isOpen}
                            className="inline-flex min-h-[38px] w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-[var(--action-primary)] hover:bg-slate-100 hc-card"
                          >
                            <span className="font-mono-num">{srv.baseReqs.length} syarat dasar</span>
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        </td>

                        {/* Col 4: Aksi */}
                        <td className="px-4 py-3 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {mapReady && (
                              <button
                                type="button"
                                onClick={() => onOpenMapForService(srv.id)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                                title="Buka Peta & Bagi Bidang untuk layanan ini"
                              >
                                <MapPin className="h-3.5 w-3.5 text-[#b5851d]" aria-hidden="true" />
                                <span>Peta</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectService(srv.id)}
                              className={`inline-flex min-h-[38px] items-center gap-1 rounded-md px-3 text-xs font-bold transition-colors ${
                                isActive
                                  ? 'bg-[var(--state-healthy)] text-white hc-active'
                                  : 'bg-[var(--action-primary)] text-white hover:bg-[var(--action-primary-hover)] hc-active'
                              }`}
                            >
                              <span>{isActive ? 'Aktif' : 'Pilih'}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Rule Detail Row */}
                      {isOpen && (
                        <tr className="bg-slate-50/70 hc-surface">
                          <td colSpan={4} className="border-t border-dashed border-slate-200 px-4 py-3">
                            <div className="grid grid-cols-1 gap-3 text-xs leading-relaxed text-slate-700 md:grid-cols-2">
                              <div>
                                <strong className="text-slate-900">
                                  Syarat dasar ({srv.baseReqs.length} item):
                                </strong>
                                {srv.baseReqs.length > 0 ? (
                                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                    {srv.baseReqs.slice(0, 6).map((req, rIdx) => (
                                      <li key={rIdx}>{req}</li>
                                    ))}
                                    {srv.baseReqs.length > 6 && (
                                      <li className="italic text-slate-500">
                                        ...dan {srv.baseReqs.length - 6} syarat lainnya di Formulir.
                                      </li>
                                    )}
                                  </ul>
                                ) : (
                                  <p className="mt-1 italic text-slate-500">
                                    Persyaratan rinci mengikuti skema pada formulir layanan.
                                  </p>
                                )}
                              </div>

                              <div className="space-y-2">
                                {pengertianUmum && (
                                  <div>
                                    <strong className="text-slate-900">Pengertian Umum:</strong>
                                    <p className="mt-0.5">{pengertianUmum}</p>
                                  </div>
                                )}
                                {optShort && (
                                  <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-950 hc-alert">
                                    <div className="font-bold">Optimasi aturan terbaru (v2.12):</div>
                                    <p className="mt-0.5">{optShort}</p>
                                    {optDetails.map((od) => (
                                      <p key={od.id} className="mt-1 text-[11px] opacity-90">
                                        <strong>{od.regulasi}:</strong> {od.ringkasan}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center">
                      <p className="text-sm font-semibold text-slate-800">
                        Tidak ada layanan yang cocok dengan filter pencarian Anda.
                      </p>
                      <p className="mt-1 text-xs text-slate-600 hc-muted">
                        Coba hapus kata kunci atau kembalikan semua kelompok layanan.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                      >
                        <FilterX className="h-4 w-4" aria-hidden="true" />
                        <span>Reset Filter</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Zone */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 hc-surface hc-muted">
            <span className="font-mono-num">
              Menampilkan {filtered.length} dari {SERVICES.length} layanan
            </span>
            <span>Klik kolom Aturan untuk melihat syarat dasar &amp; pengertian umum.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
