-- Admin-only claim and completion RPCs for local model execution.
create or replace function public.claim_ai_task(target_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  task_row public.ai_tasks%rowtype;
  run_id uuid;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Global administrator access required';
  end if;

  update public.ai_tasks t
  set status = 'running', started_at = now(), updated_at = now()
  where t.id = target_task_id and t.status = 'queued'
  returning t.* into task_row;

  if task_row.id is null then
    raise exception using errcode = '22023', message = 'Task is not available for processing';
  end if;

  insert into public.ai_agent_runs (
    task_id, agent_slug, status, input_snapshot, started_at
  ) values (
    task_row.id, coalesce(task_row.assigned_agent, 'central_orchestrator'),
    'running', jsonb_build_object(
      'task_type', task_row.task_type,
      'title', task_row.title,
      'description', task_row.description,
      'input_payload', task_row.input_payload
    ), now()
  ) returning id into run_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, actor_agent, action, entity_type, entity_id, outcome, summary
  ) values (
    'user', actor, coalesce(task_row.assigned_agent, 'central_orchestrator'),
    'ai_task_started', 'ai_task', task_row.id::text, 'pending',
    'Administrator started local AI task processing'
  );

  return jsonb_build_object(
    'id', task_row.id,
    'run_id', run_id,
    'task_type', task_row.task_type,
    'title', task_row.title,
    'description', task_row.description,
    'input_payload', task_row.input_payload,
    'agent_slug', coalesce(task_row.assigned_agent, 'central_orchestrator')
  );
end;
$function$;

create or replace function public.finish_ai_task(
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
  actor uuid := auth.uid();
  next_status text := case when succeeded then 'succeeded' else 'failed' end;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Global administrator access required';
  end if;

  if jsonb_typeof(coalesce(output, '{}'::jsonb)) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Task output must be a JSON object';
  end if;

  update public.ai_tasks
  set status = next_status,
      result_payload = coalesce(output, '{}'::jsonb),
      completed_at = now(),
      updated_at = now()
  where id = target_task_id and status = 'running';

  if not found then
    raise exception using errcode = '22023', message = 'Task is not running';
  end if;

  update public.ai_agent_runs
  set status = next_status,
      output_payload = coalesce(output, '{}'::jsonb),
      error_code = case when succeeded then null else left(failure_code, 100) end,
      error_message = case when succeeded then null else left(failure_message, 1000) end,
      finished_at = now()
  where id = target_run_id and task_id = target_task_id and status = 'running';

  if not found then
    raise exception using errcode = '22023', message = 'Task run is not active';
  end if;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'agent', actor, 'ai_task_' || next_status, 'ai_task', target_task_id::text,
    case when succeeded then 'success' else 'failure' end,
    case when succeeded then 'Local AI task completed' else 'Local AI task failed' end,
    jsonb_build_object('run_id', target_run_id, 'error_code', left(failure_code, 100))
  );
end;
$function$;

revoke all on function public.claim_ai_task(uuid) from public, anon;
revoke all on function public.finish_ai_task(uuid, uuid, boolean, jsonb, text, text) from public, anon;
grant execute on function public.claim_ai_task(uuid) to authenticated;
grant execute on function public.finish_ai_task(uuid, uuid, boolean, jsonb, text, text) to authenticated;
