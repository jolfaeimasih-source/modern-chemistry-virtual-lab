-- Tighten organization access, membership creation and administrator audit writes.
-- Existing data is preserved; only grants, policies and RPC behavior change.

create or replace function private.has_active_organization_membership(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
  );
$$;

create or replace function private.is_organization_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and o.status = 'active'
  );
$$;

create or replace function private.has_organization_role(
  target_organization_id uuid,
  allowed_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and o.status = 'active'
      and m.member_role = any(allowed_roles)
  );
$$;

revoke all on function private.has_active_organization_membership(uuid) from public, anon;
grant execute on function private.has_active_organization_membership(uuid) to authenticated;

-- Members can see their own organization status after suspension, but cannot
-- read other membership records or perform organization management actions.
drop policy if exists "Organization members can view their organizations" on public.organizations;
create policy "Organization members can view their organizations"
on public.organizations for select to authenticated
using (private.has_active_organization_membership(id));

drop policy if exists "Members can view their organization membership" on public.organization_members;
create policy "Members can view their organization membership"
on public.organization_members for select to authenticated
using (
  user_id = (select auth.uid())
  or private.is_organization_member(organization_id)
);

-- A user joins only through the email-bound invitation RPC. The creator-owner
-- trigger and invitation acceptance function are SECURITY DEFINER paths.
drop policy if exists "Organization admins can add members" on public.organization_members;
revoke insert on public.organization_members from authenticated;

-- Prevent direct updates to review status and direct insertion of audit rows.
-- review_organization remains the single validated state-transition endpoint.
drop policy if exists "Global admins can add organization review events" on public.organization_review_events;
revoke insert on public.organization_review_events from authenticated;
revoke update on public.organizations from authenticated;
grant update (display_name, legal_name, registration_number, country_code, website, description)
  on public.organizations to authenticated;

alter function public.review_organization(uuid, text, text) security definer;
alter function public.review_organization(uuid, text, text) set search_path = '';

create or replace function private.guard_active_organization_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1 from public.organizations o
    where o.id = new.organization_id and o.status = 'active'
  ) then
    raise exception 'Organization is not active';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_active_organization_invitation() from public, anon, authenticated;
drop trigger if exists guard_active_organization_invitation on public.organization_invitations;
create trigger guard_active_organization_invitation
before insert on public.organization_invitations
for each row execute function private.guard_active_organization_invitation();

create or replace function private.accept_organization_invitation(target_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  actor_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  invitation public.organization_invitations%rowtype;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;

  select * into invitation
  from public.organization_invitations i
  where i.invitation_token = target_token
    and i.invitation_status = 'pending'
  for update;

  if invitation.id is null then
    raise exception 'Invitation is invalid or has already been used';
  end if;

  if invitation.expires_at <= now() then
    update public.organization_invitations
    set invitation_status = 'expired'
    where id = invitation.id;
    -- Return normally so the expired status commits. The client turns NULL
    -- into a user-facing error after the transaction completes.
    return null;
  end if;

  if actor_email = '' or actor_email <> invitation.invited_email then
    raise exception 'Sign in with the email address that received this invitation';
  end if;

  if not exists (
    select 1 from public.organizations o
    where o.id = invitation.organization_id and o.status = 'active'
  ) then
    raise exception 'Organization is not active';
  end if;

  insert into public.organization_members (
    organization_id, user_id, member_role, membership_status
  ) values (
    invitation.organization_id, actor_id, invitation.member_role, 'active'
  )
  on conflict (organization_id, user_id) do nothing;

  if not found then
    raise exception 'You are already a member of this organization';
  end if;

  update public.organization_invitations
  set invitation_status = 'accepted',
      accepted_by = actor_id,
      accepted_at = now()
  where id = invitation.id;

  return invitation.organization_id;
end;
$function$;

revoke all on function private.accept_organization_invitation(uuid) from public, anon;
grant execute on function private.accept_organization_invitation(uuid) to authenticated;
