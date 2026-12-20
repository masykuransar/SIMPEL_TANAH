import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, PanelLeftClose, Search, Sparkles, X } from 'lucide-react';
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

export const ServiceNavigator: React.FC<ServiceNavigatorProps> = ({
  activeServiceId,
  onSelectService,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const normalizedQuery = query.trim().toLowerCase();

  const groupedServices = useMemo(() => {
    return SERVICE_GROUPS.map((group) => {
      const items = SERVICES.filter((s) => {
        if (s.group !== group.id) return false;
        if (!normalizedQuery) return true;
        return (
          s.name.toLowerCase().includes(normalizedQuery) ||
          s.id.toLowerCase().includes(normalizedQuery) ||
          s.dasar.toLowerCase().includes(normalizedQuery) ||
          group.name.toLowerCase().includes(normalizedQuery)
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
      <div className="border-b border-slate-200 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 hc-muted">
            Daftar Layanan (73)
          </h2>
          <div className="flex items-center gap-1.5">
            {normalizedQuery && (
              <span className="font-mono-num text-[11px] font-medium text-slate-600">
                {totalMatches} hasil
              </span>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Sembunyikan menu daftar layanan"
                aria-label="Sembunyikan menu daftar layanan"
                className="inline-flex h-6 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 hc-card"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Tutup</span>
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari layanan, kode (s45), pasal..."
            className="h-9 w-full rounded-md border border-slate-300 bg-slate-50 pr-8 pl-8 text-xs text-slate-900 outline-none transition-colors focus:border-[#183a63] focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Popular Services Quick-Pick */}
        {!normalizedQuery && (
          <div className="mt-2.5">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-600 hc-muted">
              <Sparkles className="h-3 w-3 text-[#b5851d]" />
              <span>Layanan Populer</span>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {POPULAR_SERVICE_IDS.map((id) => {
                const srv = getServiceById(id);
                const active = id === activeServiceId;
                const cleanTitle = srv.name.split('(')[0].trim();
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectService(id)}
                    className={`flex w-full items-center gap-1.5 rounded border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#183a63] bg-[#183a63] text-white hc-active'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 hc-card'
                    }`}
                    title={`${id.toUpperCase()} — ${srv.name}`}
                  >
                    <span
                      className={`font-mono-num w-7 shrink-0 text-[10px] font-semibold uppercase ${
                        active ? 'text-[#f3d17c]' : 'text-slate-500'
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
      <div className="workspace-scroll flex-1 overflow-y-auto p-2">
        {groupedServices.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
            Tidak ada layanan yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="space-y-1">
            {groupedServices.map(({ group, items }) => {
              const isOpen = normalizedQuery ? true : Boolean(openGroups[group.id]);
              const hasActive = items.some((it) => it.id === activeServiceId);
              return (
                <div
                  key={group.id}
                  className="overflow-hidden rounded-md border border-slate-200/80 bg-white hc-card"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                      hasActive
                        ? 'bg-slate-100/90 text-[#183a63]'
                        : 'bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">{group.name}</span>
                    </span>
                    <span className="font-mono-num shrink-0 text-[11px] font-medium text-slate-500">
                      {items.length}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="divide-y divide-slate-100 border-t border-slate-200/70">
                      {items.map((srv) => {
                        const isActive = srv.id === activeServiceId;
                        return (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => onSelectService(srv.id)}
                            title={`${srv.id.toUpperCase()} — ${srv.name}`}
                            className={`flex w-full items-start gap-2 px-2.5 py-2 text-left text-xs transition-colors ${
                              isActive
                                ? 'bg-[#183a63] font-semibold text-white hc-active'
                                : 'bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`font-mono-num mt-0.5 w-7 shrink-0 text-[10px] font-semibold uppercase ${
                                isActive ? 'text-[#f3d17c]' : 'text-slate-500'
                              }`}
                            >
                              {srv.id}
                            </span>
                            <span className="min-w-0 flex-1 leading-snug">{srv.name}</span>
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
