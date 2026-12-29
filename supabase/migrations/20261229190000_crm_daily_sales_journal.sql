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
  if actor is null or actor_role not in ('admin','sales_manager','sales') then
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
