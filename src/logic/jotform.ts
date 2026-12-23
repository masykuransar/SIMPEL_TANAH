export const JOTFORM_STORAGE_KEY = 'simpel_jotform_url';
export const DEFAULT_JOTFORM_URL = 'https://form.jotform.com/263563967232061';

const ALLOWED_JOTFORM_ROOT_DOMAINS = [
  'jotform.com',
  'jotform.me',
  'jotform.co',
  'jotformeu.com',
  'jotform.us',
  'jotformpro.com',
  'jotformz.com',
  'jotform.ca',
] as const;

export function isAllowedJotformHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return ALLOWED_JOTFORM_ROOT_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

export function isAllowedJotformOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:' && isAllowedJotformHost(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Accepts either a numeric Jotform Form ID (e.g. "241234567890123")
 * or an official https://*.jotform.* URL. Returns a normalized https URL or null if invalid.
 */
export function normalizeJotformUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{8,25}$/.test(trimmed)) {
    return `https://form.jotform.com/${trimmed}`;
  }

  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedJotformHost(parsed.hostname)) return null;
    if (!parsed.pathname || parsed.pathname === '/') return null;
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getEnvJotformUrl(): string | null {
  const raw = import.meta.env.VITE_JOTFORM_URL ?? '';
  return normalizeJotformUrl(raw);
}

export function getDefaultJotformUrl(): string {
  return getEnvJotformUrl() || DEFAULT_JOTFORM_URL;
}

export function loadLocalJotformUrl(): string | null {
  try {
    const saved = localStorage.getItem(JOTFORM_STORAGE_KEY);
    return saved ? normalizeJotformUrl(saved) : null;
  } catch {
    return null;
  }
}

export function saveLocalJotformUrl(url: string | null): void {
  try {
    if (!url) {
      localStorage.removeItem(JOTFORM_STORAGE_KEY);
    } else {
      localStorage.setItem(JOTFORM_STORAGE_KEY, url);
    }
  } catch {
    // Ignore storage errors (private browsing / restricted kiosk)
  }
}

export interface JotformContextParams {
  serviceId: string;
  serviceName: string;
  stepLabel: string;
}

/**
 * Builds the Jotform embed URL with non-PII app context query parameters.
 * If the Jotform form has fields with unique names `layanan` or `langkah`,
 * Jotform automatically prefills them; otherwise it safely ignores them.
 */
export function buildJotformEmbedUrl(
  baseUrl: string,
  context: JotformContextParams
): string {
  try {
    const url = new URL(baseUrl);
    if (!url.searchParams.has('isIframeEmbed')) {
      url.searchParams.set('isIframeEmbed', '1');
    }
    if (!url.searchParams.has('layanan') && context.serviceId) {
      url.searchParams.set(
        'layanan',
        `[${context.serviceId.toUpperCase()}] ${context.serviceName}`
      );
    }
    if (!url.searchParams.has('langkah') && context.stepLabel) {
      url.searchParams.set('langkah', context.stepLabel);
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

/**
 * Builds a clean external URL (without isIframeEmbed=1) for opening Jotform in a new tab.
 */
export function buildJotformExternalUrl(
  baseUrl: string,
  context: JotformContextParams
): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.delete('isIframeEmbed');
    if (!url.searchParams.has('layanan') && context.serviceId) {
      url.searchParams.set(
        'layanan',
        `[${context.serviceId.toUpperCase()}] ${context.serviceName}`
      );
    }
    if (!url.searchParams.has('langkah') && context.stepLabel) {
      url.searchParams.set('langkah', context.stepLabel);
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}
