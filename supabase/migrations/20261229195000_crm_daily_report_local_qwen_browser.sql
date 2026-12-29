-- Let an authenticated salesperson run only their own daily-report AI task
-- from the browser using Ollama on that same device. The result remains a
-- draft until the existing human-approval workflow commits CRM interactions.

create or replace function private.claim_crm_daily_report_ai(target_report_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  report_row public.crm_daily_reports%rowtype;
  task_row public.ai_tasks%rowtype;
  run_id uuid;
  actor_name text;
begin
  if actor is null or actor_role is null or actor_role not in ('admin','sales_manager','sales') then
    raise exception using errcode = '42501', message = 'Sales CRM access required';
  end if;

  select * into report_row
  from public.crm_daily_reports
  where id = target_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Daily report not found';
  end if;
  if actor_role = 'sales' and report_row.author_id <> actor then
    raise exception using errcode = '42501', message = 'Only the report author or a sales manager can process it';
  end if;
  if report_row.processing_status not in ('captured','queued','awaiting_ai','failed') then
    raise exception using errcode = '22023', message = 'The report is not waiting for local AI processing';
  end if;

  if report_row.ai_task_id is not null then
    select * into task_row
    from public.ai_tasks
    where id = report_row.ai_task_id
    for update;

    if found then
      if task_row.task_type <> 'crm_sales_daily_report_parse'
         or task_row.input_payload->>'report_id' is distinct from target_report_id::text then
        raise exception using errcode = '42501', message = 'The linked AI task does not belong to this daily report';
      end if;

      if task_row.status = 'running' then
        if task_row.started_at is null or task_row.started_at > now() - interval '15 minutes' then
          raise exception using errcode = '55P03', message = 'This daily report is already being processed';
        end if;
        update public.ai_agent_runs
        set status = 'failed',
            error_code = 'local_worker_timeout',
            error_message = 'Previous local browser processing did not finish within fifteen minutes.',
            finished_at = now()
        where task_id = task_row.id and status = 'running';
        update public.ai_tasks
        set status = 'failed', completed_at = now(), updated_at = now()
        where id = task_row.id;
        task_row.id := null;
      elsif task_row.status <> 'queued' then
        task_row.id := null;
      end if;
    end if;
  end if;

  if task_row.id is null then
    insert into public.ai_tasks (
      requested_by, assigned_agent, task_type, title, description,
      status, priority, input_payload, requires_approval
    ) values (
      actor, 'sales_intelligence', 'crm_sales_daily_report_parse',
      'تحلیل محلی گزارش روزانه فروش · ' || to_char(report_row.report_date,'YYYY-MM-DD'),
      'پردازش روی دستگاه کاربر با Ollama محلی؛ خروجی صرفاً پیش‌نویس و نیازمند تأیید انسانی است.',
      'queued', 3,
      jsonb_build_object(
        'report_id', report_row.id,
        'report_date', report_row.report_date,
        'report_text', report_row.raw_report,
        'output_schema', 'crm_sales_daily_report_v1',
        'must_not_create_contacts_or_activities', true
      ),
      false
    ) returning * into task_row;

    update public.crm_daily_reports
    set ai_task_id = task_row.id, processing_status = 'queued', updated_at = now()
    where id = target_report_id;
  end if;

  update public.ai_tasks
  set status = 'running', started_at = now(), updated_at = now()
  where id = task_row.id and status = 'queued'
  returning * into task_row;

  if task_row.id is null then
    raise exception using errcode = '55P03', message = 'The daily report AI task could not be claimed';
  end if;

  update public.crm_daily_reports
  set processing_status = 'queued', updated_at = now()
  where id = target_report_id and ai_task_id = task_row.id;

  select nullif(trim(p.full_name),'') into actor_name
  from public.profiles p where p.id = actor;

  insert into public.ai_agent_runs (
    task_id, agent_slug, status, input_snapshot, started_at, model_provider
  ) values (
    task_row.id, 'sales_intelligence', 'running',
    jsonb_build_object(
      'task_type', task_row.task_type,
      'title', task_row.title,
      'description', task_row.description,
      'input_payload', task_row.input_payload
    ),
    now(), 'ollama-local-browser'
  ) returning id into run_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, actor_agent, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'sales_intelligence', 'crm_daily_report_local_ai_started',
    'crm_daily_report', target_report_id::text, 'pending',
    'Salesperson started local Qwen processing for a daily report.',
    jsonb_build_object('task_id',task_row.id,'run_id',run_id,'actor_name',actor_name)
  );

  return jsonb_build_object(
    'id', task_row.id,
    'run_id', run_id,
    'task_type', task_row.task_type,
    'title', task_row.title,
    'input_payload', task_row.input_payload,
    'agent_slug', 'sales_intelligence'
  );
