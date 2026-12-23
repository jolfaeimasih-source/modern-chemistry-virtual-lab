begin;
select plan(44);

select ok(to_regclass('public.payment_allocations') is not null,'payment allocations table exists');
select ok(to_regclass('public.payment_refunds') is not null,'payment refunds table exists');
select ok(to_regclass('public.bank_statement_imports') is not null,'bank statement imports table exists');
select ok(to_regclass('public.bank_statement_lines') is not null,'bank statement lines table exists');
select ok(to_regclass('public.sales_return_stock_receipts') is not null,'sales return stock receipts table exists');

select ok((select relrowsecurity from pg_class where oid='public.payment_allocations'::regclass),'payment allocations has RLS');
select ok((select relrowsecurity from pg_class where oid='public.payment_refunds'::regclass),'payment refunds has RLS');
select ok((select relrowsecurity from pg_class where oid='public.bank_statement_imports'::regclass),'bank statement imports has RLS');
select ok((select relrowsecurity from pg_class where oid='public.bank_statement_lines'::regclass),'bank statement lines has RLS');
select ok((select relrowsecurity from pg_class where oid='public.sales_return_stock_receipts'::regclass),'sales return stock receipts has RLS');

select ok(not has_table_privilege('anon','public.payment_allocations','SELECT'),'anon cannot read allocations');
select ok(not has_table_privilege('anon','public.payment_refunds','SELECT'),'anon cannot read refunds');
select ok(not has_table_privilege('anon','public.bank_statement_imports','SELECT'),'anon cannot read bank imports');
select ok(not has_table_privilege('anon','public.bank_statement_lines','SELECT'),'anon cannot read bank statement lines');
select ok(not has_table_privilege('anon','public.sales_return_stock_receipts','SELECT'),'anon cannot read return stock receipts');

select ok(not has_table_privilege('authenticated','public.payment_allocations','INSERT'),'allocation writes use controlled RPC');
select ok(not has_table_privilege('authenticated','public.payment_refunds','INSERT'),'refund requests use controlled RPC');
select ok(not has_table_privilege('authenticated','public.bank_statement_imports','INSERT'),'bank imports use controlled RPC');
select ok(not has_table_privilege('authenticated','public.bank_statement_lines','INSERT'),'bank lines use controlled RPC');
select ok(not has_table_privilege('authenticated','public.sales_return_stock_receipts','INSERT'),'return stock receipts use controlled RPC');

select ok(not has_table_privilege('authenticated','public.payment_allocations','DELETE'),'allocations cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.payment_refunds','DELETE'),'refund history cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.bank_statement_imports','DELETE'),'bank imports cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.bank_statement_lines','DELETE'),'bank lines cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.sales_return_stock_receipts','DELETE'),'return receipts cannot be hard deleted');

select ok(to_regprocedure('public.create_payment_allocation(uuid,uuid,numeric)') is not null,'payment allocation RPC exists');
select ok(to_regprocedure('public.request_payment_refund(uuid,uuid,numeric,text)') is not null,'refund request RPC exists');
select ok(to_regprocedure('public.finalize_payment_refund(uuid,boolean,text)') is not null,'refund finalization RPC exists');
select ok(to_regprocedure('public.create_bank_statement_import(uuid,text,text,date,date,jsonb)') is not null,'bank statement import RPC exists');
select ok(to_regprocedure('public.match_bank_statement_line(uuid,uuid,uuid)') is not null,'bank line matching RPC exists');
select ok(to_regprocedure('public.reconcile_bank_statement_import(uuid)') is not null,'bank reconciliation RPC exists');
select ok(to_regprocedure('public.record_sales_return_stock_receipt(uuid,uuid,numeric,numeric,text)') is not null,'stock return receipt RPC exists');

select ok(exists(select 1 from public.finance_accounts where organization_id is null and account_code='1000' and account_type='asset'),'cash/bank account is seeded');
select ok(exists(select 1 from pg_trigger where tgname='finance_payment_allocation_immutable' and not tgisinternal),'payment allocation immutable trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_sales_return_receipt_immutable' and not tgisinternal),'return receipt immutable trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_bank_statement_line_guard' and not tgisinternal),'reconciled bank line guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_bank_statement_import_guard' and not tgisinternal),'reconciled bank import guard exists');

select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='payment_allocations_invoice_idx'),'invoice allocation index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='payment_refunds_invoice_status_idx'),'refund status index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='bank_statement_imports_org_status_idx'),'bank import status index exists');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='sales_return_stock_receipts_credit_line_idx'),'sales return receipt index exists');

select ok(exists(select 1 from pg_constraint where conrelid='public.payment_allocations'::regclass and conname='payment_allocations_payment_transaction_id_invoice_id_key'),'one allocation per payment/invoice pair is enforced');
select ok(exists(select 1 from pg_constraint where conrelid='public.bank_statement_lines'::regclass and conname='bank_statement_lines_check'),'a statement line cannot match both a payment and a refund');

select ok(exists(select 1 from pg_trigger where tgname='finance_credit_note_refresh_invoice_status' and not tgisinternal),'posting a credit note refreshes invoice settlement status');

select * from finish();
rollback;
