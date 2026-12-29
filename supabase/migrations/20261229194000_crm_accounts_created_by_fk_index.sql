-- Cover the creator foreign key for company account records.
create index if not exists crm_accounts_created_by_idx
  on public.crm_accounts(created_by);
