-- Daily sales journal: preserve the salesperson's original narrative and queue supervised AI structuring.
create table public.crm_daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null default current_date,
  raw_report text not null,
  author_id uuid not null references auth.users(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  author_name text not null default 'کارشناس فروش',
  ai_task_id uuid references public.ai_tasks(id) on delete set null,
  processing_status text not null default 'captured'
    check (processing_status in ('captured','queued','awaiting_ai','review_required','reviewed','failed')),
  ai_summary text,
  ai_output jsonb not null default '{}'::jsonb check (jsonb_typeof(ai_output) = 'object'),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(trim(raw_report)) between 20 and 20000)
);

create index crm_daily_reports_author_date_idx
  on public.crm_daily_reports(author_id, report_date desc, created_at desc);
create index crm_daily_reports_status_idx
  on public.crm_daily_reports(processing_status, created_at desc);
create index crm_daily_reports_task_idx
  on public.crm_daily_reports(ai_task_id) where ai_task_id is not null;

alter table public.crm_daily_reports enable row level security;
revoke all on public.crm_daily_reports from public, anon, authenticated;
grant select, update on public.crm_daily_reports to authenticated;

create policy "Sales team reads own daily reports and managers read all"
on public.crm_daily_reports for select to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (
    ((select auth.jwt())->'app_metadata'->>'role') = 'sales'
    and author_id = (select auth.uid())
  )
);

