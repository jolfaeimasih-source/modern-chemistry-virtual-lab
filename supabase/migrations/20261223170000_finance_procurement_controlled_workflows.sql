-- Controlled purchase order lifecycle and atomic goods receipt posting.
create or replace function private.finance_guard_purchase_order_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft'
     and current_setting('app.finance_workflow_authorized', true) is distinct from 'on' then
    raise exception using errcode='42501', message='Submitted purchase orders can only be changed through the controlled workflow';
  end if;
  return new;
end;
$$;

create or replace function private.finance_guard_purchase_order_line_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_currency text;
begin
  select po.status, po.currency into v_status, v_currency
  from public.purchase_orders po
  where po.id = new.purchase_order_id
  for update;
  if v_status is null then
    raise exception using errcode='23503', message='Purchase order not found';
  end if;
  if v_status <> 'draft'
     and current_setting('app.finance_workflow_authorized', true) is distinct from 'on' then
    raise exception using errcode='42501', message='Purchase order lines are locked after submission';
  end if;
  if new.currency <> v_currency then
    raise exception using errcode='22023', message='Purchase order line currency must match its purchase order';
  end if;
  new.line_total := round(new.quantity * new.unit_price, 6);
  return new;
end;
$$;

create trigger finance_purchase_order_write_guard
before update on public.purchase_orders
for each row execute function private.finance_guard_purchase_order_write();

create trigger finance_purchase_order_line_write_guard
before insert or update on public.purchase_order_lines
for each row execute function private.finance_guard_purchase_order_line_write();

