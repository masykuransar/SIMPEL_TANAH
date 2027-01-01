// Windmill Cloud Script: f/sahabat_tanah/sync_draft_webhook
// Penerima Supabase Database Webhook (pengganti Postgres Logical Replication Trigger di Windmill Cloud).
// Pasang pada Supabase Dashboard -> Database -> Webhooks untuk tabel `public.drafts` (INSERT/UPDATE).

interface SupabaseWebhookPayload {
  type?: 'INSERT' | 'UPDATE' | 'DELETE';
  table?: string;
  schema?: string;
  record?: {
    id?: string;
    service_id?: string;
    pertanahan_layanan_kode?: string | null;
    updated_at?: string;
  } | null;
  old_record?: {
    id?: string;
    service_id?: string;
  } | null;
}

export async function main(payload: SupabaseWebhookPayload) {
  const eventType = payload?.type || 'UNKNOWN';
  const table = payload?.table || 'unknown';
  const schema = payload?.schema || 'public';
  const rec = payload?.record ?? null;

  return {
    ok: true,
    received_at: new Date().toISOString(),
    event: `${eventType} ${schema}.${table}`,
    draft_id: rec?.id ?? payload?.old_record?.id ?? null,
    service_id: rec?.service_id ?? payload?.old_record?.service_id ?? null,
    pertanahan_layanan_kode: rec?.pertanahan_layanan_kode ?? null,
    note:
      'Siap dihubungkan ke notifikasi / pembuatan tiket otomatis pada Fase 2 (termasuk SLA 7-7-7 HK s75).',
  };
}