end;
$function$;

create or replace function private.complete_crm_daily_report_ai(
  target_report_id uuid,
  target_task_id uuid,
  target_run_id uuid,
  succeeded boolean,
  output jsonb,
  model_name text,
  p_tokens_input bigint,
  p_tokens_output bigint,
  failure_code text,
  failure_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  report_row public.crm_daily_reports%rowtype;
  task_row public.ai_tasks%rowtype;
  run_row public.ai_agent_runs%rowtype;
  safe_model text := left(nullif(trim(coalesce(model_name,'')),''),120);
  safe_output jsonb := coalesce(output,'{}'::jsonb);
  safe_failure_code text := left(nullif(trim(coalesce(failure_code,'')),''),100);
  safe_failure_message text := left(nullif(trim(coalesce(failure_message,'')),''),1000);
  next_status text := case when succeeded then 'succeeded' else 'failed' end;
begin
  if actor is null or actor_role is null or actor_role not in ('admin','sales_manager','sales') then
    raise exception using errcode = '42501', message = 'Sales CRM access required';
  end if;
  if succeeded is null or jsonb_typeof(safe_output) is distinct from 'object' or octet_length(safe_output::text) > 50000 then
    raise exception using errcode = '22023', message = 'Invalid local AI completion payload';
  end if;

  select * into report_row
  from public.crm_daily_reports
  where id = target_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Daily report not found';
  end if;
  if actor_role = 'sales' and report_row.author_id <> actor then
    raise exception using errcode = '42501', message = 'Only the report author or a sales manager can complete it';
  end if;
  if report_row.ai_task_id is distinct from target_task_id
     or report_row.processing_status <> 'queued' then
    raise exception using errcode = '22023', message = 'Daily report is not linked to this active AI task';
  end if;

  select * into task_row
  from public.ai_tasks
  where id = target_task_id
  for update;

  if not found
     or task_row.status <> 'running'
     or task_row.task_type <> 'crm_sales_daily_report_parse'
     or task_row.input_payload->>'report_id' is distinct from target_report_id::text then
    raise exception using errcode = '22023', message = 'Daily report AI task is not active';
  end if;

  select * into run_row
  from public.ai_agent_runs
  where id = target_run_id and task_id = target_task_id
  for update;

  if not found or run_row.status <> 'running' then
    raise exception using errcode = '22023', message = 'Daily report AI run is not active';
  end if;

  if actor_role = 'sales' and not exists (
    select 1 from public.ai_audit_logs l
    where l.actor_user_id = actor
      and l.action = 'crm_daily_report_local_ai_started'
      and l.entity_id = target_report_id::text
      and l.metadata->>'run_id' = target_run_id::text
  ) then
    raise exception using errcode = '42501', message = 'Only the salesperson who claimed this local AI run can complete it';
  end if;

  if succeeded then
    if nullif(trim(coalesce(safe_output->>'summary','')),'') is null
       or char_length(safe_output->>'summary') > 3000 then
      raise exception using errcode = '22023', message = 'Structured sales report summary is invalid';
    end if;
    if jsonb_typeof(safe_output->'interactions') is distinct from 'array' then
      raise exception using errcode = '22023', message = 'Structured sales report interactions are invalid';
    end if;
    if jsonb_array_length(safe_output->'interactions') > 30 then
      raise exception using errcode = '22023', message = 'Structured sales report interactions exceed the allowed limit';
    end if;
    if safe_output ? 'missing_information' then
      if jsonb_typeof(safe_output->'missing_information') is distinct from 'array' then
        raise exception using errcode = '22023', message = 'Structured sales report missing-information list is invalid';
      end if;
      if jsonb_array_length(safe_output->'missing_information') > 30 then
        raise exception using errcode = '22023', message = 'Structured sales report missing-information list exceeds the allowed limit';
      end if;
    end if;

    update public.ai_tasks
    set status = 'succeeded',
        result_payload = jsonb_build_object(
          'provider','ollama-local-browser','model',safe_model,'output',safe_output
        ),
        completed_at = now(), updated_at = now()
    where id = target_task_id;

    update public.ai_agent_runs
    set status = 'succeeded',
        output_payload = safe_output,
        model_provider = 'ollama-local-browser',
        model_name = safe_model,
        tokens_input = case when p_tokens_input is null or p_tokens_input < 0 then null else p_tokens_input end,
        tokens_output = case when p_tokens_output is null or p_tokens_output < 0 then null else p_tokens_output end,
        finished_at = now()
    where id = target_run_id;

    update public.crm_daily_reports
    set ai_summary = safe_output->>'summary',
        ai_output = safe_output,
        processing_status = 'review_required',
        updated_at = now()
    where id = target_report_id;
  else
    update public.ai_tasks
    set status = 'failed',
        result_payload = jsonb_build_object(
          'provider','ollama-local-browser','model',safe_model,
          'error_code',coalesce(safe_failure_code,'local_ai_failed')
        ),
        completed_at = now(), updated_at = now()
    where id = target_task_id;

    update public.ai_agent_runs
    set status = 'failed',
        error_code = coalesce(safe_failure_code,'local_ai_failed'),
        error_message = safe_failure_message,
        model_provider = 'ollama-local-browser',
        model_name = safe_model,
        finished_at = now()
    where id = target_run_id;

    update public.crm_daily_reports
    set processing_status = 'failed', updated_at = now()
    where id = target_report_id;
  end if;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, actor_agent, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'sales_intelligence',
    'crm_daily_report_local_ai_' || next_status,
    'crm_daily_report', target_report_id::text,
    case when succeeded then 'success' else 'failure' end,
    case when succeeded then 'Local Ollama report draft completed.'
      else 'Local Ollama report processing failed; original report was preserved.' end,
    jsonb_build_object(
      'task_id',target_task_id,'run_id',target_run_id,
      'provider','ollama-local-browser','model',safe_model,
      'error_code',safe_failure_code
    )
  );
