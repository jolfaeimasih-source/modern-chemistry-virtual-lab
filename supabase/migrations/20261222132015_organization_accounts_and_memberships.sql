-- Organization foundation for education, physical laboratories, companies and industrial centers.
-- Membership-based access keeps one person account usable across multiple organizations.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(trim(display_name)) between 2 and 160),
  legal_name text,
  organization_type text not null check (
    organization_type in ('school', 'university', 'educational_center', 'physical_lab', 'company', 'industrial_facility', 'research_institute', 'other')
  ),
  registration_number text,
  country_code char(2),
  website text,
  description text,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null check (
    member_role in ('owner', 'org_admin', 'lab_manager', 'researcher', 'teacher', 'student', 'staff', 'billing_manager', 'viewer')
  ),
  membership_status text not null default 'active' check (membership_status in ('invited', 'active', 'suspended')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organizations_created_by_idx on public.organizations(created_by);
create index organization_members_user_id_idx on public.organization_members(user_id);
create index organization_members_org_role_idx on public.organization_members(organization_id, member_role);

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
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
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
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and m.member_role = any(allowed_roles)
  );
$$;

revoke all on function private.is_organization_member(uuid) from public, anon;
revoke all on function private.has_organization_role(uuid, text[]) from public, anon;
grant execute on function private.is_organization_member(uuid) to authenticated;
grant execute on function private.has_organization_role(uuid, text[]) to authenticated;

create or replace function private.add_organization_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.organization_members (organization_id, user_id, member_role, membership_status)
  values (new.id, new.created_by, 'owner', 'active');
  return new;
end;
$$;

revoke all on function private.add_organization_creator_as_owner() from public, anon, authenticated;

create trigger add_organization_creator_as_owner
after insert on public.organizations
for each row execute function private.add_organization_creator_as_owner();

create or replace function private.set_organization_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.set_organization_updated_at() from public, anon, authenticated;

create trigger set_organizations_updated_at
before update on public.organizations
for each row execute function private.set_organization_updated_at();

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

revoke all on table public.organizations from anon, authenticated;
revoke all on table public.organization_members from anon, authenticated;
grant select, insert on table public.organizations to authenticated;
grant update (display_name, legal_name, registration_number, country_code, website, description) on table public.organizations to authenticated;
grant select, insert, update, delete on table public.organization_members to authenticated;

create policy "Organization members can view their organizations"
on public.organizations for select to authenticated
using (private.is_organization_member(id));

create policy "Users can create organizations for themselves"
on public.organizations for insert to authenticated
with check ((select auth.uid()) = created_by and status = 'pending');

create policy "Organization admins can update organization details"
on public.organizations for update to authenticated
using (private.has_organization_role(id, array['owner', 'org_admin']))
with check (private.has_organization_role(id, array['owner', 'org_admin']));

create policy "Members can view their organization membership"
on public.organization_members for select to authenticated
using (private.is_organization_member(organization_id));

create policy "Organization admins can add members"
on public.organization_members for insert to authenticated
with check (
  private.has_organization_role(organization_id, array['owner'])
  or (
    private.has_organization_role(organization_id, array['org_admin'])
    and member_role not in ('owner', 'org_admin')
  )
);

create policy "Organization admins can update other members"
on public.organization_members for update to authenticated
using (
  private.has_organization_role(organization_id, array['owner', 'org_admin'])
  and user_id <> (select auth.uid())
  and member_role <> 'owner'
)
with check (
  user_id <> (select auth.uid())
  and (
    private.has_organization_role(organization_id, array['owner'])
    or (
      private.has_organization_role(organization_id, array['org_admin'])
      and member_role not in ('owner', 'org_admin')
    )
  )
);

create policy "Organization admins can remove permitted members"
on public.organization_members for delete to authenticated
using (
  user_id <> (select auth.uid())
  and member_role <> 'owner'
  and (
    private.has_organization_role(organization_id, array['owner'])
    or (
      private.has_organization_role(organization_id, array['org_admin'])
      and member_role not in ('org_admin')
    )
  )
);

comment on table public.organizations is 'Independent tenant accounts for educational institutions, physical labs, companies and industrial facilities.';
comment on table public.organization_members is 'User memberships and organization-scoped permissions.';
