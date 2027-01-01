// Windmill Cloud Script: f/sahabat_tanah/verify_qr_public
// Hubungkan ke Custom HTTP Route publik (GET /api/qr/verify?code=ST-XXXXXXXX)
// Keamanan:
// - Secret key Supabase (`service_role`) HANYA disimpan di Windmill Resource `supabase`.
// - Endpoint ini hanya mengembalikan 1 baris spesifik berdasarkan `code` (tidak bisa listing tabel).
// - Tidak mengembalikan `owner_id`, `draft_id`, NIK, alamat, atau nama penuh pemohon.

type Supabase = {
  url: string;
  key: string;
};

interface VerificationRow {
  code: string;
  service_id: string;
  masked_holder: string;
  status: 'valid' | 'revoked';
  source: 'self_service' | 'kantah_berkas' | 'windmill';
  berkas_kode: string | null;
  doc_hash: string;
  issued_at: string;
  revoked_at: string | null;
}

const CODE_REGEX = /^ST-[A-F0-9]{8,16}$/;

export async function main(
  supabase: Supabase,
  code: string
): Promise<{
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
}> {
  const normalized = String(code || '').trim().toUpperCase();
  if (!CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      code: normalized,
      message: 'Format kode tidak valid. Gunakan format ST-XXXXXXXX.',
    };
  }

  const baseUrl = String(supabase?.url || '').replace(/\/+$/, '');
  if (!baseUrl || !supabase?.key) {
    throw new Error('Windmill resource `supabase` belum dikonfigurasi.');
  }

  const selectCols =
    'code,service_id,masked_holder,status,source,berkas_kode,doc_hash,issued_at,revoked_at';
  const endpoint = `${baseUrl}/rest/v1/document_verifications?code=eq.${encodeURIComponent(
    normalized
  )}&select=${selectCols}&limit=1`;

  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      apikey: supabase.key,
      Authorization: `Bearer ${supabase.key}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Supabase query failed (${res.status}).`);
  }

  const rows = (await res.json()) as VerificationRow[];
  const row = rows[0];
  if (!row) {
    return {
      valid: false,
      code: normalized,
      message: 'TIDAK VALID: kode tidak ditemukan pada registri server Sahabat Tanah.',
    };
  }

  const isRevoked = row.status === 'revoked' || Boolean(row.revoked_at);
  return {
    valid: !isRevoked,
    code: row.code,
    message: isRevoked
      ? `DICABUT: ${row.code} (${row.service_id.toUpperCase()}) telah dicabut.`
      : `VALID: ${row.code} — ${row.masked_holder} (${row.service_id.toUpperCase()})`,
    record: {
      code: row.code,
      service_id: row.service_id,
      masked_holder: row.masked_holder,
      status: row.status,
      source: row.source,
      berkas_kode: row.berkas_kode,
      doc_hash_prefix: row.doc_hash.slice(0, 12),
      issued_at: row.issued_at,
      revoked_at: row.revoked_at,
    },
  };
}
