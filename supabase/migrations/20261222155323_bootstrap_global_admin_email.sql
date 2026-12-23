-- Bootstrap the designated global administrator when this verified email signs up.
create or replace function public.assign_bootstrap_super_admin_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if lower(coalesce(new.email, '')) = 'shimimodern@gmail.com' then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('role', 'admin');
  end if;
  return new;
end;
$function$;

revoke all on function public.assign_bootstrap_super_admin_role() from public, anon, authenticated;

drop trigger if exists zzzz_assign_bootstrap_super_admin on auth.users;
create trigger zzzz_assign_bootstrap_super_admin
before insert or update on auth.users
for each row
execute function public.assign_bootstrap_super_admin_role();
