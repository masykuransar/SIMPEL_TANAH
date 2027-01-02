// Windmill Cloud Script: f/sahabat_tanah/verify_qr_public
// Hubungkan ke Custom HTTP Route publik (GET /api/r/masykuransar/sahabat_tanah/qr/verify/:code)
// Memakai resource PostgreSQL existing: f/pertanahan/supabase_windmill_masykuransar
// Keamanan:
// - Resource DB diambil di server via wmill.getResource() — pemanggil publik TIDAK bisa override `db`.
// - Query berparameter ($1) — bebas SQL injection.
// - Hanya mengembalikan 1 baris spesifik berdasarkan `code` (tidak bisa listing tabel).
// - Tidak mengembalikan `owner_id`, `draft_id`, NIK, alamat, atau nama penuh pemohon.

import postgres from 'postgres';
import * as wmill from 'windmill-client';

type Postgresql = {
  host: string;
  port: number;
  user: string;
  password: string;
  dbname: string;
  sslmode?: string;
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
const DB_RESOURCE_PATH = 'f/pertanahan/supabase_windmill_masykuransar';

export async function preprocessor(event: {
  kind?: string;
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: { code?: string };
}) {
  const code = String(
    event?.params?.code ?? event?.query?.code ?? event?.body?.code ?? ''
  ).trim();
  return { code };
}

export async function main(code: string): Promise<{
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

  const db = (await wmill.getResource(DB_RESOURCE_PATH)) as Postgresql;
  const sql = postgres({
    host: db.host,
    port: Number(db.port || 5432),
    database: db.dbname || 'postgres',
    username: db.user,
    password: db.password,
    ssl: db.sslmode === 'disable' ? false : { rejectUnauthorized: false },
    max: 1,
    connect_timeout: 10,
    prepare: false,
  });

  try {
    const rows = await sql<VerificationRow[]>`
      select
        code,
        service_id,
        masked_holder,
        status,
        source,
        berkas_kode,
        doc_hash,
        issued_at::text as issued_at,
        revoked_at::text as revoked_at
      from public.document_verifications
      where code = ${normalized}
      limit 1
    `;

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
  } finally {
    await sql.end({ timeout: 2 });
  }
}
