-- Independent CRM company records, separate from platform tenant organizations.
create table public.crm_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (
    lower(regexp_replace(translate(trim(name), 'يىك', 'ییک'), '\s+', ' ', 'g'))
  ) stored,
  legal_name text,
  website text,
  industry text,
  customer_segment text,
  country_code char(2) not null default 'IR' check (country_code ~ '^[A-Z]{2}$'),
  region text,
  city text,
  address text,
  phone text,
  email text,
  lifecycle_status text not null default 'prospect'
    check (lifecycle_status in ('prospect','active_customer','inactive','partner')),
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(trim(name)) between 2 and 200)
);


alter table public.crm_contacts
  add column account_id uuid references public.crm_accounts(id) on delete set null;
create unique index crm_accounts_normalized_name_uidx
  on public.crm_accounts(normalized_name);
create index crm_accounts_owner_status_idx
  on public.crm_accounts(assigned_to,lifecycle_status,updated_at desc);
create index crm_accounts_region_industry_idx
  on public.crm_accounts(country_code,region,industry);

alter table public.crm_accounts enable row level security;
revoke all on public.crm_accounts from public, anon, authenticated;
grant select,insert,update,delete on public.crm_accounts to authenticated;

create policy "Sales team reads shared CRM accounts"
on public.crm_accounts for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager','sales'));

create policy "Sales team creates CRM accounts"
on public.crm_accounts for insert to authenticated
with check (
  created_by=(select auth.uid()) and (
    ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
    or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
  )
);

create policy "Sales team updates owned CRM accounts"
on public.crm_accounts for update to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (
    ((select auth.jwt())->'app_metadata'->>'role')='sales'
    and (
      assigned_to=(select auth.uid())
      or created_by=(select auth.uid())
      or exists (
        select 1 from public.crm_contacts c
        where c.account_id=crm_accounts.id and c.assigned_to=(select auth.uid())
      )
    )
  )
)
with check (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (
    ((select auth.jwt())->'app_metadata'->>'role')='sales'
    and (
      assigned_to=(select auth.uid())
      or created_by=(select auth.uid())
      or exists (
        select 1 from public.crm_contacts c
        where c.account_id=crm_accounts.id and c.assigned_to=(select auth.uid())
      )
    )
  )
);

create policy "Sales managers delete CRM accounts"
on public.crm_accounts for delete to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'));



create or replace function private.attach_crm_contact_to_company_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  normalized text;
  resolved_account_id uuid;
begin
  if new.account_id is not null or nullif(trim(new.company_name),'') is null then
    return new;
  end if;

  normalized := lower(regexp_replace(
    translate(trim(new.company_name), 'يىك', 'ییک'), '\s+', ' ', 'g'
  ));

  insert into public.crm_accounts(name,assigned_to,created_by)
  values (trim(new.company_name),new.assigned_to,new.created_by)
  on conflict (normalized_name) do nothing
  returning id into resolved_account_id;

  if resolved_account_id is null then
    select id into resolved_account_id
    from public.crm_accounts
    where normalized_name = normalized;
  end if;

  new.account_id := resolved_account_id;
  return new;
end;
$function$;

revoke all on function private.attach_crm_contact_to_company_account() from public, anon, authenticated;

drop trigger if exists crm_contacts_attach_company_account on public.crm_contacts;
create trigger crm_contacts_attach_company_account
before insert or update of company_name, account_id on public.crm_contacts
for each row execute function private.attach_crm_contact_to_company_account();


create index crm_contacts_account_idx on public.crm_contacts(account_id,created_at desc)
  where account_id is not null;

-- Backfill exact normalized company-name matches only; do not fuzzy-merge organizations.
insert into public.crm_accounts(name,assigned_to,created_by,notes)
select distinct on (
  lower(regexp_replace(translate(trim(c.company_name), 'يىك', 'ییک'), '\s+', ' ', 'g'))
) trim(c.company_name), c.assigned_to, c.created_by,
  'پرونده اولیه از نام شرکت ثبت‌شده در مخاطبان CRM ایجاد شد؛ اطلاعات تکمیلی نیازمند بررسی است.'
from public.crm_contacts c
where nullif(trim(c.company_name),'') is not null
order by
  lower(regexp_replace(translate(trim(c.company_name), 'يىك', 'ییک'), '\s+', ' ', 'g')),
  c.created_at asc, c.id asc
on conflict (normalized_name) do nothing;

update public.crm_contacts c
set account_id=a.id, updated_at=now()
from public.crm_accounts a
where c.account_id is null
  and nullif(trim(c.company_name),'') is not null
  and a.normalized_name =
    lower(regexp_replace(translate(trim(c.company_name), 'يىك', 'ییک'), '\s+', ' ', 'g'));

comment on table public.crm_accounts is
  'Independent commercial customer/company records; intentionally separate from platform tenant organizations.';
comment on column public.crm_accounts.normalized_name is
  'Generated Persian/Arabic character-normalized company name used for exact deduplication.';
comment on column public.crm_contacts.account_id is
  'Commercial company account for this person; separate from platform organization membership.';
