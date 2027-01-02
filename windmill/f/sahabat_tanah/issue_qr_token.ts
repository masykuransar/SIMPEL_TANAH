// Windmill Cloud Script: f/sahabat_tanah/issue_qr_token
// Digunakan oleh alur internal Kantah / petugas untuk menerbitkan kode verifikasi QR
// server-side yang dapat ditautkan ke `pertanahan.berkas.kode`.

import postgres from 'postgres';

type Postgresql = {
  host: string;
  port: number;
  user: string;
  password: string;
  dbname: string;
  sslmode?: string;
};

function maskName(raw: string): string {
  const parts = String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Pemohon';
  return parts
    .map((p) => {
      if (p.length <= 1) return '*';
      return `${p[0]}${'*'.repeat(Math.min(Math.max(p.length - 1, 2), 6))}`;
    })
    .join(' ');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateCode(): string {
  const bytes = new Uint8Array(6); // 12 hex chars => 48-bit entropy
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `ST-${hex}`;
}

export async function main(
  db: Postgresql,
  service_id: string,
  holder_name: string,
  summary_fingerprint: string,
  berkas_kode?: string,
  source: 'kantah_berkas' | 'windmill' = 'kantah_berkas'
) {
  const cleanServiceId = String(service_id || '').trim().slice(0, 24);
  if (!cleanServiceId) {
    throw new Error('service_id wajib diisi.');
  }

  const code = generateCode();
  const masked_holder = maskName(holder_name);
  const cleanBerkas = berkas_kode?.trim() || null;
  const doc_hash = await sha256Hex(
    `${code}|${cleanServiceId}|${cleanBerkas || ''}|${summary_fingerprint || ''}`
  );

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
    const rows = await sql`
      insert into public.document_verifications (
        code, service_id, doc_hash, masked_holder, berkas_kode, status, source
      ) values (
        ${code}, ${cleanServiceId}, ${doc_hash}, ${masked_holder}, ${cleanBerkas}, 'valid', ${source}
      )
      returning code, service_id, masked_holder, berkas_kode, status, source, issued_at::text as issued_at
    `;
    return rows[0];
  } finally {
    await sql.end({ timeout: 2 });
  }
}
