import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  MessageSquare,
  MessagesSquare,
  RefreshCw,
} from 'lucide-react';
import {
  buildUserJotSectionUrl,
  DEFAULT_USERJOT_PORTAL_URL,
  DEFAULT_USERJOT_PROJECT_ID,
  ensureUserJotInitialized,
  getEnvUserJotConfig,
  openUserJotChat,
  type UserJotConfig,
  type UserJotEmbedController,
} from '../logic/userjot';

interface FeedbackWallTabProps {
  highContrast: boolean;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const FeedbackWallTab: React.FC<FeedbackWallTabProps> = ({
  highContrast,
  onNotify,
}) => {
  const activeConfig: UserJotConfig = useMemo(() => {
    const envConfig = getEnvUserJotConfig();
    if (envConfig.projectId || envConfig.portalUrl) {
      return envConfig;
    }
    return {
      projectId: DEFAULT_USERJOT_PROJECT_ID,
      portalUrl: DEFAULT_USERJOT_PORTAL_URL,
    };
  }, []);

  const [loading, setLoading] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);

  const embedContainerRef = useRef<HTMLDivElement>(null);
  const embedControllerRef = useRef<UserJotEmbedController | null>(null);

  const useSdkEmbed = Boolean(activeConfig.projectId);
  const embedTheme: 'light' | 'dark' = highContrast ? 'dark' : 'light';

  const activePortalUrl = useMemo(() => {
    if (!activeConfig.portalUrl) return null;
    return buildUserJotSectionUrl(activeConfig.portalUrl, '/');
  }, [activeConfig.portalUrl]);

  // Mount official UserJot v3 inline embed when projectId is present
  useEffect(() => {
    if (!activeConfig.projectId) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setEmbedError('');

    const safetyTimeout = window.setTimeout(() => {
      if (!cancelled) {
        setLoading(false);
      }
    }, 12000);

    const mount = async () => {
      try {
        const sdk = await ensureUserJotInitialized(activeConfig.projectId!, embedTheme);
        if (cancelled || !embedContainerRef.current) return;

        embedContainerRef.current.innerHTML = '';
        const controller = sdk.createEmbed({
          container: embedContainerRef.current,
          path: '/',
          theme: embedTheme,
          onReady: () => {
            window.clearTimeout(safetyTimeout);
            if (!cancelled) setLoading(false);
          },
          onError: (err) => {
            window.clearTimeout(safetyTimeout);
            if (!cancelled) {
              setLoading(false);
              setEmbedError(
                err?.message ||
                  'Gagal memuat Wall Masukan. Periksa koneksi internet atau buka langsung di tab baru.'
              );
            }
          },
        });
        embedControllerRef.current = controller;
      } catch (err) {
        window.clearTimeout(safetyTimeout);
        if (!cancelled) {
          setLoading(false);
          setEmbedError(
            err instanceof Error
              ? err.message
              : 'Gagal memuat Wall Masukan. Periksa koneksi jaringan Anda.'
          );
        }
      }
    };

    void mount();

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimeout);
      try {
        embedControllerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      embedControllerRef.current = null;
    };
  }, [activeConfig.projectId, embedTheme, retrySeq]);

  // Reset iframe loading state when portal fallback URL is used
  useEffect(() => {
    if (!useSdkEmbed && activePortalUrl) {
      setLoading(true);
      setEmbedError('');
    }
  }, [useSdkEmbed, activePortalUrl, retrySeq]);

  const handleOpenPrivateChat = async () => {
    if (!activeConfig.projectId || openingChat) return;
    setOpeningChat(true);
    try {
      await openUserJotChat(activeConfig.projectId, embedTheme);
    } catch (err) {
      onNotify?.(
        err instanceof Error
          ? err.message
          : 'Gagal membuka Chat Privat. Silakan coba lagi sebentar.',
        'warning'
      );
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <section
      aria-label="Wall Masukan Publik"
      className="mx-auto max-w-[1160px] px-3 pt-3 pb-20 sm:px-4 sm:pt-4 lg:pb-6"
    >
      {/* Compact 3-Zone Card Container */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm hc-card">
        {/* Header Zone */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 hc-surface">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-[#f3d17c]">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-bold leading-snug text-slate-900 sm:text-base">
                Wall Masukan Publik
              </h1>
              <p className="text-xs leading-snug text-slate-600 hc-muted">
                Dukung &amp; tulis saran di papan publik, atau pakai <strong>Chat Privat</strong>{' '}
                untuk kendala berkas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            {useSdkEmbed && (
              <button
                type="button"
                onClick={() => void handleOpenPrivateChat()}
                disabled={openingChat}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3.5 text-sm font-bold text-white transition-colors hover:bg-[var(--action-primary-hover)] disabled:opacity-70 hc-active"
              >
                {openingChat ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <MessagesSquare className="h-4 w-4 shrink-0 text-[#f3d17c]" aria-hidden="true" />
                )}
                <span>Chat Privat</span>
              </button>
            )}

            {activePortalUrl && (
              <a
                href={activePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 hc-card"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Buka Tab Baru</span>
              </a>
            )}
          </div>
        </div>

        {/* Body Zone */}
        <div className="relative bg-white hc-surface">
          {loading && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/95 p-5 text-center text-sm text-slate-600 hc-surface"
            >
              <Loader2
                className="h-6 w-6 animate-spin text-[var(--action-primary)]"
                aria-hidden="true"
              />
              <span className="font-semibold text-slate-800">Memuat Wall Masukan...</span>
              <span className="max-w-sm text-xs text-slate-500 hc-muted">
                Jika papan tidak muncul karena jaringan kios, gunakan tombol &ldquo;Buka Tab
                Baru&rdquo; di atas.
              </span>
            </div>
          )}

          {embedError && (
            <div
              role="alert"
              className="m-4 flex flex-col items-start gap-3 rounded-md border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] p-4 text-sm text-[var(--state-critical)] hc-alert"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{embedError}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRetrySeq((n) => n + 1)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muat Ulang</span>
                </button>
                {activePortalUrl && (
                  <a
                    href={activePortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 text-xs font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka di Tab Baru</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {useSdkEmbed ? (
            <div
              ref={embedContainerRef}
              data-userjot-embed="true"
              className="h-[clamp(400px,calc(100dvh-350px),500px)] w-full bg-white lg:h-[clamp(480px,calc(100dvh-250px),580px)]"
            />
          ) : (
            activePortalUrl && (
              <iframe
                key={`${activePortalUrl}-${retrySeq}`}
                src={activePortalUrl}
                title="Wall Masukan Publik Sahabat Tanah"
                onLoad={() => setLoading(false)}
                allow="fullscreen"
                className="block h-[clamp(400px,calc(100dvh-350px),500px)] w-full border-0 bg-white lg:h-[clamp(480px,calc(100dvh-250px),580px)]"
              />
            )
          )}
        </div>

        {/* Footer Zone */}
        <div className="border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 sm:px-5 hc-surface hc-muted">
          Masukan di papan bersifat publik agar bisa saling didukung (vote). Untuk kendala dengan
          data pribadi, gunakan <strong>Chat Privat</strong>.
        </div>
      </div>
    </section>
  );
};
