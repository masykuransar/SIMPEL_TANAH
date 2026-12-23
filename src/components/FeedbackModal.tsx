import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react';
import {
  buildJotformEmbedUrl,
  buildJotformExternalUrl,
  DEFAULT_JOTFORM_URL,
  getEnvJotformUrl,
  isAllowedJotformOrigin,
  loadLocalJotformUrl,
  normalizeJotformUrl,
  saveLocalJotformUrl,
} from '../logic/jotform';

interface FeedbackModalProps {
  open: boolean;
  serviceId: string;
  serviceName: string;
  stepLabel: string;
  onClose: () => void;
  onNotify?: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const DEFAULT_IFRAME_HEIGHT = 540;
const MIN_IFRAME_HEIGHT = 420;
const MAX_IFRAME_HEIGHT = 1800;

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  serviceId,
  serviceName,
  stepLabel,
  onClose,
  onNotify,
}) => {
  const envUrl = useMemo(() => getEnvJotformUrl(), []);
  const fallbackUrl = envUrl || DEFAULT_JOTFORM_URL;
  const [localUrl, setLocalUrl] = useState<string | null>(() => loadLocalJotformUrl());
  const activeUrl = localUrl || fallbackUrl;
  const source: 'local' | 'env' | 'default' = localUrl
    ? 'local'
    : envUrl
    ? 'env'
    : 'default';

  const [editingConfig, setEditingConfig] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeHeight, setIframeHeight] = useState(DEFAULT_IFRAME_HEIGHT);

  const context = useMemo(
    () => ({ serviceId, serviceName, stepLabel }),
    [serviceId, serviceName, stepLabel]
  );

  const embedUrl = useMemo(
    () => (activeUrl ? buildJotformEmbedUrl(activeUrl, context) : null),
    [activeUrl, context]
  );

  const externalUrl = useMemo(
    () => (activeUrl ? buildJotformExternalUrl(activeUrl, context) : null),
    [activeUrl, context]
  );

  // Reset transient state each time modal opens
  useEffect(() => {
    if (!open) return;
    setEditingConfig(false);
    setErrorMsg('');
    setInputValue(localUrl || fallbackUrl);
    setIframeLoaded(false);
    setIframeHeight(DEFAULT_IFRAME_HEIGHT);
  }, [open, localUrl, fallbackUrl]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Listen for Jotform iframe auto-resize messages (e.g. "setHeight:680")
  useEffect(() => {
    if (!open || !embedUrl || editingConfig) return;
    const handleMessage = (event: MessageEvent) => {
      if (!isAllowedJotformOrigin(event.origin)) return;
      if (typeof event.data !== 'string') return;
      const [action, rawVal] = event.data.split(':');
      if (action === 'setHeight') {
        const parsed = Number.parseInt(rawVal, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          const clamped = Math.min(MAX_IFRAME_HEIGHT, Math.max(MIN_IFRAME_HEIGHT, parsed + 16));
          setIframeHeight(clamped);
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [open, embedUrl, editingConfig]);

  if (!open) return null;

  const showConfigPanel = !activeUrl || editingConfig;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeJotformUrl(inputValue);
    if (!normalized) {
      setErrorMsg(
        'Masukkan Form ID Jotform (angka) atau tautan resmi https://form.jotform.com/...'
      );
      return;
    }
    saveLocalJotformUrl(normalized);
    setLocalUrl(normalized);
    setErrorMsg('');
    setEditingConfig(false);
    setIframeLoaded(false);
    setIframeHeight(DEFAULT_IFRAME_HEIGHT);
    onNotify?.('Tautan Jotform berhasil disimpan untuk browser ini.', 'success');
  };

  const handleClearLocalOverride = () => {
    saveLocalJotformUrl(null);
    setLocalUrl(null);
    setInputValue(fallbackUrl);
    setErrorMsg('');
    setEditingConfig(false);
    setIframeLoaded(false);
    setIframeHeight(DEFAULT_IFRAME_HEIGHT);
    onNotify?.('Kembali memakai tautan Jotform bawaan aplikasi.', 'info');
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Masukan & Feedback Pengguna"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl hc-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Zone */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 hc-surface">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--action-primary)] text-[#f3d17c]">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-snug text-slate-900">
                Masukan &amp; Saran (Jotform)
              </h2>
              <p className="truncate text-xs text-slate-600 hc-muted">
                Konteks aktif:{' '}
                <strong className="font-mono-num uppercase text-slate-800">{serviceId}</strong> ·{' '}
                {stepLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeUrl && (
              <button
                type="button"
                onClick={() => {
                  setEditingConfig((prev) => !prev);
                  setErrorMsg('');
                  setInputValue(localUrl || fallbackUrl);
                }}
                aria-pressed={editingConfig}
                title="Atur tautan atau Form ID Jotform"
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                  editingConfig
                    ? 'border-[var(--action-primary)] bg-[var(--action-primary)] text-white hc-active'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hc-card'
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Atur Form</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela feedback"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body Zone */}
        <div className="workspace-scroll flex-1 overflow-y-auto bg-white hc-surface">
          {showConfigPanel ? (
            <div className="space-y-4 overflow-x-hidden p-5 text-sm">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 hc-card">
                <div className="text-sm font-bold text-slate-900">
                  {activeUrl
                    ? 'Ubah Tautan Formulir Jotform'
                    : 'Hubungkan Formulir Jotform Anda'}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
                  Tempel tautan <strong>Publish</strong> atau <strong>Form ID</strong> dari akun
                  Jotform Anda untuk langsung menampilkan formulir feedback di sini.
                </p>

                <form onSubmit={handleSaveConfig} className="mt-3.5 space-y-3">
                  <div>
                    <label
                      htmlFor="jotform-url-input"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700 hc-muted"
                    >
                      URL atau Form ID Jotform
                    </label>
                    <input
                      id="jotform-url-input"
                      type="text"
                      value={inputValue}
                      onChange={(e) => {
                        setInputValue(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="https://form.jotform.com/241234567890123 atau 241234567890123"
                      className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                    {errorMsg && (
                      <div
                        role="alert"
                        className="mt-2 flex items-start gap-1.5 rounded border border-[var(--state-critical-border)] bg-[var(--state-critical-bg)] px-3 py-2 text-xs font-medium text-[var(--state-critical)] hc-alert"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{errorMsg}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Simpan &amp; Tampilkan Form</span>
                    </button>

                    {activeUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConfig(false);
                          setErrorMsg('');
                        }}
                        className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                      >
                        Batal
                      </button>
                    )}

                    {localUrl && (
                      <button
                        type="button"
                        onClick={handleClearLocalOverride}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 hc-card"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>{envUrl ? 'Kembali ke Bawaan (.env)' : 'Hapus Tautan'}</span>
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="rounded-md border border-slate-200 bg-white p-4 hc-card">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-700 hc-muted">
                  Panduan Pasang Permanen (untuk Semua Pengguna)
                </div>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 hc-muted">
                  <li>
                    Buat formulir di{' '}
                    <a
                      href="https://www.jotform.com/myforms/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--action-primary)] underline"
                    >
                      Jotform My Forms
                    </a>
                    , lalu buka tab <strong>Publish</strong> dan salin link form-nya.
                  </li>
                  <li>
                    Tambahkan variabel{' '}
                    <code className="font-mono-num break-all rounded bg-slate-100 px-1.5 py-0.5 text-slate-900 hc-card">
                      VITE_JOTFORM_URL=https://form.jotform.com/FORM_ID
                    </code>{' '}
                    di file <code className="font-mono-num">.env</code> (lihat contoh di{' '}
                    <code className="font-mono-num">.env.example</code>) lalu build ulang aplikasi.
                  </li>
                  <li>
                    Opsional: buat field dengan Unique Name{' '}
                    <code className="font-mono-num rounded bg-slate-100 px-1 py-0.5 text-slate-900 hc-card">
                      layanan
                    </code>{' '}
                    dan{' '}
                    <code className="font-mono-num rounded bg-slate-100 px-1 py-0.5 text-slate-900 hc-card">
                      langkah
                    </code>{' '}
                    di Jotform agar konteks layar otomatis terisi (tanpa mengirim NIK/data pribadi).
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="relative min-h-[420px] bg-white">
              {!iframeLoaded && (
                <div
                  role="status"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/95 p-6 text-center text-sm text-slate-600"
                >
                  <Loader2
                    className="h-6 w-6 animate-spin text-[var(--action-primary)]"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-slate-800">
                    Memuat formulir Jotform...
                  </span>
                  <span className="max-w-sm text-xs text-slate-500">
                    Jika formulir tidak muncul karena pembatasan jaringan kios, gunakan tombol
                    &ldquo;Buka di Tab Baru&rdquo; di bawah.
                  </span>
                </div>
              )}
              {embedUrl && (
                <iframe
                  key={embedUrl}
                  src={embedUrl}
                  title="Formulir Feedback Sahabat Tanah (Jotform)"
                  onLoad={() => setIframeLoaded(true)}
                  allow="fullscreen"
                  style={{ height: `${iframeHeight}px` }}
                  className="block w-full border-0 bg-white"
                />
              )}
            </div>
          )}
        </div>

        {/* Footer Zone */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 hc-surface">
          <span className="text-xs text-slate-600 hc-muted">
            {source === 'env'
              ? 'Terhubung ke Jotform (VITE_JOTFORM_URL)'
              : source === 'local'
              ? 'Terhubung ke Jotform (pengaturan browser ini)'
              : 'Terhubung ke Jotform (bawaan Sahabat Tanah)'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {externalUrl && !showConfigPanel && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 hc-card"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buka di Tab Baru</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-md bg-[var(--action-primary)] px-5 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)] hc-active"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
