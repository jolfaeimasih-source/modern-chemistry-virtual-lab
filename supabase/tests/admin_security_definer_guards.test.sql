begin;

select plan(15);

select ok(
  not (select p.prosecdef from pg_proc p where p.oid='public.admin_assign_user_role(uuid,text,uuid)'::regprocedure),
  'public admin_assign_user_role is SECURITY INVOKER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.admin_assign_user_role(uuid,text,uuid)'::regprocedure),
  'public admin_assign_user_role pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE')
  and has_function_privilege('authenticated','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE'),
  'only authenticated callers can reach the guarded admin_assign_user_role RPC'
);
select ok(
  (select p.prosecdef and p.proconfig @> ARRAY['search_path=""']
   from pg_proc p where p.oid='private.admin_assign_user_role(uuid,text,uuid)'::regprocedure),
  'private admin_assign_user_role is SECURITY DEFINER with an empty search_path'
);
select ok(
  position('app_metadata' in pg_get_functiondef('private.admin_assign_user_role(uuid,text,uuid)'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('private.admin_assign_user_role(uuid,text,uuid)'::regprocedure))) > 0,
  'private admin_assign_user_role retains its app-metadata admin gate'
);

select ok(
  not (select p.prosecdef from pg_proc p where p.oid='public.admin_list_users()'::regprocedure),
  'public admin_list_users is SECURITY INVOKER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.admin_list_users()'::regprocedure),
  'public admin_list_users pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.admin_list_users()','EXECUTE')
  and has_function_privilege('authenticated','public.admin_list_users()','EXECUTE'),
  'only authenticated callers can reach the guarded admin_list_users RPC'
);
select ok(
  (select p.prosecdef and p.proconfig @> ARRAY['search_path=""']
   from pg_proc p where p.oid='private.admin_list_users()'::regprocedure),
  'private admin_list_users is SECURITY DEFINER with an empty search_path'
);
select ok(
  position('app_metadata' in pg_get_functiondef('private.admin_list_users()'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('private.admin_list_users()'::regprocedure))) > 0,
  'private admin_list_users retains its app-metadata admin gate'
);

select ok(
  not (select p.prosecdef from pg_proc p where p.oid='public.review_organization(uuid,text,text)'::regprocedure),
  'public review_organization is SECURITY INVOKER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.review_organization(uuid,text,text)'::regprocedure),
  'public review_organization pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.review_organization(uuid,text,text)','EXECUTE')
  and has_function_privilege('authenticated','public.review_organization(uuid,text,text)','EXECUTE'),
  'only authenticated callers can reach the guarded review_organization RPC'
);
select ok(
  (select p.prosecdef and p.proconfig @> ARRAY['search_path=""']
   from pg_proc p where p.oid='private.review_organization(uuid,text,text)'::regprocedure),
  'private review_organization is SECURITY DEFINER with an empty search_path'
);
select ok(
  position('app_metadata' in pg_get_functiondef('private.review_organization(uuid,text,text)'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('private.review_organization(uuid,text,text)'::regprocedure))) > 0,
  'private review_organization retains its app-metadata admin gate'
);

select * from finish();
rollback;
