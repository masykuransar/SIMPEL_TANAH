import React from 'react';

interface TabSkeletonProps {
  title: string;
  dark?: boolean;
}

const CARD_SLOTS = [0, 1, 2, 3, 4, 5];

/** Kerangka pemuatan (skeleton) agar perpindahan tab terasa cepat dan tanpa lompatan tata letak. */
export const TabSkeleton: React.FC<TabSkeletonProps> = ({ title, dark = false }) => {
  const block = dark ? 'bg-slate-800' : 'bg-slate-200';
  const surface = dark ? 'bg-[#0f172a]' : 'bg-[#f4f5f7] hc-surface';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex min-h-[calc(100dvh-112px)] w-full justify-center p-4 sm:p-6 ${surface}`}
    >
      <span className="sr-only">Memuat {title}...</span>
      <div aria-hidden="true" className="w-full max-w-5xl animate-pulse space-y-4">
        <div className={`h-7 w-2/3 max-w-xs rounded ${block}`} />
        <div className={`h-4 w-full max-w-md rounded ${block}`} />
        <div className={`h-11 w-full rounded-md ${block}`} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CARD_SLOTS.map((slot) => (
            <div
              key={slot}
              className={`rounded-lg border p-4 ${
                dark ? 'border-slate-800' : 'border-slate-200 bg-white hc-card'
              }`}
            >
              <div className={`h-4 w-1/3 rounded ${block}`} />
              <div className={`mt-3 h-3 w-full rounded ${block}`} />
              <div className={`mt-2 h-3 w-4/5 rounded ${block}`} />
              <div className={`mt-4 h-8 w-24 rounded ${block}`} />
            </div>
          ))}
        </div>
        <div className={`h-40 rounded-lg ${block}`} />
      </div>
    </div>
  );
};
