-- Global administrator workflow for organization review.
alter table public.organizations
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text;

alter table public.organizations
  drop constraint if exists organizations_status_check;

alter table public.organizations
  add constraint organizations_status_check
  check (status = any (array['pending'::text, 'active'::text, 'suspended'::text, 'rejected'::text]));

create table if not exists public.organization_review_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action = any (array['approved'::text, 'rejected'::text, 'suspended'::text, 'reactivated'::text])),
  previous_status text not null,
  new_status text not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.organization_review_events enable row level security;

grant select, update on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant select, insert on public.organization_review_events to authenticated;

drop policy if exists "Global admins can view all organizations" on public.organizations;
create policy "Global admins can view all organizations"
  on public.organizations for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "Global admins can review organizations" on public.organizations;
create policy "Global admins can review organizations"
  on public.organizations for update to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "Global admins can view all organization memberships" on public.organization_members;
create policy "Global admins can view all organization memberships"
  on public.organization_members for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "Global admins can view organization review events" on public.organization_review_events;
create policy "Global admins can view organization review events"
  on public.organization_review_events for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "Global admins can add organization review events" on public.organization_review_events;
create policy "Global admins can add organization review events"
  on public.organization_review_events for insert to authenticated
  with check (
    (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin'
    and actor_user_id = (select auth.uid())
  );

create or replace function public.review_organization(
  target_organization_id uuid,
  target_status text,
  target_note text default null
)
returns table (
  organization_id uuid,
  organization_name text,
  organization_status text,
  reviewed_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  current_status text;
  resulting_action text;
  review_timestamp timestamptz := now();
begin
  if (select auth.jwt()) -> 'app_metadata' ->> 'role' is distinct from 'admin' then
    raise exception 'forbidden: global administrator role required' using errcode = '42501';
  end if;

  if target_status not in ('active', 'rejected', 'suspended') then
    raise exception 'invalid target status' using errcode = '22023';
  end if;

  select o.status
    into current_status
    from public.organizations o
    where o.id = target_organization_id
    for update;

  if current_status is null then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;

  if current_status = 'pending' and target_status = 'active' then
    resulting_action := 'approved';
  elsif current_status = 'pending' and target_status = 'rejected' then
    resulting_action := 'rejected';
  elsif current_status = 'active' and target_status = 'suspended' then
    resulting_action := 'suspended';
  elsif current_status = 'suspended' and target_status = 'active' then
    resulting_action := 'reactivated';
  else
    raise exception 'status transition not allowed: % -> %', current_status, target_status using errcode = '22023';
  end if;

  update public.organizations
    set status = target_status,
        reviewed_at = review_timestamp,
        reviewed_by = (select auth.uid()),
        review_note = nullif(trim(target_note), ''),
        updated_at = review_timestamp
    where id = target_organization_id;

  insert into public.organization_review_events (
    organization_id, actor_user_id, action, previous_status, new_status, note
  ) values (
    target_organization_id, (select auth.uid()), resulting_action,
    current_status, target_status, nullif(trim(target_note), '')
  );

  return query
    select o.id, o.display_name, o.status, o.reviewed_at
    from public.organizations o
    where o.id = target_organization_id;
end;
$function$;

revoke all on function public.review_organization(uuid, text, text) from public, anon;
grant execute on function public.review_organization(uuid, text, text) to authenticated;
