-- Admin-controlled approval workflow for central-intelligence plans.
create or replace function private.review_ai_approval(
  target_approval_id uuid,
  decision text,
  review_note text default null
)
returns table(approval_id uuid, approval_status text, task_id uuid, task_status text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  approval_row public.ai_approvals%rowtype;
  resulting_task_status text;
  clean_note text := nullif(left(trim(coalesce(review_note, '')), 2000), '');
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Global administrator access required';
  end if;
  if decision not in ('approved', 'rejected') then
    raise exception using errcode = '22023', message = 'Invalid approval decision';
  end if;

  select * into approval_row
  from public.ai_approvals
  where id = target_approval_id
  for update;

  if approval_row.id is null then
    raise exception using errcode = 'P0002', message = 'Approval request not found';
  end if;
  if approval_row.status <> 'pending' then
    raise exception using errcode = '22023', message = 'Approval request is no longer pending';
  end if;
  if approval_row.expires_at is not null and approval_row.expires_at <= now() then
    update public.ai_approvals
    set status = 'expired', reviewed_by = actor, reviewed_at = now()
    where id = approval_row.id;
    insert into public.ai_audit_logs(
      actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary
    ) values (
      'user', actor, 'ai_approval_expired', 'ai_approval', approval_row.id::text, 'blocked',
      'Administrator attempted to review an expired AI approval'
    );
    return query select approval_row.id, 'expired'::text, approval_row.task_id,
      (select status from public.ai_tasks where id = approval_row.task_id);
    return;
  end if;

  update public.ai_approvals
  set status = decision, reviewed_by = actor, reviewed_at = now()
  where id = approval_row.id;

  resulting_task_status := null;
  if approval_row.task_id is not null then
    if decision = 'approved' then
      update public.ai_tasks
      set status = 'queued', updated_at = now()
      where id = approval_row.task_id and status = 'waiting_approval';
      if found then
        resulting_task_status := 'queued';
      else
        select status into resulting_task_status
        from public.ai_tasks where id = approval_row.task_id;
      end if;
    else
      update public.ai_tasks
      set status = 'cancelled', completed_at = now(), updated_at = now()
      where id = approval_row.task_id and status = 'waiting_approval';
      if found then
        resulting_task_status := 'cancelled';
      else
        select status into resulting_task_status
        from public.ai_tasks where id = approval_row.task_id;
      end if;
    end if;
  end if;

  insert into public.ai_audit_logs(
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'ai_approval_' || decision, 'ai_approval', approval_row.id::text, 'success',
    case when decision = 'approved' then 'Administrator approved AI plan' else 'Administrator rejected AI plan' end,
    jsonb_build_object('task_id', approval_row.task_id, 'task_status', resulting_task_status, 'review_note', clean_note)
  );

  return query select approval_row.id, decision, approval_row.task_id, resulting_task_status;
end;
$function$;

create or replace function public.review_ai_approval(
  target_approval_id uuid,
  decision text,
  review_note text default null
)
returns table(approval_id uuid, approval_status text, task_id uuid, task_status text)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.review_ai_approval(target_approval_id, decision, review_note);
$function$;

revoke all on function private.review_ai_approval(uuid, text, text) from public, anon;
grant execute on function private.review_ai_approval(uuid, text, text) to authenticated;
revoke all on function public.review_ai_approval(uuid, text, text) from public, anon;
grant execute on function public.review_ai_approval(uuid, text, text) to authenticated;
