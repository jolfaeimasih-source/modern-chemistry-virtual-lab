begin;
select plan(10);
select has_table('public','ai_market_sources','curated public source registry exists');
select has_table('public','ai_market_evidence','market evidence table exists');
select ok(
  (select relrowsecurity from pg_class where oid='public.ai_market_sources'::regclass)
  and (select relrowsecurity from pg_class where oid='public.ai_market_evidence'::regclass),
  'RLS is enabled on both market discovery tables'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname='public' and tablename in ('ai_market_sources','ai_market_evidence')),
  6,
  'source registry is admin-managed and evidence is admin-readable'
);
select ok(
  has_function_privilege('service_role','public.claim_market_discovery_task()','EXECUTE')
  and not has_function_privilege('authenticated','public.claim_market_discovery_task()','EXECUTE')
  and not has_function_privilege('anon','public.claim_market_discovery_task()','EXECUTE'),
  'only service role can claim market discovery tasks'
);
select ok(
  has_function_privilege('service_role','public.finish_market_discovery_task(uuid,uuid,boolean,jsonb,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.finish_market_discovery_task(uuid,uuid,boolean,jsonb,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.finish_market_discovery_task(uuid,uuid,boolean,jsonb,text,text)','EXECUTE'),
  'only service role can finish market discovery tasks'
);
select has_column('public','ai_market_research','task_id','market research findings link to their originating task');
select has_column('public','ai_market_evidence','evidence_metadata','evidence stores transparent scoring metadata');
select ok(
  to_regclass('public.ai_market_sources_enabled_country_idx') is not null
  and to_regclass('public.ai_market_evidence_task_idx') is not null
  and to_regclass('public.ai_market_research_task_idx') is not null,
  'market discovery lookup indexes exist'
);
select ok(
  (select count(*) = 1 from public.ai_market_sources where source_key = 'ror_registry' and enabled = true)
  and (select count(*) = 1 from public.ai_market_sources where source_key = 'openalex_institutions' and enabled = false)
  and (select count(*) = 5 from public.ai_market_sources where source_key in ('labsnet','iccima','tpo','isipo','saorg') and enabled = false),
  'only the approved CC0 ROR registry is enabled; OpenAlex and unreviewed candidate sources remain disabled'
);
select * from finish();
rollback;
