-- Internal employee assignment and fulfillment workflow for existing product orders.
-- Reuses product_orders/order_items/product_order_events; does not create a second sales ledger.

create table public.product_order_work_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.product_orders(id) on delete cascade,
  assigned_to uuid not null references auth.users(id) on delete restrict,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'assigned'
    check (status in ('assigned', 'accepted', 'in_progress', 'completed', 'released')),
  due_at timestamptz,
  assignment_note text,
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index product_order_work_assignments_employee_idx
  on public.product_order_work_assignments(assigned_to, status, due_at);
create index product_order_work_assignments_order_idx
  on public.product_order_work_assignments(order_id, created_at desc);
create unique index product_order_one_active_assignment_idx
  on public.product_order_work_assignments(order_id)
  where status in ('assigned', 'accepted', 'in_progress');

create table public.product_order_work_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.product_orders(id) on delete cascade,
  assignment_id uuid references public.product_order_work_assignments(id) on delete set null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  milestone text not null check (milestone in (
    'assignment_created', 'accepted', 'issue_reported', 'preparation_started',
    'preparation_finished', 'packed', 'shipment_recorded', 'follow_up',
    'delivery_confirmed', 'assignment_released'
  )),
  note text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index product_order_work_events_order_idx
  on public.product_order_work_events(order_id, created_at desc);
create index product_order_work_events_assignment_idx
  on public.product_order_work_events(assignment_id, created_at desc);

alter table public.product_order_work_assignments enable row level security;
alter table public.product_order_work_events enable row level security;

revoke all on public.product_order_work_assignments, public.product_order_work_events
  from anon, authenticated;
grant select on public.product_order_work_assignments, public.product_order_work_events
  to authenticated;

create policy "Admins and assigned employees view order assignments"
  on public.product_order_work_assignments
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or assigned_to = (select auth.uid())
  );

create policy "Admins and assigned employees view order work events"
  on public.product_order_work_events
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1
      from public.product_order_work_assignments a
      where a.id = assignment_id
        and a.assigned_to = (select auth.uid())
    )
  );

create policy "Assigned employees can view their orders"
  on public.product_orders
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.product_order_work_assignments a
      where a.order_id = public.product_orders.id and a.assigned_to = (select auth.uid())
    )
  );

create policy "Assigned employees can view order items"
  on public.order_items
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1
      from public.product_order_work_assignments a
      where a.order_id = public.order_items.order_id and a.assigned_to = (select auth.uid())
    )
  );

create policy "Assigned employees can view order status history"
  on public.product_order_events
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1
      from public.product_order_work_assignments a
      where a.order_id = public.product_order_events.order_id and a.assigned_to = (select auth.uid())
    )
  );

