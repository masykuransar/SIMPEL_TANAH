-- Sahabat Tanah (SIMPEL_TANAH) — Phase 1 Schema & RLS
-- Target project: windmill-masykuransar (scitjbszsiojzmvsaaht)
-- Scope: Additive migration integrated with existing `pertanahan` schema.
-- Note: Existing `public._wm_migrations` and `pertanahan.*` tables are NOT altered here.

-- 1. Safe updated_at trigger helper (SECURITY INVOKER, empty search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

-- 2. Bridge table mapping Sahabat Tanah service_id -> pertanahan.layanan(kode)
create table if not exists public.service_layanan_map (
  service_id text primary key check (char_length(service_id) between 1 and 24),
  layanan_kode text not null references pertanahan.layanan(kode) on update cascade on delete restrict,
  notes text check (notes is null or char_length(notes) <= 240),
  created_at timestamptz not null default now()
);

create index if not exists idx_service_layanan_map_layanan_kode
  on public.service_layanan_map (layanan_kode);

alter table public.service_layanan_map enable row level security;

revoke all on public.service_layanan_map from public, anon, authenticated;
grant select on public.service_layanan_map to anon, authenticated;
grant all on public.service_layanan_map to service_role;

drop policy if exists "service_layanan_map_select_public" on public.service_layanan_map;
create policy "service_layanan_map_select_public"
  on public.service_layanan_map
  for select
  to anon, authenticated
  using (true);

insert into public.service_layanan_map (service_id, layanan_kode, notes)
values
  ('s1',  'PMH-01', 'Peralihan Hak karena Jual Beli'),
  ('s38', 'PMH-02', 'Pelayanan Hak Tanggungan Elektronik (HT-el)'),
  ('s39', 'PMH-03', 'Penghapusan Hak Tanggungan (Roya HT-el)'),
  ('s9',  'PMH-04', 'Pemecahan Bidang Tanah'),
  ('s10', 'PMH-04', 'Pemisahan Bidang Tanah'),
  ('s16', 'PMH-05', 'Pemberian HGB Perorangan'),
  ('s17', 'PMH-05', 'Pemberian HGB Badan Hukum'),
  ('s18', 'PMH-05', 'Pemberian HGB di Atas HPL'),
  ('s73', 'PMH-05', 'Pemberian HGB untuk Persekutuan Komanditer (CV)'),
  ('s44', 'PMH-06', 'Pengukuran Pengembalian Batas'),
  ('s45', 'PMH-06', 'Pengukuran untuk Mengetahui Luas & Pengukuran Khusus'),
  ('s71', 'PMH-06', 'Pelayanan Pengukuran Kadaster oleh KJSB'),
  ('s2',  'PMH-07', 'Peralihan Hak karena Pewarisan'),
  ('s65', 'PMH-08', 'Pelepasan Hak & Pencatatan Hapusnya Hak')
on conflict (service_id) do update
  set layanan_kode = excluded.layanan_kode,
      notes = excluded.notes;

-- 3. User profiles (authorization roles live in auth.users.raw_app_meta_data, NOT here)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or char_length(phone) <= 32),
  org_name text check (org_name is null or char_length(org_name) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

alter table public.profiles enable row level security;

revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 4. Cloud drafts syncing localStorage AppState across devices
create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_draft_key text not null default 'default' check (char_length(client_draft_key) between 1 and 80),
  service_id text not null check (char_length(service_id) between 1 and 24),
  scheme_id text check (scheme_id is null or char_length(scheme_id) <= 64),
  title text not null default '' check (char_length(title) <= 180),
  pertanahan_layanan_kode text references pertanahan.layanan(kode) on update cascade on delete set null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 524288),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drafts_owner_client_key_unique unique (owner_id, client_draft_key)
);

create index if not exists idx_drafts_owner_updated
  on public.drafts (owner_id, updated_at desc);

create index if not exists idx_drafts_layanan_kode
  on public.drafts (pertanahan_layanan_kode);

create index if not exists idx_drafts_service_id
  on public.drafts (service_id);

drop trigger if exists trg_drafts_updated_at on public.drafts;
create trigger trg_drafts_updated_at
  before update on public.drafts
  for each row
  execute function public.set_updated_at();

alter table public.drafts enable row level security;

revoke all on public.drafts from public, anon, authenticated;
grant select, insert, update, delete on public.drafts to authenticated;
grant all on public.drafts to service_role;

drop policy if exists "drafts_select_own" on public.drafts;
create policy "drafts_select_own"
  on public.drafts
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "drafts_insert_own" on public.drafts;
create policy "drafts_insert_own"
  on public.drafts
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "drafts_update_own" on public.drafts;
create policy "drafts_update_own"
  on public.drafts
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "drafts_delete_own" on public.drafts;
create policy "drafts_delete_own"
  on public.drafts
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- 5. Cross-device QR verification tokens (privacy-safe: masked_holder + SHA-256 hash only)
-- Public single-code verification runs via Windmill Cloud HTTP Route (no anon table listing).
create table if not exists public.document_verifications (
  code text primary key check (code ~ '^ST-[A-F0-9]{8,16}$'),
  owner_id uuid references auth.users(id) on delete set null,
  draft_id uuid references public.drafts(id) on delete set null,
  berkas_kode text references pertanahan.berkas(kode) on update cascade on delete set null,
  service_id text not null check (char_length(service_id) between 1 and 24),
  doc_hash text not null check (doc_hash ~ '^[a-f0-9]{64}$'),
  masked_holder text not null check (char_length(masked_holder) between 1 and 120),
  status text not null default 'valid' check (status in ('valid', 'revoked')),
  source text not null default 'self_service' check (source in ('self_service', 'kantah_berkas', 'windmill')),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint doc_verifications_revoked_consistency check (
    (status = 'valid' and revoked_at is null) or (status = 'revoked' and revoked_at is not null)
  )
);

create index if not exists idx_doc_verifications_owner_issued
  on public.document_verifications (owner_id, issued_at desc);

create index if not exists idx_doc_verifications_draft_id
  on public.document_verifications (draft_id);

create index if not exists idx_doc_verifications_berkas_kode
  on public.document_verifications (berkas_kode);

alter table public.document_verifications enable row level security;

revoke all on public.document_verifications from public, anon, authenticated;
grant select, insert, delete on public.document_verifications to authenticated;
grant update (status, revoked_at) on public.document_verifications to authenticated;
grant all on public.document_verifications to service_role;

drop policy if exists "doc_verifications_select_own" on public.document_verifications;
create policy "doc_verifications_select_own"
  on public.document_verifications
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "doc_verifications_insert_own" on public.document_verifications;
create policy "doc_verifications_insert_own"
  on public.document_verifications
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and source = 'self_service'
    and status = 'valid'
    and revoked_at is null
    and berkas_kode is null
    and (
      draft_id is null
      or exists (
        select 1 from public.drafts d
        where d.id = draft_id
          and d.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists "doc_verifications_update_own" on public.document_verifications;
create policy "doc_verifications_update_own"
  on public.document_verifications
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and source = 'self_service'
  );

drop policy if exists "doc_verifications_delete_own" on public.document_verifications;
create policy "doc_verifications_delete_own"
  on public.document_verifications
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);
