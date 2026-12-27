-- Encrypted credential storage for explicitly scoped test accounts only.
create table if not exists public.test_account_credentials_vault (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  display_name text not null,
  role text not null,
  password_ciphertext text not null,
  password_nonce text not null,
  password_auth_tag text not null,
  encryption_version smallint not null default 1,
  created_by uuid not null,
  updated_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint test_account_credentials_vault_email_check
    check (email = lower(email) and email ~ '^[a-z0-9._-]+\.test@modernshimiespadan\.ir$'),
  constraint test_account_credentials_vault_role_check
    check (role in ('admin','sales_manager','sales','org_admin','owner','lab_manager','researcher','teacher','student','staff','billing_manager','viewer'))
);

create table if not exists public.test_account_credential_access_log (
  id uuid primary key default gen_random_uuid(),
  credential_id uuid references public.test_account_credentials_vault(id) on delete set null,
  email_snapshot text not null,
  action text not null check (action in ('credential_saved','password_revealed')),
  actor_id uuid not null,
  created_at timestamptz not null default now()
);

alter table public.test_account_credentials_vault enable row level security;
alter table public.test_account_credential_access_log enable row level security;

revoke all on table public.test_account_credentials_vault from public, anon, authenticated;
revoke all on table public.test_account_credential_access_log from public, anon, authenticated;
grant all on table public.test_account_credentials_vault to service_role;
grant all on table public.test_account_credential_access_log to service_role;

comment on table public.test_account_credentials_vault is
  'Encrypted credentials for explicitly allowlisted test accounts only. Access is restricted to server-side service_role operations.';
comment on table public.test_account_credential_access_log is
  'Audit trail for saving and revealing test-account credentials. No password material is stored here.';
