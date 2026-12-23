-- Secure external integrations, API client metadata, audit trail and support workflow.
create table public.integration_connections(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 provider text not null check(provider in('bale','eitaa','telegram','email','webhook','other')),
 connection_name text not null,connection_status text not null default 'pending' check(connection_status in('pending','connected','error','disabled')),
 public_config jsonb not null default '{}'::jsonb check(jsonb_typeof(public_config)='object'),
 secret_reference text,credential_configured boolean not null default false,
 created_by uuid not null references auth.users(id) on delete restrict,
 connected_at timestamptz,last_error text,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index integration_connections_org_status_idx on public.integration_connections(organization_id,connection_status);
create table public.integration_webhooks(
 id uuid primary key default gen_random_uuid(),connection_id uuid not null references public.integration_connections(id) on delete cascade,
 event_scope text not null,endpoint_reference text not null,secret_hash text,status text not null default 'active' check(status in('active','disabled','rotating')),
 created_at timestamptz not null default now(),last_received_at timestamptz
);
create index integration_webhooks_connection_idx on public.integration_webhooks(connection_id,status);
create table public.integration_events(
 id uuid primary key default gen_random_uuid(),connection_id uuid not null references public.integration_connections(id) on delete cascade,
 direction text not null check(direction in('inbound','outbound')),event_type text not null,
 external_event_id text,idempotency_key text not null,payload_redacted jsonb not null default '{}'::jsonb check(jsonb_typeof(payload_redacted)='object'),
 processing_status text not null default 'received' check(processing_status in('received','processing','processed','failed','ignored')),
 received_at timestamptz not null default now(),processed_at timestamptz,error_message text,
 unique(connection_id,idempotency_key)
);
create index integration_events_connection_received_idx on public.integration_events(connection_id,received_at desc);
create index integration_events_status_idx on public.integration_events(processing_status,received_at);

create table public.organization_api_clients(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 client_name text not null,key_prefix text not null,key_hash text not null,scopes text[] not null default '{}',
 created_by uuid not null references auth.users(id) on delete restrict,last_used_at timestamptz,expires_at timestamptz,revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create index organization_api_clients_org_idx on public.organization_api_clients(organization_id,revoked_at);
create index organization_api_clients_created_by_idx on public.organization_api_clients(created_by);

create table public.notification_delivery_attempts(
 id uuid primary key default gen_random_uuid(),notification_id uuid not null references public.notifications(id) on delete cascade,
 provider text not null,delivery_status text not null default 'queued' check(delivery_status in('queued','sent','delivered','failed','skipped')),
 attempt_number integer not null default 1 check(attempt_number>0),external_message_id text,error_message text,
 attempted_at timestamptz not null default now()
);
create index notification_delivery_attempts_notification_idx on public.notification_delivery_attempts(notification_id,attempted_at desc);

create table public.audit_events(
 id uuid primary key default gen_random_uuid(),actor_user_id uuid references auth.users(id) on delete set null,
 organization_id uuid references public.organizations(id) on delete set null,
 event_type text not null,entity_type text not null,entity_id text,outcome text not null default 'success' check(outcome in('success','failure','denied')),
 summary text,metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default now()
);
create index audit_events_actor_idx on public.audit_events(actor_user_id,created_at desc);
create index audit_events_org_idx on public.audit_events(organization_id,created_at desc);
create index audit_events_entity_idx on public.audit_events(entity_type,entity_id,created_at desc);

create table public.support_tickets(
 id uuid primary key default gen_random_uuid(),requester_user_id uuid not null references auth.users(id) on delete restrict,
 organization_id uuid references public.organizations(id) on delete set null,
 subject text not null,description text not null,priority text not null default 'normal' check(priority in('low','normal','high','urgent')),
 status text not null default 'open' check(status in('open','in_progress','waiting_user','resolved','closed')),
 assigned_to uuid references auth.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index support_tickets_requester_idx on public.support_tickets(requester_user_id,status,created_at desc);
create index support_tickets_org_idx on public.support_tickets(organization_id,status);
create index support_tickets_assignee_idx on public.support_tickets(assigned_to,status);

create table public.system_feature_flags(
 id uuid primary key default gen_random_uuid(),flag_key text not null unique,enabled boolean not null default false,
 rollout_percentage integer not null default 0 check(rollout_percentage between 0 and 100),
 description text,updated_by uuid references auth.users(id) on delete set null,updated_at timestamptz not null default now()
);

alter table public.integration_connections enable row level security;
alter table public.integration_webhooks enable row level security;
alter table public.integration_events enable row level security;
alter table public.organization_api_clients enable row level security;
alter table public.notification_delivery_attempts enable row level security;
alter table public.audit_events enable row level security;
alter table public.support_tickets enable row level security;
alter table public.system_feature_flags enable row level security;

create policy "Organization admins view integrations" on public.integration_connections for select to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Organization admins configure integrations" on public.integration_connections for insert to authenticated with check(created_by=(select auth.uid()) and private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Organization admins update integrations" on public.integration_connections for update to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin']::text[])) with check(private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Organization admins view webhooks" on public.integration_webhooks for select to authenticated using(exists(select 1 from public.integration_connections c where c.id=connection_id and private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])));
create policy "Organization admins configure webhooks" on public.integration_webhooks for insert to authenticated with check(exists(select 1 from public.integration_connections c where c.id=connection_id and private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])));
create policy "Organization admins view integration events" on public.integration_events for select to authenticated using(exists(select 1 from public.integration_connections c where c.id=connection_id and private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])));
create policy "Organization admins view API clients" on public.organization_api_clients for select to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Users view own notification delivery attempts" on public.notification_delivery_attempts for select to authenticated using(exists(select 1 from public.notifications n where n.id=notification_id and n.user_id=(select auth.uid())));
create policy "Users and organization admins view audit events" on public.audit_events for select to authenticated using(actor_user_id=(select auth.uid()) or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin']::text[])));
create policy "Users create own support tickets" on public.support_tickets for insert to authenticated with check(requester_user_id=(select auth.uid()) and (organization_id is null or private.is_organization_member(organization_id)));
create policy "Users and org admins view support tickets" on public.support_tickets for select to authenticated using(requester_user_id=(select auth.uid()) or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin']::text[])) or (auth.jwt()->'app_metadata'->>'role') in('admin','support'));
create policy "Support staff update tickets" on public.support_tickets for update to authenticated using((auth.jwt()->'app_metadata'->>'role') in('admin','support')) with check((auth.jwt()->'app_metadata'->>'role') in('admin','support'));
create policy "Global admins manage feature flags" on public.system_feature_flags for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

revoke all on public.integration_connections,public.integration_webhooks,public.integration_events,public.organization_api_clients,public.notification_delivery_attempts,public.audit_events,public.support_tickets,public.system_feature_flags from anon,authenticated;
grant select,insert,update on public.integration_connections to authenticated;
grant select,insert on public.integration_webhooks to authenticated;
grant select on public.integration_events,public.organization_api_clients,public.notification_delivery_attempts,public.audit_events to authenticated;
grant select,insert,update on public.support_tickets to authenticated;
grant select,insert,update on public.system_feature_flags to authenticated;

-- Delivery attempts, integration events, audit events and API credentials are written only by trusted server-side workers.