create or replace function private.finance_submit_purchase_order(target_purchase_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  po public.purchase_orders%rowtype;
  v_subtotal numeric(20,6);
  v_authorized boolean;
begin
  if actor is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;
  select * into po from public.purchase_orders where id=target_purchase_order_id for update;
  if po.id is null then
    raise exception using errcode='P0002', message='Purchase order not found';
  end if;
  v_authorized := ((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (po.organization_id is not null and private.has_organization_role(po.organization_id,array['owner','org_admin','billing_manager']::text[]));
  if not coalesce(v_authorized,false) then
    raise exception using errcode='42501', message='Purchase order permission denied';
  end if;
  if po.status <> 'draft' then
    raise exception using errcode='22023', message='Only draft purchase orders can be submitted';
  end if;
  if not exists(select 1 from public.purchase_order_lines pol where pol.purchase_order_id=po.id) then
    raise exception using errcode='22023', message='A purchase order must contain at least one line';
  end if;
  if exists(select 1 from public.purchase_order_lines pol where pol.purchase_order_id=po.id and pol.currency<>po.currency) then
    raise exception using errcode='22023', message='All purchase order lines must use the purchase order currency';
  end if;
  select coalesce(sum(pol.line_total),0) into v_subtotal
  from public.purchase_order_lines pol where pol.purchase_order_id=po.id;
  perform set_config('app.finance_workflow_authorized','on',true);
  update public.purchase_orders
  set subtotal_amount=v_subtotal,
      total_amount=v_subtotal+shipping_amount+other_cost_amount,
      status='submitted',
      updated_at=now()
  where id=po.id;
  return po.id;
end;
$$;

create or replace function private.finance_approve_purchase_order(target_purchase_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  po public.purchase_orders%rowtype;
  v_authorized boolean;
begin
  if actor is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;
  select * into po from public.purchase_orders where id=target_purchase_order_id for update;
  if po.id is null then
    raise exception using errcode='P0002', message='Purchase order not found';
  end if;
  v_authorized := ((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (po.organization_id is not null and private.has_organization_role(po.organization_id,array['owner','org_admin','billing_manager']::text[]));
  if not coalesce(v_authorized,false) then
    raise exception using errcode='42501', message='Purchase order approval permission denied';
  end if;
  if po.status <> 'submitted' then
    raise exception using errcode='22023', message='Only submitted purchase orders can be approved';
  end if;
  if po.created_by=actor then
    raise exception using errcode='42501', message='Purchase orders require an independent approver';
  end if;
  perform set_config('app.finance_workflow_authorized','on',true);
  update public.purchase_orders
  set status='approved',approved_by=actor,approved_at=now(),updated_at=now()
  where id=po.id;
  return po.id;
end;
$$;

create or replace function private.finance_mark_purchase_order_ordered(target_purchase_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  po public.purchase_orders%rowtype;
  v_authorized boolean;
begin
  if actor is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;
  select * into po from public.purchase_orders where id=target_purchase_order_id for update;
  if po.id is null then
    raise exception using errcode='P0002', message='Purchase order not found';
  end if;
  v_authorized := ((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (po.organization_id is not null and private.has_organization_role(po.organization_id,array['owner','org_admin','billing_manager']::text[]));
  if not coalesce(v_authorized,false) then
    raise exception using errcode='42501', message='Purchase order permission denied';
  end if;
  if po.status <> 'approved' then
    raise exception using errcode='22023', message='Only approved purchase orders can be marked ordered';
  end if;
  perform set_config('app.finance_workflow_authorized','on',true);
  update public.purchase_orders
  set status='ordered',ordered_on=coalesce(ordered_on,current_date),updated_at=now()
  where id=po.id;
  return po.id;
end;
$$;

create or replace function private.finance_record_goods_receipt(
  target_purchase_order_id uuid,
  target_receipt_number text,
  target_lines jsonb,
  target_inspection_notes text default null,
  target_document_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  po public.purchase_orders%rowtype;
  po_line public.purchase_order_lines%rowtype;
  item jsonb;
  receipt_id uuid;
  lot_id uuid;
  line_id uuid;
  v_authorized boolean;
  v_received numeric(20,6);
  v_accepted numeric(20,6);
  v_rejected numeric(20,6);
  v_prior_received numeric(20,6);
  v_unit_cost numeric(20,6);
  v_lot_number text;
  v_status text;
  v_has_outstanding boolean;
  v_total_received numeric(20,6) := 0;
  v_total_accepted numeric(20,6) := 0;
  v_total_rejected numeric(20,6) := 0;
begin
  if actor is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;
  if nullif(trim(coalesce(target_receipt_number,'')),'') is null or length(target_receipt_number)>100 then
    raise exception using errcode='22023', message='A valid receipt number is required';
  end if;
  if jsonb_typeof(target_lines) is distinct from 'array' then
    raise exception using errcode='22023', message='Goods receipt lines must be a JSON array';
  end if;
  if jsonb_array_length(target_lines)=0 then
    raise exception using errcode='22023', message='At least one goods receipt line is required';
  end if;

  select * into po from public.purchase_orders where id=target_purchase_order_id for update;
  if po.id is null then
    raise exception using errcode='P0002', message='Purchase order not found';
  end if;
  v_authorized := ((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (po.organization_id is not null and private.has_organization_role(po.organization_id,array['owner','org_admin','billing_manager','lab_manager']::text[]));
  if not coalesce(v_authorized,false) then
    raise exception using errcode='42501', message='Goods receipt permission denied';
  end if;
  if po.status not in ('ordered','partially_received') then
    raise exception using errcode='22023', message='Only ordered or partially received purchase orders can receive goods';
  end if;

  insert into public.goods_receipts(purchase_order_id,receipt_number,status,inspection_notes,document_path)
  values(po.id,trim(target_receipt_number),'draft',nullif(left(trim(coalesce(target_inspection_notes,'')),4000),''),nullif(trim(coalesce(target_document_path,'')),''))
  returning id into receipt_id;

  for item in select value from jsonb_array_elements(target_lines)
  loop
    if nullif(item->>'purchase_order_line_id','') is null then
      raise exception using errcode='22023', message='Each receipt line requires a purchase order line id';
    end if;
    select * into po_line
    from public.purchase_order_lines
    where id=(item->>'purchase_order_line_id')::uuid and purchase_order_id=po.id
    for update;
    if po_line.id is null then
      raise exception using errcode='22023', message='Receipt line does not belong to this purchase order';
    end if;

    v_received := (item->>'received_quantity')::numeric;
    v_accepted := coalesce(nullif(item->>'accepted_quantity','')::numeric,0);
    v_rejected := coalesce(nullif(item->>'rejected_quantity','')::numeric,0);
    if v_received is null or v_received<=0 or v_accepted<0 or v_rejected<0 or v_accepted+v_rejected<>v_received then
      raise exception using errcode='22023', message='Every received unit must be classified as accepted or rejected';
    end if;
    if coalesce(item->>'unit',po_line.unit)<>po_line.unit then
      raise exception using errcode='22023', message='Receipt unit must match the purchase order line';
    end if;

    select coalesce(sum(grl.received_quantity),0) into v_prior_received
    from public.goods_receipt_lines grl
    join public.goods_receipts gr on gr.id=grl.goods_receipt_id
    where grl.purchase_order_line_id=po_line.id and gr.status<>'cancelled';
    if v_prior_received+v_received>po_line.quantity then
      raise exception using errcode='22023', message='Received quantity exceeds the ordered quantity';
    end if;

    lot_id := null;
    if v_accepted>0 and po_line.catalog_type in ('product','material') then
      v_lot_number := nullif(trim(coalesce(item->>'lot_number','')),'');
      if v_lot_number is null then
        raise exception using errcode='22023', message='Accepted product or material quantity requires a lot number';
      end if;
      v_unit_cost := coalesce(nullif(item->>'unit_cost','')::numeric,po_line.unit_price);
      if v_unit_cost<0 then
        raise exception using errcode='22023', message='Lot unit cost cannot be negative';
      end if;
      insert into public.inventory_lots(
        organization_id,catalog_type,product_id,material_id,lot_number,supplier_lot_number,
        manufacture_date,expires_on,received_quantity,unit,unit_cost,currency,quality_status,
        storage_location,goods_receipt_id
      )
      values(
        po.organization_id,po_line.catalog_type,po_line.product_id,po_line.material_id,v_lot_number,
        nullif(trim(coalesce(item->>'supplier_lot_number','')),''),
        nullif(item->>'manufacture_date','')::date,nullif(item->>'expires_on','')::date,
        v_accepted,po_line.unit,v_unit_cost,po.currency,'pending',
        nullif(trim(coalesce(item->>'storage_location','')),''),receipt_id
      )
      returning id into lot_id;
      insert into public.stock_movements(
        organization_id,inventory_lot_id,movement_type,quantity_delta,unit,source_type,source_id,reason,created_by
      )
      values(po.organization_id,lot_id,'receipt',v_accepted,po_line.unit,'goods_receipt',receipt_id,
        'Goods receipt '||trim(target_receipt_number),actor);
    end if;

    insert into public.goods_receipt_lines(
      goods_receipt_id,purchase_order_line_id,inventory_lot_id,received_quantity,accepted_quantity,rejected_quantity,unit,discrepancy_note
    )
    values(
      receipt_id,po_line.id,lot_id,v_received,v_accepted,v_rejected,po_line.unit,
      nullif(left(trim(coalesce(item->>'discrepancy_note','')),2000),'')
    )
    returning id into line_id;

    v_total_received := v_total_received+v_received;
    v_total_accepted := v_total_accepted+v_accepted;
    v_total_rejected := v_total_rejected+v_rejected;
  end loop;

  if v_total_accepted=0 and v_total_rejected>0 then
    v_status := 'rejected';
  elsif v_total_accepted=v_total_received and v_total_rejected=0 then
    v_status := 'accepted';
  else
    v_status := 'partially_accepted';
  end if;

  update public.goods_receipts
  set status=v_status,received_at=now(),received_by=actor,updated_at=now()
  where id=receipt_id;

  select exists(
    select 1
    from public.purchase_order_lines pol
    where pol.purchase_order_id=po.id
      and coalesce((
        select sum(grl.received_quantity)
        from public.goods_receipt_lines grl
        join public.goods_receipts gr on gr.id=grl.goods_receipt_id
        where grl.purchase_order_line_id=pol.id and gr.status<>'cancelled'
      ),0)<pol.quantity
  ) into v_has_outstanding;

  perform set_config('app.finance_workflow_authorized','on',true);
  update public.purchase_orders
  set status=case when v_has_outstanding then 'partially_received' else 'received' end,
      updated_at=now()
  where id=po.id;

  return receipt_id;
end;
$$;

create or replace function public.submit_purchase_order(target_purchase_order_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.finance_submit_purchase_order(target_purchase_order_id); $$;

create or replace function public.approve_purchase_order(target_purchase_order_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.finance_approve_purchase_order(target_purchase_order_id); $$;

create or replace function public.mark_purchase_order_ordered(target_purchase_order_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.finance_mark_purchase_order_ordered(target_purchase_order_id); $$;

create or replace function public.record_goods_receipt(
  target_purchase_order_id uuid,
  target_receipt_number text,
  target_lines jsonb,
  target_inspection_notes text default null,
  target_document_path text default null
)
returns uuid language sql security invoker set search_path=''
as $$
  select private.finance_record_goods_receipt(
    target_purchase_order_id,target_receipt_number,target_lines,target_inspection_notes,target_document_path
  );
$$;

revoke all on function private.finance_guard_purchase_order_write() from public,anon,authenticated;
revoke all on function private.finance_guard_purchase_order_line_write() from public,anon,authenticated;
revoke all on function private.finance_submit_purchase_order(uuid) from public,anon;
revoke all on function private.finance_approve_purchase_order(uuid) from public,anon;
revoke all on function private.finance_mark_purchase_order_ordered(uuid) from public,anon;
revoke all on function private.finance_record_goods_receipt(uuid,text,jsonb,text,text) from public,anon;

grant execute on function private.finance_submit_purchase_order(uuid) to authenticated;
grant execute on function private.finance_approve_purchase_order(uuid) to authenticated;
grant execute on function private.finance_mark_purchase_order_ordered(uuid) to authenticated;
grant execute on function private.finance_record_goods_receipt(uuid,text,jsonb,text,text) to authenticated;

revoke all on function public.submit_purchase_order(uuid) from public,anon;
revoke all on function public.approve_purchase_order(uuid) from public,anon;
revoke all on function public.mark_purchase_order_ordered(uuid) from public,anon;
revoke all on function public.record_goods_receipt(uuid,text,jsonb,text,text) from public,anon;
grant execute on function public.submit_purchase_order(uuid) to authenticated;
grant execute on function public.approve_purchase_order(uuid) to authenticated;
grant execute on function public.mark_purchase_order_ordered(uuid) to authenticated;
grant execute on function public.record_goods_receipt(uuid,text,jsonb,text,text) to authenticated;

revoke insert,update on public.goods_receipts from anon,authenticated;
grant select on public.goods_receipts to authenticated;
revoke insert,update on public.goods_receipt_lines from anon,authenticated;
grant select on public.goods_receipt_lines to authenticated;

-- The original procurement migration left inherited write grants on these ledgers.
revoke all privileges on public.inventory_lots,public.stock_movements from anon,public,authenticated;
grant select on public.inventory_lots,public.stock_movements to authenticated;
