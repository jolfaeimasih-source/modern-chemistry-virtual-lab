begin;

select plan(12);

select ok(
  to_regclass('public.product_order_work_assignments') is not null,
  'employee order assignment table exists'
);

select ok(
  to_regclass('public.product_order_work_events') is not null,
  'employee work milestone table exists'
);

select ok(
  (select relrowsecurity from pg_class where oid='public.product_order_work_assignments'::regclass),
  'assignment table enforces row-level security'
);

select ok(
  (select relrowsecurity from pg_class where oid='public.product_order_work_events'::regclass),
  'work event table enforces row-level security'
);

select ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='product_order_one_active_assignment_idx'),
  'each order is limited to one active employee assignment'
);

select ok(
  exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='assign_product_order'
      and p.prosecdef),
  'order assignment is exposed through a protected definer RPC'
);

select ok(
  exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='record_product_order_work_event'
      and p.prosecdef),
  'employee milestones are recorded through a protected definer RPC'
);

select ok(
  not has_table_privilege('authenticated','public.product_order_work_assignments','INSERT')
  and not has_table_privilege('authenticated','public.product_order_work_assignments','UPDATE'),
  'employees cannot bypass the assignment RPC with direct table writes'
);

select ok(
  not has_table_privilege('authenticated','public.product_order_work_events','INSERT')
  and not has_table_privilege('authenticated','public.product_order_work_events','UPDATE'),
  'employees cannot rewrite the append-only work history'
);

select ok(
  has_function_privilege('authenticated','public.assign_product_order(uuid,uuid,timestamptz,text)','EXECUTE')
  and has_function_privilege('authenticated','public.record_product_order_work_event(uuid,text,text,jsonb)','EXECUTE'),
  'authenticated employees can invoke only the public workflow RPC entry points'
);

select ok(
  not has_function_privilege('anon','public.assign_product_order(uuid,uuid,timestamptz,text)','EXECUTE')
  and not has_function_privilege('anon','public.record_product_order_work_event(uuid,text,text,jsonb)','EXECUTE'),
  'anonymous users cannot invoke employee workflow RPCs'
);

select ok(
  not has_function_privilege('authenticated','private.assign_product_order(uuid,uuid,timestamptz,text)','EXECUTE')
  and not has_function_privilege('authenticated','private.record_product_order_work_event(uuid,text,text,jsonb)','EXECUTE'),
  'authenticated users cannot call privileged private helper functions directly'
);

select * from finish();
rollback;
