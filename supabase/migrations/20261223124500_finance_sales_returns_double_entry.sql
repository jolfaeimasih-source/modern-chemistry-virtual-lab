-- Sales invoicing, returns and balanced management ledger foundation.
-- This migration is intentionally jurisdiction-neutral: tax amounts are snapshotted,
-- while statutory tax/e-invoice rules remain configurable in a later phase.

create table public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  account_code text not null,
  account_name text not null,
  account_type text not null check (account_type in ('asset','liability','equity','revenue','expense')),
  is_contra boolean not null default false,
  system_locked boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique nulls not distinct (organization_id, account_code)
);

create table public.finance_periods (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  period_name text not null,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'open' check (status in ('open','closed')),
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete restrict,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  unique nulls not distinct (organization_id, period_name)
);

create table public.sales_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  customer_user_id uuid references auth.users(id) on delete restrict,
  source_order_type text not null check (source_order_type in ('product','lab_service')),
  source_order_id uuid not null,
  invoice_number text not null unique,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','issued','partially_paid','paid','void')),
  subtotal_amount numeric(20,6) not null default 0 check (subtotal_amount >= 0),
  discount_amount numeric(20,6) not null default 0 check (discount_amount >= 0),
  shipping_amount numeric(20,6) not null default 0 check (shipping_amount >= 0),
  tax_amount numeric(20,6) not null default 0 check (tax_amount >= 0),
  total_amount numeric(20,6) not null default 0 check (total_amount >= 0),
  due_on date,
  issued_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_order_type, source_order_id)
);

create table public.sales_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.sales_invoices(id) on delete restrict,
  source_line_id uuid,
  item_type text not null check (item_type in ('product','material','equipment','lab_service','shipping','other')),
  description_snapshot text not null,
  sku_snapshot text,
  unit_snapshot text not null default 'unit',
  quantity numeric(20,6) not null check (quantity > 0),
  unit_price numeric(20,6) not null check (unit_price >= 0),
  discount_amount numeric(20,6) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(20,6) not null default 0 check (tax_amount >= 0),
  line_total numeric(20,6) not null check (line_total >= 0),
  revenue_account_id uuid references public.finance_accounts(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.sales_credit_notes (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.sales_invoices(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete restrict,
  credit_note_number text not null unique,
  reason text not null,
  status text not null default 'draft' check (status in ('draft','posted','void')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  subtotal_amount numeric(20,6) not null default 0 check (subtotal_amount >= 0),
  tax_amount numeric(20,6) not null default 0 check (tax_amount >= 0),
  total_amount numeric(20,6) not null default 0 check (total_amount >= 0),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  posted_by uuid references auth.users(id) on delete restrict,
  posted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sales_credit_note_lines (
  id uuid primary key default gen_random_uuid(),
  credit_note_id uuid not null references public.sales_credit_notes(id) on delete restrict,
  invoice_line_id uuid not null references public.sales_invoice_lines(id) on delete restrict,
  quantity numeric(20,6) not null check (quantity > 0),
  unit_amount numeric(20,6) not null check (unit_amount >= 0),
  tax_amount numeric(20,6) not null default 0 check (tax_amount >= 0),
  line_total numeric(20,6) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  period_id uuid not null references public.finance_periods(id) on delete restrict,
  entry_number text not null unique,
  entry_date date not null default current_date,
  description text not null,
  source_type text,
  source_id uuid,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','posted','reversed')),
  total_debit numeric(20,6) not null default 0 check (total_debit >= 0),
  total_credit numeric(20,6) not null default 0 check (total_credit >= 0),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  posted_by uuid references auth.users(id) on delete restrict,
  posted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source_type, source_id)
);

create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  journal_entry_id uuid not null references public.journal_entries(id) on delete restrict,
  account_id uuid not null references public.finance_accounts(id) on delete restrict,
  description text,
  debit_amount numeric(20,6) not null default 0 check (debit_amount >= 0),
  credit_amount numeric(20,6) not null default 0 check (credit_amount >= 0),
  created_at timestamptz not null default now(),
  check ((debit_amount > 0 and credit_amount = 0) or (credit_amount > 0 and debit_amount = 0))
);

create index sales_invoices_customer_idx on public.sales_invoices(customer_user_id, created_at desc);
create index sales_invoices_org_status_idx on public.sales_invoices(organization_id, status, issued_at desc);
create index sales_invoice_lines_invoice_idx on public.sales_invoice_lines(invoice_id);
create index sales_credit_notes_invoice_idx on public.sales_credit_notes(invoice_id, status);
create index sales_credit_note_lines_note_idx on public.sales_credit_note_lines(credit_note_id);
create index journal_entries_period_idx on public.journal_entries(period_id, entry_date, status);
create index journal_lines_entry_idx on public.journal_lines(journal_entry_id);
create index journal_lines_account_idx on public.journal_lines(account_id);

insert into public.finance_accounts(organization_id,account_code,account_name,account_type,is_contra,system_locked)
values
  (null,'1100','Accounts receivable','asset',false,true),
  (null,'2100','Tax payable','liability',false,true),
  (null,'4000','Product and equipment sales','revenue',false,true),
  (null,'4050','Sales returns and allowances','revenue',true,true),
  (null,'4100','Laboratory service revenue','revenue',false,true),
  (null,'5000','Cost of goods sold','expense',false,true)
on conflict (organization_id,account_code) do nothing;

alter table public.finance_accounts enable row level security;
alter table public.finance_periods enable row level security;
alter table public.sales_invoices enable row level security;
alter table public.sales_invoice_lines enable row level security;
alter table public.sales_credit_notes enable row level security;
alter table public.sales_credit_note_lines enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;

create policy "Authenticated users read system chart and scoped accounts"
on public.finance_accounts for select to authenticated
using (organization_id is null or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager','auditor']::text[])) or ((select auth.jwt())->'app_metadata'->>'role')='admin');
create policy "Global admins manage finance accounts"
on public.finance_accounts for all to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin')
with check (((select auth.jwt())->'app_metadata'->>'role')='admin');

create policy "Finance managers read and manage periods"
on public.finance_periods for all to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin' or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager']::text[])))
with check (((select auth.jwt())->'app_metadata'->>'role')='admin' or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager']::text[])));

create policy "Invoice owners and finance managers read invoices"
on public.sales_invoices for select to authenticated
using (customer_user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin' or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager','auditor']::text[])));
create policy "Invoice owners and finance managers read invoice lines"
on public.sales_invoice_lines for select to authenticated
using (exists(select 1 from public.sales_invoices i where i.id=invoice_id and (i.customer_user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin' or (i.organization_id is not null and private.has_organization_role(i.organization_id,array['owner','org_admin','billing_manager','auditor']::text[])))));
create policy "Finance managers read credit notes"
on public.sales_credit_notes for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin' or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager','auditor']::text[])));
create policy "Finance managers read credit note lines"
on public.sales_credit_note_lines for select to authenticated
using (exists(select 1 from public.sales_credit_notes c where c.id=credit_note_id and (((select auth.jwt())->'app_metadata'->>'role')='admin' or (c.organization_id is not null and private.has_organization_role(c.organization_id,array['owner','org_admin','billing_manager','auditor']::text[])))));
create policy "Finance managers read journal entries"
on public.journal_entries for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin' or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin','billing_manager','auditor']::text[])));
create policy "Finance managers read journal lines"
on public.journal_lines for select to authenticated
using (exists(select 1 from public.journal_entries j where j.id=journal_entry_id and (((select auth.jwt())->'app_metadata'->>'role')='admin' or (j.organization_id is not null and private.has_organization_role(j.organization_id,array['owner','org_admin','billing_manager','auditor']::text[])))));

