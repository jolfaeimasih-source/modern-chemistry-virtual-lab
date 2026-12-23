-- Preserve organization membership history and replace hard-removal with an audited end state.
alter table public.organization_members
  drop constraint if exists organization_members_membership_status_check;
alter table public.organization_members
  add constraint organization_members_membership_status_check
  check (membership_status = any (array['invited','active','suspended','ended']::text[]));

alter table public.organization_members
  add column if not exists ended_at timestamptz,
  add column if not exists ended_by uuid references auth.users(id) on delete set null,
  add column if not exists end_reason text,
  add column if not exists invited_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists organization_members_org_status_idx
  on public.organization_members(organization_id, membership_status);
create index if not exists organization_members_user_status_idx
  on public.organization_members(user_id, membership_status);

create table if not exists public.organization_member_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  membership_id uuid references public.organization_members(id) on delete set null,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('created','role_changed','suspended','reactivated','ended')),
  previous_role text,
  new_role text,
  previous_status text,
  new_status text,
  reason text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists organization_member_events_org_created_idx
  on public.organization_member_events(organization_id, created_at desc);
create index if not exists organization_member_events_member_created_idx
  on public.organization_member_events(member_user_id, created_at desc);

alter table public.organization_member_events enable row level security;
drop policy if exists "Members and admins can view membership events" on public.organization_member_events;
create policy "Members and admins can view membership events"
on public.organization_member_events for select to authenticated
using (
  member_user_id = (select auth.uid())
  or private.has_organization_role(organization_id, array['owner','org_admin']::text[])
);
revoke all on public.organization_member_events from anon, authenticated;
grant select on public.organization_member_events to authenticated;
-- Inserts are generated only by the protected trigger; clients cannot mutate the audit log.
revoke insert, update, delete, truncate, references, trigger on public.organization_member_events from anon, authenticated;

create or replace function private.capture_organization_membership_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  event_name text;
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    event_name := 'created';
    insert into public.organization_member_events(
      organization_id,membership_id,member_user_id,actor_user_id,event_type,
      new_role,new_status,reason
    ) values (
      new.organization_id,new.id,new.user_id,coalesce(actor,new.user_id),event_name,
      new.member_role,new.membership_status,'Membership created'
    );
    return new;
  end if;

  if old.member_role is distinct from new.member_role then
    event_name := 'role_changed';
  elsif old.membership_status is distinct from new.membership_status then
    if new.membership_status = 'ended' then event_name := 'ended';
    elsif new.membership_status = 'suspended' then event_name := 'suspended';
    elsif new.membership_status = 'active' then event_name := 'reactivated';
    else event_name := 'role_changed';
    end if;
  else
    return new;
  end if;

  insert into public.organization_member_events(
    organization_id,membership_id,member_user_id,actor_user_id,event_type,
    previous_role,new_role,previous_status,new_status,reason
  ) values (
    new.organization_id,new.id,new.user_id,coalesce(actor,new.ended_by,new.user_id),
    event_name,old.member_role,new.member_role,old.membership_status,new.membership_status,
    new.end_reason
  );
  return new;
end;
$function$;

drop trigger if exists organization_membership_event_capture on public.organization_members;
create trigger organization_membership_event_capture
after insert or update of member_role,membership_status on public.organization_members
for each row execute function private.capture_organization_membership_event();

drop policy if exists "Organization admins can remove permitted members" on public.organization_members;

create or replace function private.end_organization_membership(
  target_membership_id uuid,
  reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  target public.organization_members%rowtype;
  actor_role text;
begin
  if actor is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;

  select * into target
  from public.organization_members
  where id=target_membership_id
  for update;

  if target.id is null or target.membership_status not in ('active','suspended','invited') then
    raise exception using errcode='22023', message='Membership is not active or cannot be ended';
  end if;

  select m.member_role into actor_role
  from public.organization_members m
  where m.organization_id=target.organization_id
    and m.user_id=actor
    and m.membership_status='active';

  if actor <> target.user_id and actor_role not in ('owner','org_admin') then
    raise exception using errcode='42501', message='Insufficient organization permissions';
  end if;
  if target.member_role='owner' and actor_role <> 'owner' then
    raise exception using errcode='42501', message='Only an owner can end an owner membership';
  end if;
  if target.member_role='org_admin' and actor_role <> 'owner' and actor <> target.user_id then
    raise exception using errcode='42501', message='Only an owner can end an administrator membership';
  end if;
  if target.member_role='owner' and not exists (
    select 1 from public.organization_members m
    where m.organization_id=target.organization_id
      and m.member_role='owner' and m.membership_status='active'
      and m.user_id <> target.user_id
  ) then
    raise exception using errcode='23514', message='Transfer ownership before ending the only owner membership';
  end if;

  update public.organization_members
  set membership_status='ended',
      ended_at=now(),
      ended_by=actor,
      end_reason=nullif(left(trim(coalesce(reason,'')),500),''),
      updated_at=now()
  where id=target.id;
end;
$function$;

create or replace function public.end_organization_membership(
  target_membership_id uuid,
  reason text default null
)
returns void
language sql
security invoker
set search_path = ''
as $function$
  select private.end_organization_membership(target_membership_id,reason);
$function$;
revoke all on function private.end_organization_membership(uuid,text) from public, anon, authenticated;
grant execute on function private.end_organization_membership(uuid,text) to authenticated;
revoke all on function public.end_organization_membership(uuid,text) from public, anon;
grant execute on function public.end_organization_membership(uuid,text) to authenticated;
