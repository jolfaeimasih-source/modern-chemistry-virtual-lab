-- Product scientific knowledge and store/virtual-lab pathway foundation
create extension if not exists pgcrypto;

create table public.scientific_product_profiles (
  id uuid primary key default gen_random_uuid(),
  source_kind text not null check (source_kind in ('product_catalog','materials_catalog','equipment_catalog','external_store')),
  source_item_id uuid,
  external_source_key text,
  canonical_name text not null,
  scientific_summary text,
  operating_principle text,
  specifications jsonb not null default '{}'::jsonb,
  applications text[] not null default '{}',
  industries text[] not null default '{}',
  safety_context text,
  verification_status text not null default 'draft' check (verification_status in ('draft','in_review','verified','published','rejected')),
  profile_version integer not null default 1 check (profile_version > 0),
  created_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scientific_profile_source_identity check (source_item_id is not null or external_source_key is not null)
);
create unique index scientific_profiles_catalog_item_unique on public.scientific_product_profiles(source_kind, source_item_id) where source_item_id is not null;
create unique index scientific_profiles_external_key_unique on public.scientific_product_profiles(source_kind, external_source_key) where external_source_key is not null;
create index scientific_profiles_status_idx on public.scientific_product_profiles(verification_status);

create table public.scientific_knowledge_evidence (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.scientific_product_profiles(id) on delete cascade,
  source_type text not null check (source_type in ('manufacturer','sds','standard','journal','book','official_database','other')),
  title text not null, publisher text, source_url text, document_reference text, retrieved_at timestamptz,
  claim_summary text,
  review_status text not null default 'unreviewed' check (review_status in ('unreviewed','accepted','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null, reviewed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create index knowledge_evidence_profile_idx on public.scientific_knowledge_evidence(profile_id);

create table public.scientific_use_cases (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique, title text not null, summary text, application_domain text,
  industry_tags text[] not null default '{}', organization_types text[] not null default '{}',
  prerequisites jsonb not null default '[]'::jsonb, ordered_steps jsonb not null default '[]'::jsonb,
  expected_outputs jsonb not null default '[]'::jsonb, safety_notes text,
  validation_level text not null default 'concept' check (validation_level in ('concept','educational','bench_validated','standard_method','expert_reviewed')),
  publication_status text not null default 'draft' check (publication_status in ('draft','in_review','published','archived')),
  version integer not null default 1 check (version > 0),
  created_by uuid references auth.users(id) on delete set null, reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index scientific_use_cases_status_idx on public.scientific_use_cases(publication_status);

create table public.use_case_product_requirements (
  id uuid primary key default gen_random_uuid(),
  use_case_id uuid not null references public.scientific_use_cases(id) on delete cascade,
  profile_id uuid not null references public.scientific_product_profiles(id) on delete restrict,
  requirement_role text not null check (requirement_role in ('primary_equipment','material','consumable','accessory','safety_item','optional')),
  quantity numeric, unit text, required boolean not null default true, notes text, sort_order integer not null default 0,
  created_at timestamptz not null default now(), unique(use_case_id, profile_id, requirement_role)
);
create index use_case_requirements_use_case_idx on public.use_case_product_requirements(use_case_id, sort_order);

create table public.use_case_experiment_links (
  id uuid primary key default gen_random_uuid(),
  use_case_id uuid not null references public.scientific_use_cases(id) on delete cascade,
  experiment_id uuid not null references public.experiment_protocols(id) on delete cascade,
  link_kind text not null default 'related' check (link_kind in ('simulation','training','measurement','related')),
  result_label text not null default 'educational_model' check (result_label in ('educational_model','measured_data','validated_method')),
  notes text, created_at timestamptz not null default now(), unique(use_case_id, experiment_id, link_kind)
);

create table public.organization_use_case_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  use_case_id uuid not null references public.scientific_use_cases(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_status text not null default 'started' check (session_status in ('started','completed','abandoned')),
  interaction_mode text not null default 'virtual' check (interaction_mode in ('virtual','onsite','hybrid')),
  started_at timestamptz not null default now(), completed_at timestamptz, metadata jsonb not null default '{}'::jsonb
);
create index organization_use_case_sessions_org_idx on public.organization_use_case_sessions(organization_id, started_at desc);
create index organization_use_case_sessions_use_case_idx on public.organization_use_case_sessions(use_case_id, started_at desc);

create table public.product_knowledge_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete cascade,
  profile_id uuid references public.scientific_product_profiles(id) on delete set null,
  use_case_id uuid references public.scientific_use_cases(id) on delete set null,
  event_type text not null check (event_type in ('profile_view','use_case_view','experiment_start','experiment_complete','product_interest','quote_request','cart_add','order_confirmed')),
  source_channel text not null default 'virtual_lab', occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);
create index product_knowledge_events_time_idx on public.product_knowledge_events(occurred_at desc);
create index product_knowledge_events_profile_idx on public.product_knowledge_events(profile_id, occurred_at desc);
create index product_knowledge_events_use_case_idx on public.product_knowledge_events(use_case_id, occurred_at desc);

alter table public.scientific_product_profiles enable row level security;
alter table public.scientific_knowledge_evidence enable row level security;
alter table public.scientific_use_cases enable row level security;
alter table public.use_case_product_requirements enable row level security;
alter table public.use_case_experiment_links enable row level security;
alter table public.organization_use_case_sessions enable row level security;
alter table public.product_knowledge_events enable row level security;

create policy "Authenticated users view published scientific profiles" on public.scientific_product_profiles
 for select to authenticated using (verification_status = 'published' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins manage scientific profiles" on public.scientific_product_profiles
 for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Authenticated users view accepted evidence for published profiles" on public.scientific_knowledge_evidence
 for select to authenticated using ((review_status = 'accepted' and exists (select 1 from public.scientific_product_profiles p where p.id = profile_id and p.verification_status = 'published')) or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins manage knowledge evidence" on public.scientific_knowledge_evidence
 for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Authenticated users view published use cases" on public.scientific_use_cases
 for select to authenticated using (publication_status = 'published' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins manage use cases" on public.scientific_use_cases
 for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users view requirements of published use cases" on public.use_case_product_requirements
 for select to authenticated using (exists (select 1 from public.scientific_use_cases u where u.id = use_case_id and u.publication_status = 'published') or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins manage use case requirements" on public.use_case_product_requirements
 for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users view experiment links of published use cases" on public.use_case_experiment_links
 for select to authenticated using (exists (select 1 from public.scientific_use_cases u where u.id = use_case_id and u.publication_status = 'published') or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins manage use case experiment links" on public.use_case_experiment_links
 for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Organization members view their use case sessions" on public.organization_use_case_sessions
 for select to authenticated using (private.is_organization_member(organization_id));
create policy "Organization members create their own use case sessions" on public.organization_use_case_sessions
 for insert to authenticated with check (user_id = (select auth.uid()) and private.is_organization_member(organization_id));
create policy "Users update their own organization use case sessions" on public.organization_use_case_sessions
 for update to authenticated using (user_id = (select auth.uid()) and private.is_organization_member(organization_id))
 with check (user_id = (select auth.uid()) and private.is_organization_member(organization_id));

create policy "Users and organization members record knowledge events" on public.product_knowledge_events
 for insert to authenticated with check (user_id = (select auth.uid()) and (organization_id is null or private.is_organization_member(organization_id)));
create policy "Users view their own knowledge events" on public.product_knowledge_events
 for select to authenticated using (user_id = (select auth.uid()));
create policy "Global admins view knowledge events" on public.product_knowledge_events
 for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.set_product_knowledge_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger scientific_profiles_updated_at before update on public.scientific_product_profiles for each row execute function public.set_product_knowledge_updated_at();
create trigger scientific_use_cases_updated_at before update on public.scientific_use_cases for each row execute function public.set_product_knowledge_updated_at();
