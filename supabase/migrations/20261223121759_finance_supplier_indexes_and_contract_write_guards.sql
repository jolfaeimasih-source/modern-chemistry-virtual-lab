create index business_partners_created_by_idx on public.business_partners (created_by);
create index supplier_quotes_created_by_idx on public.supplier_quotes (created_by);
create index supplier_contracts_created_by_idx on public.supplier_contracts (created_by);
create index supplier_contracts_approved_by_idx on public.supplier_contracts (approved_by);

create unique index supplier_catalog_items_product_unique
  on public.supplier_catalog_items (supplier_id, product_id)
  where catalog_type = 'product' and product_id is not null;
create unique index supplier_catalog_items_material_unique
  on public.supplier_catalog_items (supplier_id, material_id)
  where catalog_type = 'material' and material_id is not null;
create unique index supplier_catalog_items_equipment_unique
  on public.supplier_catalog_items (supplier_id, equipment_id)
  where catalog_type = 'equipment' and equipment_id is not null;

revoke insert, update on public.supplier_contracts from authenticated;
grant insert (
  supplier_id, contract_number, title, currency, starts_on, ends_on,
  committed_value, payment_terms, delivery_terms, terms, document_path
) on public.supplier_contracts to authenticated;
grant update (
  contract_number, title, currency, starts_on, ends_on,
  committed_value, payment_terms, delivery_terms, terms, document_path
) on public.supplier_contracts to authenticated;
