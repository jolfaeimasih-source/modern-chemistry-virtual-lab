-- Human-reviewed conversion of market research findings into CRM leads.
alter table public.ai_market_research
  add column crm_review_status text not null default 'pending'
    check (crm_review_status in ('pending','approved','rejected')),
  add column crm_review_note text,
  add column crm_reviewed_by uuid references auth.users(id) on delete set null,
  add column crm_reviewed_at timestamptz,
  add column crm_contact_id uuid references public.crm_contacts(id) on delete set null;

create unique index ai_market_research_crm_contact_unique_idx
  on public.ai_market_research(crm_contact_id)
  where crm_contact_id is not null;
create index ai_market_research_review_queue_idx
  on public.ai_market_research(crm_review_status, researched_at desc);

create policy "Sales team reads market lead candidates"
  on public.ai_market_research for select to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role') in ('admin','sales_manager','sales')
    and verification_status = 'unverified'
    and task_id is not null
  );

create policy "Sales team reads market lead evidence"
  on public.ai_market_evidence for select to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role') in ('admin','sales_manager','sales')
    and exists (
      select 1 from public.ai_market_research r
      where r.id = research_id
        and r.verification_status = 'unverified'
        and r.task_id is not null
    )
  );

create or replace function private.review_market_research_lead(
  target_research_id uuid,
  decision text,
  review_note text default null
)
returns table(research_id uuid, review_status text, crm_contact_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  actor_role text := auth.jwt()->'app_metadata'->>'role';
  research_row public.ai_market_research%rowtype;
  contact_row_id uuid;
  matching_contacts integer;
  clean_name text;
begin
  if actor_id is null or actor_role is null or actor_role not in ('admin','sales_manager','sales') then
    raise exception using errcode = '42501', message = 'Sales role required';
  end if;
  if decision is null or decision not in ('approved','rejected') then
    raise exception using errcode = '22023', message = 'Invalid review decision';
  end if;

  select * into research_row
  from public.ai_market_research
  where id = target_research_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Market research record not found';
  end if;
  if research_row.crm_review_status <> 'pending' then
    raise exception using errcode = '22023', message = 'Market lead has already been reviewed';
  end if;
  if research_row.verification_status <> 'unverified' or research_row.task_id is null then
    raise exception using errcode = '42501', message = 'Only unverified task-backed market findings can be converted';
  end if;

  if decision = 'approved' then
    clean_name := left(coalesce(nullif(trim(research_row.entity_name), ''), 'سرنخ بازار'), 160);

    perform pg_advisory_xact_lock(hashtextextended(lower(clean_name), 0));

    select count(*)::integer into matching_contacts
    from public.crm_contacts c
    where lower(coalesce(c.company_name, '')) = lower(clean_name)
       or lower(c.full_name) = lower(clean_name);

    if matching_contacts > 1 then
      raise exception using errcode = '23505', message = 'Multiple matching CRM contacts require manual duplicate resolution';
    elsif matching_contacts = 1 then
      select c.id into contact_row_id
      from public.crm_contacts c
      where lower(coalesce(c.company_name, '')) = lower(clean_name)
         or lower(c.full_name) = lower(clean_name)
      order by c.created_at asc
      limit 1;
    end if;

    if matching_contacts = 0 then
      insert into public.crm_contacts (
        contact_type, company_name, full_name, source, lifecycle_stage,
        assigned_to, notes, created_by
      ) values (
        'lead', clean_name, clean_name,
        left(coalesce(research_row.source_name, 'هوش مرکزی'), 80),
        'new', actor_id,
        left(concat_ws(E'\n',
          'سرنخ کشف‌شده از تحقیقات بازار هوش مرکزی',
          'شناسه تحقیق: ' || research_row.id::text,
          'منبع: ' || coalesce(research_row.source_url, ''),
          'یافته: ' || research_row.findings,
          'امتیاز تناسب اولیه: ' || coalesce(research_row.confidence::text, 'نامشخص'),
          nullif(trim(review_note), '')
        ), 2000),
        actor_id
      ) returning id into contact_row_id;
    end if;
  end if;

  update public.ai_market_research r
  set crm_review_status = decision,
      crm_review_note = nullif(left(trim(coalesce(review_note, '')), 2000), ''),
      crm_reviewed_by = actor_id,
      crm_reviewed_at = now(),
      crm_contact_id = contact_row_id
  where r.id = target_research_id;

  return query select target_research_id, decision, contact_row_id;
end;
$function$;

create or replace function public.review_market_research_lead(
  target_research_id uuid,
  decision text,
  review_note text default null
)
returns table(research_id uuid, review_status text, crm_contact_id uuid)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.review_market_research_lead(target_research_id, decision, review_note);
$function$;

grant usage on schema private to authenticated;
revoke all on function private.review_market_research_lead(uuid,text,text) from public, anon;
grant execute on function private.review_market_research_lead(uuid,text,text) to authenticated;
revoke all on function public.review_market_research_lead(uuid,text,text) from public, anon;
grant execute on function public.review_market_research_lead(uuid,text,text) to authenticated;
