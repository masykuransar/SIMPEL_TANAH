import React, { useCallback, useEffect, useState } from 'react';
import {
  QrCode,
  ShieldCheck,
  Copy,
  CheckCircle2,
  XCircle,
  Trash2,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  Mail,
  Loader2,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import { copyTextReliable } from '../logic/exporters';
import { ensureQrDataUrl } from '../logic/qrStamp';
import {
  fetchCloudDrafts,
  fetchMyCloudQrToken,
  getSupabaseClient,
  isSupabaseConfigured,
  isWindmillVerifyConfigured,
  registerCloudQrToken,
  revokeCloudQrToken,
  sendMagicLink,
  signOutCloud,
  upsertCloudDraft,
  verifyQrViaWindmill,
  type CloudDraftRow,
} from '../lib/supabaseClient';

const REG_KEY = 'simpel_validasi_tokens';

interface TokenEntry {
  code: string;
  serviceId: string;
  nama: string;
  created: string;
  synced?: boolean;
}

interface VerifyResult {
  valid: boolean;
  message: string;
}

function loadTokens(): TokenEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(REG_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTokens(list: TokenEntry[]) {
  try {
    localStorage.setItem(REG_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore
  }
}

function makeCode(state: AppState): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `ST-${hex}`;
  }
  const base = `${state.activeServiceId}|${state.form.nama}|${state.sketch.points.length}|${Date.now()}`;
  let h = 2166136261;
  for (let i = 0; i < base.length; i++) {
    h ^= base.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `ST-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

interface ValidasiTabProps {
  state: AppState;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
  onLoadCloudState?: (rawPayload: unknown) => void;
}

export const ValidasiTab: React.FC<ValidasiTabProps> = ({
  state,
  onNotify,
  onLoadCloudState,
}) => {
  const [tokens, setTokens] = useState<TokenEntry[]>(() => loadTokens());
  const [input, setInput] = useState('');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Opsional: Supabase Cloud Auth & Draft Sync (Fase 1)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudDrafts, setCloudDrafts] = useState<CloudDraftRow[]>([]);

  const refreshDrafts = useCallback(async () => {
    const { data, error } = await fetchCloudDrafts();
    if (!error) setCloudDrafts(data);
  }, []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => {
      if (!active) return;
      setCloudUser(data.user ?? null);
      if (data.user) void refreshDrafts();
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setCloudUser(nextUser);
      if (nextUser) void refreshDrafts();
      else setCloudDrafts([]);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshDrafts]);

  const handleSendMagicLink = async () => {
    setCloudBusy(true);
    try {
      const { error } = await sendMagicLink(emailInput);
      if (error) {
        onNotify(`Gagal mengirim tautan masuk: ${error}`, 'danger');
      } else {
        onNotify('Tautan masuk dikirim ke email Anda. Periksa kotak masuk.', 'success');
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOut = async () => {
    setCloudBusy(true);
    try {
      await signOutCloud();
      onNotify('Berhasil keluar dari akun Cloud.', 'info');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveDraftCloud = async () => {
    setCloudBusy(true);
    try {
      const { data, error } = await upsertCloudDraft(state);
      if (error || !data) {
        onNotify(`Gagal menyimpan draf ke Cloud: ${error || 'tidak diketahui'}`, 'danger');
        return;
      }
      await refreshDrafts();
      onNotify(
        `Draf tersimpan ke Cloud${data.pertanahan_layanan_kode ? ` (terpetakan ke ${data.pertanahan_layanan_kode})` : ''}.`,
        'success'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const generate = async () => {
    const code = makeCode(state);
    const entry: TokenEntry = {
      code,
      serviceId: state.activeServiceId,
      nama: state.form.nama || '-',
      created: new Date().toISOString(),
      synced: false,
    };

    let syncNote = '';
    if (cloudUser) {
      const { error } = await registerCloudQrToken({
        code,
        serviceId: state.activeServiceId,
        holderName: state.form.nama || 'Pemohon',
        fingerprintParts: [
          state.form.noHak || '',
          state.form.luas || '',
          String(state.sketch.points.length),
          entry.created,
        ],
      });
      if (!error) {
        entry.synced = true;
        syncNote = ' (tersinkron ke Cloud)';
      } else {
        syncNote = ' (lokal saja — sinkron Cloud gagal)';
      }
    }

    const next = [entry, ...tokens];
    setTokens(next);
    saveTokens(next);
    setResult({ valid: true, message: `Kode baru dibuat: ${code}${syncNote}` });
    onNotify(`Kode verifikasi dibuat: ${code}${syncNote}`, 'success');
  };

  const verify = async () => {
    const code = input.trim().toUpperCase();
    if (!code) {
      setResult({
        valid: false,
        message: 'Masukkan kode verifikasi terlebih dahulu (contoh: ST-XXXXXXXX).',
      });
      return;
    }

    const localFound = tokens.find((t) => t.code === code);
    if (localFound) {
      setResult({
        valid: true,
        message: `VALID (Lokal${localFound.synced ? ' + Cloud' : ''}): ${localFound.code} — ${localFound.nama} (${localFound.serviceId.toUpperCase()}) dibuat ${new Date(localFound.created).toLocaleString('id-ID')}`,
      });
      return;
    }

    setVerifying(true);
    try {
      if (cloudUser) {
        const ownCloud = await fetchMyCloudQrToken(code);
        if (ownCloud) {
          const isRevoked = ownCloud.status === 'revoked' || Boolean(ownCloud.revoked_at);
          setResult({
            valid: !isRevoked,
            message: isRevoked
              ? `DICABUT (Cloud): ${ownCloud.code} (${ownCloud.service_id.toUpperCase()}) telah dicabut.`
              : `VALID (Cloud): ${ownCloud.code} — ${ownCloud.masked_holder} (${ownCloud.service_id.toUpperCase()}) diterbitkan ${new Date(ownCloud.issued_at).toLocaleString('id-ID')}`,
          });
          return;
        }
      }

      if (isWindmillVerifyConfigured) {
        const remote = await verifyQrViaWindmill(code);
        if (remote) {
          setResult({
            valid: Boolean(remote.valid),
            message: remote.message,
          });
          return;
        }
      }

      setResult({
        valid: false,
        message:
          isSupabaseConfigured || isWindmillVerifyConfigured
            ? 'TIDAK VALID: kode tidak ditemukan di perangkat ini maupun registri server.'
            : 'TIDAK VALID: kode tidak ditemukan pada riwayat perangkat ini.',
      });
    } catch {
      setResult({
        valid: false,
        message: 'Gagal memeriksa server verifikasi. Coba lagi atau periksa koneksi internet.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const removeToken = (entry: TokenEntry) => {
    const next = tokens.filter((t) => t.code !== entry.code);
    setTokens(next);
    saveTokens(next);
    if (entry.synced && cloudUser) {
      void revokeCloudQrToken(entry.code).then(({ error }) => {
        if (error) {
          onNotify(`Dihapus lokal, namun gagal mencabut di Cloud: ${error}`, 'warning');
        }
      });
    }
    onNotify(`Kode ${entry.code} dihapus dari riwayat.`, 'info');
  };

  const clearAllTokens = () => {
    setTokens([]);
    saveTokens([]);
    setResult(null);
    onNotify('Seluruh riwayat kode verifikasi lokal dihapus.', 'info');
  };

  useEffect(() => {
    const last = tokens[0]?.code;
    if (!last) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    void ensureQrDataUrl(last)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [tokens]);

  return (
    <div className="workspace-scroll h-[calc(100dvh-112px)] overflow-y-auto bg-[#f4f5f7] px-4 py-5 pb-24 sm:px-6 lg:pb-10 hc-surface">
      <div className="mx-auto max-w-3xl space-y-4 text-sm">
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 hc-card">
          <h1 className="text-lg font-bold text-slate-900">Validasi Dokumen &amp; Sinkronisasi Cloud</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
            Buat kode verifikasi &amp; stempel QR untuk dokumen yang dihasilkan. Secara default tersimpan lokal di perangkat ini tanpa mengirim NIK ke server. Saat masuk akun Cloud, hanya nama tersensor &amp; hash SHA-256 yang dicatat untuk validasi lintas perangkat.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void generate()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3.5 text-sm font-semibold text-white hover:opacity-95 hc-active"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              Buat Kode Verifikasi
            </button>
          </div>
        </div>

        {/* Cloud Sync Panel (Opsional — Supabase + Windmill Cloud) */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <Cloud className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Sinkronisasi Cloud (Supabase + Windmill)</span>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                cloudUser
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : isSupabaseConfigured
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {cloudUser ? 'Terhubung' : isSupabaseConfigured ? 'Belum masuk' : 'Mode lokal'}
            </span>
          </div>

          {!isSupabaseConfigured ? (
            <p className="mt-2 text-xs leading-relaxed text-slate-600 hc-muted">
              Mode offline aktif — seluruh fitur tetap berjalan penuh di browser. Untuk mengaktifkan sinkronisasi draf &amp; QR lintas perangkat, isi{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">VITE_SUPABASE_URL</code> dan{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">VITE_SUPABASE_PUBLISHABLE_KEY</code> (hanya publishable key) pada file environment.
            </p>
          ) : !cloudUser ? (
            <div className="mt-3 space-y-2">
              <label htmlFor="cloud-login-email" className="block text-xs text-slate-600 hc-muted">
                Masuk tanpa password (Magic Link email) untuk menyinkronkan draf &amp; kode QR antar perangkat:
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="cloud-login-email"
                  type="email"
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSendMagicLink();
                  }}
                  placeholder="nama@email.com"
                  className="h-10 min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 text-xs text-slate-900"
                />
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void handleSendMagicLink()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {cloudBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Kirim Tautan Masuk
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="truncate">
                  Akun: <strong className="text-slate-900">{cloudUser.email}</strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void handleSaveDraftCloud()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan Draf ke Cloud
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void handleSignOut()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Keluar
                  </button>
                </div>
              </div>

              {cloudDrafts.length > 0 && onLoadCloudState && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                    Draf Cloud tersimpan ({cloudDrafts.length})
                  </div>
                  <ul className="divide-y divide-slate-200 text-xs">
                    {cloudDrafts.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">{d.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {d.service_id.toUpperCase()}
                            {d.pertanahan_layanan_kode ? ` → ${d.pertanahan_layanan_kode}` : ''} ·{' '}
                            {new Date(d.updated_at).toLocaleString('id-ID')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onLoadCloudState(d.payload);
                            onNotify(`Draf "${d.title}" dimuat dari Cloud.`, 'success');
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          <CloudDownload className="h-3 w-3" aria-hidden="true" />
                          Muat
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {tokens[0] && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-600 hc-muted">Kode terakhir</div>
                <div className="font-mono text-lg font-bold text-slate-900">{tokens[0].code}</div>
                <div className="text-xs text-slate-600 hc-muted">
                  {tokens[0].nama} · Layanan {tokens[0].serviceId.toUpperCase()}
                  {tokens[0].synced ? ' · Cloud' : ' · Lokal'}
                </div>
                <div className="text-[11px] text-slate-500 hc-muted">
                  {new Date(tokens[0].created).toLocaleString('id-ID')}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void copyTextReliable(tokens[0].code);
                    onNotify('Kode disalin.', 'success');
                  }}
                  className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 hc-card"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Salin Kode
                </button>
              </div>
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={`QR kode verifikasi ${tokens[0].code}`}
                  className="h-36 w-36 rounded-md border border-slate-200 bg-white p-1"
                />
              )}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <label htmlFor="validasi-code-input" className="mb-1.5 block text-xs font-semibold text-slate-700 hc-muted">
            Cek keaslian kode
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="validasi-code-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void verify();
              }}
              placeholder="ST-XXXXXXXXXXXX"
              className="h-10 min-w-[180px] flex-1 rounded-md border border-slate-300 px-3 font-mono text-xs uppercase text-slate-900"
            />
            <button
              type="button"
              disabled={verifying}
              onClick={() => void verify()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-60 hc-active"
            >
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              Verifikasi
            </button>
          </div>
          {result && (
            <div
              role="status"
              className={`mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-xs font-medium hc-card ${
                result.valid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {result.valid ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              )}
              <span>{result.message}</span>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-700 hc-muted">
              Riwayat kode ({tokens.length})
            </div>
            {tokens.length > 0 && (
              <button
                type="button"
                onClick={clearAllTokens}
                className="inline-flex min-h-[30px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2 text-[11px] font-semibold text-red-800 hover:bg-red-100 hc-card"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" /> Hapus Semua
              </button>
            )}
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {tokens.slice(0, 15).map((t) => (
              <li key={t.code} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-slate-900">{t.code}</div>
                  <div className="truncate text-[11px] text-slate-500 hc-muted">
                    {t.nama} · {t.serviceId.toUpperCase()}
                    {t.synced ? ' · Cloud' : ' · Lokal'} ·{' '}
                    {new Date(t.created).toLocaleDateString('id-ID')}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setInput(t.code);
                      void copyTextReliable(t.code);
                      onNotify(`Kode ${t.code} disalin.`, 'success');
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 hc-card"
                    title="Salin kode"
                    aria-label={`Salin kode ${t.code}`}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeToken(t)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-red-600 hover:bg-red-50 hc-card"
                    title="Hapus kode"
                    aria-label={`Hapus kode ${t.code}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
            {tokens.length === 0 && (
              <li className="py-2 text-slate-500 hc-muted">Belum ada kode verifikasi tersimpan.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ValidasiTab;