create policy "Sales managers review daily reports"
on public.crm_daily_reports for update to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'))
with check (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'));

-- Shared company customer register: every authenticated sales-team member can read
-- the common customer, opportunity, and interaction history. Write permissions
-- remain restricted by the existing assigned_to/created_by policies.
drop policy if exists "Sales team reads assigned CRM contacts" on public.crm_contacts;
create policy "Sales team reads shared CRM contacts"
on public.crm_contacts for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager','sales'));

drop policy if exists "Sales team reads assigned CRM opportunities" on public.crm_opportunities;
create policy "Sales team reads shared CRM opportunities"
on public.crm_opportunities for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager','sales'));

drop policy if exists "Sales team reads assigned CRM activities" on public.crm_activities;
create policy "Sales team reads shared CRM activities"
on public.crm_activities for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager','sales'));

create or replace function private.submit_crm_daily_report(target_report_date date, report_text text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  report_id uuid;
  task_id uuid;
  display_name text;
  agent_enabled boolean := false;
begin
  if actor is null or actor_role is null or actor_role not in ('admin','sales_manager','sales') then
    raise exception using errcode = '42501', message = 'Sales CRM access required';
  end if;
  if target_report_date is null
     or char_length(trim(coalesce(report_text,''))) not between 20 and 20000 then
    raise exception using errcode = '22023', message = 'Daily report date or text is invalid';
  end if;

  select nullif(trim(p.full_name),'') into display_name
  from public.profiles p where p.id = actor;

  insert into public.crm_daily_reports (
    report_date, raw_report, author_id, created_by, author_name, processing_status
  ) values (
    target_report_date, trim(report_text), actor, actor,
    coalesce(display_name,'کارشناس فروش'), 'captured'
  ) returning id into report_id;

  select a.enabled into agent_enabled
  from public.ai_agents a where a.slug = 'sales_intelligence';

  if coalesce(agent_enabled,false) then
    insert into public.ai_tasks (
      requested_by, assigned_agent, task_type, title, description,
      status, priority, input_payload, requires_approval
    ) values (
      actor, 'sales_intelligence', 'crm_sales_daily_report_parse',
      'خلاصه‌سازی گزارش روزانه فروش · ' || to_char(target_report_date,'YYYY-MM-DD'),
      'استخراج ساختاریافته فعالیت‌های فروش از گزارش خام؛ خروجی صرفاً پیش‌نویس و نیازمند تأیید کارشناس است.',
      'queued', 3,
      jsonb_build_object(
        'report_id', report_id,
        'report_date', target_report_date,
        'report_text', trim(report_text),
        'output_schema', 'crm_sales_daily_report_v1',
        'must_not_create_contacts_or_activities', true
      ),
      false
    ) returning id into task_id;

    update public.crm_daily_reports
      set ai_task_id = task_id, processing_status = 'queued', updated_at = now()
      where id = report_id;
  else
    update public.crm_daily_reports
      set processing_status = 'awaiting_ai', updated_at = now()
      where id = report_id;
  end if;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'crm_daily_report_submitted', 'crm_daily_report',
    report_id::text, 'success', 'Salesperson submitted a daily sales report.',
    jsonb_build_object('report_date',target_report_date,'ai_task_id',task_id)
  );

  return report_id;
end;
$function$;

revoke all on function private.submit_crm_daily_report(date,text) from public;
grant execute on function private.submit_crm_daily_report(date,text) to authenticated;

create or replace function public.submit_crm_daily_report(report_date date, report_text text)
returns uuid
language sql
set search_path = ''
as $function$
  select private.submit_crm_daily_report(report_date, report_text);
$function$;

revoke all on function public.submit_crm_daily_report(date,text) from public, anon;
grant execute on function public.submit_crm_daily_report(date,text) to authenticated;

comment on table public.crm_daily_reports is
  'Immutable original daily sales narratives with supervised AI summaries and review metadata.';
comment on column public.crm_daily_reports.raw_report is
  'Original salesperson-authored narrative; preserved unchanged for audit and future reprocessing.';
comment on column public.crm_daily_reports.ai_output is
  'Structured AI draft; never treated as approved customer or activity data until human review.';


-- Preserve salesperson attribution on each interaction, including when a manager approves a report.
alter table public.crm_activities
  add column if not exists assigned_to_name text,
  add column if not exists created_by_name text;

comment on column public.crm_activities.assigned_to_name is
  'Display-name snapshot of the salesperson responsible for this activity.';
comment on column public.crm_activities.created_by_name is
  'Display-name snapshot of the user who created or approved this activity.';

-- Human approval converts extracted draft interactions into the shared customer timeline.
alter table public.crm_activities
  drop constraint if exists crm_activities_activity_type_check;
alter table public.crm_activities
  add constraint crm_activities_activity_type_check
  check (activity_type in ('call','email','meeting','task','note','quote','invoice','visit','message'));

create table public.crm_daily_report_activities (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.crm_daily_reports(id) on delete cascade,
  activity_id uuid not null references public.crm_activities(id) on delete cascade,
  entry_index integer not null check (entry_index > 0),
  activity_kind text not null check (activity_kind in ('interaction','follow_up')),
  contact_id uuid references public.crm_contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (report_id, entry_index, activity_kind),
  unique (activity_id)
);

create index crm_daily_report_activities_report_idx
  on public.crm_daily_report_activities(report_id, entry_index, activity_kind);

alter table public.crm_daily_report_activities enable row level security;
revoke all on public.crm_daily_report_activities from public, anon, authenticated;
grant select on public.crm_daily_report_activities to authenticated;

create policy "Sales team reads linked daily report activities"
on public.crm_daily_report_activities for select to authenticated
using (
  exists (
    select 1 from public.crm_daily_reports r
    where r.id = report_id
      and (
        ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
        or (
          ((select auth.jwt())->'app_metadata'->>'role') = 'sales'
          and r.author_id = (select auth.uid())
        )
      )
  )
);

create or replace function private.approve_crm_daily_report(target_report_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  report_row public.crm_daily_reports%rowtype;
  entry_row jsonb;
  entry_index integer;
  person_name text;
  company_name text;
  entry_subject text;
  entry_details text;
  entry_outcome text;
  offered_items text;
  received_info text;
  sent_info text;
  next_action text;
  follow_up_hint text;
  follow_up_date text;
  follow_up_at timestamptz;
  interaction_type text;
  matched_contact_id uuid;
  new_activity_id uuid;
  created_count integer := 0;
  reviewer_name text;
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
    raise exception using errcode = '42501', message = 'Only the report author or a sales manager can approve it';
  end if;
  select nullif(trim(p.full_name),'') into reviewer_name from public.profiles p where p.id = actor;

  if report_row.processing_status = 'reviewed' then
    select count(*) into created_count
    from public.crm_daily_report_activities where report_id = target_report_id;
    return created_count;
  end if;
  if report_row.processing_status <> 'review_required'
     or jsonb_typeof(report_row.ai_output->'interactions') is distinct from 'array' then
    raise exception using errcode = '22023', message = 'The report has no structured AI draft ready for review';
  end if;

  for entry_row, entry_index in
    select value, ordinality::integer
    from jsonb_array_elements(report_row.ai_output->'interactions') with ordinality
  loop
    person_name := nullif(trim(coalesce(entry_row->>'person_name','')),'');
    company_name := nullif(trim(coalesce(entry_row->>'company_name','')),'');
    entry_subject := nullif(trim(coalesce(entry_row->>'subject','')),'');
    entry_details := nullif(trim(coalesce(entry_row->>'details','')),'');
    entry_outcome := nullif(trim(coalesce(entry_row->>'outcome','')),'');
    offered_items := nullif(trim(coalesce(entry_row->>'offered_items','')),'');
    received_info := nullif(trim(coalesce(entry_row->>'customer_information_received','')),'');
    sent_info := nullif(trim(coalesce(entry_row->>'company_information_sent','')),'');
    next_action := nullif(trim(coalesce(entry_row->>'next_action','')),'');
    follow_up_hint := nullif(trim(coalesce(entry_row->>'follow_up_hint','')),'');
    follow_up_date := nullif(trim(coalesce(entry_row->>'follow_up_date','')),'');
    interaction_type := coalesce(entry_row->>'interaction_type','note');

    if person_name is null and company_name is null then
      continue;
    end if;

    matched_contact_id := null;
    if person_name is not null and company_name is not null then
      select c.id into matched_contact_id
      from public.crm_contacts c
      where lower(trim(c.full_name)) = lower(person_name)
        and lower(trim(coalesce(c.company_name,''))) = lower(company_name)
      order by c.created_at asc
      limit 1;
    elsif person_name is not null then
      select c.id into matched_contact_id
      from public.crm_contacts c
      where lower(trim(c.full_name)) = lower(person_name)
        and c.company_name is null
      order by c.created_at asc
      limit 1;
    else
      select c.id into matched_contact_id
      from public.crm_contacts c
      where lower(trim(c.company_name)) = lower(company_name)
        and lower(trim(c.full_name)) = lower(company_name)
      order by c.created_at asc
      limit 1;
    end if;

    if matched_contact_id is null then
      insert into public.crm_contacts (
        full_name, company_name, contact_type, lifecycle_stage, source,
        assigned_to, created_by, notes
      ) values (
        coalesce(person_name, company_name), company_name, 'lead', 'contacted',
        'گزارش روزانه فروش', report_row.author_id, actor,
        'مخاطب از گزارش روزانه فروش ثبت شده است؛ هویت و جزئیات باید در پرونده مشتری تکمیل شود.'
      ) returning id into matched_contact_id;
    end if;

    entry_details := concat_ws(E'\n',
      entry_details,
      case when received_info is not null then 'اطلاعات دریافتی از مشتری: ' || received_info end,
      case when sent_info is not null then 'اطلاعات ارسالی شرکت: ' || sent_info end
    );

    if interaction_type not in ('call','email','meeting','note','quote','invoice','visit','message') then
      interaction_type := 'note';
    end if;

    insert into public.crm_activities (
      contact_id, activity_type, subject, details, outcome, offered_items,
      interaction_at, status, completed_at, assigned_to, created_by,
      assigned_to_name, created_by_name
    ) values (
      matched_contact_id,
      interaction_type,
      coalesce(entry_subject, 'ارتباط فروش با ' || coalesce(person_name, company_name)),
      entry_details,
      entry_outcome,
      offered_items,
      report_row.report_date::timestamp at time zone 'Asia/Tehran',
      'completed',
      now(),
      report_row.author_id,
      actor,
      report_row.author_name,
      coalesce(reviewer_name,'مدیر فروش')
    ) returning id into new_activity_id;

    insert into public.crm_daily_report_activities (
      report_id, activity_id, entry_index, activity_kind, contact_id
    ) values (
      target_report_id, new_activity_id, entry_index, 'interaction', matched_contact_id
    );
    created_count := created_count + 1;

    if next_action is not null or follow_up_hint is not null then
      follow_up_at := null;
      if follow_up_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        begin
          follow_up_at := follow_up_date::date::timestamp at time zone 'Asia/Tehran';
        exception when others then
          follow_up_at := null;
        end;
      end if;

      insert into public.crm_activities (
        contact_id, activity_type, subject, details, due_at, status,
        recurrence_interval_days, assigned_to, created_by,
        assigned_to_name, created_by_name
      ) values (
        matched_contact_id, 'task',
        'پیگیری: ' || coalesce(next_action, follow_up_hint),
        case when follow_up_hint is not null then 'زمان‌بندی بیان‌شده: ' || follow_up_hint else null end,
        follow_up_at, 'pending', null, report_row.author_id, actor,
        report_row.author_name, coalesce(reviewer_name,'مدیر فروش')
      ) returning id into new_activity_id;

      insert into public.crm_daily_report_activities (
        report_id, activity_id, entry_index, activity_kind, contact_id
      ) values (
        target_report_id, new_activity_id, entry_index, 'follow_up', matched_contact_id
      );
      created_count := created_count + 1;
    end if;
  end loop;

  update public.crm_daily_reports
  set processing_status = 'reviewed',
      reviewed_by = actor,
      reviewed_at = now(),
      updated_at = now()
  where id = target_report_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'crm_daily_report_approved', 'crm_daily_report',
    target_report_id::text, 'success',
    'Human-approved daily report interactions were added to the shared CRM timeline.',
    jsonb_build_object('created_activity_count', created_count, 'report_author_id', report_row.author_id)
  );

  return created_count;
end;
$function$;

revoke all on function private.approve_crm_daily_report(uuid) from public;
grant execute on function private.approve_crm_daily_report(uuid) to authenticated;

create or replace function public.approve_crm_daily_report(target_report_id uuid)
returns integer
language sql
set search_path = ''
as $function$
  select private.approve_crm_daily_report(target_report_id);
$function$;

revoke all on function public.approve_crm_daily_report(uuid) from public, anon;
grant execute on function public.approve_crm_daily_report(uuid) to authenticated;

comment on table public.crm_daily_report_activities is
  'Idempotent links from a reviewed daily report to the CRM interaction and follow-up activities it created.';


create or replace function private.retry_crm_daily_report_ai(target_report_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  report_row public.crm_daily_reports%rowtype;
  agent_enabled boolean := false;
  task_id uuid;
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
    raise exception using errcode = '42501', message = 'Only the report author or a sales manager can retry it';
  end if;
  if report_row.processing_status not in ('failed','awaiting_ai') then
    raise exception using errcode = '22023', message = 'Only reports waiting for AI or with a failed AI run can be retried';
  end if;

  select a.enabled into agent_enabled
  from public.ai_agents a where a.slug = 'sales_intelligence';

  if not coalesce(agent_enabled,false) then
    update public.crm_daily_reports
      set processing_status = 'awaiting_ai', updated_at = now()
      where id = target_report_id;
    return null;
  end if;

  insert into public.ai_tasks (
    requested_by, assigned_agent, task_type, title, description,
    status, priority, input_payload, requires_approval
  ) values (
    actor, 'sales_intelligence', 'crm_sales_daily_report_parse',
    'تحلیل مجدد گزارش روزانه فروش · ' || to_char(report_row.report_date,'YYYY-MM-DD'),
    'بازپردازش گزارش خام فروش با هوش مرکزی؛ خروجی صرفاً پیش‌نویس و نیازمند تأیید انسانی است.',
    'queued', 3,
    jsonb_build_object(
      'report_id', report_row.id,
      'report_date', report_row.report_date,
      'report_text', report_row.raw_report,
      'output_schema', 'crm_sales_daily_report_v1',
      'must_not_create_contacts_or_activities', true
    ),
    false
  ) returning id into task_id;

  update public.crm_daily_reports
    set ai_task_id = task_id, processing_status = 'queued',
        ai_summary = null, ai_output = '{}'::jsonb, updated_at = now()
    where id = target_report_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', actor, 'crm_daily_report_ai_retried', 'crm_daily_report',
    target_report_id::text, 'success', 'Daily sales report was queued for AI reprocessing.',
    jsonb_build_object('ai_task_id',task_id)
  );

  return task_id;
end;
$function$;

revoke all on function private.retry_crm_daily_report_ai(uuid) from public;
grant execute on function private.retry_crm_daily_report_ai(uuid) to authenticated;

create or replace function public.retry_crm_daily_report_ai(target_report_id uuid)
returns uuid
language sql
set search_path = ''
as $function$
  select private.retry_crm_daily_report_ai(target_report_id);
$function$;

revoke all on function public.retry_crm_daily_report_ai(uuid) from public, anon;
grant execute on function public.retry_crm_daily_report_ai(uuid) to authenticated;
