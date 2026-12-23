import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  Map,
  MessageSquare,
  RotateCcw,
  Settings2,
  Sparkles,
} from 'lucide-react';
import {
  buildUserJotSectionUrl,
  DEFAULT_USERJOT_PORTAL_URL,
  DEFAULT_USERJOT_PROJECT_ID,
  ensureUserJotInitialized,
  getEnvUserJotConfig,
  loadLocalUserJotConfig,
  parseUserJotInput,
  saveLocalUserJotConfig,
  type UserJotConfig,
  type UserJotEmbedController,
  type UserJotSectionPath,
} from '../logic/userjot';

interface FeedbackWallTabProps {
  highContrast: boolean;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const SECTION_TABS: Array<{
  path: UserJotSectionPath;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { path: '/', label: 'Papan Masukan', icon: MessageSquare },
  { path: '/roadmap', label: 'Roadmap', icon: Map },
  { path: '/updates', label: 'Pembaruan', icon: Sparkles },
];

const DEMO_USERJOT_URL = 'https://feedback.userjot.com';

export const FeedbackWallTab: React.FC<FeedbackWallTabProps> = ({
  highContrast,
  onNotify,
}) => {
  const envConfig = useMemo(() => getEnvUserJotConfig(), []);
  const defaultConfig: UserJotConfig = useMemo(
    () =>
      envConfig.projectId || envConfig.portalUrl
        ? envConfig
        : {
            projectId: DEFAULT_USERJOT_PROJECT_ID,
            portalUrl: DEFAULT_USERJOT_PORTAL_URL,
          },
    [envConfig]
  );
  const [localConfig, setLocalConfig] = useState<UserJotConfig | null>(() =>
    loadLocalUserJotConfig()
  );

  const activeConfig: UserJotConfig = useMemo(() => {
    if (localConfig && (localConfig.projectId || localConfig.portalUrl)) {
      return localConfig;
    }
    return defaultConfig;
  }, [localConfig, defaultConfig]);

  const hasDefault = Boolean(defaultConfig.projectId || defaultConfig.portalUrl);
  const hasConfig = Boolean(activeConfig.projectId || activeConfig.portalUrl);
  const source: 'local' | 'env' | 'default' | 'none' =
    localConfig && (localConfig.projectId || localConfig.portalUrl)
      ? 'local'
      : envConfig.projectId || envConfig.portalUrl
      ? 'env'
      : DEFAULT_USERJOT_PROJECT_ID
      ? 'default'
      : 'none';

  const [activeSection, setActiveSection] = useState<UserJotSectionPath>('/');
  const [editingConfig, setEditingConfig] = useState(false);
  const [inputValue, setInputValue] = useState(
    () => activeConfig.projectId || activeConfig.portalUrl || ''
  );
  const [formError, setFormError] = useState('');

  // Embed runtime state
  const [loading, setLoading] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const embedContainerRef = useRef<HTMLDivElement>(null);
  const embedControllerRef = useRef<UserJotEmbedController | null>(null);

  const showSetupPanel = !hasConfig || editingConfig;
  const useSdkEmbed = Boolean(activeConfig.projectId);

  const activePortalUrl = useMemo(() => {
    if (!activeConfig.portalUrl) return null;
    return buildUserJotSectionUrl(activeConfig.portalUrl, activeSection);
  }, [activeConfig.portalUrl, activeSection]);

  // Mount official UserJot v3 inline embed when projectId is present
  useEffect(() => {
    if (showSetupPanel || !activeConfig.projectId) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setEmbedError('');

    const mount = async () => {
      try {
        const sdk = await ensureUserJotInitialized(activeConfig.projectId!);
        if (cancelled || !embedContainerRef.current) return;

        embedContainerRef.current.innerHTML = '';
        const controller = sdk.createEmbed({
          container: embedContainerRef.current,
          path: activeSection,
          theme: highContrast ? 'dark' : 'light',
          onReady: () => {
            if (!cancelled) setLoading(false);
          },
          onError: (err) => {
            if (!cancelled) {
              setLoading(false);
              setEmbedError(
                err?.message ||
                  'Gagal memuat Wall UserJot. Periksa kembali Project ID dan koneksi internet.'
              );
            }
          },
        });
        embedControllerRef.current = controller;
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setEmbedError(
            err instanceof Error
              ? err.message
              : 'Gagal memuat SDK UserJot. Periksa koneksi jaringan Anda.'
          );
        }
      }
    };

    void mount();

    return () => {
      cancelled = true;
      try {
        embedControllerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      embedControllerRef.current = null;
    };
  }, [activeConfig.projectId, showSetupPanel, highContrast]);

  // Navigate existing SDK embed when switching between Papan Masukan / Roadmap / Pembaruan
  useEffect(() => {
    if (useSdkEmbed && embedControllerRef.current) {
      try {
        embedControllerRef.current.navigate(activeSection);
      } catch {
        // Ignore navigation error if embed is still mounting
      }
    }
  }, [activeSection, useSdkEmbed]);

  // Reset iframe loading state when portal URL changes
  useEffect(() => {
    if (!showSetupPanel && !useSdkEmbed && activePortalUrl) {
      setLoading(true);
      setEmbedError('');
    }
  }, [showSetupPanel, useSdkEmbed, activePortalUrl]);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseUserJotInput(inputValue);
    if (!parsed) {
      setFormError(
        'Masukkan URL workspace UserJot (contoh: https://namaprojek.userjot.com) atau Project ID UserJot yang valid.'
      );
      return;
    }
    saveLocalUserJotConfig(parsed);
    setLocalConfig(parsed);
    setFormError('');
    setEditingConfig(false);
    setActiveSection('/');
    onNotify?.('Konfigurasi Wall UserJot berhasil disimpan untuk browser ini.', 'success');
  };

