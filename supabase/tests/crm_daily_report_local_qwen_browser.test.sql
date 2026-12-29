begin;
select plan(17);

select ok(to_regprocedure('public.claim_crm_daily_report_ai(uuid)') is not null,'local daily report claim RPC exists');
select ok(to_regprocedure('public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text)') is not null,'local daily report completion RPC exists');
select ok(not has_function_privilege('anon','public.claim_crm_daily_report_ai(uuid)','EXECUTE'),'anonymous users cannot claim local report tasks');
select ok(not has_function_privilege('anon','public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text)','EXECUTE'),'anonymous users cannot complete local report tasks');
select ok(has_function_privilege('authenticated','public.claim_crm_daily_report_ai(uuid)','EXECUTE'),'authenticated sales users can call the guarded claim RPC');
select ok(has_function_privilege('authenticated','public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text)','EXECUTE'),'authenticated sales users can complete their guarded local task');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='claim_crm_daily_report_ai' and p.prosecdef),'claim logic runs as a guarded security definer');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='complete_crm_daily_report_ai' and p.prosecdef),'completion logic runs as a guarded security definer');

insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values
 ('91000000-0000-4000-8000-000000000001','authenticated','authenticated','crm-local-sales1@test.example','',now(),'{"role":"sales"}','{}'),
 ('91000000-0000-4000-8000-000000000002','authenticated','authenticated','crm-local-sales2@test.example','',now(),'{"role":"sales"}','{}'),
 ('91000000-0000-4000-8000-000000000003','authenticated','authenticated','crm-local-manager@test.example','',now(),'{"role":"sales_manager"}','{}')
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"sales"}}',true);
create temporary table local_report_a(id uuid);
create temporary table local_claim_a(payload jsonb);
insert into local_report_a select public.submit_crm_daily_report(current_date,'امروز با آقای جلالی از شرکت زرنوش درباره دستگاه کروماتوگرافی تماس گرفتم و اطلاعات فنی را ارسال کردم.');
insert into local_claim_a select public.claim_crm_daily_report_ai((select id from local_report_a));

select is((select payload->>'task_type' from local_claim_a),'crm_sales_daily_report_parse','salesperson can claim their own report task even when AI agent is disabled');

select public.complete_crm_daily_report_ai(
 (select id from local_report_a),
 (select (payload->>'id')::uuid from local_claim_a),
 (select (payload->>'run_id')::uuid from local_claim_a),
 true,
 '{"summary":"تماس با آقای جلالی از زرنوش و ارسال اطلاعات فنی دستگاه.","interactions":[{"person_name":"آقای جلالی","company_name":"زرنوش","interaction_type":"call","subject":"پیگیری دستگاه کروماتوگرافی","details":"تماس درباره دستگاه و ارسال اطلاعات فنی.","company_information_sent":"اطلاعات فنی دستگاه","customer_information_received":"","offered_items":"دستگاه کروماتوگرافی","outcome":"منتظر پاسخ مشتری","next_action":"پیگیری بعدی","follow_up_hint":"هفته آینده","follow_up_date":null,"confidence":0.9}],"missing_information":[],"schema_version":"crm_sales_daily_report_v1","human_review_required":true}'::jsonb,
 'qwen3.5-4b-local',12,25,null,null
);

reset role;
select is((select processing_status from public.crm_daily_reports where id=(select id from local_report_a)),'review_required','local Qwen result becomes a human-review draft');
select is((select ai_summary from public.crm_daily_reports where id=(select id from local_report_a)),'تماس با آقای جلالی از زرنوش و ارسال اطلاعات فنی دستگاه.','structured summary is stored on the report');
select is((select status from public.ai_tasks where id=(select (payload->>'id')::uuid from local_claim_a)),'succeeded','AI task is marked succeeded');
select is((select status from public.ai_agent_runs where task_id=(select (payload->>'id')::uuid from local_claim_a)),'succeeded','AI run is marked succeeded');
select is((select model_name from public.ai_agent_runs where task_id=(select (payload->>'id')::uuid from local_claim_a)),'qwen3.5-4b-local','local model attribution is recorded');
select is((select count(*)::int from public.crm_contacts where full_name='آقای جلالی' and company_name='زرنوش'),0,'local AI draft does not create contacts before human approval');

set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"role":"sales"}}',true);
create temporary table local_report_b(id uuid);
insert into local_report_b select public.submit_crm_daily_report(current_date,'امروز با مدیر آزمایشگاه شرکت سپهر درباره مواد مصرفی صحبت کردم و منتظر سفارش هستیم.');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"sales"}}',true);
select throws_ok(
 $$select public.claim_crm_daily_report_ai((select id from local_report_b))$$,
 '42501',
 'Only the report author or a sales manager can process it',
 'salesperson cannot process another salesperson report'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","app_metadata":{"role":"sales_manager"}}',true);
select ok((public.claim_crm_daily_report_ai((select id from local_report_b))->>'run_id') is not null,'sales manager can process a team member report');

select * from finish();
rollback;
