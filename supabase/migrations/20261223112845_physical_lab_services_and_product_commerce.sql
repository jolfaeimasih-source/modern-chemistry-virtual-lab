-- Physical laboratory services and product commerce foundations.
create table public.physical_lab_profiles(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null unique references public.organizations(id) on delete cascade,
 verification_status text not null default 'pending' check(verification_status in('pending','verified','suspended','rejected')),
 contact_email text,contact_phone text,address text,capabilities jsonb not null default '[]'::jsonb check(jsonb_typeof(capabilities)='array'),
 accreditation_details jsonb not null default '{}'::jsonb check(jsonb_typeof(accreditation_details)='object'),
 verified_by uuid references auth.users(id) on delete set null,verified_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index physical_lab_profiles_status_idx on public.physical_lab_profiles(verification_status);

create table public.lab_service_catalog(
 id uuid primary key default gen_random_uuid(),lab_organization_id uuid not null references public.organizations(id) on delete cascade,
 service_name text not null,service_category text not null,description text,requirements jsonb not null default '{}'::jsonb check(jsonb_typeof(requirements)='object'),
 price_amount numeric(14,2),currency text not null default 'IRR',estimated_turnaround_hours integer check(estimated_turnaround_hours is null or estimated_turnaround_hours>0),
 active boolean not null default true,created_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index lab_service_catalog_lab_active_idx on public.lab_service_catalog(lab_organization_id,active);
create index lab_service_catalog_category_idx on public.lab_service_catalog(service_category,active);

create table public.lab_service_availability(
 id uuid primary key default gen_random_uuid(),service_id uuid not null references public.lab_service_catalog(id) on delete cascade,
 available_from timestamptz not null,available_until timestamptz not null,capacity integer not null default 1 check(capacity>0),
 reserved_capacity integer not null default 0 check(reserved_capacity>=0),status text not null default 'open' check(status in('open','closed')),
 created_at timestamptz not null default now(),check(available_until>available_from),check(reserved_capacity<=capacity)
);
create index lab_service_availability_service_time_idx on public.lab_service_availability(service_id,available_from,available_until);

create table public.lab_service_requests(
 id uuid primary key default gen_random_uuid(),service_id uuid not null references public.lab_service_catalog(id) on delete restrict,
 requester_user_id uuid not null references auth.users(id) on delete restrict,
 requester_organization_id uuid references public.organizations(id) on delete set null,
 project_id uuid references public.research_projects(id) on delete set null,
 sample_description text,requested_quantity numeric(14,4) not null default 1 check(requested_quantity>0),
 requested_due_at timestamptz,status text not null default 'submitted' check(status in('submitted','under_review','quoted','accepted','in_progress','completed','cancelled','rejected')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index lab_service_requests_requester_idx on public.lab_service_requests(requester_user_id,status,created_at desc);
create index lab_service_requests_org_idx on public.lab_service_requests(requester_organization_id,status);
create index lab_service_requests_service_idx on public.lab_service_requests(service_id,status,created_at desc);
create index lab_service_requests_project_idx on public.lab_service_requests(project_id);

create table public.lab_service_quotes(
 id uuid primary key default gen_random_uuid(),request_id uuid not null references public.lab_service_requests(id) on delete cascade,
 quoted_by uuid not null references auth.users(id) on delete restrict,amount numeric(14,2) not null check(amount>=0),
 currency text not null default 'IRR',valid_until timestamptz,notes text,status text not null default 'pending' check(status in('pending','accepted','rejected','expired','withdrawn')),
 created_at timestamptz not null default now()
);
create index lab_service_quotes_request_idx on public.lab_service_quotes(request_id,status);
create index lab_service_quotes_quoted_by_idx on public.lab_service_quotes(quoted_by);

create table public.lab_service_orders(
 id uuid primary key default gen_random_uuid(),request_id uuid not null references public.lab_service_requests(id) on delete restrict,
 quote_id uuid not null unique references public.lab_service_quotes(id) on delete restrict,
 payer_user_id uuid not null references auth.users(id) on delete restrict,payer_organization_id uuid references public.organizations(id) on delete set null,
 status text not null default 'confirmed' check(status in('confirmed','sample_pending','in_progress','completed','cancelled')),
 total_amount numeric(14,2) not null check(total_amount>=0),currency text not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index lab_service_orders_payer_idx on public.lab_service_orders(payer_user_id,status,created_at desc);
create index lab_service_orders_org_idx on public.lab_service_orders(payer_organization_id,status);

create table public.lab_result_deliveries(
 id uuid primary key default gen_random_uuid(),order_id uuid not null references public.lab_service_orders(id) on delete cascade,
 delivered_by uuid not null references auth.users(id) on delete restrict,report_storage_path text,summary text,
 result_metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(result_metadata)='object'),
 delivered_at timestamptz not null default now()
);
create index lab_result_deliveries_order_idx on public.lab_result_deliveries(order_id,delivered_at desc);
create index lab_result_deliveries_delivered_by_idx on public.lab_result_deliveries(delivered_by);

create table public.product_catalog(
 id uuid primary key default gen_random_uuid(),sku text not null unique,title text not null,description text,category text,
 unit_label text not null default 'عدد',unit_price numeric(14,2) not null check(unit_price>=0),currency text not null default 'IRR',
 specifications jsonb not null default '{}'::jsonb check(jsonb_typeof(specifications)='object'),
 active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index product_catalog_category_active_idx on public.product_catalog(category,active);
create index product_catalog_title_idx on public.product_catalog(title);

create table public.carts(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 organization_id uuid references public.organizations(id) on delete set null,
 status text not null default 'open' check(status in('open','checked_out','abandoned')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index carts_user_status_idx on public.carts(user_id,status);
create index carts_org_status_idx on public.carts(organization_id,status);

create table public.cart_items(
 id uuid primary key default gen_random_uuid(),cart_id uuid not null references public.carts(id) on delete cascade,
 product_id uuid not null references public.product_catalog(id) on delete restrict,
 quantity numeric(14,3) not null check(quantity>0),created_at timestamptz not null default now(),
 unique(cart_id,product_id)
);
create index cart_items_product_idx on public.cart_items(product_id);

create table public.product_orders(
 id uuid primary key default gen_random_uuid(),order_number text not null unique,
 user_id uuid not null references auth.users(id) on delete restrict,
 organization_id uuid references public.organizations(id) on delete set null,
 status text not null default 'placed' check(status in('placed','confirmed','processing','shipped','delivered','cancelled','refunded')),
 payment_status text not null default 'unpaid' check(payment_status in('unpaid','pending','paid','failed','refunded')),
 subtotal_amount numeric(14,2) not null check(subtotal_amount>=0),shipping_amount numeric(14,2) not null default 0 check(shipping_amount>=0),
 total_amount numeric(14,2) not null check(total_amount>=0),currency text not null,
 shipping_address jsonb not null default '{}'::jsonb check(jsonb_typeof(shipping_address)='object'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index product_orders_user_idx on public.product_orders(user_id,status,created_at desc);
create index product_orders_org_idx on public.product_orders(organization_id,status,created_at desc);

create table public.order_items(
 id uuid primary key default gen_random_uuid(),order_id uuid not null references public.product_orders(id) on delete cascade,
 product_id uuid references public.product_catalog(id) on delete set null,
 sku_snapshot text not null,title_snapshot text not null,unit_price numeric(14,2) not null check(unit_price>=0),
 quantity numeric(14,3) not null check(quantity>0),line_total numeric(14,2) not null check(line_total>=0),
 created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_product_idx on public.order_items(product_id);

create table public.product_order_events(
 id uuid primary key default gen_random_uuid(),order_id uuid not null references public.product_orders(id) on delete cascade,
 actor_user_id uuid references auth.users(id) on delete set null,event_type text not null,previous_status text,new_status text,
 note text,metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),created_at timestamptz not null default now()
);
create index product_order_events_order_idx on public.product_order_events(order_id,created_at desc);
create index product_order_events_actor_idx on public.product_order_events(actor_user_id);

create table public.payment_transactions(
 id uuid primary key default gen_random_uuid(),order_type text not null check(order_type in('product','lab_service')),
 order_id uuid not null,provider text not null,external_reference text,amount numeric(14,2) not null check(amount>=0),
 currency text not null,status text not null default 'pending' check(status in('pending','succeeded','failed','refunded')),
 provider_metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(provider_metadata)='object'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index payment_transactions_order_idx on public.payment_transactions(order_type,order_id,status);
create index payment_transactions_external_ref_idx on public.payment_transactions(provider,external_reference);

alter table public.physical_lab_profiles enable row level security;
alter table public.lab_service_catalog enable row level security;
alter table public.lab_service_availability enable row level security;
alter table public.lab_service_requests enable row level security;
alter table public.lab_service_quotes enable row level security;
alter table public.lab_service_orders enable row level security;
alter table public.lab_result_deliveries enable row level security;
alter table public.product_catalog enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.product_orders enable row level security;
alter table public.order_items enable row level security;
alter table public.product_order_events enable row level security;
alter table public.payment_transactions enable row level security;

create policy "Verified labs visible to authenticated users" on public.physical_lab_profiles for select to authenticated using(verification_status='verified');
create policy "Lab managers manage their profile" on public.physical_lab_profiles for all to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Verified lab services visible" on public.lab_service_catalog for select to authenticated using(active and exists(select 1 from public.physical_lab_profiles p where p.organization_id=lab_organization_id and p.verification_status='verified'));
create policy "Lab managers manage services" on public.lab_service_catalog for all to authenticated using(private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Verified lab availability visible" on public.lab_service_availability for select to authenticated using(status='open' and exists(select 1 from public.lab_service_catalog s join public.physical_lab_profiles p on p.organization_id=s.lab_organization_id where s.id=service_id and s.active and p.verification_status='verified'));
create policy "Lab managers manage availability" on public.lab_service_availability for all to authenticated using(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))) with check(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));

create policy "Requesters and labs view service requests" on public.lab_service_requests for select to authenticated using(requester_user_id=(select auth.uid()) or (requester_organization_id is not null and private.is_organization_member(requester_organization_id)) or exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));
create policy "Authenticated users submit service requests" on public.lab_service_requests for insert to authenticated with check(requester_user_id=(select auth.uid()) and (requester_organization_id is null or private.is_organization_member(requester_organization_id)) and (project_id is null or private.can_access_research_project(project_id,(select auth.uid()))) and exists(select 1 from public.lab_service_catalog s join public.physical_lab_profiles p on p.organization_id=s.lab_organization_id where s.id=service_id and s.active and p.verification_status='verified'));
create policy "Lab managers update service requests" on public.lab_service_requests for update to authenticated using(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))) with check(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));

create policy "Requesters and labs view quotes" on public.lab_service_quotes for select to authenticated using(exists(select 1 from public.lab_service_requests r join public.lab_service_catalog s on s.id=r.service_id where r.id=request_id and (r.requester_user_id=(select auth.uid()) or private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))));
create policy "Lab managers create quotes" on public.lab_service_quotes for insert to authenticated with check(quoted_by=(select auth.uid()) and exists(select 1 from public.lab_service_requests r join public.lab_service_catalog s on s.id=r.service_id where r.id=request_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));
create policy "Requesters and labs view service orders" on public.lab_service_orders for select to authenticated using(payer_user_id=(select auth.uid()) or (payer_organization_id is not null and private.has_organization_role(payer_organization_id,array['owner','org_admin','billing_manager']::text[])) or exists(select 1 from public.lab_service_requests r join public.lab_service_catalog s on s.id=r.service_id where r.id=request_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));
create policy "Lab managers update service orders" on public.lab_service_orders for update to authenticated using(exists(select 1 from public.lab_service_requests r join public.lab_service_catalog s on s.id=r.service_id where r.id=request_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))) with check(exists(select 1 from public.lab_service_requests r join public.lab_service_catalog s on s.id=r.service_id where r.id=request_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));
create policy "Requesters and labs view delivered results" on public.lab_result_deliveries for select to authenticated using(exists(select 1 from public.lab_service_orders o join public.lab_service_requests r on r.id=o.request_id join public.lab_service_catalog s on s.id=r.service_id where o.id=order_id and (o.payer_user_id=(select auth.uid()) or private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))));
create policy "Lab managers deliver results" on public.lab_result_deliveries for insert to authenticated with check(delivered_by=(select auth.uid()) and exists(select 1 from public.lab_service_orders o join public.lab_service_requests r on r.id=o.request_id join public.lab_service_catalog s on s.id=r.service_id where o.id=order_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));

create policy "Active products visible" on public.product_catalog for select to authenticated using(active);
create policy "Global admins manage products" on public.product_catalog for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Users manage own carts" on public.carts for select to authenticated using(user_id=(select auth.uid()) or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager']::text[])));
create policy "Users create own carts" on public.carts for insert to authenticated with check(user_id=(select auth.uid()) and (organization_id is null or private.has_organization_role(organization_id,array['owner','org_admin','billing_manager']::text[])));
create policy "Users update own open carts" on public.carts for update to authenticated using(user_id=(select auth.uid()) and status='open') with check(user_id=(select auth.uid()));
create policy "Cart owners view items" on public.cart_items for select to authenticated using(exists(select 1 from public.carts c where c.id=cart_id and (c.user_id=(select auth.uid()) or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager']::text[])))));
create policy "Cart owners add items" on public.cart_items for insert to authenticated with check(exists(select 1 from public.carts c join public.product_catalog p on p.id=product_id where c.id=cart_id and c.status='open' and p.active and (c.user_id=(select auth.uid()) or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager']::text[])))));
create policy "Cart owners update items" on public.cart_items for update to authenticated using(exists(select 1 from public.carts c where c.id=cart_id and c.status='open' and (c.user_id=(select auth.uid()) or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager']::text[]))))) with check(exists(select 1 from public.carts c where c.id=cart_id and c.status='open' and (c.user_id=(select auth.uid()) or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager']::text[])))));

create policy "Order owners and billing managers view product orders" on public.product_orders for select to authenticated using(user_id=(select auth.uid()) or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager']::text[])));
create policy "Order owners view order items" on public.order_items for select to authenticated using(exists(select 1 from public.product_orders o where o.id=order_id and (o.user_id=(select auth.uid()) or (o.organization_id is not null and private.has_organization_role(o.organization_id,array['owner','org_admin','billing_manager']::text[])))));
create policy "Order owners view order events" on public.product_order_events for select to authenticated using(exists(select 1 from public.product_orders o where o.id=order_id and (o.user_id=(select auth.uid()) or (o.organization_id is not null and private.has_organization_role(o.organization_id,array['owner','org_admin','billing_manager']::text[])))));
create policy "Order owners view payment transactions" on public.payment_transactions for select to authenticated using((order_type='product' and exists(select 1 from public.product_orders o where o.id=order_id and (o.user_id=(select auth.uid()) or (o.organization_id is not null and private.has_organization_role(o.organization_id,array['owner','org_admin','billing_manager']::text[]))))) or (order_type='lab_service' and exists(select 1 from public.lab_service_orders o where o.id=order_id and (o.payer_user_id=(select auth.uid()) or (o.payer_organization_id is not null and private.has_organization_role(o.payer_organization_id,array['owner','org_admin','billing_manager']::text[]))))));

revoke all on public.physical_lab_profiles,public.lab_service_catalog,public.lab_service_availability,public.lab_service_requests,public.lab_service_quotes,public.lab_service_orders,public.lab_result_deliveries,public.product_catalog,public.carts,public.cart_items,public.product_orders,public.order_items,public.product_order_events,public.payment_transactions from anon,authenticated;
grant select on public.physical_lab_profiles,public.lab_service_catalog,public.lab_service_availability to authenticated;
grant insert,update on public.physical_lab_profiles,public.lab_service_catalog,public.lab_service_availability to authenticated;
grant select,insert,update on public.lab_service_requests to authenticated;
grant select,insert on public.lab_service_quotes to authenticated;
grant select,update on public.lab_service_orders to authenticated;
grant select,insert on public.lab_result_deliveries to authenticated;
grant select on public.product_catalog to authenticated;
grant select,insert,update on public.carts,public.cart_items to authenticated;
grant select on public.product_orders,public.order_items,public.product_order_events,public.payment_transactions to authenticated;

create or replace function private.accept_lab_service_quote(target_quote_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); quote_row public.lab_service_quotes%rowtype; request_row public.lab_service_requests%rowtype; order_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into quote_row from public.lab_service_quotes where id=target_quote_id for update;
 if quote_row.id is null or quote_row.status<>'pending' or (quote_row.valid_until is not null and quote_row.valid_until<=now()) then raise exception using errcode='22023',message='Quote is unavailable or expired'; end if;
 select * into request_row from public.lab_service_requests where id=quote_row.request_id for update;
 if request_row.requester_user_id<>actor then raise exception using errcode='42501',message='Only the requester can accept this quote'; end if;
 insert into public.lab_service_orders(request_id,quote_id,payer_user_id,payer_organization_id,status,total_amount,currency)
 values(request_row.id,quote_row.id,actor,request_row.requester_organization_id,'confirmed',quote_row.amount,quote_row.currency) returning id into order_id;
 update public.lab_service_quotes set status='accepted' where id=quote_row.id;
 update public.lab_service_requests set status='accepted',updated_at=now() where id=request_row.id;
 return order_id;
end;$function$;
create or replace function public.accept_lab_service_quote(target_quote_id uuid)
returns uuid language sql security invoker set search_path='' as $function$
 select private.accept_lab_service_quote(target_quote_id);
$function$;
revoke all on function private.accept_lab_service_quote(uuid) from public,anon;
grant execute on function private.accept_lab_service_quote(uuid) to authenticated;
revoke all on function public.accept_lab_service_quote(uuid) from public,anon;
grant execute on function public.accept_lab_service_quote(uuid) to authenticated;

create or replace function private.checkout_product_cart(target_cart_id uuid,shipping_address jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); cart_row public.carts%rowtype; new_order_id uuid; next_order_number text; total numeric(14,2);
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if jsonb_typeof(coalesce(shipping_address,'{}'::jsonb)) is distinct from 'object' then raise exception using errcode='22023',message='Shipping address must be an object'; end if;
 select * into cart_row from public.carts where id=target_cart_id and status='open' for update;
 if cart_row.id is null or (cart_row.user_id<>actor and (cart_row.organization_id is null or not private.has_organization_role(cart_row.organization_id,array['owner','org_admin','billing_manager']::text[]))) then raise exception using errcode='42501',message='Cart access denied'; end if;
 if not exists(select 1 from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active) then raise exception using errcode='22023',message='Cart is empty or contains unavailable products'; end if;
 select sum(ci.quantity*p.unit_price) into total from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active;
 next_order_number:='MC-'||to_char(now(),'YYYYMMDDHH24MISS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,8);
 insert into public.product_orders(order_number,user_id,organization_id,status,payment_status,subtotal_amount,shipping_amount,total_amount,currency,shipping_address)
 values(next_order_number,cart_row.user_id,cart_row.organization_id,'placed','unpaid',total,0,total,'IRR',coalesce(shipping_address,'{}'::jsonb)) returning id into new_order_id;
 insert into public.order_items(order_id,product_id,sku_snapshot,title_snapshot,unit_price,quantity,line_total)
 select new_order_id,p.id,p.sku,p.title,p.unit_price,ci.quantity,p.unit_price*ci.quantity from public.cart_items ci join public.product_catalog p on p.id=ci.product_id where ci.cart_id=cart_row.id and p.active;
 update public.carts set status='checked_out',updated_at=now() where id=cart_row.id;
 insert into public.product_order_events(order_id,actor_user_id,event_type,new_status,note) values(new_order_id,actor,'order_placed','placed','Order created from cart');
 return new_order_id;
end;$function$;
create or replace function public.checkout_product_cart(target_cart_id uuid,shipping_address jsonb default '{}'::jsonb)
returns uuid language sql security invoker set search_path='' as $function$
 select private.checkout_product_cart(target_cart_id,shipping_address);
$function$;
revoke all on function private.checkout_product_cart(uuid,jsonb) from public,anon;
grant execute on function private.checkout_product_cart(uuid,jsonb) to authenticated;
revoke all on function public.checkout_product_cart(uuid,jsonb) from public,anon;
grant execute on function public.checkout_product_cart(uuid,jsonb) to authenticated;
