begin;
select plan(63);

select ok(to_regclass('public.finance_accounts') is not null,'finance accounts table exists');
select ok(to_regclass('public.finance_periods') is not null,'finance periods table exists');
select ok(to_regclass('public.sales_invoices') is not null,'sales invoices table exists');
select ok(to_regclass('public.sales_invoice_lines') is not null,'sales invoice lines table exists');
select ok(to_regclass('public.sales_credit_notes') is not null,'sales credit notes table exists');
select ok(to_regclass('public.sales_credit_note_lines') is not null,'sales credit note lines table exists');
select ok(to_regclass('public.journal_entries') is not null,'journal entries table exists');
select ok(to_regclass('public.journal_lines') is not null,'journal lines table exists');

select ok((select relrowsecurity from pg_class where oid='public.finance_accounts'::regclass),'finance accounts has RLS');
select ok((select relrowsecurity from pg_class where oid='public.finance_periods'::regclass),'finance periods has RLS');
select ok((select relrowsecurity from pg_class where oid='public.sales_invoices'::regclass),'sales invoices has RLS');
select ok((select relrowsecurity from pg_class where oid='public.sales_invoice_lines'::regclass),'sales invoice lines has RLS');
select ok((select relrowsecurity from pg_class where oid='public.sales_credit_notes'::regclass),'sales credit notes has RLS');
select ok((select relrowsecurity from pg_class where oid='public.sales_credit_note_lines'::regclass),'sales credit note lines has RLS');
select ok((select relrowsecurity from pg_class where oid='public.journal_entries'::regclass),'journal entries has RLS');
select ok((select relrowsecurity from pg_class where oid='public.journal_lines'::regclass),'journal lines has RLS');

select ok(not has_table_privilege('anon','public.finance_accounts','SELECT'),'anon cannot read finance accounts');
select ok(not has_table_privilege('anon','public.finance_periods','SELECT'),'anon cannot read finance periods');
select ok(not has_table_privilege('anon','public.sales_invoices','SELECT'),'anon cannot read invoices');
select ok(not has_table_privilege('anon','public.sales_invoice_lines','SELECT'),'anon cannot read invoice lines');
select ok(not has_table_privilege('anon','public.sales_credit_notes','SELECT'),'anon cannot read credit notes');
select ok(not has_table_privilege('anon','public.sales_credit_note_lines','SELECT'),'anon cannot read credit note lines');
select ok(not has_table_privilege('anon','public.journal_entries','SELECT'),'anon cannot read journal entries');
select ok(not has_table_privilege('anon','public.journal_lines','SELECT'),'anon cannot read journal lines');

select ok(not has_table_privilege('authenticated','public.finance_accounts','DELETE'),'finance accounts cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.finance_periods','DELETE'),'finance periods cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.sales_invoices','DELETE'),'invoices cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.sales_invoice_lines','DELETE'),'invoice lines cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.sales_credit_notes','DELETE'),'credit notes cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.sales_credit_note_lines','DELETE'),'credit note lines cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.journal_entries','DELETE'),'journal entries cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.journal_lines','DELETE'),'journal lines cannot be hard deleted');

select ok(not has_table_privilege('authenticated','public.finance_accounts','INSERT'),'chart of accounts writes are controlled');
select ok(not has_table_privilege('authenticated','public.finance_periods','INSERT'),'finance period creation uses RPC');
select ok(not has_table_privilege('authenticated','public.sales_invoices','INSERT'),'invoice creation uses RPC');
select ok(not has_table_privilege('authenticated','public.sales_invoice_lines','INSERT'),'invoice lines are created from source orders');
select ok(not has_table_privilege('authenticated','public.sales_credit_notes','INSERT'),'credit note creation uses RPC');
select ok(not has_table_privilege('authenticated','public.sales_credit_note_lines','INSERT'),'credit note lines are created by controlled RPC');
select ok(not has_table_privilege('authenticated','public.journal_entries','INSERT'),'journal entries are created through controlled workflows');
select ok(not has_table_privilege('authenticated','public.journal_lines','INSERT'),'journal lines are created through controlled workflows');

select ok(to_regprocedure('public.create_finance_period(text,date,date,uuid)') is not null,'period creation RPC exists');
select ok(to_regprocedure('public.create_sales_invoice_from_order(text,uuid,date)') is not null,'invoice-from-order RPC exists');
select ok(to_regprocedure('public.create_sales_credit_note(uuid,text,jsonb)') is not null,'credit note creation RPC exists');
select ok(to_regprocedure('public.post_sales_invoice(uuid)') is not null,'invoice posting RPC exists');
select ok(to_regprocedure('public.post_sales_credit_note(uuid)') is not null,'credit note posting RPC exists');
select ok(to_regprocedure('public.post_journal_entry(uuid)') is not null,'journal posting RPC exists');

select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='1100' and account_type='asset'),'accounts receivable default account seeded');
select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='2100' and account_type='liability'),'tax payable default account seeded');
select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='4000' and account_type='revenue'),'product revenue default account seeded');
select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='4050' and is_contra),'sales returns contra account seeded');
select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='4100' and account_type='revenue'),'lab service revenue default account seeded');
select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='5000' and account_type='expense'),'cost of goods sold default account seeded');

select ok(exists(select 1 from pg_trigger where tgname='finance_journal_entry_write_guard' and not tgisinternal),'posted journal header guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_journal_line_write_guard' and not tgisinternal),'posted journal line guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_sales_invoice_write_guard' and not tgisinternal),'posted invoice guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_sales_credit_note_write_guard' and not tgisinternal),'posted credit note guard exists');

select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='sales_invoices_org_status_idx'),'invoice status index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='sales_credit_notes_invoice_idx'),'credit note invoice index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='journal_entries_period_idx'),'journal period index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='journal_lines_account_idx'),'journal account index exists');

select ok(exists(select 1 from pg_constraint where conrelid='public.journal_lines'::regclass and contype='c'),'journal lines enforce one-sided debit/credit amounts');
select ok(exists(select 1 from pg_constraint where conrelid='public.sales_invoices'::regclass and conname='sales_invoices_source_order_type_source_order_id_key'),'one invoice per source order is enforced');

select ok(to_regprocedure('private.finance_audit_event(uuid,text,uuid,text,text,jsonb)') is not null,'finance workflows have a centralized audit writer');

select * from finish();
rollback;
