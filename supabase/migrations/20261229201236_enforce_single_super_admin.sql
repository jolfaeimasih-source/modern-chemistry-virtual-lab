-- Enforce one canonical global administrator for the application.
-- The designated account keeps the admin role; all other current admin claims are demoted.
-- Clean local CI databases may not contain an Auth user yet; in that case the
-- bootstrap trigger below enforces the rule when users are created.
do $$
declare
  canonical_admin_id uuid;
begin
  select id into canonical_admin_id
  from auth.users
  where lower(email) = 'jolfaeimasih@gmail.com'
  for update;

  if canonical_admin_id is not null then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
          || jsonb_build_object('role', 'admin'),
        updated_at = now()
    where id = canonical_admin_id;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
          || jsonb_build_object('role', 'student'),
        updated_at = now()
    where id <> canonical_admin_id
      and coalesce(raw_app_meta_data ->> 'role', '') = 'admin';
  else
    raise notice 'Canonical administrator is not seeded; bootstrap trigger will enforce the administrator rule when Auth users are created.';
  end if;
end;
$$;

-- Only the canonical account receives admin automatically during signup/update.
create or replace function public.assign_bootstrap_super_admin_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if lower(coalesce(new.email, '')) = 'jolfaeimasih@gmail.com' then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('role', 'admin');
  elsif coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('role', 'student');
  end if;
  return new;
end;
$function$;

revoke all on function public.assign_bootstrap_super_admin_role() from public, anon, authenticated;

-- The role-management RPC may assign ordinary roles, but cannot create another administrator.
create or replace function private.admin_assign_user_role(
  target_user_id uuid,
  target_role text,
  target_organization_id uuid default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  organization_scoped_roles constant text[] := array[
    'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
    'student', 'staff', 'billing_manager', 'viewer'
  ];
  global_roles constant text[] := array['sales_manager', 'sales'];
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if target_user_id is null or target_user_id = auth.uid() then
    raise exception 'A different, valid user must be selected' using errcode = '22023';
  end if;

  if target_role is null or target_role = 'admin'
     or not (target_role = any(organization_scoped_roles) or target_role = any(global_roles)) then
    raise exception 'Unsupported role; a second administrator cannot be created' using errcode = '22023';
  end if;

  if target_role = any(organization_scoped_roles) then
    if target_organization_id is null then
      raise exception 'An organization is required for this role' using errcode = '22023';
    end if;

    if not exists (
      select 1 from public.organizations o
      where o.id = target_organization_id and o.status <> 'suspended'
    ) then
      raise exception 'The selected organization is unavailable' using errcode = '22023';
    end if;
  elsif target_organization_id is not null then
    raise exception 'Global roles must not include an organization' using errcode = '22023';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('role', target_role),
      updated_at = now()
  where id = target_user_id;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  if target_role = any(organization_scoped_roles) then
    insert into public.organization_members (
      organization_id, user_id, member_role, membership_status,
      joined_at, ended_at, ended_by, end_reason, updated_at
    )
    values (
      target_organization_id, target_user_id, target_role, 'active',
      now(), null, null, null, now()
    )
    on conflict (organization_id, user_id) do update
      set member_role = excluded.member_role,
          membership_status = 'active',
          joined_at = now(),
          ended_at = null,
          ended_by = null,
          end_reason = null,
          updated_at = now();
  end if;
end;
$function$;

revoke all on function private.admin_assign_user_role(uuid, text, uuid) from public, anon;
grant execute on function private.admin_assign_user_role(uuid, text, uuid) to authenticated;
