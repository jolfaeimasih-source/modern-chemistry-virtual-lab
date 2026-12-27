create table if not exists public.store_sync_sources (
 id uuid primary key default gen_random_uuid(), source_key text not null unique check(source_key ~ '^[a-z][a-z0-9_-]{1,63}$'),
 display_name text not null, base_url text not null, allowed_host text not null, enabled boolean not null default true,
 config jsonb not null default '{}'::jsonb check(jsonb_typeof(config)='object'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(base_url ~ '^https://')
);
create table if not exists public.store_sync_runs (
 id uuid primary key default gen_random_uuid(), source_id uuid not null references public.store_sync_sources(id) on delete restrict,
 requested_by uuid references auth.users(id) on delete set null,
 run_type text not null default 'collect_preview' check(run_type in ('collect_preview','collect','reconcile','publish')),
 status text not null default 'queued' check(status in ('queued','running','completed','completed_with_warnings','failed','cancelled')),
 pages_scanned integer not null default 0 check(pages_scanned>=0), products_found integer not null default 0 check(products_found>=0),
 products_stored integer not null default 0 check(products_stored>=0), errors jsonb not null default '[]'::jsonb check(jsonb_typeof(errors)='array'),
 summary jsonb not null default '{}'::jsonb check(jsonb_typeof(summary)='object'), started_at timestamptz, completed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.store_product_observations (
 id uuid primary key default gen_random_uuid(), run_id uuid not null references public.store_sync_runs(id) on delete cascade,
 source_id uuid not null references public.store_sync_sources(id) on delete restrict, source_url text not null,
 external_id text, title text not null, brand text, sku text, pack_size text, price_text text, price_amount numeric(16,4),
 price_currency text, availability text, image_url text, source_payload jsonb not null default '{}'::jsonb check(jsonb_typeof(source_payload)='object'),
 extraction_method text not null default 'json_ld', content_hash text, observed_at timestamptz not null default now(), unique(run_id,source_url)
);
create index if not exists store_observations_source_observed_idx on public.store_product_observations(source_id,observed_at desc);
create index if not exists store_observations_title_idx on public.store_product_observations using gin(to_tsvector('simple',title));
create table if not exists public.store_price_proposals (
 id uuid primary key default gen_random_uuid(), run_id uuid not null references public.store_sync_runs(id) on delete cascade,
 observation_id uuid not null references public.store_product_observations(id) on delete cascade,
 store_product_id text, store_product_title text, current_price numeric(16,4), proposed_price numeric(16,4), currency text,
 match_score numeric(5,4) check(match_score is null or match_score between 0 and 1),
 match_status text not null default 'unmatched' check(match_status in ('exact','review','unmatched')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','applied','failed')),
 match_evidence jsonb not null default '{}'::jsonb check(jsonb_typeof(match_evidence)='object'),
 approved_by uuid references auth.users(id) on delete set null, approved_at timestamptz, applied_at timestamptz,
 error_message text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists store_price_proposals_run_status_idx on public.store_price_proposals(run_id,status,match_status);
create index if not exists store_price_proposals_product_idx on public.store_price_proposals(store_product_id) where store_product_id is not null;
alter table public.store_sync_sources enable row level security;
alter table public.store_sync_runs enable row level security;
alter table public.store_product_observations enable row level security;
alter table public.store_price_proposals enable row level security;
create policy "Store admins can read sync sources" on public.store_sync_sources for select to authenticated using (
 coalesce((select auth.jwt())->'app_metadata'->>'role','') in ('admin','super_admin','general_manager','مدیر کل') or
 coalesce((select auth.jwt())->'app_metadata'->>'user_role','') in ('admin','super_admin','general_manager','مدیر کل'));
create policy "Store admins can read sync runs" on public.store_sync_runs for select to authenticated using (
 coalesce((select auth.jwt())->'app_metadata'->>'role','') in ('admin','super_admin','general_manager','مدیر کل') or
 coalesce((select auth.jwt())->'app_metadata'->>'user_role','') in ('admin','super_admin','general_manager','مدیر کل'));
create policy "Store admins can read product observations" on public.store_product_observations for select to authenticated using (
 coalesce((select auth.jwt())->'app_metadata'->>'role','') in ('admin','super_admin','general_manager','مدیر کل') or
 coalesce((select auth.jwt())->'app_metadata'->>'user_role','') in ('admin','super_admin','general_manager','مدیر کل'));
create policy "Store admins can read price proposals" on public.store_price_proposals for select to authenticated using (
 coalesce((select auth.jwt())->'app_metadata'->>'role','') in ('admin','super_admin','general_manager','مدیر کل') or
 coalesce((select auth.jwt())->'app_metadata'->>'user_role','') in ('admin','super_admin','general_manager','مدیر کل'));
revoke all on public.store_sync_sources,public.store_sync_runs,public.store_product_observations,public.store_price_proposals from anon,authenticated;
grant select on public.store_sync_sources,public.store_sync_runs,public.store_product_observations,public.store_price_proposals to authenticated;
grant all on public.store_sync_sources,public.store_sync_runs,public.store_product_observations,public.store_price_proposals to service_role;
insert into public.store_sync_sources(source_key,display_name,base_url,allowed_host,config)
values('arian_tajhiz','آریان تجهیز','https://ariantajhizsepahan.ir','ariantajhizsepahan.ir',
'{"collection_strategy":"sitemap_then_json_ld","max_pages_per_run":20,"price_unit":"unverified","first_run_read_only":true}'::jsonb)
on conflict(source_key) do update set display_name=excluded.display_name,base_url=excluded.base_url,allowed_host=excluded.allowed_host,config=excluded.config,updated_at=now();