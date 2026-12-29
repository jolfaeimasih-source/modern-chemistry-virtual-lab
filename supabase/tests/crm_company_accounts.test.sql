begin;
select plan(16);

select has_table('public','crm_accounts','independent CRM company records exist');
select has_column('public','crm_accounts','normalized_name','company names have a normalized identity key');
select has_column('public','crm_accounts','lifecycle_status','company lifecycle is tracked');
select has_column('public','crm_contacts','account_id','people can be linked to company accounts');
select ok((select relrowsecurity from pg_class where oid='public.crm_accounts'::regclass),'company records enforce RLS');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_accounts' and policyname='Sales team reads shared CRM accounts' and cmd='SELECT'),'sales team can read the shared company register');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_accounts' and policyname='Sales team creates CRM accounts' and cmd='INSERT'),'company creation has an ownership check');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_accounts' and policyname='Sales team updates owned CRM accounts' and cmd='UPDATE'),'company updates are owner/manager restricted');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='crm_accounts' and policyname='Sales managers delete CRM accounts' and cmd='DELETE'),'only sales managers can delete company records');
select ok(to_regclass('public.crm_accounts_normalized_name_uidx') is not null,'normalized company names are unique');
select ok(to_regclass('public.crm_contacts_account_idx') is not null,'company-to-contact lookup is indexed');
select ok(not has_table_privilege('anon','public.crm_accounts','SELECT'),'anonymous users cannot read company accounts');
select ok(exists(select 1 from pg_constraint where conrelid='public.crm_contacts'::regclass and conname='crm_contacts_account_id_fkey'),'contact-to-account relation is enforced');
select ok(exists(select 1 from pg_constraint where conrelid='public.crm_accounts'::regclass and conname='crm_accounts_lifecycle_status_check'),'company lifecycle values are constrained');
select ok(exists(select 1 from pg_trigger where tgrelid='public.crm_contacts'::regclass and tgname='crm_contacts_attach_company_account' and not tgisinternal),'new CRM contacts automatically link to a company account');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='attach_crm_contact_to_company_account' and p.prosecdef),'company account attachment runs through a private guarded trigger');

select * from finish();
rollback;
