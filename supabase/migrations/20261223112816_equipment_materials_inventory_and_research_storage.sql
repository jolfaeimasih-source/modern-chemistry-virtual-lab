-- Equipment, materials, inventory and private research assets.
create table public.equipment_catalog(
 id uuid primary key default gen_random_uuid(),name text not null,category text not null,manufacturer text,model text,
 description text,specifications jsonb not null default '{}'::jsonb check(jsonb_typeof(specifications)='object'),
 simulation_class text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index equipment_catalog_category_idx on public.equipment_catalog(category,active);
create table public.equipment_assets(
 id uuid primary key default gen_random_uuid(),equipment_id uuid not null references public.equipment_catalog(id) on delete cascade,
 asset_type text not null check(asset_type in('icon','model_3d','image','manual')),
 storage_path text not null,version integer not null default 1,metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default now(),unique(equipment_id,asset_type,version)
);
create index equipment_assets_equipment_idx on public.equipment_assets(equipment_id);

create table public.materials_catalog(
 id uuid primary key default gen_random_uuid(),name text not null,cas_number text,chemical_formula text,grade text,
 hazard_class text,sds_url text,description text,specifications jsonb not null default '{}'::jsonb check(jsonb_typeof(specifications)='object'),
 active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index materials_catalog_cas_idx on public.materials_catalog(cas_number);
create index materials_catalog_name_idx on public.materials_catalog(name);

create table public.organization_equipment_inventory(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 equipment_id uuid not null references public.equipment_catalog(id) on delete restrict,asset_tag text,location text,
 condition_status text not null default 'available' check(condition_status in('available','maintenance','reserved','retired')),
 acquired_at date,notes text,added_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index org_equipment_inventory_org_idx on public.organization_equipment_inventory(organization_id,condition_status);
create index org_equipment_inventory_equipment_idx on public.organization_equipment_inventory(equipment_id);

create table public.organization_material_inventory(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 material_id uuid not null references public.materials_catalog(id) on delete restrict,
 quantity numeric(18,6) not null default 0 check(quantity>=0),unit text not null,lot_number text,expires_on date,
 storage_location text,added_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index org_material_inventory_org_idx on public.organization_material_inventory(organization_id,material_id);
create index org_material_inventory_expiry_idx on public.organization_material_inventory(expires_on);

create table public.equipment_reservations(
 id uuid primary key default gen_random_uuid(),inventory_item_id uuid not null references public.organization_equipment_inventory(id) on delete restrict,
 project_id uuid not null references public.research_projects(id) on delete cascade,
 reserved_by uuid not null references auth.users(id) on delete restrict,
 starts_at timestamptz not null,ends_at timestamptz not null,
 status text not null default 'requested' check(status in('requested','approved','rejected','cancelled','completed')),
 notes text,reviewed_by uuid references auth.users(id) on delete set null,reviewed_at timestamptz,
 created_at timestamptz not null default now(),check(ends_at>starts_at)
);
create index equipment_reservations_inventory_time_idx on public.equipment_reservations(inventory_item_id,starts_at,ends_at);
create index equipment_reservations_project_idx on public.equipment_reservations(project_id,status);
create index equipment_reservations_reserved_by_idx on public.equipment_reservations(reserved_by,status);

create table public.project_assets(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 asset_type text not null check(asset_type in('image','model_3d','dataset','chart','document','other')),
 storage_path text not null,filename text,mime_type text,file_size_bytes bigint check(file_size_bytes is null or file_size_bytes>=0),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now()
);
create index project_assets_project_idx on public.project_assets(project_id,created_at desc);
create index project_assets_creator_idx on public.project_assets(created_by,created_at desc);

alter table public.equipment_catalog enable row level security;
alter table public.equipment_assets enable row level security;
alter table public.materials_catalog enable row level security;
alter table public.organization_equipment_inventory enable row level security;
alter table public.organization_material_inventory enable row level security;
alter table public.equipment_reservations enable row level security;
alter table public.project_assets enable row level security;

create policy "Authenticated users can view active equipment" on public.equipment_catalog for select to authenticated using(active);
create policy "Global admins manage equipment catalog" on public.equipment_catalog for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Authenticated users can view equipment assets" on public.equipment_assets for select to authenticated using(exists(select 1 from public.equipment_catalog e where e.id=equipment_assets.equipment_id and e.active));
create policy "Global admins manage equipment assets" on public.equipment_assets for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Authenticated users can view active materials" on public.materials_catalog for select to authenticated using(active);
create policy "Global admins manage materials catalog" on public.materials_catalog for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

create policy "Organization members view equipment inventory" on public.organization_equipment_inventory for select to authenticated using(private.is_organization_member(organization_id));
create policy "Organization managers add equipment inventory" on public.organization_equipment_inventory for insert to authenticated with check(added_by=(select auth.uid()) and private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Organization managers update equipment inventory" on public.organization_equipment_inventory for update to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Organization members view material inventory" on public.organization_material_inventory for select to authenticated using(private.is_organization_member(organization_id));
create policy "Organization managers add material inventory" on public.organization_material_inventory for insert to authenticated with check(added_by=(select auth.uid()) and private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Organization managers update material inventory" on public.organization_material_inventory for update to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));

create policy "Project collaborators view reservations" on public.equipment_reservations for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())) or exists(select 1 from public.organization_equipment_inventory i where i.id=inventory_item_id and private.is_organization_member(i.organization_id)));
create policy "Project editors request equipment" on public.equipment_reservations for insert to authenticated with check(reserved_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())) and exists(select 1 from public.organization_equipment_inventory i where i.id=inventory_item_id and private.is_organization_member(i.organization_id)));
create policy "Lab managers review equipment reservations" on public.equipment_reservations for update to authenticated using(exists(select 1 from public.organization_equipment_inventory i where i.id=inventory_item_id and private.has_organization_role(i.organization_id,array['owner','org_admin','lab_manager']::text[]))) with check(exists(select 1 from public.organization_equipment_inventory i where i.id=inventory_item_id and private.has_organization_role(i.organization_id,array['owner','org_admin','lab_manager']::text[])));

create policy "Project collaborators view project assets" on public.project_assets for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project editors add project assets" on public.project_assets for insert to authenticated with check(created_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())) and storage_path like 'projects/'||project_id::text||'/%');

revoke all on public.equipment_catalog,public.equipment_assets,public.materials_catalog,public.organization_equipment_inventory,public.organization_material_inventory,public.equipment_reservations,public.project_assets from anon,authenticated;
grant select on public.equipment_catalog,public.equipment_assets,public.materials_catalog to authenticated;
grant insert,update on public.equipment_catalog,public.equipment_assets,public.materials_catalog to authenticated;
grant select,insert,update on public.organization_equipment_inventory,public.organization_material_inventory to authenticated;
grant select,insert,update on public.equipment_reservations to authenticated;
grant select,insert on public.project_assets to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('research-assets','research-assets',false,52428800,array['image/png','image/jpeg','image/webp','model/gltf-binary','model/gltf+json','application/pdf','text/csv','application/json'])
on conflict(id) do nothing;

create policy "Users and project collaborators read research assets" on storage.objects for select to authenticated
using(bucket_id='research-assets' and (
 (split_part(name,'/',1)='users' and split_part(name,'/',2)=(select auth.uid())::text)
 or (split_part(name,'/',1)='projects' and split_part(name,'/',2) ~ '^[0-9a-fA-F-]{36}$' and private.can_access_research_project(split_part(name,'/',2)::uuid,(select auth.uid())))
));
create policy "Users and project editors upload research assets" on storage.objects for insert to authenticated
with check(bucket_id='research-assets' and (
 (split_part(name,'/',1)='users' and split_part(name,'/',2)=(select auth.uid())::text)
 or (split_part(name,'/',1)='projects' and split_part(name,'/',2) ~ '^[0-9a-fA-F-]{36}$' and private.can_edit_research_project(split_part(name,'/',2)::uuid,(select auth.uid())))
));
create policy "Users and project editors update research assets" on storage.objects for update to authenticated
using(bucket_id='research-assets' and (
 (split_part(name,'/',1)='users' and split_part(name,'/',2)=(select auth.uid())::text)
 or (split_part(name,'/',1)='projects' and split_part(name,'/',2) ~ '^[0-9a-fA-F-]{36}$' and private.can_edit_research_project(split_part(name,'/',2)::uuid,(select auth.uid())))
))
with check(bucket_id='research-assets' and (
 (split_part(name,'/',1)='users' and split_part(name,'/',2)=(select auth.uid())::text)
 or (split_part(name,'/',1)='projects' and split_part(name,'/',2) ~ '^[0-9a-fA-F-]{36}$' and private.can_edit_research_project(split_part(name,'/',2)::uuid,(select auth.uid())))
));
create policy "Users and project editors delete research assets" on storage.objects for delete to authenticated
using(bucket_id='research-assets' and (
 (split_part(name,'/',1)='users' and split_part(name,'/',2)=(select auth.uid())::text)
 or (split_part(name,'/',1)='projects' and split_part(name,'/',2) ~ '^[0-9a-fA-F-]{36}$' and private.can_edit_research_project(split_part(name,'/',2)::uuid,(select auth.uid())))
));
