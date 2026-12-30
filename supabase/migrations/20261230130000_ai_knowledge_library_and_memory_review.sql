-- Central knowledge library: governed ingestion and human review on the existing ai_memory store.
alter table public.ai_memory
  add column if not exists knowledge_status text not null default 'received'
    check (knowledge_status in ('received','under_review','approved','conflicting','rejected')),
  add column if not exists language_code text not null default 'fa'
    check (language_code ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  add column if not exists tags text[] not null default '{}',
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text;

create index if not exists ai_memory_status_scope_updated_idx
  on public.ai_memory(knowledge_status, memory_scope, updated_at desc);
create index if not exists ai_memory_tags_gin_idx
  on public.ai_memory using gin(tags);

create or replace function public.admin_create_ai_memory(
  p_memory_scope text,
  p_organization_id uuid,
  p_user_id uuid,
  p_memory_type text,
  p_title text,
  p_content text,
  p_language_code text default 'fa',
  p_tags text[] default '{}',
  p_source_type text default null,
  p_source_reference text default null,
  p_confidence numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  new_memory_id uuid;
  clean_tags text[];
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_memory_scope not in ('global','organization','user') then
    raise exception 'Invalid memory scope' using errcode = '22023';
  end if;
  if (p_memory_scope = 'global' and (p_organization_id is not null or p_user_id is not null))
     or (p_memory_scope = 'organization' and (p_organization_id is null or p_user_id is not null))
     or (p_memory_scope = 'user' and (p_user_id is null or p_organization_id is not null)) then
    raise exception 'Memory scope owner does not match scope' using errcode = '22023';
  end if;
  if p_memory_scope = 'organization' and not exists (
    select 1 from public.organizations o where o.id = p_organization_id
  ) then
    raise exception 'Organization not found' using errcode = 'P0002';
  end if;
  if p_memory_scope = 'user' and not exists (
    select 1 from auth.users u where u.id = p_user_id
  ) then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if char_length(trim(coalesce(p_memory_type,''))) not between 2 and 80
     or char_length(trim(coalesce(p_title,''))) not between 2 and 200
     or char_length(trim(coalesce(p_content,''))) not between 1 and 20000 then
    raise exception 'Invalid memory text fields' using errcode = '22023';
  end if;
  if coalesce(p_language_code,'') !~ '^[a-z]{2}(-[A-Z]{2})?$' then
    raise exception 'Invalid language code' using errcode = '22023';
  end if;
  if p_confidence is not null and (p_confidence < 0 or p_confidence > 1) then
    raise exception 'Confidence must be between 0 and 1' using errcode = '22023';
  end if;

  select coalesce(array_agg(tag), '{}') into clean_tags
  from (
    select distinct left(trim(value), 48) as tag
    from unnest(coalesce(p_tags,'{}')) as value
    where trim(value) <> ''
    limit 30
  ) tags;

  insert into public.ai_memory (
    memory_scope, organization_id, user_id, memory_type, title, content,
    language_code, tags, source_type, source_reference, confidence,
    knowledge_status, is_active, created_by_agent
  ) values (
    p_memory_scope, p_organization_id, p_user_id, trim(p_memory_type),
    trim(p_title), trim(p_content), p_language_code, clean_tags,
    nullif(trim(coalesce(p_source_type,'')), ''),
    nullif(trim(coalesce(p_source_reference,'')), ''),
    p_confidence, 'received', false, null
  ) returning id into new_memory_id;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', auth.uid(), 'memory.created', 'ai_memory', new_memory_id::text,
    'success', 'New knowledge item received for review',
    jsonb_build_object('memory_scope', p_memory_scope, 'knowledge_status', 'received')
  );
  return new_memory_id;
end;
$function$;

create or replace function public.admin_review_ai_memory(
  p_memory_id uuid,
  p_knowledge_status text,
  p_review_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  reviewed_memory_id uuid;
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_knowledge_status not in ('under_review','approved','conflicting','rejected') then
    raise exception 'Invalid review status' using errcode = '22023';
  end if;

  update public.ai_memory
  set knowledge_status = p_knowledge_status,
      is_active = (p_knowledge_status = 'approved'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = nullif(left(trim(coalesce(p_review_note,'')), 2000), ''),
      updated_at = now()
  where id = p_memory_id
  returning id into reviewed_memory_id;

  if reviewed_memory_id is null then
    raise exception 'Knowledge item not found' using errcode = 'P0002';
  end if;

  insert into public.ai_audit_logs (
    actor_type, actor_user_id, action, entity_type, entity_id, outcome, summary, metadata
  ) values (
    'user', auth.uid(), 'memory.reviewed', 'ai_memory', reviewed_memory_id::text,
    'success', 'Knowledge item review status changed',
    jsonb_build_object('knowledge_status', p_knowledge_status)
  );
  return reviewed_memory_id;
end;
$function$;

revoke all on function public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) from public, anon;
revoke all on function public.admin_review_ai_memory(uuid,text,text) from public, anon;
grant execute on function public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) to authenticated;
grant execute on function public.admin_review_ai_memory(uuid,text,text) to authenticated;
