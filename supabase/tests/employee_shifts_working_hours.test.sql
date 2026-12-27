begin;

select plan(10);

select ok(
  to_regclass('public.employee_shifts') is not null,
  'employee shift schedule table exists'
);

select ok(
  to_regclass('public.employee_attendance_entries') is not null,
  'employee attendance table exists'
);

select ok(
  (select relrowsecurity from pg_class where oid='public.employee_shifts'::regclass),
  'shift schedule table enforces row-level security'
);

select ok(
  (select relrowsecurity from pg_class where oid='public.employee_attendance_entries'::regclass),
  'attendance table enforces row-level security'
);

select ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='employee_attendance_entries_shift_id_key'),
  'each shift has at most one attendance record'
);

select ok(
  exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='create_employee_shift' and p.prosecdef),
  'shift creation is exposed through a protected definer RPC'
);

select ok(
  exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='record_employee_attendance' and p.prosecdef),
  'attendance actions are exposed through a protected definer RPC'
);

select ok(
  not has_table_privilege('authenticated','public.employee_shifts','INSERT')
  and not has_table_privilege('authenticated','public.employee_shifts','UPDATE'),
  'authenticated users cannot bypass shift creation RPC'
);

select ok(
  not has_table_privilege('authenticated','public.employee_attendance_entries','INSERT')
  and not has_table_privilege('authenticated','public.employee_attendance_entries','UPDATE'),
  'employees cannot bypass attendance RPC or rewrite time records'
);

select ok(
  exists(select 1 from pg_policies where schemaname='public' and tablename='employee_shifts'
    and policyname='Admins and assigned employees read shifts')
  and exists(select 1 from pg_policies where schemaname='public' and tablename='employee_attendance_entries'
    and policyname='Admins and assigned employees read attendance'),
  'admins and assigned employees have scoped read access'
);

select * from finish();
rollback;
