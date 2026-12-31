begin;
select plan(7);

select ok(
  (select prosecdef and proconfig @> ARRAY['search_path=""']
   from pg_proc where oid='private.is_global_admin()'::regprocedure),
  'live admin-role helper is SECURITY DEFINER with pinned empty search_path'
);
select ok(
  not has_function_privilege('anon','private.is_global_admin()','EXECUTE')
  and has_function_privilege('authenticated','private.is_global_admin()','EXECUTE'),
  'only authenticated callers can evaluate the private admin-role helper'
);
select ok(
  position('raw_app_meta_data' in pg_get_functiondef('private.is_global_admin()'::regprocedure)) > 0
  and position('auth.uid' in pg_get_functiondef('private.is_global_admin()'::regprocedure)) > 0,
  'admin helper checks current auth.users app metadata for the signed-in user'
);
select ok(
  (select qual like '%private.is_global_admin%'
   from pg_policies where schemaname='public' and tablename='ai_memory'
     and policyname='Global admins can read AI memory'),
  'AI memory admin read policy uses live database role validation'
);
select is(
  (select count(*)::integer from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='private'
     and p.proname in ('admin_attach_ai_memory_source','admin_create_ai_memory',
       'admin_record_ai_memory_conflict','admin_resolve_ai_memory_conflict','admin_review_ai_memory')
     and position('private.is_global_admin' in pg_get_functiondef(p.oid)) > 0),
  5, 'all five privileged AI memory RPCs use the live admin guard'
);
select ok(
  not has_function_privilege('anon',
    'public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric)',
    'EXECUTE'),
  'anonymous users cannot execute privileged AI memory RPCs'
);
select ok(
  not private.is_global_admin(),
  'requests without a signed-in admin identity fail closed'
);

select * from finish();
rollback;
