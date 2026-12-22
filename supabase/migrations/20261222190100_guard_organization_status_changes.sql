-- Prevent organization owners from changing approval status through direct table updates.
create or replace function public.guard_organization_status_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if new.status is distinct from old.status
     and ((select auth.jwt()) -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'only a global administrator may change organization status'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_organization_status_change on public.organizations;
create trigger guard_organization_status_change
before update of status on public.organizations
for each row execute function public.guard_organization_status_change();

revoke all on function public.guard_organization_status_change() from public, anon, authenticated;
