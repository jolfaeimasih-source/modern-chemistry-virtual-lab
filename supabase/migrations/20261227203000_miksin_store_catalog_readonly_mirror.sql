-- Read-only Miksin store catalog mirror for Virtual Lab.
-- Store prices are imported as observations only; this migration adds no write path to Miksin.
create table if not exists public.store_catalog_items (
  id uuid primary key default gen_random_uuid(),
  source_key text not null default 'modern_shimi_spadana',
  external_id text not null,
  title text not null,
  slug text,
  description text,
  sku text,
  brand text,
  category text,
  price_amount numeric(16,4),
  price_currency text,
  price_unit text,
  availability text,
  image_url text,
  product_url text,
  has_variants boolean not null default false,
  variants jsonb not null default '[]'::jsonb check (jsonb_typeof(variants) = 'array'),
  raw_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_payload) = 'object'),
  content_hash text,
  first_seen_at timestamptz not null default now(),
  last_synced_at timestamptz not null default now(),
  unique (source_key, external_id)
);
create index if not exists store_catalog_items_title_idx
  on public.store_catalog_items using gin (to_tsvector('simple', title));
create index if not exists store_catalog_items_sku_idx
  on public.store_catalog_items (sku) where sku is not null;
create index if not exists store_catalog_items_synced_idx
  on public.store_catalog_items (last_synced_at desc);

create table if not exists public.store_catalog_sync_runs (
  id uuid primary key default gen_random_uuid(),
  source_key text not null default 'modern_shimi_spadana',
  requested_by uuid references auth.users(id) on delete set null,
  status text not null check (status in ('running','completed','completed_with_warnings','failed')),
  pages_fetched integer not null default 0,
  products_received integer not null default 0,
  products_upserted integer not null default 0,
  variants_received integer not null default 0,
  error_summary jsonb not null default '[]'::jsonb check (jsonb_typeof(error_summary) = 'array'),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists store_catalog_sync_runs_started_idx
  on public.store_catalog_sync_runs (started_at desc);

alter table public.store_catalog_items enable row level security;
alter table public.store_catalog_sync_runs enable row level security;
create policy "Global admins read mirrored store catalog"
  on public.store_catalog_items for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','super_admin','general_manager','مدیر کل'));
create policy "Global admins read store catalog sync runs"
  on public.store_catalog_sync_runs for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' in ('admin','super_admin','general_manager','مدیر کل'));
revoke all on public.store_catalog_items, public.store_catalog_sync_runs from anon, authenticated;
grant select on public.store_catalog_items, public.store_catalog_sync_runs to authenticated;
grant all on public.store_catalog_items, public.store_catalog_sync_runs to service_role;
