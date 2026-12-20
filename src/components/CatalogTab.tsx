import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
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

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="workspace-scroll h-[calc(100vh-112px)] overflow-y-auto bg-[#f4f5f7] p-4 pb-24 lg:p-6 lg:pb-8 hc-surface">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Header + Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Katalog Resmi 14 Kelompok Induk &amp; 73 Sub-Layanan Pertanahan (Sinkronisasi Penuh 2026 v2.12)
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 hc-muted">
              Klik &ldquo;Uraian penjelasan sesuai aturan&rdquo; pada tiap baris untuk membuka atau menutup detail SLA, syarat dasar, pengertian umum, dan 3 optimasi regulasi terbaru v2.12.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-slate-600 hc-muted">
            Menampilkan {filtered.length} dari {SERVICES.length} layanan
          </span>
        </div>

        {/* Summary Strip of 3 New v2.12 Optimizations */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {OPTIMASI_REGULASI_V211.map((opt) => (
            <div
              key={opt.id}
              className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs hc-alert"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-950">{opt.judul}</span>
                <span className="font-mono-num shrink-0 text-[10px] font-semibold uppercase text-amber-800">
                  {opt.serviceIds.join(', ')}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-950/90">
                {opt.regulasi}
              </p>
            </div>
          ))}
        </div>

        {/* Filter & Expand/Collapse Bar */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3 hc-card">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama layanan, kode (s51, s59), pasal PP 34/2026, Permen 21/2020..."
              className="h-9 w-full rounded-md border border-slate-300 bg-slate-50 pr-8 pl-9 text-xs outline-none focus:border-[#183a63] focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="h-9 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium sm:w-72"
          >
            <option value="all">Semua Kelompok (14 Kelompok · 73 Layanan)</option>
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
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
              onlyV211Opt
                ? 'border-amber-500 bg-amber-100 text-amber-950 hc-active'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hc-card'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#b5851d]" />
            <span>Optimasi v2.12</span>
          </button>

          <button
            type="button"
            onClick={handleToggleExpandAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 hc-card"
          >
            {allFilteredExpanded ? (
              <>
                <ChevronsDownUp className="h-3.5 w-3.5" />
                <span>Tutup Semua Uraian</span>
              </>
            ) : (
              <>
                <ChevronsUpDown className="h-3.5 w-3.5" />
                <span>Buka Semua Uraian</span>
              </>
            )}
          </button>
        </div>

        {/* Dense Service Table with Collapsible Uraian Aturan */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white hc-card">
          <div className="workspace-scroll overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="w-16 px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Nama Layanan, Dasar Hukum &amp; Uraian Aturan</th>
                  <th className="hidden w-48 px-3 py-2.5 md:table-cell">Kelompok</th>
                  <th className="w-36 px-3 py-2.5">SLA</th>
                  <th className="hidden w-28 px-3 py-2.5 lg:table-cell">Lampiran</th>
                  <th className="w-36 px-3 py-2.5 text-right">Aksi</th>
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
                    <tr
                      key={srv.id}
                      className={
                        isActive ? 'bg-[#183a63]/[0.05]' : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="font-mono-num px-3 py-2.5 align-top font-bold uppercase text-[#183a63]">
                        {srv.id}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900">{srv.name}</span>
                          {optShort && (
                            <span className="font-mono-num text-[10px] font-bold text-[#9a6f14]">
                              · v2.12
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600 hc-muted">
                          {srv.dasar}
                        </div>

                        {/* Collapsible Uraian Penjelasan Sesuai Aturan (Patch v2.12) */}
                        <div className="mt-2 rounded border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 hc-card">
                          <button
                            type="button"
                            onClick={() => toggleRow(srv.id)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center gap-1.5 text-left text-[11px] font-semibold text-[#183a63] hover:underline"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>Uraian penjelasan sesuai aturan</span>
                            <span className="font-mono-num ml-auto text-[10px] font-medium text-slate-600">
                              {srv.baseReqs.length} syarat dasar
                            </span>
                          </button>

                          {isOpen && (
                            <div className="mt-2 space-y-2 border-t border-dashed border-slate-300 pt-2 text-[11px] leading-relaxed text-slate-700">
                              <div>
                                <strong className="text-slate-900">Estimasi SLA:</strong> {srv.sla}
                              </div>

                              {srv.baseReqs.length > 0 ? (
                                <div>
                                  <strong className="text-slate-900">
                                    Syarat dasar ({srv.baseReqs.length} item):
                                  </strong>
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
                                </div>
                              ) : (
                                <div className="italic text-slate-500">
                                  Persyaratan rinci mengikuti skema pada tab Formulir layanan.
                                </div>
                              )}

                              {pengertianUmum && (
                                <div className="border-t border-slate-200 pt-2">
                                  <strong className="text-slate-900">Pengertian Umum:</strong>
                                  <p className="mt-0.5 text-slate-700">{pengertianUmum}</p>
                                </div>
                              )}

                              {optShort && (
                                <div className="rounded border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-950 hc-alert">
                                  <div className="font-bold">Optimasi aturan terbaru (v2.12):</div>
                                  <p className="mt-0.5">{optShort}</p>
                                  {optDetails.map((od) => (
                                    <p key={od.id} className="mt-1 text-[10.5px] opacity-90">
                                      <strong>{od.regulasi}:</strong> {od.ringkasan}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="hidden px-3 py-2.5 align-top text-slate-600 md:table-cell hc-muted">
                        {groupMap[srv.group] || srv.group}
                      </td>
                      <td className="px-3 py-2.5 align-top font-medium text-slate-700">
                        {srv.sla}
                      </td>
                      <td className="hidden px-3 py-2.5 align-top font-mono-num text-[11px] font-medium text-slate-600 lg:table-cell">
                        {docs.length} templat
                      </td>
                      <td className="px-3 py-2.5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {mapReady && (
                            <button
                              type="button"
                              onClick={() => onOpenMapForService(srv.id)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                              title="Buka Peta & Bagi Bidang untuk layanan ini"
                            >
                              <MapPin className="h-3 w-3 text-[#b5851d]" />
                              <span>Peta</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectService(srv.id)}
                            className={`inline-flex h-7 items-center gap-1 rounded px-2.5 text-[11px] font-semibold transition-colors ${
                              isActive
                                ? 'bg-emerald-700 text-white hc-active'
                                : 'bg-[#183a63] text-white hover:bg-[#122c4d] hc-active'
                            }`}
                          >
                            <span>{isActive ? 'Aktif' : 'Pilih'}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      Tidak ada layanan yang cocok dengan filter pencarian Anda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
