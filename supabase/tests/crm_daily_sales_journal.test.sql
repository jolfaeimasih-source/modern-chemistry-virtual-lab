begin;
select plan(17);

select has_table('public','crm_daily_reports','daily sales report journal exists');
select has_column('public','crm_daily_reports','raw_report','original narrative is retained');
select has_column('public','crm_daily_reports','ai_output','structured AI draft is retained separately');
select has_column('public','crm_daily_reports','author_id','each report has an individual author');
select ok((select relrowsecurity from pg_class where oid='public.crm_daily_reports'::regclass), 'daily report table enforces RLS');
select ok(exists(select 1 from pg_trigger where tgrelid='public.crm_daily_reports'::regclass and tgname='crm_daily_reports_guard_source' and not tgisinternal), 'original report text and authorship are immutable');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_daily_reports' and cmd='SELECT'), 'daily reports have a read policy');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_contacts' and policyname='Sales team reads shared CRM contacts'), 'sales team shares the customer register');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_crm_daily_report'), 'daily report submission RPC exists');
select has_table('public','crm_daily_report_activities','approved report activities have idempotent links');
select ok(to_regclass('public.crm_daily_reports_created_by_idx') is not null, 'daily report creator foreign key is indexed');
select ok(to_regclass('public.crm_daily_reports_reviewed_by_idx') is not null, 'daily report reviewer foreign key is indexed');
select ok(to_regclass('public.crm_daily_report_activities_contact_idx') is not null, 'daily report contact foreign key is indexed');
select has_column('public','crm_activities','assigned_to_name','each activity retains its salesperson display name');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='approve_crm_daily_report'), 'human approval RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='retry_crm_daily_report_ai'), 'AI report retry RPC exists');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_activities' and policyname='Sales team reads shared CRM activities'), 'sales team can read shared interaction history');

select * from finish();
rollback;
