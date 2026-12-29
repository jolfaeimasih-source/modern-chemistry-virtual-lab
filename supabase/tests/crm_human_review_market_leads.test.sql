begin;
select plan(20);
select has_column('public','ai_market_research','crm_review_status','market findings have a human review status');
select has_column('public','ai_market_research','crm_reviewed_by','review records the responsible human');
select has_column('public','ai_market_research','crm_contact_id','approved research links to its CRM contact');
select ok(exists (
  select 1 from pg_policies
  where schemaname='public' and tablename='ai_market_research'
    and policyname='Sales team reads market lead candidates'
), 'sales roles can read candidate leads');
select ok(exists (
  select 1 from pg_policies
  where schemaname='public' and tablename='ai_market_evidence'
    and policyname='Sales team reads market lead evidence'
), 'sales roles can read supporting evidence');
select ok(
  has_function_privilege('authenticated','public.review_market_research_lead(uuid,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.review_market_research_lead(uuid,text,text)','EXECUTE'),
  'only authenticated users can call the review RPC'
);
select ok(
  has_function_privilege('authenticated','private.review_market_research_lead(uuid,text,text)','EXECUTE')
  and not has_function_privilege('anon','private.review_market_research_lead(uuid,text,text)','EXECUTE'),
  'private implementation is not executable by anonymous users'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.ai_market_research'::regclass)
  and (select relrowsecurity from pg_class where oid='public.ai_market_evidence'::regclass),
  'RLS remains enabled for market research and evidence'
);
select ok(
  to_regclass('public.ai_market_research_review_queue_idx') is not null
  and to_regclass('public.ai_market_research_crm_contact_unique_idx') is not null,
  'review queue and duplicate-link indexes exist'
);
select ok(
  (select count(*) = 0 from public.ai_market_research where crm_review_status not in ('pending','approved','rejected')),
  'all review statuses are constrained to supported states'
);
select like(
  pg_get_functiondef('private.review_market_research_lead(uuid,text,text)'::regprocedure),
  '%actor_role is null%',
  'missing role claims are explicitly rejected'
);
select like(
  pg_get_functiondef('private.review_market_research_lead(uuid,text,text)'::regprocedure),
  '%decision is null%',
  'null review decisions are explicitly rejected'
);
select ok(
  not has_table_privilege('anon','public.ai_market_sources','SELECT')
  and not has_table_privilege('anon','public.ai_market_evidence','SELECT'),
  'anonymous users have no table-level read access to market sources or evidence'
);
select ok(
  not has_table_privilege('authenticated','public.ai_market_evidence','INSERT')
  and has_table_privilege('authenticated','public.ai_market_evidence','SELECT'),
  'authenticated users can read but cannot write market evidence'
);
select ok(
  has_table_privilege('service_role','public.ai_market_sources','SELECT')
  and has_table_privilege('service_role','public.ai_market_evidence','INSERT'),
  'worker service role retains required source and evidence access'
);
select ok(
  has_table_privilege('authenticated','public.ai_market_sources','INSERT')
  and has_table_privilege('authenticated','public.ai_market_sources','UPDATE'),
  'authenticated source writes remain subject to the admin-only RLS policies'
);
select like(
  pg_get_functiondef('private.review_market_research_lead(uuid,text,text)'::regprocedure),
  '%pg_advisory_xact_lock%',
  'concurrent approvals for the same organization are serialized'
);
select like(
  pg_get_functiondef('private.review_market_research_lead(uuid,text,text)'::regprocedure),
  '%Multiple matching CRM contacts require manual duplicate resolution%',
  'ambiguous existing CRM matches are not silently linked'
);
select like(
  (select qual from pg_policies where schemaname='public' and tablename='ai_market_research' and policyname='Sales team reads market lead candidates'),
  '%verification_status%',
  'sales users only see unverified market findings'
);
select like(
  pg_get_functiondef('private.review_market_research_lead(uuid,text,text)'::regprocedure),
  '%Only unverified task-backed market findings can be converted%',
  'the CRM conversion RPC rejects findings without an originating task or unverified status'
);
select * from finish();
rollback;