create or replace function private.assign_product_order(
  target_order_id uuid,
  target_employee_user_id uuid,
  target_due_at timestamptz default null,
  assignment_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  order_row public.product_orders%rowtype;
  assignment_id uuid;
  old_assignment record;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Only a global administrator can assign orders';
  end if;

  if target_employee_user_id is null or not exists (
    select 1 from auth.users u
    where u.id = target_employee_user_id
      and (
        u.raw_app_meta_data ->> 'role' = 'staff'
        or exists (
          select 1 from public.organization_members m
          where m.user_id = u.id
            and m.member_role = 'staff'
            and m.membership_status = 'active'
        )
      )
  ) then
    raise exception using errcode = '22023', message = 'An active staff-role account was not found';
  end if;

  select * into order_row
  from public.product_orders
  where id = target_order_id
  for update;

  if order_row.id is null then
    raise exception using errcode = 'P0002', message = 'Order was not found';
  end if;

  if order_row.status in ('cancelled', 'refunded', 'delivered') then
    raise exception using errcode = '22023', message = 'This order cannot be assigned';
  end if;

  for old_assignment in
    update public.product_order_work_assignments
    set status = 'released', released_at = now(), updated_at = now()
    where order_id = target_order_id
      and status in ('assigned', 'accepted', 'in_progress')
    returning id
  loop
    insert into public.product_order_work_events(
      order_id, assignment_id, actor_user_id, milestone, note
    ) values (
      target_order_id, old_assignment.id, actor, 'assignment_released',
      'Assignment replaced by a new assignment'
    );
  end loop;

  insert into public.product_order_work_assignments(
    order_id, assigned_to, assigned_by, due_at, assignment_note
  ) values (
    target_order_id, target_employee_user_id, actor, target_due_at,
    nullif(trim(coalesce(assignment_note, '')), '')
  )
  returning id into assignment_id;

  insert into public.product_order_work_events(
    order_id, assignment_id, actor_user_id, milestone, note
  ) values (
    target_order_id, assignment_id, actor, 'assignment_created',
    nullif(trim(coalesce(assignment_note, '')), '')
  );

  return assignment_id;
end;
$function$;

create or replace function public.assign_product_order(
  target_order_id uuid,
  target_employee_user_id uuid,
  target_due_at timestamptz default null,
  assignment_note text default null
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select private.assign_product_order(
    target_order_id, target_employee_user_id, target_due_at, assignment_note
  );
$function$;

create or replace function private.record_product_order_work_event(
  target_assignment_id uuid,
  target_milestone text,
  event_note text default null,
  event_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  assignment_row public.product_order_work_assignments%rowtype;
  order_row public.product_orders%rowtype;
  event_id uuid;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if target_milestone not in (
    'accepted', 'issue_reported', 'preparation_started', 'preparation_finished',
    'packed', 'shipment_recorded', 'follow_up', 'delivery_confirmed'
  ) then
    raise exception using errcode = '22023', message = 'Unsupported work milestone';
  end if;

  if jsonb_typeof(coalesce(event_metadata, '{}'::jsonb)) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Event metadata must be a JSON object';
  end if;

  select * into assignment_row
  from public.product_order_work_assignments
  where id = target_assignment_id
  for update;

  if assignment_row.id is null or assignment_row.assigned_to <> actor then
    raise exception using errcode = '42501', message = 'This assignment does not belong to the current employee';
  end if;

  if assignment_row.status not in ('assigned', 'accepted', 'in_progress') then
    raise exception using errcode = '22023', message = 'This assignment is no longer active';
  end if;

  select * into order_row
  from public.product_orders
  where id = assignment_row.order_id
  for update;

  if order_row.status in ('cancelled', 'refunded', 'delivered') then
    raise exception using errcode = '22023', message = 'The order is no longer actionable';
  end if;

  if target_milestone = 'accepted' then
    if assignment_row.status <> 'assigned' then
      raise exception using errcode = '22023', message = 'Only a new assignment can be accepted';
    end if;
    update public.product_order_work_assignments
    set status = 'accepted', accepted_at = now(), updated_at = now()
    where id = assignment_row.id;
    if order_row.status = 'placed' then
      update public.product_orders set status = 'confirmed', updated_at = now()
      where id = order_row.id;
      insert into public.product_order_events(order_id, actor_user_id, event_type, previous_status, new_status, note)
      values(order_row.id, actor, 'status_changed', 'placed', 'confirmed', 'Order accepted by assigned employee');
    end if;
  elsif target_milestone = 'preparation_started' then
    if assignment_row.status = 'assigned' then
      raise exception using errcode = '22023', message = 'Accept the assignment before starting preparation';
    end if;
    update public.product_order_work_assignments
    set status = 'in_progress', started_at = coalesce(started_at, now()), updated_at = now()
    where id = assignment_row.id;
    if order_row.status in ('placed', 'confirmed') then
      update public.product_orders set status = 'processing', updated_at = now()
      where id = order_row.id;
      insert into public.product_order_events(order_id, actor_user_id, event_type, previous_status, new_status, note)
      values(order_row.id, actor, 'status_changed', order_row.status, 'processing', 'Order preparation started');
    end if;
  elsif target_milestone in ('preparation_finished', 'packed', 'shipment_recorded', 'follow_up', 'delivery_confirmed', 'issue_reported') then
    if assignment_row.status = 'assigned' then
      raise exception using errcode = '22023', message = 'Accept the assignment before recording work';
    end if;
    if target_milestone = 'shipment_recorded' then
      if order_row.status not in ('processing', 'confirmed') then
        raise exception using errcode = '22023', message = 'Only a prepared order can be marked as shipped';
      end if;
      update public.product_orders set status = 'shipped', updated_at = now()
      where id = order_row.id;
      insert into public.product_order_events(order_id, actor_user_id, event_type, previous_status, new_status, note)
      values(order_row.id, actor, 'status_changed', order_row.status, 'shipped', 'Shipment recorded by assigned employee');
    elsif target_milestone = 'delivery_confirmed' then
      if order_row.status <> 'shipped' then
        raise exception using errcode = '22023', message = 'Only a shipped order can be marked as delivered';
      end if;
      update public.product_orders set status = 'delivered', updated_at = now()
      where id = order_row.id;
      update public.product_order_work_assignments
      set status = 'completed', completed_at = now(), updated_at = now()
      where id = assignment_row.id;
      insert into public.product_order_events(order_id, actor_user_id, event_type, previous_status, new_status, note)
      values(order_row.id, actor, 'status_changed', 'shipped', 'delivered', 'Delivery confirmed by assigned employee');
    end if;
  end if;

  insert into public.product_order_work_events(
    order_id, assignment_id, actor_user_id, milestone, note, metadata
  ) values (
    assignment_row.order_id, assignment_row.id, actor, target_milestone,
    nullif(trim(coalesce(event_note, '')), ''), coalesce(event_metadata, '{}'::jsonb)
  )
  returning id into event_id;

  return event_id;
end;
$function$;

create or replace function public.record_product_order_work_event(
  target_assignment_id uuid,
  target_milestone text,
  event_note text default null,
  event_metadata jsonb default '{}'::jsonb
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select private.record_product_order_work_event(
    target_assignment_id, target_milestone, event_note, event_metadata
  );
$function$;

revoke all on function private.assign_product_order(uuid, uuid, timestamptz, text)
  from public, anon, authenticated;
revoke all on function public.assign_product_order(uuid, uuid, timestamptz, text)
  from public, anon;
grant execute on function public.assign_product_order(uuid, uuid, timestamptz, text)
  to authenticated;

revoke all on function private.record_product_order_work_event(uuid, text, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.record_product_order_work_event(uuid, text, text, jsonb)
  from public, anon;
grant execute on function public.record_product_order_work_event(uuid, text, text, jsonb)
  to authenticated;

comment on table public.product_order_work_assignments is
  'Internal employee assignments for existing product orders; one active assignee per order.';
comment on table public.product_order_work_events is
  'Append-only employee fulfillment milestones linked to existing product order history.';
