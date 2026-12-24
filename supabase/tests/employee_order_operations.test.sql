begin;

select plan(9);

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

select * from finish();
rollback;
