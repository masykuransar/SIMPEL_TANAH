// Windmill Cloud Script: f/sahabat_tanah/issue_qr_token
// Digunakan oleh alur internal Kantah / petugas (atau webhook terautentikasi)
// untuk menerbitkan kode verifikasi QR server-side yang dapat ditautkan ke `pertanahan.berkas.kode`.

type Supabase = {
  url: string;
  key: string;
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
  supabase: Supabase,
  service_id: string,
  holder_name: string,
  summary_fingerprint: string,
  berkas_kode?: string,
  source: 'kantah_berkas' | 'windmill' = 'kantah_berkas'
) {
  const baseUrl = String(supabase?.url || '').replace(/\/+$/, '');
  if (!baseUrl || !supabase?.key) {
    throw new Error('Windmill resource `supabase` belum dikonfigurasi.');
  }

  const cleanServiceId = String(service_id || '').trim().slice(0, 24);
  if (!cleanServiceId) {
    throw new Error('service_id wajib diisi.');
  }

  const code = generateCode();
  const masked_holder = maskName(holder_name);
  const doc_hash = await sha256Hex(
    `${code}|${cleanServiceId}|${berkas_kode || ''}|${summary_fingerprint || ''}`
  );

  const payload = {
    code,
    service_id: cleanServiceId,
    doc_hash,
    masked_holder,
    berkas_kode: berkas_kode?.trim() || null,
    status: 'valid',
    source,
  };

  const res = await fetch(`${baseUrl}/rest/v1/document_verifications`, {
    method: 'POST',
    headers: {
      apikey: supabase.key,
      Authorization: `Bearer ${supabase.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Gagal menerbitkan token QR (${res.status}).`);
  }

  const inserted = (await res.json()) as Array<{
    code: string;
    service_id: string;
    masked_holder: string;
    berkas_kode: string | null;
    issued_at: string;
  }>;

  return inserted[0] ?? payload;
}