revoke all on public.finance_accounts,public.finance_periods,public.sales_invoices,public.sales_invoice_lines,
  public.sales_credit_notes,public.sales_credit_note_lines,public.journal_entries,public.journal_lines from anon,public,authenticated;
grant select on public.finance_accounts,public.finance_periods,public.sales_invoices,public.sales_invoice_lines,
  public.sales_credit_notes,public.sales_credit_note_lines,public.journal_entries,public.journal_lines to authenticated;

create or replace function private.finance_guard_posted_record()
returns trigger language plpgsql set search_path=''
as $$
declare current_status text;
begin
  if tg_table_name='journal_entries' then
    current_status:=old.status;
  elsif tg_table_name='sales_invoices' then
    current_status:=old.status;
  elsif tg_table_name='sales_credit_notes' then
    current_status:=old.status;
  else
    select status into current_status from public.journal_entries where id=old.journal_entry_id;
  end if;
  if current_status in ('posted','issued','paid','partially_paid','reversed')
     and current_setting('app.finance_posting_authorized',true) is distinct from 'on' then
    raise exception using errcode='42501',message='Posted finance records are immutable; use a reversal or credit note';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

create trigger finance_journal_entry_write_guard before update or delete on public.journal_entries
for each row execute function private.finance_guard_posted_record();
create trigger finance_journal_line_write_guard before update or delete on public.journal_lines
for each row execute function private.finance_guard_posted_record();
create trigger finance_sales_invoice_write_guard before update or delete on public.sales_invoices
for each row execute function private.finance_guard_posted_record();
create trigger finance_sales_credit_note_write_guard before update or delete on public.sales_credit_notes
for each row execute function private.finance_guard_posted_record();

