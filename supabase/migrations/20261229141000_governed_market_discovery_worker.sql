-- Governed public-source registry and service-role market-discovery queue worker.
create table public.ai_market_sources (
  id uuid primary key default gen_random_uuid(),
  source_key text not null unique check (source_key ~ '^[a-z][a-z0-9_]{1,63}$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 160),
  base_url text not null check (base_url ~ '^https://'),
  country_code char(2) not null default 'IR',
  target_segments text[] not null default '{}',
  trust_weight numeric(4,3) not null default 0.500 check (trust_weight between 0 and 1),
  enabled boolean not null default false,
  source_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_market_sources_enabled_country_idx
  on public.ai_market_sources(country_code, source_key) where enabled;

create table public.ai_market_evidence (
  id uuid primary key default gen_random_uuid(),
  research_id uuid not null references public.ai_market_research(id) on delete cascade,
  task_id uuid references public.ai_tasks(id) on delete set null,
  source_key text references public.ai_market_sources(source_key) on delete set null,
  source_url text not null,
  source_domain text not null,
  title text not null,
  snippet text not null,
  evidence_type text not null default 'search_result',
  relevance_score numeric(4,3) not null check (relevance_score between 0 and 1),
  evidence_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence_metadata) = 'object'),
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index ai_market_evidence_task_idx on public.ai_market_evidence(task_id, captured_at desc);
create index ai_market_evidence_research_idx on public.ai_market_evidence(research_id, captured_at desc);
alter table public.ai_market_research
  add column if not exists task_id uuid references public.ai_tasks(id) on delete set null;
create index if not exists ai_market_research_task_idx
  on public.ai_market_research(task_id, researched_at desc);

alter table public.ai_market_sources enable row level security;
alter table public.ai_market_evidence enable row level security;
create policy "Global admins can read market sources"
  on public.ai_market_sources for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Global admins can read market evidence"
  on public.ai_market_evidence for select to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

create or replace function private.claim_market_discovery_task()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  task_row public.ai_tasks%rowtype;
  run_id uuid;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception using errcode = '42501', message = 'Service role required';
  end if;

  select t.* into task_row
  from public.ai_tasks t
  where t.status = 'queued'
    and t.task_type = 'market_lead_discovery'
    and (t.scheduled_for is null or t.scheduled_for <= now())
    and (t.assigned_agent is null or t.assigned_agent = 'market_intelligence')
  order by t.priority asc, t.created_at asc
  limit 1
  for update skip locked;

  if task_row.id is null then
    return null;
  end if;

  update public.ai_tasks
  set status = 'running', started_at = now(), updated_at = now(),
      assigned_agent = coalesce(assigned_agent, 'market_intelligence')
  where id = task_row.id;

  insert into public.ai_agent_runs (
    task_id, agent_slug, status, input_snapshot, started_at, model_provider, model_name
  ) values (
    task_row.id, 'market_intelligence', 'running',
    jsonb_build_object('task_type', task_row.task_type, 'title', task_row.title,
      'description', task_row.description, 'input_payload', task_row.input_payload),
    now(), 'brave_search', 'public-web-search'
  ) returning id into run_id;

  insert into public.ai_audit_logs (
    actor_type, actor_agent, action, entity_type, entity_id, outcome, summary
  ) values (
    'agent', 'market_intelligence', 'market_discovery_started', 'ai_task',
    task_row.id::text, 'pending', 'Market discovery worker claimed a queued task'
  );

  return jsonb_build_object(
    'id', task_row.id, 'run_id', run_id, 'title', task_row.title,
    'description', task_row.description, 'input_payload', task_row.input_payload
  );
end;
$function$;

create or replace function private.finish_market_discovery_task(
  target_task_id uuid,
  target_run_id uuid,
  succeeded boolean,
  output jsonb default '{}'::jsonb,
  failure_code text default null,
  failure_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  next_status text := case when succeeded then 'succeeded' else 'failed' end;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception using errcode = '42501', message = 'Service role required';
  end if;
  if jsonb_typeof(coalesce(output, '{}'::jsonb)) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Output must be a JSON object';
  end if;

  update public.ai_tasks
  set status = next_status, result_payload = coalesce(output, '{}'::jsonb),
      completed_at = now(), updated_at = now()
  where id = target_task_id and status = 'running';
  if not found then
    raise exception using errcode = '22023', message = 'Market discovery task is not running';
  end if;

  update public.ai_agent_runs
  set status = next_status, output_payload = coalesce(output, '{}'::jsonb),
      error_code = case when succeeded then null else left(failure_code, 100) end,
      error_message = case when succeeded then null else left(failure_message, 1000) end,
      finished_at = now()
  where id = target_run_id and task_id = target_task_id and status = 'running';
  if not found then
    raise exception using errcode = '22023', message = 'Market discovery run is not active';
  end if;

  insert into public.ai_audit_logs (
    actor_type, actor_agent, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'agent', 'market_intelligence', 'market_discovery_' || next_status,
    'ai_task', target_task_id::text,
    case when succeeded then 'success' else 'failure' end,
    case when succeeded then 'Market discovery completed; leads remain unverified'
      else 'Market discovery worker failed' end,
    jsonb_build_object('run_id', target_run_id, 'error_code', left(failure_code, 100))
  );
end;
$function$;

create or replace function public.claim_market_discovery_task()
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.claim_market_discovery_task();
$function$;
create or replace function public.finish_market_discovery_task(
  target_task_id uuid, target_run_id uuid, succeeded boolean,
  output jsonb default '{}'::jsonb, failure_code text default null,
  failure_message text default null
)
returns void
language sql
security invoker
set search_path = ''
as $function$
  select private.finish_market_discovery_task(
    target_task_id, target_run_id, succeeded, output, failure_code, failure_message
  );
$function$;

grant usage on schema private to service_role;
revoke all on function private.claim_market_discovery_task() from public, anon, authenticated;
revoke all on function private.finish_market_discovery_task(uuid, uuid, boolean, jsonb, text, text) from public, anon, authenticated;
grant execute on function private.claim_market_discovery_task() to service_role;
grant execute on function private.finish_market_discovery_task(uuid, uuid, boolean, jsonb, text, text) to service_role;
revoke all on function public.claim_market_discovery_task() from public, anon, authenticated;
revoke all on function public.finish_market_discovery_task(uuid, uuid, boolean, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.claim_market_discovery_task() to service_role;
grant execute on function public.finish_market_discovery_task(uuid, uuid, boolean, jsonb, text, text) to service_role;

comment on table public.ai_market_sources is 'Administrator-curated allowlist of public web sources for market discovery. Disabled by default.';
comment on table public.ai_market_evidence is 'Immutable captured public-source evidence supporting each unverified market research finding.';
