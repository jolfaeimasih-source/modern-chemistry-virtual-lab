begin;
select plan(6);
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and p.proname in ('admin_assign_user_role','admin_list_users','review_organization')
  ),
  'privileged admin implementations are not SECURITY DEFINER in exposed public schema'
);
select ok(
  exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='private' and p.proname='admin_assign_user_role' and p.prosecdef)
  and exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='private' and p.proname='admin_list_users' and p.prosecdef)
  and exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='private' and p.proname='review_organization' and p.prosecdef),
  'the three guarded implementations remain SECURITY DEFINER in private schema'
);
select ok(
  has_function_privilege('authenticated','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.admin_list_users()','EXECUTE')
  and has_function_privilege('authenticated','public.review_organization(uuid,text,text)','EXECUTE'),
  'authenticated callers retain the public invoker RPC interfaces'
);
select ok(
  not has_function_privilege('anon','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.admin_list_users()','EXECUTE')
  and not has_function_privilege('anon','public.review_organization(uuid,text,text)','EXECUTE'),
  'anonymous callers cannot execute the admin RPC interfaces'
);
select ok(
  has_function_privilege('authenticated','private.admin_assign_user_role(uuid,text,uuid)','EXECUTE')
  and has_function_privilege('authenticated','private.admin_list_users()','EXECUTE')
  and has_function_privilege('authenticated','private.review_organization(uuid,text,text)','EXECUTE'),
  'authenticated role can reach private implementations only through guarded function bodies'
);
select ok(
  not has_function_privilege('anon','private.admin_assign_user_role(uuid,text,uuid)','EXECUTE')
  and not has_function_privilege('anon','private.admin_list_users()','EXECUTE')
  and not has_function_privilege('anon','private.review_organization(uuid,text,text)','EXECUTE'),
  'anonymous callers cannot execute private implementations'
);
select * from finish();
rollback;
