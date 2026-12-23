-- Keep privileged AI task implementations outside the exposed public API schema.
alter function public.enqueue_ai_task(text,text,text,text,smallint,jsonb) set schema private;
alter function public.claim_ai_task(uuid) set schema private;
alter function public.finish_ai_task(uuid,uuid,boolean,jsonb,text,text) set schema private;

create or replace function public.enqueue_ai_task(
  task_type text,
  task_title text,
  task_description text default null,
  target_agent text default null,
  task_priority smallint default 3,
  task_input jsonb default '{}'::jsonb
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.enqueue_ai_task(task_type,task_title,task_description,target_agent,task_priority,task_input);
$function$;

create or replace function public.claim_ai_task(target_task_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.claim_ai_task(target_task_id);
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
language sql
security invoker
set search_path = ''
as $function$
  select private.finish_ai_task(target_task_id,target_run_id,succeeded,output,failure_code,failure_message);
$function$;

grant usage on schema private to authenticated;
grant execute on function private.enqueue_ai_task(text,text,text,text,smallint,jsonb) to authenticated;
grant execute on function private.claim_ai_task(uuid) to authenticated;
grant execute on function private.finish_ai_task(uuid,uuid,boolean,jsonb,text,text) to authenticated;
revoke all on function public.enqueue_ai_task(text,text,text,text,smallint,jsonb) from public,anon;
revoke all on function public.claim_ai_task(uuid) from public,anon;
revoke all on function public.finish_ai_task(uuid,uuid,boolean,jsonb,text,text) from public,anon;
grant execute on function public.enqueue_ai_task(text,text,text,text,smallint,jsonb) to authenticated;
grant execute on function public.claim_ai_task(uuid) to authenticated;
grant execute on function public.finish_ai_task(uuid,uuid,boolean,jsonb,text,text) to authenticated;