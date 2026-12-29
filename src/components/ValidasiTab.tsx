import React, { useEffect, useState } from 'react';
import { QrCode, ShieldCheck, Copy, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import type { AppState } from '../types';
import { copyTextReliable } from '../logic/exporters';
import { ensureQrDataUrl } from '../logic/qrStamp';

const REG_KEY = 'simpel_validasi_tokens';

interface TokenEntry {
  code: string;
  serviceId: string;
  nama: string;
  created: string;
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
  const base = `${state.activeServiceId}|${state.form.nama}|${state.form.nik}|${state.sketch.points.length}|${Date.now()}`;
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
}

export const ValidasiTab: React.FC<ValidasiTabProps> = ({ state, onNotify }) => {
  const [tokens, setTokens] = useState<TokenEntry[]>(() => loadTokens());
  const [input, setInput] = useState('');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const generate = () => {
    const code = makeCode(state);
    const entry: TokenEntry = {
      code,
      serviceId: state.activeServiceId,
      nama: state.form.nama || '-',
      created: new Date().toISOString(),
    };
    const next = [entry, ...tokens];
    setTokens(next);
    saveTokens(next);
    setResult({ valid: true, message: `Kode baru dibuat: ${code}` });
    onNotify(`Kode verifikasi dibuat: ${code}`, 'success');
  };

  const verify = () => {
    const code = input.trim().toUpperCase();
    if (!code) {
      setResult({ valid: false, message: 'Masukkan kode verifikasi terlebih dahulu (contoh: ST-XXXXXXXX).' });
      return;
    }
    const found = tokens.find((t) => t.code === code);
    if (found) {
      setResult({
        valid: true,
        message: `VALID: ${found.code} — ${found.nama} (${found.serviceId}) dibuat ${new Date(found.created).toLocaleString('id-ID')}`,
      });
    } else {
      setResult({
        valid: false,
        message: 'TIDAK VALID: kode tidak ditemukan pada riwayat perangkat ini.',
      });
    }
  };

  const removeToken = (code: string) => {
    const next = tokens.filter((t) => t.code !== code);
    setTokens(next);
    saveTokens(next);
    onNotify(`Kode ${code} dihapus dari riwayat.`, 'info');
  };

  const clearAllTokens = () => {
    setTokens([]);
    saveTokens([]);
    setResult(null);
    onNotify('Seluruh riwayat kode verifikasi dihapus.', 'info');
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
          <h1 className="text-lg font-bold text-slate-900">Validasi Dokumen (QR Lokal)</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 hc-muted">
            Buat kode verifikasi &amp; stempel QR untuk dokumen yang dihasilkan. Data kode disimpan secara lokal di perangkat ini (tanpa mengirim NIK/identitas ke server).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={generate}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3.5 text-sm font-semibold text-white hover:opacity-95 hc-active"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              Buat Kode Verifikasi
            </button>
          </div>
        </div>

        {tokens[0] && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 hc-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-600 hc-muted">Kode terakhir</div>
                <div className="font-mono text-lg font-bold text-slate-900">{tokens[0].code}</div>
                <div className="text-xs text-slate-600 hc-muted">
                  {tokens[0].nama} · Layanan {tokens[0].serviceId.toUpperCase()}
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
                if (e.key === 'Enter') verify();
              }}
              placeholder="ST-XXXXXXXX"
              className="h-10 min-w-[180px] flex-1 rounded-md border border-slate-300 px-3 font-mono text-xs uppercase text-slate-900"
            />
            <button
              type="button"
              onClick={verify}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 hc-active"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Verifikasi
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
                    {t.nama} · {t.serviceId.toUpperCase()} · {new Date(t.created).toLocaleDateString('id-ID')}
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
                    onClick={() => removeToken(t.code)}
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