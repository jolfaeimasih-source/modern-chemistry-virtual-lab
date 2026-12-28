begin;

select plan(15);

select ok(
  (select p.prosecdef from pg_proc p where p.oid='public.admin_assign_user_role(uuid,text,uuid)'::regprocedure),
  'admin_assign_user_role remains SECURITY DEFINER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.admin_assign_user_role(uuid,text,uuid)'::regprocedure),
  'admin_assign_user_role pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE'),
  'anonymous users cannot execute admin_assign_user_role'
);
select ok(
  has_function_privilege('authenticated','public.admin_assign_user_role(uuid,text,uuid)','EXECUTE'),
  'authenticated role can reach the guarded admin_assign_user_role RPC'
);
select ok(
  position('app_metadata' in pg_get_functiondef('public.admin_assign_user_role(uuid,text,uuid)'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('public.admin_assign_user_role(uuid,text,uuid)'::regprocedure))) > 0,
  'admin_assign_user_role retains its app-metadata admin gate'
);

select ok(
  (select p.prosecdef from pg_proc p where p.oid='public.admin_list_users()'::regprocedure),
  'admin_list_users remains SECURITY DEFINER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.admin_list_users()'::regprocedure),
  'admin_list_users pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.admin_list_users()','EXECUTE'),
  'anonymous users cannot execute admin_list_users'
);
select ok(
  has_function_privilege('authenticated','public.admin_list_users()','EXECUTE'),
  'authenticated role can reach the guarded admin_list_users RPC'
);
select ok(
  position('app_metadata' in pg_get_functiondef('public.admin_list_users()'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('public.admin_list_users()'::regprocedure))) > 0,
  'admin_list_users retains its app-metadata admin gate'
);

select ok(
  (select p.prosecdef from pg_proc p where p.oid='public.review_organization(uuid,text,text)'::regprocedure),
  'review_organization remains SECURITY DEFINER'
);
select ok(
  (select p.proconfig @> ARRAY['search_path=""'] from pg_proc p where p.oid='public.review_organization(uuid,text,text)'::regprocedure),
  'review_organization pins an empty search_path'
);
select ok(
  not has_function_privilege('anon','public.review_organization(uuid,text,text)','EXECUTE'),
  'anonymous users cannot execute review_organization'
);
select ok(
  has_function_privilege('authenticated','public.review_organization(uuid,text,text)','EXECUTE'),
  'authenticated role can reach the guarded review_organization RPC'
);
select ok(
  position('app_metadata' in pg_get_functiondef('public.review_organization(uuid,text,text)'::regprocedure)) > 0
  and position('admin' in lower(pg_get_functiondef('public.review_organization(uuid,text,text)'::regprocedure))) > 0,
  'review_organization retains its app-metadata admin gate'
);

select * from finish();
rollback;
