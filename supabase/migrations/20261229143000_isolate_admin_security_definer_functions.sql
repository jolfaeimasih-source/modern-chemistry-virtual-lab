-- Keep privileged admin implementations outside the exposed public API schema.
alter function public.admin_assign_user_role(uuid, text, uuid) set schema private;
alter function public.admin_list_users() set schema private;
alter function public.review_organization(uuid, text, text) set schema private;

create or replace function public.admin_assign_user_role(
  target_user_id uuid,
  target_role text,
  target_organization_id uuid default null
)
returns void
language sql
security invoker
set search_path = ''
as $function$
  select private.admin_assign_user_role(target_user_id, target_role, target_organization_id);
$function$;

create or replace function public.admin_list_users()
returns table(user_id uuid, email text, full_name text, app_role text, created_at timestamptz)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.admin_list_users();
$function$;

create or replace function public.review_organization(
  target_organization_id uuid,
  target_status text,
  target_note text default null
)
returns table(organization_id uuid, organization_name text, organization_status text, reviewed_at timestamptz)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.review_organization(target_organization_id, target_status, target_note);
$function$;

grant usage on schema private to authenticated;
grant execute on function private.admin_assign_user_role(uuid, text, uuid) to authenticated;
grant execute on function private.admin_list_users() to authenticated;
grant execute on function private.review_organization(uuid, text, text) to authenticated;

revoke all on function public.admin_assign_user_role(uuid, text, uuid) from public, anon;
revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.review_organization(uuid, text, text) from public, anon;
grant execute on function public.admin_assign_user_role(uuid, text, uuid) to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.review_organization(uuid, text, text) to authenticated;
