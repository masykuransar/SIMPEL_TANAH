import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Clock, PanelLeftClose, Search, Sparkles, X } from 'lucide-react';
import {
  getServiceById,
  POPULAR_SERVICE_IDS,
  SERVICE_GROUPS,
  SERVICES,
} from '../data/services';

interface ServiceNavigatorProps {
  activeServiceId: string;
  onSelectService: (serviceId: string) => void;
  onClose?: () => void;
}

const RECENT_SERVICES_KEY = 'sahabat_tanah_recent_services';
const MAX_RECENT_SERVICES = 4;

const readRecentServices = (): string[] => {
  try {
    const raw = localStorage.getItem(RECENT_SERVICES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && Boolean(getServiceById(id)))
      .slice(0, MAX_RECENT_SERVICES);
  } catch {
    return [];
  }
};

export const ServiceNavigator: React.FC<ServiceNavigatorProps> = ({
  activeServiceId,
  onSelectService,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [recentIds, setRecentIds] = useState<string[]>(readRecentServices);

  // Simpan riwayat layanan yang terakhir dibuka di perangkat ini.
  useEffect(() => {
    setRecentIds((prev) => {
      if (prev[0] === activeServiceId) return prev;
      const next = [activeServiceId, ...prev.filter((id) => id !== activeServiceId)]
        .filter((id, index, list) => list.indexOf(id) === index)
        .slice(0, MAX_RECENT_SERVICES);
      try {
        localStorage.setItem(RECENT_SERVICES_KEY, JSON.stringify(next));
      } catch {
        // Abaikan bila penyimpanan perangkat penuh atau diblokir.
      }
      return next;
    });
  }, [activeServiceId]);

  const recentServices = useMemo(
    () =>
      recentIds
        .filter((id) => id !== activeServiceId)
        .map((id) => getServiceById(id))
        .filter((srv): srv is NonNullable<typeof srv> => Boolean(srv)),
    [recentIds, activeServiceId]
  );

  // Sembunyikan layanan populer yang sudah tampil di "Terakhir Dibuka".
  const popularServiceIds = useMemo(
    () =>
      POPULAR_SERVICE_IDS.filter(
        (id) => !recentServices.some((srv) => srv.id === id)
      ),
    [recentServices]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const groupedServices = useMemo(() => {
    const extraKeywords: Record<string, string> = {
      s75: 'cicil cicilan angsur angsuran tunda penundaan keringanan pnbp terutang sps umkm umk bencana kahar terpencil internet pembebasan pengurangan permen 13 2026 kurang bayar',
      s68: 'keringanan pnbp tarif nol 0 50 pihak tertentu mbr tidak mampu sktm wakaf veteran pns tni polri permen 25',
    };
    return SERVICE_GROUPS.map((group) => {
      const items = SERVICES.filter((s) => {
        if (s.group !== group.id) return false;
        if (!normalizedQuery) return true;
        return (
          s.name.toLowerCase().includes(normalizedQuery) ||
          s.id.toLowerCase().includes(normalizedQuery) ||
          s.dasar.toLowerCase().includes(normalizedQuery) ||
          group.name.toLowerCase().includes(normalizedQuery) ||
          (extraKeywords[s.id] || '').includes(normalizedQuery)
        );
      });
      return { group, items };
    }).filter((entry) => entry.items.length > 0);
  }, [normalizedQuery]);

  const totalMatches = useMemo(
    () => groupedServices.reduce((sum, entry) => sum + entry.items.length, 0),
    [groupedServices]
  );

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-white hc-surface">
      {/* Search Header */}
      <div className="border-b border-slate-200 bg-slate-50/70 p-3 hc-surface">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-800 hc-muted">
            Daftar Layanan ({SERVICES.length})
          </p>
          <div className="flex items-center gap-1.5">
            {normalizedQuery && (
              <span className="font-mono-num text-xs font-semibold text-slate-700">
                {totalMatches} hasil
              </span>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Sembunyikan menu daftar layanan"
                aria-label="Sembunyikan menu daftar layanan"
                className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 hover:text-slate-900 hc-card"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                <span>Tutup</span>
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            id="service-search-input"
            name="serviceSearch"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari layanan pertanahan"
            placeholder="Cari layanan, kode (s45), pasal..."
            className="h-11 w-full rounded-md border border-slate-300 bg-slate-50 pr-10 pl-9 text-sm text-slate-900 transition-colors focus:border-[#183a63] focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Riwayat Layanan Terakhir (tersimpan di perangkat) */}
        {!normalizedQuery && recentServices.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 hc-muted">
              <Clock className="h-3.5 w-3.5 text-[var(--action-primary)]" aria-hidden="true" />
              <span>Terakhir Dibuka</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {recentServices.map((srv) => (
                <button
                  key={`recent-${srv.id}`}
                  type="button"
                  onClick={() => onSelectService(srv.id)}
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 hc-card"
                  title={`${srv.id.toUpperCase()} - ${srv.name}`}
                >
                  <span className="font-mono-num w-8 shrink-0 text-xs font-bold uppercase text-slate-600">
                    {srv.id}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{srv.name.split('(')[0].trim()}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Popular Services Quick-Pick */}
        {!normalizedQuery && popularServiceIds.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 hc-muted">
              <Sparkles className="h-3.5 w-3.5 text-[#9a6f14]" aria-hidden="true" />
              <span>Layanan Populer</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {popularServiceIds.map((id) => {
                const srv = getServiceById(id);
                const active = id === activeServiceId;
                const cleanTitle = srv.name.split('(')[0].trim();
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectService(id)}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 hc-card'
                    }`}
                    title={`${id.toUpperCase()} - ${srv.name}`}
                  >
                    <span
                      className={`font-mono-num w-8 shrink-0 text-xs font-bold uppercase ${
                        active ? 'text-[#f3d17c]' : 'text-slate-600'
                      }`}
                    >
                      {id}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{cleanTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Persistent 14-Group Accordion Tree */}
      <div className="workspace-scroll flex-1 overflow-y-auto p-2 pb-24 lg:pb-3">
        {groupedServices.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
            Tidak ada layanan yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="space-y-1.5">
            {groupedServices.map(({ group, items }) => {
              const isOpen = normalizedQuery ? true : Boolean(openGroups[group.id]);
              const hasActive = items.some((it) => it.id === activeServiceId);
              return (
                <div
                  key={group.id}
                  className="overflow-hidden rounded-md border border-slate-200 bg-white hc-card"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold transition-colors ${
                      hasActive
                        ? 'bg-slate-100 text-[var(--action-primary)]'
                        : 'bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                      )}
                      <span className="truncate">{group.name}</span>
                    </span>
                    <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-600">
                      {items.length}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="divide-y divide-slate-100 border-t border-slate-200">
                      {items.map((srv) => {
                        const isActive = srv.id === activeServiceId;
                        return (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => onSelectService(srv.id)}
                            title={`${srv.id.toUpperCase()} - ${srv.name}`}
                            className={`flex min-h-[44px] w-full items-start gap-2 px-3 py-2.5 text-left text-sm transition-colors ${
                              isActive
                                ? 'bg-[var(--action-primary)] font-semibold text-white hc-active'
                                : 'bg-white text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`font-mono-num mt-0.5 w-8 shrink-0 text-xs font-bold uppercase ${
                                isActive ? 'text-[#f3d17c]' : 'text-slate-600'
                              }`}
                            >
                              {srv.id}
                            </span>
                            <span className="min-w-0 flex-1 leading-snug">
                              {srv.name}
                              {srv.id === 's75' && (
                                <span
                                  className={`ml-1.5 inline-block rounded px-1.5 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-wide ${
                                    isActive
                                      ? 'bg-[#f3d17c] text-[var(--action-primary)]'
                                      : 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                                  }`}
                                >
                                  BARU
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
