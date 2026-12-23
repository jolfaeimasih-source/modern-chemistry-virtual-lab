-- Finance phase 4: payment allocation, refund tracking, bank reconciliation and inspected stock returns.
-- External payment/refund execution remains with the payment provider; this migration records verified outcomes.
insert into public.finance_accounts(organization_id,account_code,account_name,account_type,is_contra,system_locked)
values (null,'1000','Cash and bank','asset',false,true)
on conflict (organization_id,account_code) do nothing;

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_transaction_id uuid not null references public.payment_transactions(id) on delete restrict,
  invoice_id uuid not null references public.sales_invoices(id) on delete restrict,
  amount numeric(20,6) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  journal_entry_id uuid not null references public.journal_entries(id) on delete restrict,
  allocated_by uuid not null references auth.users(id) on delete restrict,
  allocated_at timestamptz not null default now(),
  unique (payment_transaction_id,invoice_id)
);

create table public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_transaction_id uuid not null references public.payment_transactions(id) on delete restrict,
  invoice_id uuid not null references public.sales_invoices(id) on delete restrict,
  credit_note_id uuid not null references public.sales_credit_notes(id) on delete restrict,
  amount numeric(20,6) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'requested' check (status in ('requested','processed','failed','cancelled')),
  reason text not null,
  provider_reference text,
  journal_entry_id uuid references public.journal_entries(id) on delete restrict,
  requested_by uuid not null references auth.users(id) on delete restrict,
  processed_by uuid references auth.users(id) on delete restrict,
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.bank_statement_imports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  bank_account_label text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'imported' check (status in ('imported','reconciled')),
  created_by uuid not null references auth.users(id) on delete restrict,
  reconciled_by uuid references auth.users(id) on delete restrict,
  reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on>=starts_on)
);

create table public.bank_statement_lines (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.bank_statement_imports(id) on delete restrict,
  transaction_date date not null,
  description text,
  direction text not null check (direction in ('credit','debit')),
  amount numeric(20,6) not null check (amount>0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  external_reference text,
  matched_payment_transaction_id uuid references public.payment_transactions(id) on delete restrict,
  matched_refund_id uuid references public.payment_refunds(id) on delete restrict,
  matched_by uuid references auth.users(id) on delete restrict,
  matched_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(matched_payment_transaction_id,matched_refund_id)<=1)
);

create table public.sales_return_stock_receipts (
  id uuid primary key default gen_random_uuid(),
  credit_note_line_id uuid not null references public.sales_credit_note_lines(id) on delete restrict,
  inventory_lot_id uuid not null references public.inventory_lots(id) on delete restrict,
  accepted_quantity numeric(20,6) not null default 0 check (accepted_quantity>=0),
  rejected_quantity numeric(20,6) not null default 0 check (rejected_quantity>=0),
  reason text not null,
  stock_movement_id uuid references public.stock_movements(id) on delete restrict,
  received_by uuid not null references auth.users(id) on delete restrict,
  received_at timestamptz not null default now(),
  check (accepted_quantity+rejected_quantity>0)
);

create index payment_allocations_invoice_idx on public.payment_allocations(invoice_id,allocated_at desc);
create index payment_allocations_transaction_idx on public.payment_allocations(payment_transaction_id);
create index payment_refunds_invoice_status_idx on public.payment_refunds(invoice_id,status);
create index payment_refunds_transaction_idx on public.payment_refunds(payment_transaction_id,status);
create index bank_statement_imports_org_status_idx on public.bank_statement_imports(organization_id,status,created_at desc);
create index bank_statement_lines_import_idx on public.bank_statement_lines(import_id,transaction_date);
create unique index bank_statement_line_payment_unique on public.bank_statement_lines(matched_payment_transaction_id) where matched_payment_transaction_id is not null;
create unique index bank_statement_line_refund_unique on public.bank_statement_lines(matched_refund_id) where matched_refund_id is not null;
create index sales_return_stock_receipts_credit_line_idx on public.sales_return_stock_receipts(credit_note_line_id);

alter table public.payment_allocations enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.bank_statement_imports enable row level security;
alter table public.bank_statement_lines enable row level security;
alter table public.sales_return_stock_receipts enable row level security;

create policy "Customers and finance managers read payment allocations"
on public.payment_allocations for select to authenticated
using (exists(select 1 from public.sales_invoices i where i.id=invoice_id and
  (i.customer_user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin'
   or (i.organization_id is not null and private.has_organization_role(i.organization_id,array['owner','org_admin','billing_manager','auditor']::text[])))));
