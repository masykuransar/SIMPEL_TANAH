export const USERJOT_SDK_URL = 'https://cdn.userjot.com/sdk/v3/uj.js';
export const DEFAULT_USERJOT_PROJECT_ID = 'cmy0gbd4x0kcs0kp7f5d0p8yf';
export const DEFAULT_USERJOT_PORTAL_URL = 'https://masykur.userjot.com';

export type UserJotSectionPath = '/' | '/roadmap' | '/updates';

export interface UserJotConfig {
  projectId: string | null;
  portalUrl: string | null;
}

export interface UserJotEmbedController {
  navigate: (path: string) => void;
  destroy: () => void;
}

export interface UserJotSdk {
  init: (
    projectId: string,
    options?: {
      widget?: boolean | Record<string, unknown>;
      locale?: string;
      pageContext?: 'origin' | 'path' | 'none';
      onReady?: () => void;
      onError?: (err: { code?: string; message?: string }) => void;
    }
  ) => Promise<{ status?: string } | undefined>;
  ready: () => Promise<{ status?: string } | undefined>;
  createEmbed: (options: {
    container: HTMLElement | string;
    path?: string;
    basePath?: string;
    theme?: 'auto' | 'light' | 'dark';
    onReady?: () => void;
    onError?: (err: { code?: string; message?: string }) => void;
  }) => UserJotEmbedController;
  open?: (target?: {
    to?: 'home' | 'feedback' | 'roadmap' | 'updates' | 'messages' | 'notifications' | 'help';
    compose?: boolean | { text?: string };
    submissionId?: string;
    updateId?: string;
  }) => Promise<void> | void;
  setTheme?: (theme: 'auto' | 'light' | 'dark') => void;
  setLocale?: (locale: string) => Promise<void> | void;
  destroy?: (options?: { clearConversationData?: boolean }) => void;
}

declare global {
  interface Window {
    uj?: UserJotSdk;
  }
}

export function normalizeUserJotProjectId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // UserJot project IDs are opaque alphanumeric/CUID/prefixed IDs without spaces or slashes
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function isAllowedUserJotHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return host === 'userjot.com' || host.endsWith('.userjot.com');
}

/**
 * Normalizes a UserJot workspace URL (e.g. "https://sahabattanah.userjot.com" or "sahabattanah.userjot.com")
 * to its clean origin URL without trailing slash.
 */
export function normalizeUserJotPortalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedUserJotHost(parsed.hostname)) return null;
    // Reject bare marketing root domain without workspace subdomain
    if (parsed.hostname.toLowerCase() === 'userjot.com' || parsed.hostname.toLowerCase() === 'www.userjot.com') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getEnvUserJotConfig(): UserJotConfig {
  return {
    projectId: normalizeUserJotProjectId(import.meta.env.VITE_USERJOT_PROJECT_ID ?? ''),
    portalUrl: normalizeUserJotPortalUrl(import.meta.env.VITE_USERJOT_URL ?? ''),
  };
}

export function buildUserJotSectionUrl(
  portalUrl: string,
  section: UserJotSectionPath
): string {
  const base = portalUrl.replace(/\/+$/, '');
  return section === '/' ? `${base}/` : `${base}${section}`;
}

let sdkLoadPromise: Promise<UserJotSdk> | null = null;
let initializedProjectId: string | null = null;

/**
 * Loads the official UserJot v3 SDK script once per page lifecycle.
 * Cleans up failed <script> tags so subsequent retries can reload cleanly.
 */
export function loadUserJotSdk(): Promise<UserJotSdk> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available'));
  }

  if (window.uj && typeof window.uj.createEmbed === 'function') {
    return Promise.resolve(window.uj);
  }

  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<UserJotSdk>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${USERJOT_SDK_URL}"]`
    );

    if (existing) {
      if (window.uj && typeof window.uj.createEmbed === 'function') {
        resolve(window.uj);
        return;
      }
      // Remove any stale failed script so retry loads cleanly
      existing.remove();
    }

    const script = document.createElement('script');
    script.type = 'module';
    script.async = true;
    script.src = USERJOT_SDK_URL;

    const onReady = () => {
      if (window.uj && typeof window.uj.createEmbed === 'function') {
        resolve(window.uj);
      } else {
        sdkLoadPromise = null;
        script.remove();
        reject(new Error('SDK UserJot dimuat tetapi API uj.createEmbed tidak tersedia.'));
      }
    };

    const onFail = () => {
      sdkLoadPromise = null;
      script.remove();
      reject(new Error('Gagal memuat SDK UserJot dari cdn.userjot.com.'));
    };

    script.addEventListener('load', onReady, { once: true });
    script.addEventListener('error', onFail, { once: true });
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

/**
 * Ensures the UserJot SDK is loaded and initialized for the given projectId
 * with Indonesian locale, light/dark theme sync, and hidden floating launcher
 * (so inline embeds work cleanly without overlapping mobile navigation).
 */
export async function ensureUserJotInitialized(
  projectId: string,
  theme: 'light' | 'dark' = 'light'
): Promise<UserJotSdk> {
  const sdk = await loadUserJotSdk();

  if (initializedProjectId && initializedProjectId !== projectId) {
    try {
      sdk.destroy?.();
    } catch {
      // Ignore destroy errors when switching projects
    }
    initializedProjectId = null;
  }

  if (initializedProjectId !== projectId) {
    const state = await sdk.init(projectId, {
      locale: 'id',
      widget: {
        launcher: false,
        whispers: false,
        theme,
      },
      pageContext: 'origin',
    });
    if (state?.status === 'error') {
      throw new Error('Inisialisasi UserJot gagal. Periksa kembali Project ID Anda.');
    }
    initializedProjectId = projectId;
  } else {
    try {
      sdk.setTheme?.(theme);
    } catch {
      // Ignore theme sync errors
    }
  }

  return sdk;
}

/**
 * Opens the UserJot private Conversations (chat) screen programmatically
 * while keeping the default floating launcher hidden.
 */
export async function openUserJotChat(
  projectId: string,
  theme: 'light' | 'dark' = 'light'
): Promise<void> {
  const sdk = await ensureUserJotInitialized(projectId, theme);
  if (typeof sdk.open !== 'function') {
    throw new Error('Fungsi chat UserJot (uj.open) belum tersedia.');
  }
  await sdk.open({ to: 'messages' });
}
