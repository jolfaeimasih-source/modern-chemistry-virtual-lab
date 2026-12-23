begin;
select plan(16);

select ok(to_regprocedure('public.submit_purchase_order(uuid)') is not null, 'purchase order submission RPC exists');
select ok(to_regprocedure('public.approve_purchase_order(uuid)') is not null, 'independent purchase order approval RPC exists');
select ok(to_regprocedure('public.mark_purchase_order_ordered(uuid)') is not null, 'purchase order dispatch RPC exists');
select ok(to_regprocedure('public.record_goods_receipt(uuid,text,jsonb,text,text)') is not null, 'atomic goods receipt RPC exists');

select ok(not (select prosecdef from pg_proc where oid='public.submit_purchase_order(uuid)'::regprocedure), 'public submit wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid='public.approve_purchase_order(uuid)'::regprocedure), 'public approval wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid='public.record_goods_receipt(uuid,text,jsonb,text,text)'::regprocedure), 'public receipt wrapper is SECURITY INVOKER');
select ok((select prosecdef from pg_proc where oid='private.finance_record_goods_receipt(uuid,text,jsonb,text,text)'::regprocedure), 'private receipt implementation is SECURITY DEFINER');

select ok(exists(select 1 from pg_trigger where tgname='finance_purchase_order_write_guard' and not tgisinternal), 'submitted purchase order header is locked');
select ok(exists(select 1 from pg_trigger where tgname='finance_purchase_order_line_write_guard' and not tgisinternal), 'purchase order lines are locked after submission');

select ok(not has_table_privilege('authenticated','public.goods_receipts','INSERT'), 'goods receipts cannot be inserted directly by clients');
select ok(not has_table_privilege('authenticated','public.goods_receipts','UPDATE'), 'goods receipt status cannot be edited directly by clients');
select ok(not has_table_privilege('authenticated','public.goods_receipt_lines','INSERT'), 'goods receipt lines cannot be inserted directly by clients');
select ok(not has_table_privilege('authenticated','public.goods_receipt_lines','UPDATE'), 'goods receipt lines cannot be edited directly by clients');

select ok(has_function_privilege('authenticated','public.record_goods_receipt(uuid,text,jsonb,text,text)','EXECUTE'), 'authenticated users can call the controlled receipt RPC');
select ok(not has_function_privilege('anon','public.record_goods_receipt(uuid,text,jsonb,text,text)','EXECUTE'), 'anonymous users cannot call the controlled receipt RPC');

select * from finish();
rollback;