create policy "Customers and finance managers read payment refunds"
on public.payment_refunds for select to authenticated
using (exists(select 1 from public.sales_invoices i where i.id=invoice_id and
  (i.customer_user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin'
   or (i.organization_id is not null and private.has_organization_role(i.organization_id,array['owner','org_admin','billing_manager','auditor']::text[])))));
create policy "Finance managers read bank imports"
on public.bank_statement_imports for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin'
  or private.has_organization_role(organization_id,array['owner','org_admin','billing_manager','auditor']::text[]));
create policy "Finance managers read bank statement lines"
on public.bank_statement_lines for select to authenticated
using (exists(select 1 from public.bank_statement_imports i where i.id=import_id and
  (((select auth.jwt())->'app_metadata'->>'role')='admin'
   or private.has_organization_role(i.organization_id,array['owner','org_admin','billing_manager','auditor']::text[]))));
create policy "Finance and lab managers read sales return receipts"
on public.sales_return_stock_receipts for select to authenticated
using (exists(select 1 from public.sales_credit_note_lines cl
  join public.sales_credit_notes cn on cn.id=cl.credit_note_id
  where cl.id=credit_note_line_id and
   (((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (cn.organization_id is not null and private.has_organization_role(cn.organization_id,array['owner','org_admin','billing_manager','lab_manager']::text[])))));

revoke all on public.payment_allocations,public.payment_refunds,public.bank_statement_imports,
  public.bank_statement_lines,public.sales_return_stock_receipts from public,anon,authenticated;
grant select on public.payment_allocations,public.payment_refunds,public.bank_statement_imports,
  public.bank_statement_lines,public.sales_return_stock_receipts to authenticated;

create or replace function private.finance_guard_immutable_child()
returns trigger language plpgsql set search_path=''
as $$
begin
  raise exception using errcode='42501',message='Financial history is append-only; use a controlled reversal or correction';
end;
$$;

create trigger finance_payment_allocation_immutable before update or delete on public.payment_allocations
for each row execute function private.finance_guard_immutable_child();
create trigger finance_sales_return_receipt_immutable before update or delete on public.sales_return_stock_receipts
for each row execute function private.finance_guard_immutable_child();

create or replace function private.finance_guard_reconciled_bank_line()
returns trigger language plpgsql set search_path=''
as $$
declare v_status text;
begin
  select status into v_status from public.bank_statement_imports where id=old.import_id;
  if v_status='reconciled' then
    raise exception using errcode='42501',message='Reconciled bank statement lines are immutable';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
create trigger finance_bank_statement_line_guard before update or delete on public.bank_statement_lines
for each row execute function private.finance_guard_reconciled_bank_line();

create or replace function private.finance_guard_reconciled_bank_import()
returns trigger language plpgsql set search_path=''
as $$
begin
  if old.status='reconciled' then
    raise exception using errcode='42501',message='Reconciled bank statement imports are immutable';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
create trigger finance_bank_statement_import_guard before update or delete on public.bank_statement_imports
for each row execute function private.finance_guard_reconciled_bank_import();

create or replace function private.finance_refresh_invoice_payment_status(target_invoice_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare inv public.sales_invoices%rowtype; allocated numeric(20,6); credited numeric(20,6); refunded numeric(20,6); outstanding numeric(20,6); next_status text;
begin
  select * into inv from public.sales_invoices where id=target_invoice_id for update;
  select coalesce(sum(amount),0) into allocated from public.payment_allocations where invoice_id=inv.id;
  select coalesce(sum(total_amount),0) into credited from public.sales_credit_notes where invoice_id=inv.id and status='posted';
  select coalesce(sum(amount),0) into refunded from public.payment_refunds where invoice_id=inv.id and status='processed';
  outstanding:=greatest(inv.total_amount-credited-allocated+refunded,0);
  if greatest(allocated-refunded,0)=0 then next_status:='issued';
  elsif outstanding=0 then next_status:='paid';
  else next_status:='partially_paid';
  end if;
  if inv.status in ('issued','partially_paid','paid') and inv.status<>next_status then
    perform set_config('app.finance_posting_authorized','on',true);
    update public.sales_invoices set status=next_status,updated_at=now() where id=inv.id;
  end if;
end;
$$;

create or replace function private.finance_create_payment_allocation(
  target_payment_transaction_id uuid,target_invoice_id uuid,target_amount numeric
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); payment_row public.payment_transactions%rowtype; inv public.sales_invoices%rowtype;
  org_id uuid; order_user uuid; order_currency text; payment_allocated numeric(20,6); invoice_outstanding numeric(20,6);
  credited numeric(20,6); refunded numeric(20,6); allocation_id uuid:=gen_random_uuid(); entry_id uuid;
  period_row public.finance_periods%rowtype; bank_account uuid; ar_account uuid; entry_no text;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  if target_amount is null or target_amount<=0 then raise exception using errcode='22023',message='Allocation amount must be positive'; end if;
  select * into payment_row from public.payment_transactions where id=target_payment_transaction_id for update;
  if payment_row.id is null or payment_row.status<>'succeeded' then raise exception using errcode='22023',message='Only successful payments can be allocated'; end if;
  select * into inv from public.sales_invoices where id=target_invoice_id for update;
  if inv.id is null or inv.status not in ('issued','partially_paid') then raise exception using errcode='22023',message='Invoice must be issued and outstanding'; end if;
  if payment_row.order_type<>inv.source_order_type or payment_row.order_id<>inv.source_order_id or payment_row.currency<>inv.currency then
    raise exception using errcode='22023',message='Payment and invoice source order/currency must match';
  end if;
  if payment_row.order_type='product' then
    select organization_id,user_id,currency into org_id,order_user,order_currency from public.product_orders where id=payment_row.order_id;
  else
    select payer_organization_id,payer_user_id,currency into org_id,order_user,order_currency from public.lab_service_orders where id=payment_row.order_id;
  end if;
  if order_user is null or order_currency is distinct from payment_row.currency then raise exception using errcode='22023',message='Payment order context is invalid'; end if;
  if not (order_user=actor or ((select auth.jwt())->'app_metadata'->>'role')='admin'
    or (org_id is not null and private.has_organization_role(org_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Payment allocation permission denied';
  end if;
  select coalesce(sum(amount),0) into payment_allocated from public.payment_allocations where payment_transaction_id=payment_row.id;
  if payment_allocated+target_amount>payment_row.amount then raise exception using errcode='22023',message='Allocation exceeds unallocated successful payment amount'; end if;
  select coalesce(sum(total_amount),0) into credited from public.sales_credit_notes where invoice_id=inv.id and status='posted';
  select coalesce(sum(amount),0) into refunded from public.payment_refunds where invoice_id=inv.id and status='processed';
  select coalesce(sum(amount),0) into invoice_outstanding from public.payment_allocations where invoice_id=inv.id;
  invoice_outstanding:=greatest(inv.total_amount-credited-invoice_outstanding+refunded,0);
  if target_amount>invoice_outstanding then raise exception using errcode='22023',message='Allocation exceeds invoice receivable balance'; end if;
  select * into period_row from public.finance_periods p where p.organization_id is not distinct from inv.organization_id
    and p.status='open' and current_date between p.starts_on and p.ends_on order by p.starts_on desc limit 1;
  if period_row.id is null then raise exception using errcode='22023',message='No open finance period covers today'; end if;
  select id into bank_account from public.finance_accounts where organization_id is null and account_code='1000';
  select id into ar_account from public.finance_accounts where organization_id is null and account_code='1100';
  if bank_account is null or ar_account is null then raise exception using errcode='22023',message='Cash/bank or receivables account is missing'; end if;
  entry_no:='JE-'||to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  insert into public.journal_entries(organization_id,period_id,entry_number,entry_date,description,source_type,source_id,currency,created_by)
  values(inv.organization_id,period_row.id,entry_no,current_date,'Payment allocation for invoice '||inv.invoice_number,'payment_allocation',allocation_id,payment_row.currency,actor)
  returning id into entry_id;
  insert into public.journal_lines(journal_entry_id,account_id,description,debit_amount) values(entry_id,bank_account,'Cash/bank receipt',target_amount);
  insert into public.journal_lines(journal_entry_id,account_id,description,credit_amount) values(entry_id,ar_account,'Accounts receivable settlement',target_amount);
  insert into public.payment_allocations(id,payment_transaction_id,invoice_id,amount,currency,journal_entry_id,allocated_by)
  values(allocation_id,payment_row.id,inv.id,target_amount,payment_row.currency,entry_id,actor);
  perform private.finance_post_journal_entry(entry_id);
  perform private.finance_refresh_invoice_payment_status(inv.id);
  perform private.finance_audit_event(inv.organization_id,'payment_allocation',allocation_id,'payment.allocated','Successful payment allocated to invoice',jsonb_build_object('payment_id',payment_row.id,'invoice_id',inv.id,'amount',target_amount,'currency',payment_row.currency));
  return allocation_id;
end;
$$;

create or replace function private.finance_request_payment_refund(
  target_payment_transaction_id uuid,target_credit_note_id uuid,target_amount numeric,target_reason text
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); payment_row public.payment_transactions%rowtype; note_row public.sales_credit_notes%rowtype;
  inv public.sales_invoices%rowtype; allocated numeric(20,6); already_refunded numeric(20,6); note_refunded numeric(20,6);
  refund_id uuid; org_id uuid; order_user uuid;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  if target_amount is null or target_amount<=0 or nullif(trim(coalesce(target_reason,'')),'') is null then
    raise exception using errcode='22023',message='Positive refund amount and reason are required';
  end if;
  select * into payment_row from public.payment_transactions where id=target_payment_transaction_id for update;
  select * into note_row from public.sales_credit_notes where id=target_credit_note_id for update;
  select * into inv from public.sales_invoices where id=note_row.invoice_id for update;
  if payment_row.id is null or payment_row.status<>'succeeded' or note_row.id is null or note_row.status<>'posted' or inv.id is null then
    raise exception using errcode='22023',message='Refund requires a successful payment and a posted credit note';
  end if;
  if payment_row.order_type<>inv.source_order_type or payment_row.order_id<>inv.source_order_id or payment_row.currency<>note_row.currency then
    raise exception using errcode='22023',message='Payment, invoice and credit note do not match';
  end if;
  if payment_row.order_type='product' then
    select organization_id,user_id into org_id,order_user from public.product_orders where id=payment_row.order_id;
  else
    select payer_organization_id,payer_user_id into org_id,order_user from public.lab_service_orders where id=payment_row.order_id;
  end if;
  if not (order_user=actor or ((select auth.jwt())->'app_metadata'->>'role')='admin' or
    (org_id is not null and private.has_organization_role(org_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Refund request permission denied';
  end if;
  select coalesce(sum(amount),0) into allocated from public.payment_allocations
    where payment_transaction_id=payment_row.id and invoice_id=inv.id;
  select coalesce(sum(amount),0) into already_refunded from public.payment_refunds
    where payment_transaction_id=payment_row.id and invoice_id=inv.id and status not in ('failed','cancelled');
  select coalesce(sum(amount),0) into note_refunded from public.payment_refunds
    where credit_note_id=note_row.id and status not in ('failed','cancelled');
  if target_amount+already_refunded>allocated or target_amount+note_refunded>note_row.total_amount then
    raise exception using errcode='22023',message='Refund exceeds paid allocation or remaining credit note amount';
  end if;
  insert into public.payment_refunds(payment_transaction_id,invoice_id,credit_note_id,amount,currency,reason,requested_by)
  values(payment_row.id,inv.id,note_row.id,target_amount,payment_row.currency,left(trim(target_reason),1000),actor)
  returning id into refund_id;
  perform private.finance_audit_event(inv.organization_id,'payment_refund',refund_id,'payment_refund.requested','Payment refund requested; provider action is external',jsonb_build_object('payment_id',payment_row.id,'credit_note_id',note_row.id,'amount',target_amount,'currency',payment_row.currency));
  return refund_id;
end;
$$;

create or replace function private.finance_finalize_payment_refund(
  target_refund_id uuid,target_succeeded boolean,target_provider_reference text default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); refund_row public.payment_refunds%rowtype; inv public.sales_invoices%rowtype;
  org_id uuid; period_row public.finance_periods%rowtype; ar_account uuid; bank_account uuid; entry_id uuid; entry_no text;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into refund_row from public.payment_refunds where id=target_refund_id for update;
  if refund_row.id is null or refund_row.status<>'requested' then raise exception using errcode='22023',message='Only requested refunds can be finalized'; end if;
  select * into inv from public.sales_invoices where id=refund_row.invoice_id for update;
  if inv.id is null then raise exception using errcode='P0002',message='Refund invoice not found'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or
    (inv.organization_id is not null and private.has_organization_role(inv.organization_id,array['owner','org_admin','billing_manager']::text[]))) then
    raise exception using errcode='42501',message='Refund finalization permission denied';
  end if;
  if target_succeeded then
    select * into period_row from public.finance_periods p where p.organization_id is not distinct from inv.organization_id
      and p.status='open' and current_date between p.starts_on and p.ends_on order by p.starts_on desc limit 1;
    if period_row.id is null then raise exception using errcode='22023',message='No open finance period covers today'; end if;
    select id into ar_account from public.finance_accounts where organization_id is null and account_code='1100';
    select id into bank_account from public.finance_accounts where organization_id is null and account_code='1000';
    if ar_account is null or bank_account is null then raise exception using errcode='22023',message='Cash/bank or receivables account is missing'; end if;
    entry_no:='JE-'||to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS')||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
    insert into public.journal_entries(organization_id,period_id,entry_number,entry_date,description,source_type,source_id,currency,created_by)
    values(inv.organization_id,period_row.id,entry_no,current_date,'Refund for credit note '||refund_row.credit_note_id,'payment_refund',refund_row.id,refund_row.currency,actor)
    returning id into entry_id;
    insert into public.journal_lines(journal_entry_id,account_id,description,debit_amount) values(entry_id,ar_account,'Refund receivable reversal',refund_row.amount);
    insert into public.journal_lines(journal_entry_id,account_id,description,credit_amount) values(entry_id,bank_account,'Cash/bank refund',refund_row.amount);
    perform private.finance_post_journal_entry(entry_id);
    update public.payment_refunds set status='processed',provider_reference=nullif(trim(coalesce(target_provider_reference,'')),''),journal_entry_id=entry_id,processed_by=actor,processed_at=now() where id=refund_row.id;
    perform private.finance_refresh_invoice_payment_status(inv.id);
  else
    update public.payment_refunds set status='failed',provider_reference=nullif(trim(coalesce(target_provider_reference,'')),''),processed_by=actor,processed_at=now() where id=refund_row.id;
  end if;
  perform private.finance_audit_event(inv.organization_id,'payment_refund',refund_row.id,case when target_succeeded then 'payment_refund.processed' else 'payment_refund.failed' end,case when target_succeeded then 'Refund confirmed processed by provider' else 'Refund marked failed by provider' end,jsonb_build_object('amount',refund_row.amount,'currency',refund_row.currency,'provider_reference',target_provider_reference));
  return refund_row.id;
end;
$$;

create or replace function private.finance_create_bank_statement_import(
  target_organization_id uuid,target_bank_account_label text,target_currency text,
  target_starts_on date,target_ends_on date,target_lines jsonb
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); import_id uuid; item jsonb; line_date date; line_amount numeric(20,6); line_currency text; line_direction text; line_count integer:=0;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or private.has_organization_role(target_organization_id,array['owner','org_admin','billing_manager']::text[])) then
    raise exception using errcode='42501',message='Bank statement import permission denied';
  end if;
  if nullif(trim(coalesce(target_bank_account_label,'')),'') is null or target_currency !~ '^[A-Z]{3}$'
     or target_starts_on is null or target_ends_on is null or target_ends_on<target_starts_on
     or jsonb_typeof(target_lines) is distinct from 'array' or jsonb_array_length(target_lines)=0 then
    raise exception using errcode='22023',message='Valid bank account, currency, date range and non-empty line array are required';
  end if;
  insert into public.bank_statement_imports(organization_id,bank_account_label,currency,starts_on,ends_on,created_by)
  values(target_organization_id,trim(target_bank_account_label),target_currency,target_starts_on,target_ends_on,actor)
  returning id into import_id;
  for item in select value from jsonb_array_elements(target_lines)
  loop
    line_date:=(item->>'transaction_date')::date;
    line_amount:=(item->>'amount')::numeric;
    line_currency:=coalesce(item->>'currency',target_currency);
    line_direction:=item->>'direction';
    if line_date<target_starts_on or line_date>target_ends_on or line_amount is null or line_amount<=0
      or line_currency<>target_currency or line_direction not in ('credit','debit') then
      raise exception using errcode='22023',message='Bank statement line has invalid date, amount, currency or direction';
    end if;
    insert into public.bank_statement_lines(import_id,transaction_date,description,direction,amount,currency,external_reference)
    values(import_id,line_date,left(item->>'description',1000),line_direction,line_amount,line_currency,nullif(left(item->>'external_reference',250),''));
    line_count:=line_count+1;
  end loop;
  perform private.finance_audit_event(target_organization_id,'bank_statement_import',import_id,'bank_statement.imported','Bank statement lines imported for reconciliation',jsonb_build_object('line_count',line_count,'currency',target_currency));
  return import_id;
end;
$$;

create or replace function private.finance_match_bank_statement_line(
  target_line_id uuid,target_payment_transaction_id uuid default null,target_refund_id uuid default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); line_row public.bank_statement_lines%rowtype; import_row public.bank_statement_imports%rowtype;
  payment_row public.payment_transactions%rowtype; refund_row public.payment_refunds%rowtype; org_id uuid; line_id uuid;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  if num_nonnulls(target_payment_transaction_id,target_refund_id)<>1 then raise exception using errcode='22023',message='Match exactly one payment or refund'; end if;
  select * into line_row from public.bank_statement_lines where id=target_line_id for update;
  select * into import_row from public.bank_statement_imports where id=line_row.import_id for update;
  if line_row.id is null or import_row.status<>'imported' then raise exception using errcode='22023',message='Bank statement line is not open for matching'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or private.has_organization_role(import_row.organization_id,array['owner','org_admin','billing_manager']::text[])) then
    raise exception using errcode='42501',message='Bank reconciliation permission denied';
  end if;
  if line_row.matched_payment_transaction_id is not null or line_row.matched_refund_id is not null then
    raise exception using errcode='23505',message='Bank statement line is already matched';
  end if;
  if target_payment_transaction_id is not null then
    if line_row.direction<>'credit' then raise exception using errcode='22023',message='Incoming payments must match credit statement lines'; end if;
    select * into payment_row from public.payment_transactions where id=target_payment_transaction_id;
    if payment_row.id is null or payment_row.status<>'succeeded' or payment_row.amount<>line_row.amount or payment_row.currency<>line_row.currency then
      raise exception using errcode='22023',message='Statement line does not match a successful payment amount/currency';
    end if;
    if payment_row.order_type='product' then
      select organization_id into org_id from public.product_orders where id=payment_row.order_id;
    else
      select payer_organization_id into org_id from public.lab_service_orders where id=payment_row.order_id;
    end if;
    if org_id is distinct from import_row.organization_id then raise exception using errcode='42501',message='Payment belongs to another organization'; end if;
    update public.bank_statement_lines set matched_payment_transaction_id=payment_row.id,matched_by=actor,matched_at=now() where id=line_row.id;
  else
    if line_row.direction<>'debit' then raise exception using errcode='22023',message='Outgoing refunds must match debit statement lines'; end if;
    select * into refund_row from public.payment_refunds where id=target_refund_id;
    if refund_row.id is null or refund_row.status<>'processed' or refund_row.amount<>line_row.amount or refund_row.currency<>line_row.currency then
      raise exception using errcode='22023',message='Statement line does not match a processed refund amount/currency';
    end if;
    select organization_id into org_id from public.sales_invoices where id=refund_row.invoice_id;
    if org_id is distinct from import_row.organization_id then raise exception using errcode='42501',message='Refund belongs to another organization'; end if;
    update public.bank_statement_lines set matched_refund_id=refund_row.id,matched_by=actor,matched_at=now() where id=line_row.id;
  end if;
  perform private.finance_audit_event(import_row.organization_id,'bank_statement_line',line_row.id,'bank_statement.line_matched','Bank statement line matched to a verified payment/refund',jsonb_build_object('payment_id',target_payment_transaction_id,'refund_id',target_refund_id));
  return line_row.id;
end;
$$;

create or replace function private.finance_reconcile_bank_statement_import(target_import_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); import_row public.bank_statement_imports%rowtype; total_lines integer; unmatched integer;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into import_row from public.bank_statement_imports where id=target_import_id for update;
  if import_row.id is null or import_row.status<>'imported' then raise exception using errcode='22023',message='Only imported statements can be reconciled'; end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or private.has_organization_role(import_row.organization_id,array['owner','org_admin','billing_manager']::text[])) then
    raise exception using errcode='42501',message='Bank reconciliation permission denied';
  end if;
  select count(*),count(*) filter(where matched_payment_transaction_id is null and matched_refund_id is null)
  into total_lines,unmatched from public.bank_statement_lines where import_id=import_row.id;
  if total_lines=0 or unmatched>0 then raise exception using errcode='22023',message='Every bank statement line must be matched before reconciliation'; end if;
  update public.bank_statement_imports set status='reconciled',reconciled_by=actor,reconciled_at=now() where id=import_row.id;
  perform private.finance_audit_event(import_row.organization_id,'bank_statement_import',import_row.id,'bank_statement.reconciled','All bank statement lines reconciled',jsonb_build_object('line_count',total_lines));
  return import_row.id;
end;
$$;

create or replace function private.finance_record_sales_return_stock_receipt(
  target_credit_note_line_id uuid,target_inventory_lot_id uuid,
  target_accepted_quantity numeric,target_rejected_quantity numeric,target_reason text
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); credit_line public.sales_credit_note_lines%rowtype; note_row public.sales_credit_notes%rowtype;
  inv public.sales_invoices%rowtype; order_item public.order_items%rowtype; lot_row public.inventory_lots%rowtype;
  already_received numeric(20,6); receipt_id uuid; movement_id uuid;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  if coalesce(target_accepted_quantity,0)<0 or coalesce(target_rejected_quantity,0)<0
    or coalesce(target_accepted_quantity,0)+coalesce(target_rejected_quantity,0)<=0
    or nullif(trim(coalesce(target_reason,'')),'') is null then
    raise exception using errcode='22023',message='Return receipt needs positive accepted/rejected quantity and a reason';
  end if;
  select * into credit_line from public.sales_credit_note_lines where id=target_credit_note_line_id for update;
  select * into note_row from public.sales_credit_notes where id=credit_line.credit_note_id for update;
  select * into inv from public.sales_invoices where id=note_row.invoice_id for update;
  if credit_line.id is null or note_row.status<>'posted' or inv.source_order_type<>'product' then
    raise exception using errcode='22023',message='Stock receipt requires a posted product sales credit note';
  end if;
  if not (((select auth.jwt())->'app_metadata'->>'role')='admin' or
    (inv.organization_id is not null and private.has_organization_role(inv.organization_id,array['owner','org_admin','billing_manager','lab_manager']::text[]))) then
    raise exception using errcode='42501',message='Sales return stock receipt permission denied';
  end if;
  select * into order_item from public.order_items where id=(select source_line_id from public.sales_invoice_lines where id=credit_line.invoice_line_id) and order_id=inv.source_order_id;
  if order_item.id is null or order_item.product_id is null then raise exception using errcode='22023',message='Original order line is not a stock-tracked product'; end if;
  select * into lot_row from public.inventory_lots where id=target_inventory_lot_id for update;
  if lot_row.id is null or lot_row.product_id is distinct from order_item.product_id or lot_row.organization_id is distinct from inv.organization_id or lot_row.quality_status<>'released' then
    raise exception using errcode='22023',message='Return must be inspected against a released lot of the same product and organization';
  end if;
  select coalesce(sum(accepted_quantity+rejected_quantity),0) into already_received
    from public.sales_return_stock_receipts where credit_note_line_id=credit_line.id;
  if already_received+target_accepted_quantity+target_rejected_quantity>credit_line.quantity then
    raise exception using errcode='22023',message='Received return quantity exceeds credited quantity';
  end if;
  receipt_id:=gen_random_uuid();
  if target_accepted_quantity>0 then
    movement_id:=gen_random_uuid();
    insert into public.stock_movements(id,organization_id,inventory_lot_id,movement_type,quantity_delta,unit,source_type,source_id,reason,created_by)
    values(movement_id,lot_row.organization_id,lot_row.id,'return',target_accepted_quantity,lot_row.unit,'sales_return_receipt',receipt_id,left(trim(target_reason),1000),actor);
  end if;
  insert into public.sales_return_stock_receipts(id,credit_note_line_id,inventory_lot_id,accepted_quantity,rejected_quantity,reason,stock_movement_id,received_by)
  values(receipt_id,credit_line.id,lot_row.id,target_accepted_quantity,target_rejected_quantity,left(trim(target_reason),1000),movement_id,actor);
  perform private.finance_audit_event(inv.organization_id,'sales_return_stock_receipt',receipt_id,'sales_return.stock_received','Returned product inspected; accepted quantity returned to stock',jsonb_build_object('credit_note_line_id',credit_line.id,'lot_id',lot_row.id,'accepted_quantity',target_accepted_quantity,'rejected_quantity',target_rejected_quantity,'stock_movement_id',movement_id));
  return receipt_id;
end;
$$;

create or replace function public.create_payment_allocation(target_payment_transaction_id uuid,target_invoice_id uuid,target_amount numeric)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_create_payment_allocation(target_payment_transaction_id,target_invoice_id,target_amount); $$;
create or replace function public.request_payment_refund(target_payment_transaction_id uuid,target_credit_note_id uuid,target_amount numeric,target_reason text)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_request_payment_refund(target_payment_transaction_id,target_credit_note_id,target_amount,target_reason); $$;
create or replace function public.finalize_payment_refund(target_refund_id uuid,target_succeeded boolean,target_provider_reference text default null)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_finalize_payment_refund(target_refund_id,target_succeeded,target_provider_reference); $$;
create or replace function public.create_bank_statement_import(target_organization_id uuid,target_bank_account_label text,target_currency text,target_starts_on date,target_ends_on date,target_lines jsonb)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_create_bank_statement_import(target_organization_id,target_bank_account_label,target_currency,target_starts_on,target_ends_on,target_lines); $$;
create or replace function public.match_bank_statement_line(target_line_id uuid,target_payment_transaction_id uuid default null,target_refund_id uuid default null)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_match_bank_statement_line(target_line_id,target_payment_transaction_id,target_refund_id); $$;
create or replace function public.reconcile_bank_statement_import(target_import_id uuid)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_reconcile_bank_statement_import(target_import_id); $$;
create or replace function public.record_sales_return_stock_receipt(target_credit_note_line_id uuid,target_inventory_lot_id uuid,target_accepted_quantity numeric,target_rejected_quantity numeric,target_reason text)
returns uuid language sql security invoker set search_path='' as $$ select private.finance_record_sales_return_stock_receipt(target_credit_note_line_id,target_inventory_lot_id,target_accepted_quantity,target_rejected_quantity,target_reason); $$;

revoke all on function private.finance_guard_immutable_child() from public,anon,authenticated;
revoke all on function private.finance_guard_reconciled_bank_line() from public,anon,authenticated;
revoke all on function private.finance_guard_reconciled_bank_import() from public,anon,authenticated;
revoke all on function private.finance_refresh_invoice_payment_status(uuid) from public,anon,authenticated;
revoke all on function private.finance_create_payment_allocation(uuid,uuid,numeric) from public,anon;
revoke all on function private.finance_request_payment_refund(uuid,uuid,numeric,text) from public,anon;
revoke all on function private.finance_finalize_payment_refund(uuid,boolean,text) from public,anon;
revoke all on function private.finance_create_bank_statement_import(uuid,text,text,date,date,jsonb) from public,anon;
revoke all on function private.finance_match_bank_statement_line(uuid,uuid,uuid) from public,anon;
revoke all on function private.finance_reconcile_bank_statement_import(uuid) from public,anon;
revoke all on function private.finance_record_sales_return_stock_receipt(uuid,uuid,numeric,numeric,text) from public,anon;
revoke all on function public.create_payment_allocation(uuid,uuid,numeric) from public,anon;
revoke all on function public.request_payment_refund(uuid,uuid,numeric,text) from public,anon;
revoke all on function public.finalize_payment_refund(uuid,boolean,text) from public,anon;
revoke all on function public.create_bank_statement_import(uuid,text,text,date,date,jsonb) from public,anon;
revoke all on function public.match_bank_statement_line(uuid,uuid,uuid) from public,anon;
revoke all on function public.reconcile_bank_statement_import(uuid) from public,anon;
revoke all on function public.record_sales_return_stock_receipt(uuid,uuid,numeric,numeric,text) from public,anon;
grant execute on function private.finance_create_payment_allocation(uuid,uuid,numeric) to authenticated;
grant execute on function private.finance_request_payment_refund(uuid,uuid,numeric,text) to authenticated;
grant execute on function private.finance_finalize_payment_refund(uuid,boolean,text) to authenticated;
grant execute on function private.finance_create_bank_statement_import(uuid,text,text,date,date,jsonb) to authenticated;
grant execute on function private.finance_match_bank_statement_line(uuid,uuid,uuid) to authenticated;
grant execute on function private.finance_reconcile_bank_statement_import(uuid) to authenticated;
grant execute on function private.finance_record_sales_return_stock_receipt(uuid,uuid,numeric,numeric,text) to authenticated;
grant execute on function public.create_payment_allocation(uuid,uuid,numeric) to authenticated;
grant execute on function public.request_payment_refund(uuid,uuid,numeric,text) to authenticated;
grant execute on function public.finalize_payment_refund(uuid,boolean,text) to authenticated;
grant execute on function public.create_bank_statement_import(uuid,text,text,date,date,jsonb) to authenticated;
grant execute on function public.match_bank_statement_line(uuid,uuid,uuid) to authenticated;
grant execute on function public.reconcile_bank_statement_import(uuid) to authenticated;
grant execute on function public.record_sales_return_stock_receipt(uuid,uuid,numeric,numeric,text) to authenticated;


create or replace function private.finance_refresh_invoice_after_credit_note()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.status='posted' and old.status is distinct from new.status then
    perform private.finance_refresh_invoice_payment_status(new.invoice_id);
  end if;
  return new;
end;
$$;
revoke all on function private.finance_refresh_invoice_after_credit_note() from public,anon,authenticated;
create trigger finance_credit_note_refresh_invoice_status
after update of status on public.sales_credit_notes
for each row execute function private.finance_refresh_invoice_after_credit_note();