  const handleLoadDemo = () => {
    const demoConfig: UserJotConfig = { projectId: null, portalUrl: DEMO_USERJOT_URL };
    saveLocalUserJotConfig(demoConfig);
    setLocalConfig(demoConfig);
    setInputValue(DEMO_USERJOT_URL);
    setFormError('');
    setEditingConfig(false);
    setActiveSection('/');
    onNotify?.('Menampilkan pratinjau demo board publik UserJot.', 'info');
  };

  const handleClearLocal = () => {
    saveLocalUserJotConfig(null);
    setLocalConfig(null);
    setInputValue(defaultConfig.projectId || defaultConfig.portalUrl || '');
    setFormError('');
    setEditingConfig(!hasDefault);
    onNotify?.(
      hasDefault
        ? 'Pengaturan lokal dihapus; kembali memakai UserJot bawaan aplikasi.'
        : 'Pengaturan lokal UserJot dihapus.',
      'info'
    );
  };

  return (
    <section
      aria-label="Wall Masukan Publik (UserJot)"
      className="mx-auto max-w-[1440px] px-3 pt-4 pb-24 sm:px-4 lg:pb-8"
    >
      {/* Top 3-Zone Card Container */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm hc-card">
        {/* Header Zone */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5 hc-surface">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-[#f3d17c]">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
                Wall Masukan Publik
              </h1>
              <p className="text-xs leading-relaxed text-slate-600 hc-muted">
                Tulis saran atau kendala secara terbuka, lihat masukan pengguna lain, dan beri
                dukungan (upvote).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasConfig && !showSetupPanel && (
              <div
                role="tablist"
                aria-label="Bagian UserJot"
                className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1 hc-surface"
              >
                {SECTION_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeSection === tab.path;
                  return (
                    <button
                      key={tab.path}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveSection(tab.path)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded px-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                        active
                          ? 'bg-[var(--action-primary)] text-white hc-active'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activePortalUrl && !showSetupPanel && (
              <a
                href={activePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buka di Tab Baru</span>
              </a>
            )}

            {hasConfig && (
              <button
                type="button"
                onClick={() => {
                  setEditingConfig((prev) => !prev);
                  setFormError('');
                  setInputValue(activeConfig.projectId || activeConfig.portalUrl || '');
                }}
                aria-pressed={editingConfig}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors ${
                  editingConfig
                    ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                }`}
              >
                <Settings2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Atur UserJot</span>
              </button>
            )}
          </div>
        </div>

        {/* Body Zone */}
        <div className="bg-white hc-surface">
          {showSetupPanel ? (
            <div className="grid grid-cols-1 gap-5 overflow-x-hidden p-4 sm:p-6 lg:grid-cols-2">
              {/* Left: Connect Form */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5 hc-card">
                <h2 className="text-base font-bold text-slate-900">
                  {hasConfig
                    ? 'Ubah Koneksi Board UserJot'
                    : 'Hubungkan Board Publik UserJot Anda'}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 hc-muted">
                  Tempel <strong>URL Workspace UserJot</strong> (mis.{' '}
                  <code className="font-mono-num break-all">
                    https://sahabattanah.userjot.com
                  </code>
                  ) atau <strong>Project ID</strong> dari dashboard UserJot untuk langsung
                  menampilkan papan masukan di sini.
                </p>

                <form onSubmit={handleSaveConfig} className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="userjot-config-input"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700 hc-muted"
                    >
                      URL Workspace atau Project ID UserJot
                    </label>
                    <input
                      id="userjot-config-input"
                      type="text"
                      value={inputValue}
                      onChange={(e) => {
                        setInputValue(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="https://namaprojek.userjot.com atau Project ID"
                      className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                    {formError && (
                      <div
                        role="alert"
                        className="mt-2 flex items-start gap-1.5 rounded-md border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] px-3 py-2 text-xs font-medium text-[var(--state-critical)] hc-alert"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{formError}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Simpan &amp; Tampilkan Wall</span>
                    </button>

                    {!hasConfig && (
                      <button
                        type="button"
                        onClick={handleLoadDemo}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                      >
                        <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Lihat Contoh Wall</span>
                      </button>
                    )}

                    {hasConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConfig(false);
                          setFormError('');
                        }}
                        className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                      >
                        Batal
                      </button>
                    )}

                    {localConfig && (
                      <button
                        type="button"
                        onClick={handleClearLocal}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                      >
                        <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {envConfig.projectId || envConfig.portalUrl
                            ? 'Kembali ke Bawaan (.env)'
                            : 'Hapus Pengaturan'}
                        </span>
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Right: Setup Guide */}
              <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 hc-card">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 hc-muted">
                  Cara Pasang Permanen untuk Semua Pengguna
                </h2>
                <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-slate-700 hc-muted">
                  <li>
                    Buat workspace gratis di{' '}
                    <a
                      href="https://app.userjot.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--action-primary)] underline"
                    >
                      app.userjot.com
                    </a>{' '}
                    (paket Free sudah mendukung masukan &amp; pengguna tak terbatas).
                  </li>
                  <li>
                    Aktifkan <strong>Guest feedback</strong> di pengaturan board UserJot jika ingin
                    warga bisa menulis saran langsung tanpa wajib login.
                  </li>
                  <li>
                    Ambil <strong>Project ID</strong> di{' '}
                    <strong>Settings → MCP &amp; API → Secrets</strong> (atau salin link portal{' '}
                    <code className="font-mono-num break-all rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-900 hc-card">
                      https://namaprojek.userjot.com
                    </code>
                    ), lalu pasang di file <code className="font-mono-num">.env</code>:
                    <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 font-mono-num text-xs text-slate-900 break-all hc-card">
                      VITE_USERJOT_PROJECT_ID=PROJECT_ID_ANDA
                      <br />
                      VITE_USERJOT_URL=https://namaprojek.userjot.com
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="relative min-h-[620px] bg-white">
              {loading && (
                <div
                  role="status"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/95 p-6 text-center text-sm text-slate-600"
                >
                  <Loader2
                    className="h-6 w-6 animate-spin text-[var(--action-primary)]"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-slate-800">
                    Memuat Wall Masukan UserJot...
                  </span>
                  <span className="max-w-md text-xs text-slate-500">
                    Jika papan tidak muncul karena pembatasan jaringan kios, gunakan tombol
                    &ldquo;Buka di Tab Baru&rdquo; di atas.
                  </span>
                </div>
              )}

              {embedError && (
                <div
                  role="alert"
                  className="m-5 flex flex-col items-start gap-3 rounded-md border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] p-4 text-sm text-[var(--state-critical)] hc-alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{embedError}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingConfig(true)}
                      className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 hc-card"
                    >
                      Periksa Pengaturan UserJot
                    </button>
                    {activePortalUrl && (
                      <a
                        href={activePortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 text-xs font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka Portal di Tab Baru</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {useSdkEmbed ? (
                <div
                  ref={embedContainerRef}
                  data-userjot-embed="true"
                  className="h-[calc(100vh-230px)] min-h-[640px] w-full bg-white"
                />
              ) : (
                activePortalUrl && (
                  <iframe
                    key={activePortalUrl}
                    src={activePortalUrl}
                    title="Wall Masukan Publik Sahabat Tanah (UserJot)"
                    onLoad={() => setLoading(false)}
                    allow="fullscreen"
                    className="block h-[calc(100vh-230px)] min-h-[620px] w-full border-0 bg-white"
                  />
                )
              )}
            </div>
          )}
        </div>

        {/* Footer Zone */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 sm:px-5 hc-surface hc-muted">
          <span>
            {source === 'env'
              ? `Terhubung ke UserJot (.env${activeConfig.projectId ? ' · SDK Embed' : ' · Portal Embed'})`
              : source === 'local'
              ? `Terhubung ke UserJot (${
                  activeConfig.portalUrl === DEMO_USERJOT_URL
                    ? 'Contoh Demo UserJot'
                    : 'Pengaturan browser ini'
                })`
              : source === 'default'
              ? 'Terhubung ke UserJot (bawaan Sahabat Tanah · SDK Embed)'
              : 'Belum terhubung ke workspace UserJot'}
          </span>
          <span>Powered by UserJot · Semua masukan bersifat publik di board</span>
        </div>
      </div>
    </section>
  );
};
