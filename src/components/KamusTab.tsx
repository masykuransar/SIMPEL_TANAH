import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  CornerDownRight,
  FilterX,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { copyTextReliable } from '../logic/exporters';
import { KAMUS_API_URL, readJsonCache, writeJsonCache } from '../logic/workerClient';

const KAMUS_CACHE_KEY = 'sahabat_tanah_kamus_db_v1';

interface KamusSource {
  t: string;
  p: 'primer' | 'sekunder' | string;
  u?: string;
}

interface KamusEntry {
  id: string;
  t: string;
  a?: string;
  v?: string[];
  c: string;
  d: string;
  n?: string;
  s: string[];
  p?: string;
  r?: string[];
}

interface KamusDatabase {
  meta: {
    title: string;
    version: string;
    updated: string;
    totalEntries: number;
    totalSources: number;
  };
  categories: Record<string, string>;
  sources: Record<string, KamusSource>;
  entries: KamusEntry[];
}

interface KamusTabProps {
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const HISTORY_STORAGE_KEY = 'sahabat_tanah_kamus_history_v1';
const MAX_HISTORY = 5;
const PAGE_SIZE = 25;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// Module-level cache so revisiting the Kamus tab is instant without re-fetching
let cachedKamusDb: KamusDatabase | null = null;

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function saveSearchHistory(items: string[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function scoreEntryMatch(
  entry: KamusEntry,
  qNorm: string,
  tokens: string[],
  sources: Record<string, KamusSource>
): number {
  const tNorm = normalizeText(entry.t);
  const aNorm = entry.a ? normalizeText(entry.a) : '';
  const vNorms = (entry.v || []).map(normalizeText);
  const dNorm = normalizeText(entry.d);
  const nNorm = entry.n ? normalizeText(entry.n) : '';
  const pNorm = entry.p ? normalizeText(entry.p) : '';

  if (tNorm === qNorm || (aNorm && aNorm === qNorm)) return 100;
  if (vNorms.some((v) => v === qNorm)) return 90;
  if (tNorm.startsWith(qNorm) || (aNorm && aNorm.startsWith(qNorm))) return 80;
  if (vNorms.some((v) => v.startsWith(qNorm))) return 72;
  if (tNorm.includes(qNorm) || (aNorm && aNorm.includes(qNorm))) return 60;
  if (vNorms.some((v) => v.includes(qNorm))) return 52;

  const sourceTitles = (entry.s || [])
    .map((code) => normalizeText(sources[code]?.t || ''))
    .join(' ');
  const combined = `${tNorm} ${aNorm} ${vNorms.join(' ')} ${dNorm} ${nNorm} ${pNorm} ${sourceTitles}`;

  if (dNorm.includes(qNorm)) return 38;
  if (nNorm.includes(qNorm) || pNorm.includes(qNorm)) return 30;
  if (sourceTitles.includes(qNorm)) return 22;

  if (tokens.length > 1 && tokens.every((tok) => combined.includes(tok))) {
    return 34;
  }

  return 0;
}

function computeSuggestions(entries: KamusEntry[], rawQuery: string): KamusEntry[] {
  const qNorm = normalizeText(rawQuery);
  if (qNorm.length < 2) return [];
  const prefix3 = qNorm.slice(0, 3);
  const prefix2 = qNorm.slice(0, 2);

  const scored = entries
    .map((entry) => {
      const candidates = [entry.t, ...(entry.a ? [entry.a] : []), ...(entry.v || [])].map(
        normalizeText
      );
      let best = 0;

      for (const cand of candidates) {
        if (!cand) continue;
        if (cand.startsWith(prefix3)) best = Math.max(best, 85);
        else if (prefix3.length >= 3 && cand.includes(prefix3)) best = Math.max(best, 72);
        else if (cand.startsWith(prefix2)) best = Math.max(best, 55);

        const words = cand.split(/[\s/\-()]+/).filter(Boolean);
        for (const w of [cand, ...words]) {
          if (Math.abs(w.length - qNorm.length) > 4) continue;
          const dist = levenshtein(qNorm, w);
          const maxLen = Math.max(qNorm.length, w.length);
          const sim = 1 - dist / maxLen;
          if (sim >= 0.55) {
            best = Math.max(best, Math.round(sim * 95));
          }
        }
      }

      return { entry, score: best };
    })
    .filter((item) => item.score >= 52)
    .sort((a, b) => b.score - a.score || a.entry.t.localeCompare(b.entry.t, 'id'));

  return scored.slice(0, 6).map((item) => item.entry);
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (trimmed.length < 2) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    if (parts.length <= 1) return text;
    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark
          key={idx}
          className="rounded-sm bg-amber-100 px-0.5 text-slate-950 hc-active"
        >
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  } catch {
    return text;
  }
}

export const KamusTab: React.FC<KamusTabProps> = ({ onNotify }) => {
  const [db, setDb] = useState<KamusDatabase | null>(cachedKamusDb);
  const [loading, setLoading] = useState<boolean>(!cachedKamusDb);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeLetter, setActiveLetter] = useState<string>('ALL');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [jumpBackEntry, setJumpBackEntry] = useState<{ id: string; label: string } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const highlightTimerRef = useRef<number | null>(null);

  // Load Kamus DB: Cloudflare Edge API -> localStorage cache -> bundled JSON chunk
  useEffect(() => {
    if (cachedKamusDb) {
      setDb(cachedKamusDb);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const loadKamus = async () => {
      // 1. Try Cloudflare Worker edge API (fast cached JSON, zero bundle bloat when online)
      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 5500);
        try {
          const res = await fetch(KAMUS_API_URL, {
            signal: ctrl.signal,
            headers: { Accept: 'application/json' },
          });
          if (res.ok) {
            const data = (await res.json()) as KamusDatabase;
            if (Array.isArray(data?.entries) && data.entries.length > 0) {
              writeJsonCache(KAMUS_CACHE_KEY, data);
              return data;
            }
          }
        } finally {
          window.clearTimeout(timer);
        }
      } catch {
        // Fallback below
      }

      // 2. Try localStorage cache
      const stored = readJsonCache<KamusDatabase>(KAMUS_CACHE_KEY);
      if (stored && Array.isArray(stored.entries) && stored.entries.length > 0) {
        return stored;
      }

      // 3. Fallback to bundled lazy chunk (100% offline guaranteed)
      const mod = await import('../data/kamus_pertanahan_db.json');
      const data = (mod.default ?? mod) as KamusDatabase;
      writeJsonCache(KAMUS_CACHE_KEY, data);
      return data;
    };

    loadKamus()
      .then((data) => {
        if (cancelled) return;
        cachedKamusDb = data;
        setDb(data);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Gagal memuat database Kamus Pertanahan. Silakan coba muat ulang.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  // 150ms debounced instant search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
      setVisibleCount(PAGE_SIZE);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const recordHistory = useCallback((term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    setHistory((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_HISTORY);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  // Index lookup map & sorted baseline
  const entryById = useMemo(() => {
    const map: Record<string, KamusEntry> = {};
    if (!db) return map;
    for (const entry of db.entries) {
      map[entry.id] = entry;
    }
    return map;
  }, [db]);

  const sortedEntries = useMemo(() => {
    if (!db) return [];
    return [...db.entries].sort((a, b) => a.t.localeCompare(b.t, 'id'));
  }, [db]);

  // Counts per alphabet letter (respecting current category filter)
  const letterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of sortedEntries) {
      if (activeCategory !== 'ALL' && entry.c !== activeCategory) continue;
      const first = (entry.t[0] || '').toUpperCase();
      counts[first] = (counts[first] || 0) + 1;
    }
    return counts;
  }, [sortedEntries, activeCategory]);

  // Counts per category (total in DB)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of sortedEntries) {
      counts[entry.c] = (counts[entry.c] || 0) + 1;
    }
    return counts;
  }, [sortedEntries]);

  // Filtered & ranked results
  const filteredEntries = useMemo(() => {
    if (!db) return [];
    const qNorm = normalizeText(debouncedQuery);
    const tokens = qNorm ? qNorm.split(' ').filter(Boolean) : [];

    const matches: Array<{ entry: KamusEntry; score: number }> = [];

    for (const entry of sortedEntries) {
      if (activeCategory !== 'ALL' && entry.c !== activeCategory) continue;
      if (activeLetter !== 'ALL' && (entry.t[0] || '').toUpperCase() !== activeLetter) continue;

      if (!qNorm) {
        matches.push({ entry, score: 0 });
        continue;
      }

      const score = scoreEntryMatch(entry, qNorm, tokens, db.sources);
      if (score > 0) {
        matches.push({ entry, score });
      }
    }

    if (qNorm) {
      matches.sort((a, b) => b.score - a.score || a.entry.t.localeCompare(b.entry.t, 'id'));
    }

    return matches.map((m) => m.entry);
  }, [db, sortedEntries, debouncedQuery, activeCategory, activeLetter]);

  // Persist successful settled searches into 5-item history
  useEffect(() => {
    if (debouncedQuery.length < 2 || filteredEntries.length === 0) return;
    const timer = window.setTimeout(() => {
      recordHistory(debouncedQuery);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [debouncedQuery, filteredEntries.length, recordHistory]);

  // Empty-state similar term suggestions
  const suggestions = useMemo(() => {
    if (!db || !debouncedQuery || filteredEntries.length > 0) return [];
    return computeSuggestions(sortedEntries, debouncedQuery);
  }, [db, sortedEntries, debouncedQuery, filteredEntries.length]);

  const visibleEntries = useMemo(
    () => filteredEntries.slice(0, visibleCount),
    [filteredEntries, visibleCount]
  );

  const hasActiveFilters =
    debouncedQuery.length > 0 || activeCategory !== 'ALL' || activeLetter !== 'ALL';

  const handleResetAll = useCallback(() => {
    setRawQuery('');
    setDebouncedQuery('');
    setActiveLetter('ALL');
    setActiveCategory('ALL');
    setVisibleCount(PAGE_SIZE);
    setJumpBackEntry(null);
  }, []);

  const scrollToEntryCard = useCallback((targetId: string) => {
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById(`kamus-entry-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    });
    setHighlightedId(targetId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handleJumpToEntry = useCallback(
    (targetId: string, fromEntry?: KamusEntry) => {
      const target = entryById[targetId];
      if (!target) return;

      if (fromEntry) {
        setJumpBackEntry({ id: fromEntry.id, label: fromEntry.t });
      }

      const idxInCurrent = filteredEntries.findIndex((e) => e.id === targetId);
      if (idxInCurrent >= 0) {
        if (idxInCurrent >= visibleCount) {
          setVisibleCount(idxInCurrent + 5);
        }
        scrollToEntryCard(targetId);
        return;
      }

      // Target is hidden by current filter/search — focus directly on its letter without losing clarity
      setRawQuery('');
      setDebouncedQuery('');
      setActiveCategory('ALL');
      setActiveLetter((target.t[0] || 'ALL').toUpperCase());
      setVisibleCount(Math.max(PAGE_SIZE, 60));
      scrollToEntryCard(targetId);
    },
    [entryById, filteredEntries, visibleCount, scrollToEntryCard]
  );

  const handleCopyCitation = useCallback(
    async (entry: KamusEntry) => {
      if (!db) return;
      const sourceNames = (entry.s || [])
        .map((code) => db.sources[code]?.t)
        .filter(Boolean)
        .join('; ');
      const titlePart = entry.a ? `${entry.t} (${entry.a})` : entry.t;
      const refParts = [entry.p, sourceNames].filter(Boolean).join(' — ');
      const citation = refParts
        ? `${titlePart} — ${entry.d} Sumber: ${refParts}.`
        : `${titlePart} — ${entry.d}`;

      const ok = await copyTextReliable(citation);
      if (ok) {
        setCopiedId(entry.id);
        onNotify(`Kutipan "${entry.t}" berhasil disalin.`, 'success');
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === entry.id ? null : prev));
        }, 1800);
      } else {
        onNotify('Gagal menyalin kutipan ke clipboard.', 'warning');
      }
    },
    [db, onNotify]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rawQuery.trim();
    setDebouncedQuery(cleaned);
    setVisibleCount(PAGE_SIZE);
    if (cleaned.length >= 2) {
      recordHistory(cleaned);
    }
  };

  const handlePickHistory = (term: string) => {
    setRawQuery(term);
    setDebouncedQuery(term);
    setActiveLetter('ALL');
    setVisibleCount(PAGE_SIZE);
    searchInputRef.current?.focus();
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveSearchHistory([]);
  };

  const handleSelectLetter = (letter: string) => {
    setActiveLetter((prev) => (prev === letter && letter !== 'ALL' ? 'ALL' : letter));
    setVisibleCount(PAGE_SIZE);
    setJumpBackEntry(null);
  };

  const handleSelectCategory = (catCode: string) => {
    setActiveCategory((prev) => (prev === catCode && catCode !== 'ALL' ? 'ALL' : catCode));
    setActiveLetter('ALL');
    setVisibleCount(PAGE_SIZE);
    setJumpBackEntry(null);
  };

  const categoryList = useMemo(() => {
    if (!db) return [];
    return Object.entries(db.categories);
  }, [db]);

  if (loading) {
    return (
      <div className="flex h-[calc(100dvh-112px)] items-center justify-center bg-[#f4f5f7] p-6 text-sm font-semibold text-slate-700 hc-surface">
        <Loader2
          className="mr-2.5 h-5 w-5 animate-spin text-[var(--action-primary)]"
          aria-hidden="true"
        />
        <span>Memuat Kamus Pertanahan (198 istilah)...</span>
      </div>
    );
  }

  if (error || !db) {
    return (
      <div className="flex h-[calc(100dvh-112px)] items-center justify-center bg-[#f4f5f7] p-6 hc-surface">
        <div className="max-w-md space-y-3 rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm hc-card">
          <BookOpen className="mx-auto h-7 w-7 text-[var(--action-primary)]" aria-hidden="true" />
          <h1 className="text-base font-bold text-slate-900">Kamus Pertanahan Tidak Dapat Dimuat</h1>
          <p className="text-sm leading-relaxed text-slate-600 hc-muted">
            {error || 'Terjadi kendala saat mengambil data kamus.'}
          </p>
          <button
            type="button"
            onClick={() => {
              cachedKamusDb = null;
              setReloadNonce((n) => n + 1);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--action-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--action-primary-hover)] hc-active"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const remaining = Math.max(0, filteredEntries.length - visibleEntries.length);

  return (
    <div
      ref={scrollContainerRef}
      className="workspace-scroll h-[calc(100dvh-112px)] overflow-y-auto bg-[#f4f5f7] px-4 py-5 pb-24 sm:px-6 lg:py-7 lg:pb-10 hc-surface"
    >
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Editorial Masthead & Search Panel */}
        <section
          aria-label="Pencarian Kamus Pertanahan"
          className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 hc-card"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Kamus Pertanahan Indonesia
              </h1>
              <p className="font-mono-num flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 hc-muted">
                <span>{db.entries.length} istilah resmi</span>
                <span aria-hidden="true">·</span>
                <span>{Object.keys(db.sources).length} sumber regulasi ATR/BPN</span>
                <span aria-hidden="true">·</span>
                <span>{categoryList.length} bidang kajian</span>
              </p>
            </div>
            <div className="font-mono-num text-xs font-medium text-slate-500 hc-muted">
              Rujukan hukum &amp; bahasa praktis
            </div>
          </div>

          {/* Search Input */}
          <form onSubmit={handleSearchSubmit} className="mt-4">
            <label htmlFor="kamus-search-input" className="sr-only">
              Cari istilah pertanahan, akronim, atau variasi ejaan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="kamus-search-input"
                type="search"
                value={rawQuery}
                onChange={(e) => setRawQuery(e.target.value)}
                placeholder="Cari lema, singkatan (HGB, PTSL, ZNT, SKPT), atau kata awam (sertifikat, cek sertipikat)..."
                className="min-h-[46px] w-full rounded-md border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--action-primary)] focus:ring-2 focus:ring-[var(--action-primary)]/15 focus:outline-none"
              />
              {rawQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRawQuery('');
                    setDebouncedQuery('');
                    setVisibleCount(PAGE_SIZE);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Hapus kata pencarian"
                  className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>

          {/* Recent 5 Searches */}
          {history.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-slate-500 hc-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Terakhir dicari:</span>
              </span>
              {history.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => handlePickHistory(term)}
                  className="inline-flex min-h-[30px] items-center rounded border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 hc-card"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={handleClearHistory}
                className="ml-auto text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline hc-muted"
              >
                Hapus riwayat
              </button>
            </div>
          )}

          {/* Alphabet Index A-Z */}
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 hc-muted">Indeks Abjad A–Z</span>
              {activeLetter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => handleSelectLetter('ALL')}
                  className="text-xs font-semibold text-[var(--action-primary)] hover:underline"
                >
                  Tampilkan semua huruf
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Indeks huruf A sampai Z"
              className="workspace-scroll flex items-center gap-1 overflow-x-auto pb-1.5"
            >
              <button
                type="button"
                onClick={() => handleSelectLetter('ALL')}
                aria-pressed={activeLetter === 'ALL'}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded border px-2.5 text-xs font-semibold transition-colors ${
                  activeLetter === 'ALL'
                    ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                }`}
              >
                Semua
              </button>
              {ALPHABET.map((letter) => {
                const count = letterCounts[letter] || 0;
                const isSelected = activeLetter === letter;
                const isDisabled = count === 0 && !isSelected;
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleSelectLetter(letter)}
                    aria-pressed={isSelected}
                    title={count > 0 ? `Huruf ${letter} (${count} istilah)` : `Tidak ada istilah berawalan ${letter}`}
                    className={`font-mono-num flex min-h-[38px] min-w-[34px] shrink-0 items-center justify-center rounded border text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                        : isDisabled
                        ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 hc-card'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 13 Category Filter Buttons */}
          <div className="mt-3 border-t border-slate-100 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 hc-muted">
                Filter Bidang Pertanahan
              </span>
              {activeCategory !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => handleSelectCategory('ALL')}
                  className="text-xs font-semibold text-[var(--action-primary)] hover:underline"
                >
                  Semua bidang
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Filter bidang pertanahan"
              className="workspace-scroll flex items-center gap-1.5 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-x-visible"
            >
              <button
                type="button"
                onClick={() => handleSelectCategory('ALL')}
                aria-pressed={activeCategory === 'ALL'}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-colors ${
                  activeCategory === 'ALL'
                    ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                }`}
              >
                <span>Semua Bidang</span>
                <span className="font-mono-num opacity-80">({db.entries.length})</span>
              </button>
              {categoryList.map(([code, label]) => {
                const isSelected = activeCategory === code;
                const count = categoryCounts[code] || 0;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleSelectCategory(code)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hc-card'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono-num opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Results Status Bar & Jump-Back Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-slate-600 hc-muted">
          <div className="font-mono-num flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Menampilkan <strong className="text-slate-900">{visibleEntries.length}</strong> dari{' '}
              <strong className="text-slate-900">{filteredEntries.length}</strong> istilah
            </span>
            {activeCategory !== 'ALL' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Bidang: {db.categories[activeCategory]}</span>
              </>
            )}
            {activeLetter !== 'ALL' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Huruf {activeLetter}</span>
              </>
            )}
            {debouncedQuery && (
              <>
                <span aria-hidden="true">·</span>
                <span>Kata kunci: &ldquo;{debouncedQuery}&rdquo;</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {jumpBackEntry && (
              <button
                type="button"
                onClick={() => {
                  const backId = jumpBackEntry.id;
                  setJumpBackEntry(null);
                  handleJumpToEntry(backId);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[var(--action-primary)] hover:bg-slate-50 hc-card"
              >
                <span>Kembali ke &ldquo;{jumpBackEntry.label}&rdquo;</span>
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hc-card"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>

        {/* Empty State + "Mungkin maksud Anda" Suggestions */}
        {filteredEntries.length === 0 ? (
          <section
            aria-label="Istilah tidak ditemukan"
            className="rounded-lg border border-slate-200 bg-white p-6 text-center sm:p-8 hc-card"
          >
            <BookOpen className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <h2 className="mt-2.5 text-base font-bold text-slate-900">
              Istilah &ldquo;{debouncedQuery || activeLetter}&rdquo; tidak ditemukan
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 hc-muted">
              Coba gunakan ejaan baku (misalnya <em>sertipikat</em>), singkatan resmi (misalnya{' '}
              <em>HGB</em>, <em>PTSL</em>, <em>SKPT</em>), atau hapus filter bidang yang aktif.
            </p>

            {suggestions.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-600 hc-muted">
                  Mungkin maksud Anda:
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  {suggestions.map((sug) => (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => {
                        setActiveCategory('ALL');
                        setActiveLetter('ALL');
                        setRawQuery(sug.t);
                        setDebouncedQuery(sug.t);
                        setVisibleCount(PAGE_SIZE);
                        recordHistory(sug.t);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-[var(--action-primary)] transition-colors hover:border-[var(--action-primary)] hover:bg-white hc-card"
                    >
                      <span>{sug.t}</span>
                      {sug.a && (
                        <span className="font-mono-num text-xs text-slate-500">({sug.a})</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[var(--action-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--action-primary-hover)] hc-active"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Tampilkan Semua {db.entries.length} Istilah</span>
              </button>
            </div>
          </section>
        ) : (
          /* Dictionary Entries List (KBBI Editorial Style) */
          <div className="space-y-3.5">
            {visibleEntries.map((entry) => {
              const catLabel = db.categories[entry.c] || entry.c;
              const isCopied = copiedId === entry.id;
              const isHighlighted = highlightedId === entry.id;
              const resolvedSources = (entry.s || [])
                .map((code) => ({ code, src: db.sources[code] }))
                .filter((item): item is { code: string; src: KamusSource } => Boolean(item.src));
              const relatedEntries = (entry.r || [])
                .map((relId) => entryById[relId])
                .filter((item): item is KamusEntry => Boolean(item));

              return (
                <article
                  key={entry.id}
                  id={`kamus-entry-${entry.id}`}
                  className={`rounded-lg border bg-white p-4 transition-shadow duration-200 sm:p-5 hc-card ${
                    isHighlighted
                      ? 'border-[#c9972c] ring-2 ring-[#c9972c]/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Entry Header: Lema + Acronym + Quiet Metadata + Copy Action */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h2 className="text-lg font-bold tracking-tight text-slate-900">
                          {renderHighlighted(entry.t, debouncedQuery)}
                        </h2>
                        {entry.a && (
                          <span className="font-mono-num text-sm font-bold text-[var(--action-primary)]">
                            ({renderHighlighted(entry.a, debouncedQuery)})
                          </span>
                        )}
                      </div>

                      {/* Unboxed Quiet Metadata Line */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 hc-muted">
                        <span className="font-semibold text-slate-700">{catLabel}</span>
                        {entry.v && entry.v.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="italic">
                              juga: {renderHighlighted(entry.v.join(', '), debouncedQuery)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyCitation(entry)}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-colors ${
                        isCopied
                          ? 'border-emerald-700 bg-emerald-700 text-white hc-active'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 hc-card'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin Kutipan</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Official Legal Definition */}
                  <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-slate-800">
                    {renderHighlighted(entry.d, debouncedQuery)}
                  </p>

                  {/* Practical Explanation Box (when present) */}
                  {entry.n && (
                    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-700 hc-surface">
                      <span className="font-semibold text-slate-900">Penjelasan Praktis: </span>
                      <span>{renderHighlighted(entry.n, debouncedQuery)}</span>
                    </div>
                  )}

                  {/* Regulatory Citation Footer */}
                  {(entry.p || resolvedSources.length > 0) && (
                    <div className="mt-3.5 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                      {entry.p && (
                        <div className="text-slate-700">
                          <span className="font-semibold text-slate-500 hc-muted">
                            Rujukan Pasal:{' '}
                          </span>
                          <span className="font-medium text-slate-800">
                            {renderHighlighted(entry.p, debouncedQuery)}
                          </span>
                        </div>
                      )}
                      {resolvedSources.length > 0 && (
                        <ul className="space-y-1">
                          {resolvedSources.map(({ code, src }) => {
                            const isPrimer = src.p === 'primer';
                            return (
                              <li
                                key={code}
                                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-snug text-slate-600 hc-muted"
                              >
                                <span
                                  className={`font-semibold ${
                                    isPrimer ? 'text-[var(--action-primary)]' : 'text-[#9a6f14]'
                                  }`}
                                >
                                  {isPrimer ? 'Primer (Regulasi)' : 'Sekunder (Publikasi Resmi)'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-slate-700">{src.t}</span>
                                {src.u && (
                                  <a
                                    href={src.u}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--action-primary)] underline-offset-2 hover:underline"
                                  >
                                    <span>Buka Naskah</span>
                                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Related Terms ("Lihat juga") */}
                  {relatedEntries.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500 hc-muted">
                        <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Lihat juga:</span>
                      </span>
                      {relatedEntries.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => handleJumpToEntry(rel.id, entry)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[var(--action-primary)] transition-colors hover:border-[var(--action-primary)] hover:bg-white hc-card"
                        >
                          <span>{rel.t}</span>
                          {rel.a && <span className="font-mono-num opacity-75">({rel.a})</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}

            {/* Pagination Footer */}
            {remaining > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--action-primary)] bg-white px-5 py-2 text-sm font-semibold text-[var(--action-primary)] transition-colors hover:bg-[var(--action-primary)] hover:text-white hc-card"
                >
                  <span>
                    Muat lebih banyak ({Math.min(PAGE_SIZE, remaining)} dari sisa {remaining}{' '}
                    istilah)
                  </span>
                </button>
                {remaining <= 60 && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredEntries.length)}
                    className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                  >
                    Tampilkan semua ({filteredEntries.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
