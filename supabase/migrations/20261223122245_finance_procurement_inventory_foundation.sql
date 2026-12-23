-- Finance procurement, goods receipt, inventory lot and stock movement foundation.
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  supplier_id uuid not null references public.business_partners(id) on delete restrict,
  supplier_contract_id uuid references public.supplier_contracts(id) on delete restrict,
  purchase_order_number text not null,
  status text not null default 'draft'
    check (status in ('draft','submitted','approved','ordered','partially_received','received','cancelled')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  ordered_on date,
  expected_on date,
  subtotal_amount numeric(20,6) not null default 0 check (subtotal_amount >= 0),
  shipping_amount numeric(20,6) not null default 0 check (shipping_amount >= 0),
  other_cost_amount numeric(20,6) not null default 0 check (other_cost_amount >= 0),
  total_amount numeric(20,6) not null default 0 check (total_amount >= 0),
  payment_terms text,
  delivery_terms text,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table public.purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  supplier_catalog_item_id uuid not null references public.supplier_catalog_items(id) on delete restrict,
  item_name_snapshot text not null,
  sku_snapshot text,
  catalog_type text not null check (catalog_type in ('product','material','equipment')),
  product_id uuid references public.product_catalog(id) on delete restrict,
  material_id uuid references public.materials_catalog(id) on delete restrict,
  equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  quantity numeric(20,6) not null check (quantity > 0),
  unit text not null,
  unit_price numeric(20,6) not null check (unit_price >= 0),
  line_total numeric(20,6) not null check (line_total >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  constraint purchase_order_line_target_check check (
    (catalog_type='product' and product_id is not null and material_id is null and equipment_id is null)
    or (catalog_type='material' and material_id is not null and product_id is null and equipment_id is null)
    or (catalog_type='equipment' and equipment_id is not null and product_id is null and material_id is null)
  )
);

create table public.goods_receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  receipt_number text not null,
  status text not null default 'draft'
    check (status in ('draft','received','inspection_pending','accepted','partially_accepted','rejected','cancelled')),
  received_at timestamptz,
  received_by uuid references auth.users(id) on delete restrict,
  inspection_notes text,
  document_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (purchase_order_id, receipt_number)
);