end;
$function$;

revoke all on function private.claim_crm_daily_report_ai(uuid) from public, anon;
revoke all on function private.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text) from public, anon;
grant execute on function private.claim_crm_daily_report_ai(uuid) to authenticated;
grant execute on function private.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text) to authenticated;

create or replace function public.claim_crm_daily_report_ai(target_report_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select private.claim_crm_daily_report_ai(target_report_id);
$function$;

create or replace function public.complete_crm_daily_report_ai(
  target_report_id uuid,
  target_task_id uuid,
  target_run_id uuid,
  succeeded boolean,
  output jsonb,
  model_name text,
  tokens_input bigint,
  tokens_output bigint,
  failure_code text,
  failure_message text
)
returns void
language sql
set search_path = ''
as $function$
  select private.complete_crm_daily_report_ai(
    target_report_id,target_task_id,target_run_id,succeeded,output,model_name,
    tokens_input,tokens_output,failure_code,failure_message
  );
$function$;

revoke all on function public.claim_crm_daily_report_ai(uuid) from public, anon;
revoke all on function public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text) from public, anon;
grant execute on function public.claim_crm_daily_report_ai(uuid) to authenticated;
grant execute on function public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text) to authenticated;

comment on function public.claim_crm_daily_report_ai(uuid) is
  'Claims only the caller-owned daily sales report task (or any team report for sales managers) for local Ollama processing.';
comment on function public.complete_crm_daily_report_ai(uuid,uuid,uuid,boolean,jsonb,text,bigint,bigint,text,text) is
  'Stores a validated local Ollama draft; never creates CRM contacts or activities before human approval.';
