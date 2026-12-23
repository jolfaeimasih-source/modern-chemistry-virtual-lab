-- Validate that purchase, receipt, lot and movement references stay in scope.
create or replace function private.finance_validate_purchase_order_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_supplier_org uuid;
begin
  select bp.organization_id into v_supplier_org
  from public.business_partners bp
  where bp.id = new.supplier_id;
  if not found then raise exception 'Supplier does not exist'; end if;
  if v_supplier_org is not null and v_supplier_org is distinct from new.organization_id then
    raise exception 'Supplier is outside purchase order organization';
  end if;
  if new.supplier_contract_id is not null and not exists (
    select 1 from public.supplier_contracts sc
    where sc.id = new.supplier_contract_id and sc.supplier_id = new.supplier_id
  ) then
    raise exception 'Supplier contract does not belong to selected supplier';
  end if;
  return new;
end;
$$;

create or replace function private.finance_validate_purchase_order_line_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_po_supplier uuid;
  v_item_supplier uuid;
  v_item_type text;
  v_product uuid;
  v_material uuid;
  v_equipment uuid;
begin
  select po.supplier_id into v_po_supplier
  from public.purchase_orders po where po.id = new.purchase_order_id;
  select sci.supplier_id, sci.catalog_type, sci.product_id, sci.material_id, sci.equipment_id
    into v_item_supplier, v_item_type, v_product, v_material, v_equipment
  from public.supplier_catalog_items sci where sci.id = new.supplier_catalog_item_id;
  if v_po_supplier is null or v_item_supplier is null or v_po_supplier <> v_item_supplier then
    raise exception 'Supplier catalog item does not match purchase order supplier';
  end if;
  if new.catalog_type <> v_item_type
    or new.product_id is distinct from v_product
    or new.material_id is distinct from v_material
    or new.equipment_id is distinct from v_equipment then
    raise exception 'Purchase order line catalog snapshot does not match supplier catalog item';
  end if;
  return new;
end;
$$;

create or replace function private.finance_validate_goods_receipt_line_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_receipt_po uuid;
  v_line_po uuid;
  v_lot_receipt uuid;
begin
  select gr.purchase_order_id into v_receipt_po
  from public.goods_receipts gr where gr.id = new.goods_receipt_id;
  select pol.purchase_order_id into v_line_po
  from public.purchase_order_lines pol where pol.id = new.purchase_order_line_id;
  if v_receipt_po is null or v_line_po is null or v_receipt_po <> v_line_po then
    raise exception 'Receipt line must reference a purchase order line from the same order';
  end if;
  if new.inventory_lot_id is not null then
    select il.goods_receipt_id into v_lot_receipt
    from public.inventory_lots il where il.id = new.inventory_lot_id;
    if v_lot_receipt is distinct from new.goods_receipt_id then
      raise exception 'Inventory lot must belong to the same goods receipt';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.finance_validate_stock_movement_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_lot_org uuid;
begin
  select il.organization_id into v_lot_org
  from public.inventory_lots il where il.id = new.inventory_lot_id;
  if not found or v_lot_org is distinct from new.organization_id then
    raise exception 'Stock movement organization must match inventory lot';
  end if;
  return new;
end;
$$;

revoke all on function private.finance_validate_purchase_order_scope() from public, anon, authenticated;
revoke all on function private.finance_validate_purchase_order_line_scope() from public, anon, authenticated;
revoke all on function private.finance_validate_goods_receipt_line_scope() from public, anon, authenticated;
revoke all on function private.finance_validate_stock_movement_scope() from public, anon, authenticated;

create trigger finance_purchase_order_scope_guard
before insert or update of organization_id, supplier_id, supplier_contract_id
on public.purchase_orders
for each row execute function private.finance_validate_purchase_order_scope();

create trigger finance_purchase_order_line_scope_guard
before insert or update of purchase_order_id, supplier_catalog_item_id, catalog_type, product_id, material_id, equipment_id
on public.purchase_order_lines
for each row execute function private.finance_validate_purchase_order_line_scope();

create trigger finance_goods_receipt_line_scope_guard
before insert or update of goods_receipt_id, purchase_order_line_id, inventory_lot_id
on public.goods_receipt_lines
for each row execute function private.finance_validate_goods_receipt_line_scope();

create trigger finance_stock_movement_scope_guard
before insert or update of organization_id, inventory_lot_id
on public.stock_movements
for each row execute function private.finance_validate_stock_movement_scope();
