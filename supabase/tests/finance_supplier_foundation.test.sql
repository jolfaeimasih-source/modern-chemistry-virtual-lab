begin;
select plan(19);

select ok(to_regclass('public.business_partners') is not null, 'business partner master exists');
select ok(to_regclass('public.supplier_catalog_items') is not null, 'supplier catalog mapping exists');
select ok(to_regclass('public.supplier_quotes') is not null, 'supplier quotes exist');
select ok(to_regclass('public.supplier_contracts') is not null, 'supplier contracts exist');

select ok((select relrowsecurity from pg_class where oid='public.business_partners'::regclass), 'business partners has RLS');
select ok((select relrowsecurity from pg_class where oid='public.supplier_catalog_items'::regclass), 'supplier catalog items has RLS');
select ok((select relrowsecurity from pg_class where oid='public.supplier_quotes'::regclass), 'supplier quotes has RLS');
select ok((select relrowsecurity from pg_class where oid='public.supplier_contracts'::regclass), 'supplier contracts has RLS');

select ok(has_table_privilege('authenticated','public.business_partners','SELECT,INSERT,UPDATE'), 'authenticated has scoped partner operations');
select ok(not has_table_privilege('authenticated','public.business_partners','DELETE'), 'partners cannot be hard deleted by clients');
select ok(not has_table_privilege('anon','public.business_partners','SELECT'), 'anonymous users cannot read partner records');
select ok(not has_table_privilege('authenticated','public.supplier_quotes','DELETE'), 'supplier quotes cannot be hard deleted by clients');

select ok(exists(select 1 from pg_constraint where conrelid='public.supplier_catalog_items'::regclass and conname='supplier_catalog_item_target_check'), 'supplier item must map to exactly one catalog target');
select ok(exists(select 1 from pg_constraint where conrelid='public.supplier_quotes'::regclass and conname='supplier_quote_dates_check'), 'supplier quote validity dates are constrained');
select ok(exists(select 1 from pg_constraint where conrelid='public.supplier_contracts'::regclass and conname='supplier_contract_dates_check'), 'supplier contract dates are constrained');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='supplier_quotes_item_validity_idx'), 'supplier quote comparison index exists');
select is((select count(*)::int from pg_indexes where schemaname='public' and indexname in ('supplier_catalog_items_product_unique','supplier_catalog_items_material_unique','supplier_catalog_items_equipment_unique')), 3, 'supplier catalog links are uniquely constrained by target type');
select ok(not has_column_privilege('authenticated','public.supplier_contracts','status','INSERT'), 'clients cannot self-activate supplier contracts');
select ok(not has_column_privilege('authenticated','public.supplier_contracts','approved_by','UPDATE'), 'clients cannot forge contract approvers');

select * from finish();
rollback;
