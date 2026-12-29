export type QrCorner = 'tl' | 'tr' | 'bl' | 'br';

const ENABLED_KEY = 'simpel_qr_stamp_enabled';
const CORNER_KEY = 'simpel_qr_stamp_corner';
const TOKENS_KEY = 'simpel_validasi_tokens';
const DATAURL_KEY = 'simpel_qr_stamp_dataurl';
const DATAURL_CODE_KEY = 'simpel_qr_stamp_dataurl_code';

export function loadQrStampEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveQrStampEnabled(value: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, value ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadQrStampCorner(): QrCorner {
  try {
    const v = localStorage.getItem(CORNER_KEY);
    if (v === 'tl' || v === 'tr' || v === 'bl' || v === 'br') return v;
  } catch {
    // ignore
  }
  return 'br';
}

export function saveQrStampCorner(corner: QrCorner): void {
  try {
    localStorage.setItem(CORNER_KEY, corner);
  } catch {
    // ignore
  }
}

export function getLatestQrCode(): string {
  try {
    const list = JSON.parse(localStorage.getItem(TOKENS_KEY) || '[]');
    return Array.isArray(list) && list[0]?.code ? String(list[0].code) : '';
  } catch {
    return '';
  }
}

export async function generateQrDataUrl(code: string): Promise<string> {
  if (!code) return '';
  try {
    const mod = await import('qrcode');
    return await mod.default.toDataURL(code, { width: 192, margin: 1 });
  } catch {
    return '';
  }
}

export function getCachedQrDataUrl(): string {
  try {
    return localStorage.getItem(DATAURL_KEY) || '';
  } catch {
    return '';
  }
}

export async function ensureQrDataUrl(code?: string): Promise<string> {
  const c = code || getLatestQrCode();
  if (!c) return '';
  try {
    const cachedCode = localStorage.getItem(DATAURL_CODE_KEY);
    const cachedUrl = localStorage.getItem(DATAURL_KEY);
    if (cachedCode === c && cachedUrl) return cachedUrl;
  } catch {
    // ignore
  }
  const url = await generateQrDataUrl(c);
  if (url) {
    try {
      localStorage.setItem(DATAURL_KEY, url);
      localStorage.setItem(DATAURL_CODE_KEY, c);
    } catch {
      // ignore
    }
  }
  return url;
}