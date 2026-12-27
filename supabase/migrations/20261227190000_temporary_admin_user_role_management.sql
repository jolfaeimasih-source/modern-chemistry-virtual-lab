-- Temporary super-admin user roster and role assignment controls.
-- All privileged operations are server-side SECURITY DEFINER RPCs guarded by the caller's JWT role.

create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  app_role text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
    select
      u.id,
      coalesce(p.email, u.email),
      p.full_name,
      coalesce(u.raw_app_meta_data ->> 'role', 'student'),
      u.created_at
    from auth.users as u
    left join public.profiles as p on p.id = u.id
    order by u.created_at desc;
end;
$$;

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_assign_user_role(
  target_user_id uuid,
  target_role text,
  target_organization_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  organization_scoped_roles constant text[] := array[
    'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
    'student', 'staff', 'billing_manager', 'viewer'
  ];
  global_roles constant text[] := array['admin', 'sales_manager', 'sales'];
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if target_user_id is null or target_user_id = auth.uid() then
    raise exception 'A different, valid user must be selected' using errcode = '22023';
  end if;

  if not (target_role = any(organization_scoped_roles) or target_role = any(global_roles)) then
    raise exception 'Unsupported role' using errcode = '22023';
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
$$;

revoke all on function public.admin_assign_user_role(uuid, text, uuid) from public, anon;
grant execute on function public.admin_assign_user_role(uuid, text, uuid) to authenticated;
