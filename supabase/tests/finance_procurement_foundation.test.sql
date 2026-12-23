begin;
select plan(32);

select ok(to_regclass('public.purchase_orders') is not null, 'purchase order header table exists');
select ok(to_regclass('public.purchase_order_lines') is not null, 'purchase order lines table exists');
select ok(to_regclass('public.goods_receipts') is not null, 'goods receipt header table exists');
select ok(to_regclass('public.goods_receipt_lines') is not null, 'goods receipt lines table exists');
select ok(to_regclass('public.inventory_lots') is not null, 'inventory lots table exists');
select ok(to_regclass('public.stock_movements') is not null, 'stock movement ledger exists');

select is((select count(*)::int from pg_class where oid = any(array[
  'public.purchase_orders'::regclass,
  'public.purchase_order_lines'::regclass,
  'public.goods_receipts'::regclass,
  'public.goods_receipt_lines'::regclass,
  'public.inventory_lots'::regclass,
  'public.stock_movements'::regclass
]) and relrowsecurity), 6, 'all procurement and inventory tables have RLS');

select ok(not has_table_privilege('anon','public.purchase_orders','SELECT'), 'anonymous users cannot read purchase orders');
select ok(not has_table_privilege('anon','public.goods_receipts','SELECT'), 'anonymous users cannot read goods receipts');
select ok(not has_table_privilege('anon','public.inventory_lots','SELECT'), 'anonymous users cannot read inventory lots');
select ok(not has_table_privilege('anon','public.stock_movements','SELECT'), 'anonymous users cannot read stock movements');

select ok(not has_table_privilege('authenticated','public.purchase_orders','DELETE'), 'purchase orders cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.purchase_order_lines','DELETE'), 'purchase order lines cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.goods_receipts','DELETE'), 'goods receipts cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.goods_receipt_lines','DELETE'), 'goods receipt lines cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.inventory_lots','DELETE'), 'inventory lots cannot be hard deleted');
select ok(not has_table_privilege('authenticated','public.stock_movements','DELETE'), 'stock movements cannot be hard deleted');

select ok(not has_column_privilege('authenticated','public.purchase_orders','status','INSERT'), 'clients cannot set purchase order status on insert');
select ok(not has_column_privilege('authenticated','public.purchase_orders','approved_by','UPDATE'), 'clients cannot forge purchase order approvers');
select ok(not has_column_privilege('authenticated','public.purchase_orders','approved_at','UPDATE'), 'clients cannot forge purchase order approval time');
select ok(not has_column_privilege('authenticated','public.goods_receipts','status','INSERT'), 'clients cannot set goods receipt status on insert');
select ok(not has_column_privilege('authenticated','public.goods_receipts','status','UPDATE'), 'clients cannot directly change goods receipt status');

select ok(not has_table_privilege('authenticated','public.inventory_lots','INSERT'), 'inventory lots can only be created through controlled receiving workflow');
select ok(not has_table_privilege('authenticated','public.inventory_lots','UPDATE'), 'inventory lot history cannot be directly rewritten');
select ok(not has_table_privilege('authenticated','public.stock_movements','INSERT'), 'stock movements can only be created through controlled workflow');
select ok(not has_table_privilege('authenticated','public.stock_movements','UPDATE'), 'stock movement ledger is append-only');

select ok(exists(select 1 from pg_trigger where tgname='finance_purchase_order_scope_guard' and not tgisinternal), 'purchase order supplier scope guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_purchase_order_line_scope_guard' and not tgisinternal), 'purchase order line supplier/catalog guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_goods_receipt_line_scope_guard' and not tgisinternal), 'goods receipt line order/lot guard exists');
select ok(exists(select 1 from pg_trigger where tgname='finance_stock_movement_scope_guard' and not tgisinternal), 'stock movement lot/organization guard exists');

select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='purchase_orders_org_number_unique'), 'purchase order numbers are unique per organization');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='stock_movements_lot_time_idx'), 'stock movement history is indexed by lot and time');
select ok(exists(select 1 from pg_constraint where conrelid='public.goods_receipt_lines'::regclass and conname='goods_receipt_line_quantities_check'), 'received/accepted/rejected quantities are constrained');

select * from finish();
rollback;
