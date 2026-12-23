-- Organization member invitations with email-bound, expiring bearer links.

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invited_email text not null check (invited_email = lower(trim(invited_email)) and invited_email like '%@%.%'),
  member_role text not null check (
    member_role in ('org_admin', 'lab_manager', 'researcher', 'teacher', 'student', 'staff', 'billing_manager', 'viewer')
  ),
  invitation_token uuid not null unique default gen_random_uuid(),
  invitation_status text not null default 'pending'
    check (invitation_status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index organization_invitations_org_created_idx
  on public.organization_invitations(organization_id, created_at desc);
create index organization_invitations_email_idx
  on public.organization_invitations(invited_email, invitation_status);

alter table public.organization_invitations enable row level security;
revoke all on table public.organization_invitations from anon, authenticated;
grant select on table public.organization_invitations to authenticated;

create policy "Organization administrators can view invitations"
on public.organization_invitations for select to authenticated
using (private.has_organization_role(organization_id, array['owner', 'org_admin']));

create or replace function public.create_organization_invitation(
  target_organization_id uuid,
  target_email text,
  target_role text
)
returns table(invitation_id uuid, invitation_token uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_role text;
  normalized_email text := lower(trim(target_email));
  created_invitation public.organization_invitations%rowtype;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;

  select m.member_role into actor_role
  from public.organization_members m
  where m.organization_id = target_organization_id
    and m.user_id = actor_id
    and m.membership_status = 'active';

  if actor_role is null or actor_role not in ('owner', 'org_admin') then
    raise exception 'You do not have permission to invite members';
  end if;

  if normalized_email is null or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid email address is required';
  end if;

  if target_role is null or target_role not in ('org_admin', 'lab_manager', 'researcher', 'teacher', 'student', 'staff', 'billing_manager', 'viewer') then
    raise exception 'Invalid organization role';
  end if;

  if actor_role = 'org_admin' and target_role in ('org_admin', 'billing_manager') then
    raise exception 'Organization administrators cannot assign this role';
  end if;

  if exists (
    select 1 from public.organization_members m
    join auth.users u on u.id = m.user_id
    where m.organization_id = target_organization_id
      and lower(u.email) = normalized_email
      and m.membership_status = 'active'
  ) then
    raise exception 'This user is already an active member';
  end if;

  update public.organization_invitations
  set invitation_status = 'revoked'
  where organization_id = target_organization_id
    and invited_email = normalized_email
    and invitation_status = 'pending';

  insert into public.organization_invitations (
    organization_id, invited_email, member_role, invited_by
  ) values (
    target_organization_id, normalized_email, target_role, actor_id
  ) returning * into created_invitation;

  return query select created_invitation.id, created_invitation.invitation_token, created_invitation.expires_at;
end;
$$;

create or replace function public.accept_organization_invitation(target_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
    raise exception 'Invitation has expired';
  end if;

  if actor_email = '' or actor_email <> invitation.invited_email then
    raise exception 'Sign in with the email address that received this invitation';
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
$$;

create or replace function public.revoke_organization_invitation(target_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  invitation_org_id uuid;
  actor_role text;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;

  select i.organization_id into invitation_org_id
  from public.organization_invitations i
  where i.id = target_invitation_id
    and i.invitation_status = 'pending';

  if invitation_org_id is null then
    raise exception 'Pending invitation not found';
  end if;

  select m.member_role into actor_role
  from public.organization_members m
  where m.organization_id = invitation_org_id
    and m.user_id = actor_id
    and m.membership_status = 'active';

  if actor_role is null or actor_role not in ('owner', 'org_admin') then
    raise exception 'You do not have permission to revoke invitations';
  end if;

  update public.organization_invitations
  set invitation_status = 'revoked'
  where id = target_invitation_id;
end;
$$;

revoke all on function public.create_organization_invitation(uuid, text, text) from public, anon;
revoke all on function public.accept_organization_invitation(uuid) from public, anon;
revoke all on function public.revoke_organization_invitation(uuid) from public, anon;
grant execute on function public.create_organization_invitation(uuid, text, text) to authenticated;
grant execute on function public.accept_organization_invitation(uuid) to authenticated;
grant execute on function public.revoke_organization_invitation(uuid) to authenticated;

comment on table public.organization_invitations is 'Email-bound invitations for joining an organization with an expiring acceptance token.';
