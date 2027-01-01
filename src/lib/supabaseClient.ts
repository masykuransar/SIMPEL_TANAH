import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import type { Database, Json } from './database.types';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const SUPABASE_URL = String(env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_PUBLISHABLE_KEY = String(
  env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || ''
).trim();
export const WINDMILL_QR_VERIFY_URL = String(env.VITE_WINDMILL_QR_VERIFY_URL || '').trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export const isWindmillVerifyConfigured = Boolean(WINDMILL_QR_VERIFY_URL);

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export function maskHolderName(raw: string): string {
  const parts = String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Pemohon';
  return parts
    .map((p) => (p.length <= 1 ? '*' : `${p[0]}${'*'.repeat(Math.min(Math.max(p.length - 1, 2), 6))}`))
    .join(' ');
}

export async function computeDocHash(parts: string[]): Promise<string> {
  const text = parts.join('|');
  const encoded = new TextEncoder().encode(text);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministik 64-hex bila Web Crypto tidak tersedia (non-HTTPS lokal)
  const seeds = [2166136261, 2246822519, 3266489917, 668265263, 374761393, 16777619, 314159265, 271828182];
  return seeds
    .map((seed) => {
      let h = seed >>> 0;
      for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0).toString(16).padStart(8, '0');
    })
    .join('');
}

export function stripLargeBinaryForCloud(state: AppState): NonNullable<Json> {
  const clone: AppState = {
    ...state,
    sketch: {
      ...state.sketch,
      // Hindari mengirim gambar raster base64 ke cloud drafts (batas DB 512 KB)
      rasterDataUrl: '',
    },
  };
  return clone as unknown as NonNullable<Json>;
}

export interface CloudDraftRow {
  id: string;
  client_draft_key: string;
  service_id: string;
  scheme_id: string | null;
  title: string;
  pertanahan_layanan_kode: string | null;
  payload: Json;
  updated_at: string;
}

export async function getCurrentCloudUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function sendMagicLink(email: string): Promise<{ error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Konfigurasi Supabase belum dipasang.' };
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { error: 'Masukkan alamat email yang valid.' };
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await client.auth.signInWithOtp({
    email: cleanEmail,
    options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
  });
  return { error: error ? error.message : null };
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function upsertCloudDraft(
  state: AppState,
  clientDraftKey = 'default'
): Promise<{ data: CloudDraftRow | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'Konfigurasi Supabase belum dipasang.' };
  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user) return { data: null, error: 'Silakan masuk ke akun Cloud terlebih dahulu.' };

  const payload = stripLargeBinaryForCloud(state);
  const encodedSize = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (encodedSize > 500_000) {
    return { data: null, error: 'Ukuran draf melebihi batas 500 KB untuk sinkronisasi cloud.' };
  }

  let layananKode: string | null = null;
  const { data: mapRow } = await client
    .from('service_layanan_map')
    .select('layanan_kode')
    .eq('service_id', state.activeServiceId)
    .maybeSingle();
  if (mapRow?.layanan_kode) layananKode = mapRow.layanan_kode;

  const schemeId = state.schemeSelection[state.activeServiceId] || null;
  const title = (state.form.nama || `Draf ${state.activeServiceId.toUpperCase()}`).slice(0, 180);

  const { data, error } = await client
    .from('drafts')
    .upsert(
      {
        owner_id: user.id,
        client_draft_key: clientDraftKey,
        service_id: state.activeServiceId,
        scheme_id: schemeId,
        title,
        pertanahan_layanan_kode: layananKode,
        payload,
        client_updated_at: new Date().toISOString(),
      },
      { onConflict: 'owner_id,client_draft_key' }
    )
    .select('id,client_draft_key,service_id,scheme_id,title,pertanahan_layanan_kode,payload,updated_at')
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as CloudDraftRow, error: null };
}

export async function fetchCloudDrafts(): Promise<{
  data: CloudDraftRow[];
  error: string | null;
}> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Konfigurasi Supabase belum dipasang.' };
  const { data, error } = await client
    .from('drafts')
    .select('id,client_draft_key,service_id,scheme_id,title,pertanahan_layanan_kode,payload,updated_at')
    .order('updated_at', { ascending: false })
    .limit(10);
  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as CloudDraftRow[], error: null };
}

export interface CloudQrTokenRow {
  code: string;
  service_id: string;
  masked_holder: string;
  status: string;
  source: string;
  berkas_kode: string | null;
  issued_at: string;
  revoked_at: string | null;
}

export async function registerCloudQrToken(params: {
  code: string;
  serviceId: string;
  holderName: string;
  fingerprintParts: string[];
}): Promise<{ data: CloudQrTokenRow | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'Konfigurasi Supabase belum dipasang.' };
  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user) return { data: null, error: 'Belum masuk akun Cloud.' };

  const masked_holder = maskHolderName(params.holderName);
  const doc_hash = await computeDocHash([params.code, params.serviceId, ...params.fingerprintParts]);

  const { data, error } = await client
    .from('document_verifications')
    .insert({
      code: params.code,
      owner_id: user.id,
      service_id: params.serviceId,
      doc_hash,
      masked_holder,
      status: 'valid',
      source: 'self_service',
    })
    .select('code,service_id,masked_holder,status,source,berkas_kode,issued_at,revoked_at')
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as CloudQrTokenRow, error: null };
}

export async function fetchMyCloudQrToken(code: string): Promise<CloudQrTokenRow | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client
    .from('document_verifications')
    .select('code,service_id,masked_holder,status,source,berkas_kode,issued_at,revoked_at')
    .eq('code', code)
    .maybeSingle();
  return (data as CloudQrTokenRow | null) ?? null;
}

export async function revokeCloudQrToken(code: string): Promise<{ error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Konfigurasi Supabase belum dipasang.' };
  const { error } = await client
    .from('document_verifications')
    .update({ status: 'revoked', revoked_at: new Date().toISOString() })
    .eq('code', code);
  return { error: error ? error.message : null };
}

export interface WindmillVerifyResponse {
  valid: boolean;
  code: string;
  message: string;
  record?: {
    code: string;
    service_id: string;
    masked_holder: string;
    status: string;
    source: string;
    berkas_kode: string | null;
    doc_hash_prefix: string;
    issued_at: string;
    revoked_at: string | null;
  };
}

export async function verifyQrViaWindmill(code: string): Promise<WindmillVerifyResponse | null> {
  if (!WINDMILL_QR_VERIFY_URL) return null;
  const sep = WINDMILL_QR_VERIFY_URL.includes('?') ? '&' : '?';
  const url = `${WINDMILL_QR_VERIFY_URL}${sep}code=${encodeURIComponent(code)}`;
  const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  return (await res.json()) as WindmillVerifyResponse;
}
