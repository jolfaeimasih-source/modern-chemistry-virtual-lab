-- Index foreign keys used by procurement and inventory access paths.
create index goods_receipt_lines_inventory_lot_idx on public.goods_receipt_lines(inventory_lot_id) where inventory_lot_id is not null;
create index goods_receipts_received_by_idx on public.goods_receipts(received_by) where received_by is not null;
create index purchase_order_lines_equipment_idx on public.purchase_order_lines(equipment_id) where equipment_id is not null;
create index purchase_order_lines_material_idx on public.purchase_order_lines(material_id) where material_id is not null;
create index purchase_order_lines_product_idx on public.purchase_order_lines(product_id) where product_id is not null;
create index purchase_orders_approved_by_idx on public.purchase_orders(approved_by) where approved_by is not null;
create index purchase_orders_created_by_idx on public.purchase_orders(created_by);
create index purchase_orders_supplier_contract_idx on public.purchase_orders(supplier_contract_id) where supplier_contract_id is not null;
create index stock_movements_created_by_idx on public.stock_movements(created_by) where created_by is not null;
