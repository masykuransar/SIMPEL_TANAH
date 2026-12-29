import React, { useEffect, useState } from 'react';
import { QrCode, ShieldCheck, Copy, CheckCircle2 } from 'lucide-react';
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

function loadTokens(): TokenEntry[] {
  try {
    return JSON.parse(localStorage.getItem(REG_KEY) || '[]');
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
  // simple hash
  let h = 0;
  for (let i = 0; i < base.length; i++) {
    h = (h * 31 + base.charCodeAt(i)) >>> 0;
  }
  return `ST-${h.toString(16).toUpperCase().padStart(8, '0')}`;
}

interface ValidasiTabProps {
  state: AppState;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const ValidasiTab: React.FC<ValidasiTabProps> = ({ state, onNotify }) => {
  const [tokens, setTokens] = useState<TokenEntry[]>(() => loadTokens());
  const [input, setInput] = useState('');
  const [result, setResult] = useState<string | null>(null);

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
    void ensureQrDataUrl(code);
    onNotify(`Kode verifikasi dibuat: ${code}`, 'success');
  };

  const verify = () => {
    const code = input.trim().toUpperCase();
    const found = tokens.find((t) => t.code === code);
    if (found) {
      setResult(`VALID: ${found.code} — ${found.nama} (${found.serviceId}) dibuat ${new Date(found.created).toLocaleString('id-ID')}`);
    } else {
      setResult('TIDAK VALID: kode tidak ditemukan di perangkat ini.');
    }
  };

  const [qrDataUrl, setQrDataUrl] = useState('');
  useEffect(() => {
    const last = tokens[0]?.code;
    if (!last) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    void import('qrcode')
      .then((mod) => mod.default.toDataURL(last, { width: 160, margin: 1 }))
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
    <div className="p-4 space-y-4 text-sm">
      <h1 className="text-lg font-bold text-slate-900">Validasi Dokumen (QR)</h1>
      <p className="text-xs text-slate-600">
        Buat kode verifikasi untuk dokumen yang dihasilkan, lalu cek keasliannya di sini.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={generate}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--action-primary)] px-3 text-sm font-semibold text-white"
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          Buat Kode Verifikasi
        </button>
      </div>

      {tokens[0] && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
          <div className="text-xs font-semibold text-slate-600">Kode terakhir</div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900">{tokens[0].code}</div>
          {qrDataUrl && (
            <img src={qrDataUrl} alt="QR kode verifikasi" className="mt-2 h-40 w-40" />
          )}
          <button
            type="button"
            onClick={() => {
              copyTextReliable(tokens[0].code);
              onNotify('Kode disalin.', 'success');
            }}
            className="mt-2 inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-300 px-2 text-xs"
          >
            <Copy className="h-3 w-3" /> Salin
          </button>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="text-xs font-semibold text-slate-600 mb-1">Cek kode</div>
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ST-XXXXXXXX"
            className="h-9 flex-1 rounded border border-slate-300 px-2 text-xs"
          />
          <button
            type="button"
            onClick={verify}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-slate-800 px-3 text-xs font-semibold text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Verifikasi
          </button>
        </div>
        {result && (
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            {result}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3 hc-card">
        <div className="text-xs font-semibold text-slate-600 mb-1">Riwayat kode</div>
        <ul className="space-y-1 text-xs">
          {tokens.slice(0, 10).map((t) => (
            <li key={t.code} className="flex justify-between gap-2">
              <span className="font-mono">{t.code}</span>
              <span className="text-slate-500">{t.nama}</span>
            </li>
          ))}
          {tokens.length === 0 && <li className="text-slate-500">Belum ada kode.</li>}
        </ul>
      </div>
    </div>
  );
};

export default ValidasiTab;