-- Securely enqueue an AI task from the admin control center.
create or replace function public.enqueue_ai_task(
  task_type text,
  task_title text,
  task_description text default null,
  target_agent text default null,
  task_priority smallint default 3,
  task_input jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  task_id uuid;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Global administrator access required';
  end if;

  if char_length(trim(coalesce(task_type, ''))) not between 2 and 80
     or char_length(trim(coalesce(task_title, ''))) not between 2 and 200 then
    raise exception using errcode = '22023', message = 'Task type or title is invalid';
  end if;

  if jsonb_typeof(coalesce(task_input, '{}'::jsonb)) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Task input must be a JSON object';
  end if;

  if task_priority not between 1 and 5 then
    raise exception using errcode = '22023', message = 'Task priority must be between 1 and 5';
  end if;

  if target_agent is not null and not exists (
    select 1 from public.ai_agents a where a.slug = target_agent and a.enabled
  ) then
    raise exception using errcode = '22023', message = 'Selected agent is not enabled';
  end if;

  insert into public.ai_tasks (
    requested_by, assigned_agent, task_type, title, description, priority, input_payload
  ) values (
    actor, target_agent, trim(task_type), trim(task_title), nullif(trim(task_description), ''),
    task_priority, coalesce(task_input, '{}'::jsonb)
  ) returning id into task_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary
  ) values (
    'user', actor, 'ai_task_enqueued', 'ai_task', task_id::text, 'success',
    'Administrator queued task: ' || trim(task_title)
  );

  return task_id;
end;
$function$;

revoke all on function public.enqueue_ai_task(text, text, text, text, smallint, jsonb) from public, anon;
grant execute on function public.enqueue_ai_task(text, text, text, text, smallint, jsonb) to authenticated;
