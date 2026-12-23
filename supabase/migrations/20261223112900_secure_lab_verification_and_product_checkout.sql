-- Restrict sensitive lab verification, order amounts and checkout state to trusted server workflows.
revoke update on public.physical_lab_profiles from authenticated;
grant update(contact_email,contact_phone,address,capabilities,accreditation_details,updated_at) on public.physical_lab_profiles to authenticated;
revoke update on public.lab_service_requests from authenticated;
grant update(status,updated_at) on public.lab_service_requests to authenticated;
revoke update on public.lab_service_orders from authenticated;
grant update(status,updated_at) on public.lab_service_orders to authenticated;
revoke update on public.carts from authenticated;
revoke update on public.cart_items from authenticated;
grant update(quantity) on public.cart_items to authenticated;
grant delete on public.cart_items to authenticated;
create policy "Cart owners remove items" on public.cart_items for delete to authenticated
using(exists(select 1 from public.carts c where c.id=cart_id and c.status='open' and (c.user_id=(select auth.uid()) or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager']::text[])))));

drop policy if exists "Requesters and labs view delivered results" on public.lab_result_deliveries;
create policy "Requesters and labs view delivered results" on public.lab_result_deliveries for select to authenticated
using(exists(select 1 from public.lab_service_orders o join public.lab_service_requests r on r.id=o.request_id join public.lab_service_catalog s on s.id=r.service_id
 where o.id=lab_result_deliveries.order_id and (o.payer_user_id=(select auth.uid()) or (o.payer_organization_id is not null and private.has_organization_role(o.payer_organization_id,array['owner','org_admin','billing_manager']::text[])) or private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))));

create or replace function private.verify_physical_lab(target_profile_id uuid,approved boolean)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid();
begin
 if actor is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'admin' then raise exception using errcode='42501',message='Global administrator access required'; end if;
 update public.physical_lab_profiles set verification_status=case when approved then 'verified' else 'rejected' end,verified_by=actor,verified_at=now(),updated_at=now() where id=target_profile_id;
 if not found then raise exception using errcode='22023',message='Physical lab profile not found'; end if;
end;$function$;
create or replace function public.verify_physical_lab(target_profile_id uuid,approved boolean)
returns void language sql security invoker set search_path='' as $function$
 select private.verify_physical_lab(target_profile_id,approved);
$function$;
revoke all on function private.verify_physical_lab(uuid,boolean) from public,anon;
grant execute on function private.verify_physical_lab(uuid,boolean) to authenticated;
revoke all on function public.verify_physical_lab(uuid,boolean) from public,anon;
grant execute on function public.verify_physical_lab(uuid,boolean) to authenticated;

create or replace function private.checkout_product_cart(target_cart_id uuid,shipping_address jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); cart_row public.carts%rowtype; new_order_id uuid; next_order_number text; total numeric(14,2); order_currency text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if jsonb_typeof(coalesce(shipping_address,'{}'::jsonb)) is distinct from 'object' then raise exception using errcode='22023',message='Shipping address must be an object'; end if;
 select * into cart_row from public.carts where id=target_cart_id and status='open' for update;
 if cart_row.id is null or (cart_row.user_id<>actor and (cart_row.organization_id is null or not private.has_organization_role(cart_row.organization_id,array['owner','org_admin','billing_manager']::text[]))) then raise exception using errcode='42501',message='Cart access denied'; end if;
 if not exists(select 1 from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active) then raise exception using errcode='22023',message='Cart is empty or contains unavailable products'; end if;
 if (select count(distinct p.currency) from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active)<>1 then raise exception using errcode='22023',message='All items in a cart must use the same currency'; end if;
 select sum(ci.quantity*p.unit_price),min(p.currency) into total,order_currency from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active;
 next_order_number:='MC-'||to_char(now(),'YYYYMMDDHH24MISS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,8);
 insert into public.product_orders(order_number,user_id,organization_id,status,payment_status,subtotal_amount,shipping_amount,total_amount,currency,shipping_address)
 values(next_order_number,cart_row.user_id,cart_row.organization_id,'placed','unpaid',total,0,total,order_currency,coalesce(shipping_address,'{}'::jsonb)) returning id into new_order_id;
 insert into public.order_items(order_id,product_id,sku_snapshot,title_snapshot,unit_price,quantity,line_total)
 select new_order_id,p.id,p.sku,p.title,p.unit_price,ci.quantity,p.unit_price*ci.quantity from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active;
 update public.carts set status='checked_out',updated_at=now() where id=cart_row.id;
 insert into public.product_order_events(order_id,actor_user_id,event_type,new_status,note) values(new_order_id,actor,'order_placed','placed','Order created from cart');
 return new_order_id;
end;$function$;

create or replace function private.capture_product_order_status_event()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 if old.status is distinct from new.status or old.payment_status is distinct from new.payment_status then
  insert into public.product_order_events(order_id,event_type,previous_status,new_status,note,metadata)
  values(new.id,'order_status_changed',old.status,new.status,'Order status changed',jsonb_build_object('previous_payment_status',old.payment_status,'payment_status',new.payment_status));
 end if;
 return new;
end;$function$;
create trigger product_order_status_event after update of status,payment_status on public.product_orders for each row execute function private.capture_product_order_status_event();