create table public.inventory_lots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  catalog_type text not null check (catalog_type in ('product','material')),
  product_id uuid references public.product_catalog(id) on delete restrict,
  material_id uuid references public.materials_catalog(id) on delete restrict,
  lot_number text not null,
  supplier_lot_number text,
  manufacture_date date,
  expires_on date,
  received_quantity numeric(20,6) not null check (received_quantity > 0),
  unit text not null,
  unit_cost numeric(20,6) not null check (unit_cost >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  quality_status text not null default 'pending'
    check (quality_status in ('pending','released','quarantined','rejected','expired')),
  storage_location text,
  goods_receipt_id uuid not null references public.goods_receipts(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint inventory_lot_target_check check (
    (catalog_type='product' and product_id is not null and material_id is null)
    or (catalog_type='material' and material_id is not null and product_id is null)
  ),
  constraint inventory_lot_expiry_check check (expires_on is null or manufacture_date is null or expires_on >= manufacture_date)
);

create table public.goods_receipt_lines (
  id uuid primary key default gen_random_uuid(),
  goods_receipt_id uuid not null references public.goods_receipts(id) on delete restrict,
  purchase_order_line_id uuid not null references public.purchase_order_lines(id) on delete restrict,
  inventory_lot_id uuid references public.inventory_lots(id) on delete restrict,
  received_quantity numeric(20,6) not null check (received_quantity > 0),
  accepted_quantity numeric(20,6) not null default 0 check (accepted_quantity >= 0),
  rejected_quantity numeric(20,6) not null default 0 check (rejected_quantity >= 0),
  unit text not null,
  discrepancy_note text,
  created_at timestamptz not null default now(),
  constraint goods_receipt_line_quantities_check check (accepted_quantity + rejected_quantity <= received_quantity)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  inventory_lot_id uuid not null references public.inventory_lots(id) on delete restrict,
  movement_type text not null
    check (movement_type in ('receipt','issue','reservation','reservation_release','return','adjustment','transfer_in','transfer_out')),
  quantity_delta numeric(20,6) not null check (quantity_delta <> 0),
  unit text not null,
  source_type text,
  source_id uuid,
  reason text,
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create unique index purchase_orders_org_number_unique
  on public.purchase_orders (organization_id, purchase_order_number)
  where organization_id is not null;
create unique index purchase_orders_platform_number_unique
  on public.purchase_orders (purchase_order_number)
  where organization_id is null;
create index purchase_orders_supplier_status_idx on public.purchase_orders (supplier_id, status, created_at desc);
create index purchase_orders_org_status_idx on public.purchase_orders (organization_id, status, created_at desc);
create index purchase_order_lines_order_idx on public.purchase_order_lines (purchase_order_id);
create index purchase_order_lines_supplier_item_idx on public.purchase_order_lines (supplier_catalog_item_id);
create index goods_receipts_order_idx on public.goods_receipts (purchase_order_id, created_at desc);
create index inventory_lots_org_expiry_idx on public.inventory_lots (organization_id, expires_on) where expires_on is not null;
create index inventory_lots_material_idx on public.inventory_lots (material_id) where material_id is not null;
create index inventory_lots_product_idx on public.inventory_lots (product_id) where product_id is not null;
create index inventory_lots_receipt_idx on public.inventory_lots (goods_receipt_id);
create index goods_receipt_lines_receipt_idx on public.goods_receipt_lines (goods_receipt_id);
create index goods_receipt_lines_po_line_idx on public.goods_receipt_lines (purchase_order_line_id);
create index stock_movements_org_time_idx on public.stock_movements (organization_id, occurred_at desc);
create index stock_movements_lot_time_idx on public.stock_movements (inventory_lot_id, occurred_at desc);

alter table public.purchase_orders enable row level security;
alter table public.purchase_order_lines enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.goods_receipt_lines enable row level security;
alter table public.inventory_lots enable row level security;
alter table public.stock_movements enable row level security;

create policy "Authorized users access purchase orders"
on public.purchase_orders for all to authenticated
using (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager']))
)
with check (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager']))
);

create policy "Authorized users access purchase order lines"
on public.purchase_order_lines for all to authenticated
using (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_lines.purchase_order_id
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
      or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager']))))
)
with check (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_lines.purchase_order_id
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
      or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager']))))
);

create policy "Authorized users access goods receipts"
on public.goods_receipts for all to authenticated
using (
  exists (select 1 from public.purchase_orders po where po.id = goods_receipts.purchase_order_id
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
      or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager']))))
)
with check (
  exists (select 1 from public.purchase_orders po where po.id = goods_receipts.purchase_order_id
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
      or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager']))))
);

create policy "Authorized users access goods receipt lines"
on public.goods_receipt_lines for all to authenticated
using (
  exists (
    select 1 from public.goods_receipts gr
    join public.purchase_orders po on po.id = gr.purchase_order_id
    where gr.id = goods_receipt_lines.goods_receipt_id
      and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager'])))
  )
)
with check (
  exists (
    select 1 from public.goods_receipts gr
    join public.purchase_orders po on po.id = gr.purchase_order_id
    where gr.id = goods_receipt_lines.goods_receipt_id
      and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
        or (po.organization_id is not null and private.has_organization_role(po.organization_id, array['owner','org_admin','billing_manager'])))
  )
);

create policy "Authorized users read inventory lots"
on public.inventory_lots for select to authenticated
using (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager','lab_manager','teacher']))
);

create policy "Authorized users read stock movements"
on public.stock_movements for select to authenticated
using (
  (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  or (organization_id is not null and private.has_organization_role(organization_id, array['owner','org_admin','billing_manager','lab_manager','teacher']))
);

revoke all privileges on public.purchase_orders, public.purchase_order_lines, public.goods_receipts,
  public.goods_receipt_lines, public.inventory_lots, public.stock_movements from anon, public;
grant select, insert, update on public.purchase_orders, public.purchase_order_lines,
  public.goods_receipts, public.goods_receipt_lines to authenticated;
grant select on public.inventory_lots, public.stock_movements to authenticated;
revoke delete on public.purchase_orders, public.purchase_order_lines, public.goods_receipts,
  public.goods_receipt_lines, public.inventory_lots, public.stock_movements from anon, authenticated;

revoke insert, update on public.purchase_orders from authenticated;
grant insert (
  organization_id, supplier_id, supplier_contract_id, purchase_order_number, currency,
  ordered_on, expected_on, subtotal_amount, shipping_amount, other_cost_amount,
  total_amount, payment_terms, delivery_terms, notes
) on public.purchase_orders to authenticated;
grant update (
  supplier_id, supplier_contract_id, purchase_order_number, currency, ordered_on,
  expected_on, subtotal_amount, shipping_amount, other_cost_amount, total_amount,
  payment_terms, delivery_terms, notes
) on public.purchase_orders to authenticated;

revoke insert, update on public.goods_receipts from authenticated;
grant insert (purchase_order_id, receipt_number, received_at, received_by, inspection_notes, document_path)
  on public.goods_receipts to authenticated;
grant update (received_at, received_by, inspection_notes, document_path)
  on public.goods_receipts to authenticated;
