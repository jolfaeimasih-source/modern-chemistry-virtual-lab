create table public.business_partners (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid null references public.organizations(id) on delete restrict,
  partner_type text not null check (partner_type in ('supplier','customer','both')),
  supplier_role text null check (supplier_role in ('manufacturer','importer','distributor','reseller','service_provider','other')),
  legal_name text not null,
  display_name text not null,
  registration_number text,
  country_code char(2),
  website text,
  email text,
  phone text,
  address jsonb not null default '{}'::jsonb,
  tax_profile jsonb not null default '{}'::jsonb,
  notes text,
  status text not null default 'active' check (status in ('active','inactive','under_review','blocked')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table public.supplier_catalog_items (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.business_partners(id) on delete restrict,
  catalog_type text not null check (catalog_type in ('product','material','equipment')),
  product_id uuid references public.product_catalog(id) on delete restrict,
  material_id uuid references public.materials_catalog(id) on delete restrict,
  equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  supplier_sku text,
  supplier_item_name text not null,
  brand text,
  manufacturer_name text,
  country_of_origin char(2),
  grade text,
  purity text,
  pack_size numeric(20,6) check (pack_size is null or pack_size > 0),
  pack_unit text,
  minimum_order_quantity numeric(20,6) not null default 1 check (minimum_order_quantity > 0),
  lead_time_days integer check (lead_time_days is null or lead_time_days >= 0),
  quality_documents jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint supplier_catalog_item_target_check check (
    (catalog_type = 'product' and product_id is not null and material_id is null and equipment_id is null)
    or (catalog_type = 'material' and material_id is not null and product_id is null and equipment_id is null)
    or (catalog_type = 'equipment' and equipment_id is not null and product_id is null and material_id is null)
  ),
  unique (supplier_id, catalog_type, product_id, material_id, equipment_id)
);

create table public.supplier_quotes (
  id uuid primary key default gen_random_uuid(),
  supplier_catalog_item_id uuid not null references public.supplier_catalog_items(id) on delete restrict,
  quoted_unit_price numeric(20,6) not null check (quoted_unit_price >= 0),
  currency text not null default 'IRR' check (currency ~ '^[A-Z]{3}$'),
  minimum_quantity numeric(20,6) not null default 1 check (minimum_quantity > 0),
  valid_from date not null default current_date,
  valid_until date,
  estimated_lead_time_days integer check (estimated_lead_time_days is null or estimated_lead_time_days >= 0),
  payment_terms text,
  shipping_terms text,
  source_reference text,
  notes text,
  status text not null default 'active' check (status in ('active','expired','superseded','withdrawn')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint supplier_quote_dates_check check (valid_until is null or valid_until >= valid_from)
);

create table public.supplier_contracts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.business_partners(id) on delete restrict,
  contract_number text not null,
  title text not null,
  status text not null default 'draft' check (status in ('draft','under_review','active','suspended','expired','terminated')),
  currency text not null default 'IRR' check (currency ~ '^[A-Z]{3}$'),
  starts_on date,
  ends_on date,
  committed_value numeric(20,6) check (committed_value is null or committed_value >= 0),
  payment_terms text,
  delivery_terms text,
  terms jsonb not null default '{}'::jsonb,
  document_path text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint supplier_contract_dates_check check (ends_on is null or starts_on is null or ends_on >= starts_on),
  unique (supplier_id, contract_number)
);

create index business_partners_org_status_idx on public.business_partners (organization_id, status);
create index supplier_catalog_items_supplier_active_idx on public.supplier_catalog_items (supplier_id, active);
create index supplier_catalog_items_product_idx on public.supplier_catalog_items (product_id) where product_id is not null;
create index supplier_catalog_items_material_idx on public.supplier_catalog_items (material_id) where material_id is not null;
create index supplier_catalog_items_equipment_idx on public.supplier_catalog_items (equipment_id) where equipment_id is not null;
create index supplier_quotes_item_validity_idx on public.supplier_quotes (supplier_catalog_item_id, status, valid_from, valid_until);
create index supplier_contracts_supplier_status_idx on public.supplier_contracts (supplier_id, status);

alter table public.business_partners enable row level security;
alter table public.supplier_catalog_items enable row level security;
alter table public.supplier_quotes enable row level security;
alter table public.supplier_contracts enable row level security;

create policy "Global admins manage platform business partners"
on public.business_partners for all to authenticated
using (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager']))
)
with check (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager']))
);

create policy "Authorized users manage supplier catalog items"
on public.supplier_catalog_items for all to authenticated
using (
  exists (
    select 1 from public.business_partners bp
    where bp.id = supplier_catalog_items.supplier_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
)
with check (
  exists (
    select 1 from public.business_partners bp
    where bp.id = supplier_catalog_items.supplier_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
);

create policy "Authorized users manage supplier quotes"
on public.supplier_quotes for all to authenticated
using (
  exists (
    select 1
    from public.supplier_catalog_items sci
    join public.business_partners bp on bp.id = sci.supplier_id
    where sci.id = supplier_quotes.supplier_catalog_item_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
)
with check (
  exists (
    select 1
    from public.supplier_catalog_items sci
    join public.business_partners bp on bp.id = sci.supplier_id
    where sci.id = supplier_quotes.supplier_catalog_item_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
);

create policy "Authorized users manage supplier contracts"
on public.supplier_contracts for all to authenticated
using (
  exists (
    select 1 from public.business_partners bp
    where bp.id = supplier_contracts.supplier_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
)
with check (
  exists (
    select 1 from public.business_partners bp
    where bp.id = supplier_contracts.supplier_id
      and (
        ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (bp.organization_id is not null and private.has_organization_role(bp.organization_id, array['owner','org_admin','billing_manager']))
      )
  )
);

grant select, insert, update on public.business_partners to authenticated;
grant select, insert, update on public.supplier_catalog_items to authenticated;
grant select, insert, update on public.supplier_quotes to authenticated;
grant select, insert, update on public.supplier_contracts to authenticated;
revoke delete on public.business_partners, public.supplier_catalog_items, public.supplier_quotes, public.supplier_contracts from anon, authenticated;