create or replace function private.finance_post_journal_entry(target_entry_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); entry_row public.journal_entries%rowtype; debit_total numeric(20,6); credit_total numeric(20,6); line_count integer;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into entry_row from public.journal_entries where id=target_entry_id for update;
  if entry_row.id is null then raise exception using errcode='P0002',message='Journal entry not found'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or (entry_row.organization_id is not null and private.has_organization_role(entry_row.organization_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Journal posting permission denied';
  end if;
  if entry_row.status<>'draft' then raise exception using errcode='22023',message='Only draft journal entries can be posted'; end if;
  if not exists(select 1 from public.finance_periods p where p.id=entry_row.period_id and p.status='open' and p.starts_on<=entry_row.entry_date and p.ends_on>=entry_row.entry_date and p.organization_id is not distinct from entry_row.organization_id) then
    raise exception using errcode='22023',message='Journal entry must belong to an open matching finance period';
  end if;
  select count(*),coalesce(sum(debit_amount),0),coalesce(sum(credit_amount),0)
    into line_count,debit_total,credit_total from public.journal_lines where journal_entry_id=entry_row.id;
  if line_count<2 or debit_total<=0 or debit_total<>credit_total then
    raise exception using errcode='22023',message='Journal entry must contain at least two balanced lines';
  end if;
  perform set_config('app.finance_posting_authorized','on',true);
  update public.journal_entries set total_debit=debit_total,total_credit=credit_total,status='posted',posted_by=actor,posted_at=now() where id=entry_row.id;
  return entry_row.id;
end;
$$;

create or replace function private.finance_post_sales_invoice(target_invoice_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); inv public.sales_invoices%rowtype; period_row public.finance_periods%rowtype;
  ar_account uuid; tax_account uuid; revenue_account uuid; entry_id uuid; subtotal numeric(20,6); tax_total numeric(20,6); total numeric(20,6);
  line record; entry_no text;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into inv from public.sales_invoices where id=target_invoice_id for update;
  if inv.id is null then raise exception using errcode='P0002',message='Invoice not found'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or (inv.organization_id is not null and private.has_organization_role(inv.organization_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Invoice posting permission denied';
  end if;
  if inv.status<>'draft' then raise exception using errcode='22023',message='Only draft invoices can be issued'; end if;
  if not exists(select 1 from public.sales_invoice_lines where invoice_id=inv.id) then raise exception using errcode='22023',message='Invoice requires at least one line'; end if;
  select coalesce(sum(line_total),0),coalesce(sum(tax_amount),0) into subtotal,tax_total from public.sales_invoice_lines where invoice_id=inv.id;
  total:=subtotal-inv.discount_amount+inv.shipping_amount+tax_total;
  if total<0 then raise exception using errcode='22023',message='Invoice total cannot be negative'; end if;
  select * into period_row from public.finance_periods p where p.organization_id is not distinct from inv.organization_id and p.status='open' and current_date between p.starts_on and p.ends_on order by p.starts_on desc limit 1;
  if period_row.id is null then raise exception using errcode='22023',message='No open finance period covers today'; end if;
  select id into ar_account from public.finance_accounts where organization_id is null and account_code='1100';
  select id into tax_account from public.finance_accounts where organization_id is null and account_code='2100';
  select id into revenue_account from public.finance_accounts where organization_id is null and account_code=case when inv.source_order_type='lab_service' then '4100' else '4000' end;
  if ar_account is null or revenue_account is null or (tax_total>0 and tax_account is null) then raise exception using errcode='22023',message='Default finance chart of accounts is incomplete'; end if;
  entry_no:='JE-'||to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  insert into public.journal_entries(organization_id,period_id,entry_number,entry_date,description,source_type,source_id,currency,created_by)
  values(inv.organization_id,period_row.id,entry_no,current_date,'Sales invoice '||inv.invoice_number,'sales_invoice',inv.id,inv.currency,actor)
  returning id into entry_id;
  insert into public.journal_lines(journal_entry_id,account_id,description,debit_amount)
  values(entry_id,ar_account,'Accounts receivable',total);
  if subtotal-inv.discount_amount+inv.shipping_amount>0 then
    insert into public.journal_lines(journal_entry_id,account_id,description,credit_amount)
    values(entry_id,revenue_account,'Sales revenue',subtotal-inv.discount_amount+inv.shipping_amount);
  end if;
  if tax_total>0 then
    insert into public.journal_lines(journal_entry_id,account_id,description,credit_amount)
    values(entry_id,tax_account,'Tax payable',tax_total);
  end if;
  perform set_config('app.finance_posting_authorized','on',true);
  update public.sales_invoices set subtotal_amount=subtotal,tax_amount=tax_total,total_amount=total,status='issued',issued_at=now(),updated_at=now() where id=inv.id;
  perform private.finance_post_journal_entry(entry_id);
  return inv.id;
end;
$$;

create or replace function private.finance_post_sales_credit_note(target_credit_note_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); note_row public.sales_credit_notes%rowtype; inv public.sales_invoices%rowtype; period_row public.finance_periods%rowtype;
  ar_account uuid; returns_account uuid; tax_account uuid; entry_id uuid; subtotal numeric(20,6); tax_total numeric(20,6); total numeric(20,6); entry_no text;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into note_row from public.sales_credit_notes where id=target_credit_note_id for update;
  if note_row.id is null then raise exception using errcode='P0002',message='Credit note not found'; end if;
  select * into inv from public.sales_invoices where id=note_row.invoice_id for update;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or (note_row.organization_id is not null and private.has_organization_role(note_row.organization_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Credit note posting permission denied';
  end if;
  if note_row.status<>'draft' or inv.status not in ('issued','partially_paid','paid') then raise exception using errcode='22023',message='Credit note requires an issued invoice and draft status'; end if;
  if not exists(select 1 from public.sales_credit_note_lines where credit_note_id=note_row.id) then raise exception using errcode='22023',message='Credit note requires at least one line'; end if;
  select coalesce(sum(line_total-tax_amount),0),coalesce(sum(tax_amount),0) into subtotal,tax_total from public.sales_credit_note_lines where credit_note_id=note_row.id;
  total:=subtotal+tax_total;
  if total<=0 then raise exception using errcode='22023',message='Credit note total must be positive'; end if;
  if total>(inv.total_amount-coalesce((select sum(c.total_amount) from public.sales_credit_notes c where c.invoice_id=inv.id and c.status='posted'),0)) then
    raise exception using errcode='22023',message='Credit notes cannot exceed the remaining invoice balance';
  end if;
  select * into period_row from public.finance_periods p where p.organization_id is not distinct from inv.organization_id and p.status='open' and current_date between p.starts_on and p.ends_on order by p.starts_on desc limit 1;
  if period_row.id is null then raise exception using errcode='22023',message='No open finance period covers today'; end if;
  select id into ar_account from public.finance_accounts where organization_id is null and account_code='1100';
  select id into returns_account from public.finance_accounts where organization_id is null and account_code='4050';
  select id into tax_account from public.finance_accounts where organization_id is null and account_code='2100';
  entry_no:='JE-'||to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  insert into public.journal_entries(organization_id,period_id,entry_number,entry_date,description,source_type,source_id,currency,created_by)
  values(inv.organization_id,period_row.id,entry_no,current_date,'Sales credit note '||note_row.credit_note_number,'sales_credit_note',note_row.id,note_row.currency,actor)
  returning id into entry_id;
  insert into public.journal_lines(journal_entry_id,account_id,description,debit_amount)
  values(entry_id,returns_account,'Sales returns and allowances',subtotal);
  if tax_total>0 then
    insert into public.journal_lines(journal_entry_id,account_id,description,debit_amount)
    values(entry_id,tax_account,'Tax reversal',tax_total);
  end if;
  insert into public.journal_lines(journal_entry_id,account_id,description,credit_amount)
  values(entry_id,ar_account,'Accounts receivable credit',total);
  perform set_config('app.finance_posting_authorized','on',true);
  update public.sales_credit_notes set subtotal_amount=subtotal,tax_amount=tax_total,total_amount=total,status='posted',posted_by=actor,posted_at=now(),updated_at=now() where id=note_row.id;
  perform private.finance_post_journal_entry(entry_id);
  return note_row.id;
end;
$$;

create or replace function public.post_sales_invoice(target_invoice_id uuid)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_post_sales_invoice(target_invoice_id); $$;
create or replace function public.post_sales_credit_note(target_credit_note_id uuid)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_post_sales_credit_note(target_credit_note_id); $$;
create or replace function public.post_journal_entry(target_entry_id uuid)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_post_journal_entry(target_entry_id); $$;

revoke all on function private.finance_guard_posted_record() from public,anon,authenticated;
revoke all on function private.finance_post_journal_entry(uuid) from public,anon;
revoke all on function private.finance_post_sales_invoice(uuid) from public,anon;
revoke all on function private.finance_post_sales_credit_note(uuid) from public,anon;
revoke all on function public.post_journal_entry(uuid) from public,anon;
revoke all on function public.post_sales_invoice(uuid) from public,anon;
revoke all on function public.post_sales_credit_note(uuid) from public,anon;
grant execute on function private.finance_post_journal_entry(uuid) to authenticated;
grant execute on function private.finance_post_sales_invoice(uuid) to authenticated;
grant execute on function private.finance_post_sales_credit_note(uuid) to authenticated;
grant execute on function public.post_journal_entry(uuid) to authenticated;
grant execute on function public.post_sales_invoice(uuid) to authenticated;
grant execute on function public.post_sales_credit_note(uuid) to authenticated;
