revoke all privileges on table
  public.business_partners,
  public.supplier_catalog_items,
  public.supplier_quotes,
  public.supplier_contracts
from anon, public;

grant select, insert, update on table
  public.business_partners,
  public.supplier_catalog_items,
  public.supplier_quotes,
  public.supplier_contracts
to authenticated;

revoke delete on table
  public.business_partners,
  public.supplier_catalog_items,
  public.supplier_quotes,
  public.supplier_contracts
from authenticated;
