begin;
select plan(7);
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='scientific_product_profiles' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'scientific profiles have one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='scientific_knowledge_evidence' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'knowledge evidence has one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='scientific_use_cases' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'scientific use cases have one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='use_case_product_requirements' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'use case requirements have one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='use_case_experiment_links' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'experiment links have one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename='product_knowledge_events' and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),1,'knowledge events have one SELECT policy');
select is((select count(*)::integer from pg_policies where schemaname='public' and tablename in (
 'scientific_product_profiles','scientific_knowledge_evidence','scientific_use_cases',
 'use_case_product_requirements','use_case_experiment_links'
) and cmd in ('INSERT','UPDATE','DELETE') and roles @> ARRAY['authenticated']::name[]),15,
 'global-admin write policies remain explicit for all five managed tables');
select * from finish();
rollback;
