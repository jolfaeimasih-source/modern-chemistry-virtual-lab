-- Enable only official, open-licensed organization registries for the first
-- production-safe market-discovery pass. Candidate commercial/government sites
-- remain disabled until their individual access policies are reviewed.

insert into public.ai_market_sources (
  source_key, display_name, base_url, country_code, target_segments,
  trust_weight, enabled, source_notes
) values
(
  'labsnet',
  'Labsnet',
  'https://labsnet.ir',
  'IR',
  array['universities','laboratories','medical_labs','all'],
  0.700,
  false,
  'Candidate source only. Disabled pending individual terms-of-use, robots.txt, access, and data-quality review.'
),
(
  'iccima',
  'Iran Chamber of Commerce, Industries, Mines and Agriculture',
  'https://en.iccima.ir',
  'IR',
  array['industrial_qc','all'],
  0.700,
  false,
  'Candidate source only. Disabled pending individual terms-of-use, robots.txt, access, and data-quality review.'
),
(
  'tpo',
  'Trade Promotion Organization of Iran',
  'https://en.tpo.ir',
  'IR',
  array['industrial_qc','all'],
  0.700,
  false,
  'Candidate source only. Disabled pending individual terms-of-use, robots.txt, access, and data-quality review.'
),
(
  'isipo',
  'Iran Small Industries and Industrial Parks Organization',
  'https://en.isipo.ir',
  'IR',
  array['industrial_qc','all'],
  0.700,
  false,
  'Candidate source only. Disabled pending individual terms-of-use, robots.txt, access, and data-quality review.'
),
(
  'saorg',
  'Student Affairs Organization',
  'https://saorg.ir',
  'IR',
  array['universities','laboratories','all'],
  0.700,
  false,
  'Candidate source only. Disabled pending individual terms-of-use, robots.txt, access, and data-quality review.'
),
(
  'ror_registry',
  'Research Organization Registry (ROR)',
  'https://ror.org',
  'IR',
  array['universities','laboratories','industrial_qc','schools','medical_labs','all'],
  0.950,
  true,
  'Official ROR v2 REST API at api.ror.org. ROR IDs and metadata are CC0 public-domain data; use the API, not the human web-search interface. Results are research-organization records and require independent verification before CRM review.'
),
(
  'openalex_institutions',
  'OpenAlex Institutions',
  'https://openalex.org',
  'IR',
  array['universities','laboratories','medical_labs','all'],
  0.900,
  false,
  'Official OpenAlex institutions API. OpenAlex metadata is CC0 and may be reused commercially. Disabled until a dedicated free API key is configured: the no-key shared quota returned HTTP 429 from Cloudflare egress. Results are research-system institutions, not confirmed buyers.'
)
on conflict (source_key) do update
set display_name = excluded.display_name,
    base_url = excluded.base_url,
    country_code = excluded.country_code,
    target_segments = excluded.target_segments,
    trust_weight = excluded.trust_weight,
    enabled = case when excluded.source_key = 'ror_registry' then true else false end,
    source_notes = excluded.source_notes,
    updated_at = now();

-- Keep the agent-run provenance aligned with the actual open-data provider.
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
  if (auth.jwt() ->> 'role') is distinct from 'service_role' then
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
    now(), 'open_data', 'ror-openalex-v2'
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

revoke all on function private.claim_market_discovery_task() from public, anon, authenticated;
grant execute on function private.claim_market_discovery_task() to service_role;
