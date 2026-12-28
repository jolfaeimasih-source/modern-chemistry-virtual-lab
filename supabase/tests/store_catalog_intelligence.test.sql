begin;
select plan(12);
select has_table('public','store_sync_sources','sync source registry exists');
select has_table('public','store_sync_runs','sync run history exists');
select has_table('public','store_product_observations','product observations exist');
select has_table('public','store_price_proposals','price proposal workflow exists');
select is((select count(*)::integer from pg_class where oid in (
 'public.store_sync_sources'::regclass,'public.store_sync_runs'::regclass,
 'public.store_product_observations'::regclass,'public.store_price_proposals'::regclass
) and relrowsecurity),4,'RLS is enabled on all store intelligence tables');
select ok(
 has_table_privilege('authenticated','public.store_sync_sources','SELECT')
 and has_table_privilege('authenticated','public.store_sync_runs','SELECT')
 and has_table_privilege('authenticated','public.store_product_observations','SELECT')
 and has_table_privilege('authenticated','public.store_price_proposals','SELECT'),
 'authenticated role has intended read grants');
select ok(
 not has_table_privilege('authenticated','public.store_sync_sources','INSERT')
 and not has_table_privilege('authenticated','public.store_sync_runs','UPDATE')
 and not has_table_privilege('authenticated','public.store_product_observations','INSERT')
 and not has_table_privilege('authenticated','public.store_price_proposals','UPDATE'),
 'authenticated role cannot directly write store intelligence tables');
select ok(
 not has_table_privilege('anon','public.store_sync_sources','SELECT')
 and not has_table_privilege('anon','public.store_price_proposals','SELECT'),
 'anonymous role cannot read store intelligence data');
select ok(
 has_table_privilege('service_role','public.store_sync_sources','INSERT')
 and has_table_privilege('service_role','public.store_sync_runs','INSERT')
 and has_table_privilege('service_role','public.store_product_observations','INSERT')
 and has_table_privilege('service_role','public.store_price_proposals','INSERT'),
 'service role can ingest store intelligence data');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename in (
 'store_sync_sources','store_sync_runs','store_product_observations','store_price_proposals'
)),4,'each store intelligence table has an admin-read policy');
select ok(
 to_regclass('public.store_observations_source_observed_idx') is not null
 and to_regclass('public.store_observations_title_idx') is not null
 and to_regclass('public.store_price_proposals_run_status_idx') is not null
 and to_regclass('public.store_price_proposals_product_idx') is not null,
 'store observation and proposal indexes exist');
select ok(exists(select 1 from public.store_sync_sources where source_key='arian_tajhiz'),
 'initial source is seeded');
select * from finish();
rollback;
