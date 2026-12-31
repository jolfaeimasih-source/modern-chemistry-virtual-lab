-- Enforce current database admin role, not potentially stale JWT app_metadata.
create or replace function private.is_global_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and u.raw_app_meta_data ->> 'role' = 'admin'
  );
$function$;

revoke all on function private.is_global_admin() from public, anon;
grant execute on function private.is_global_admin() to authenticated;

drop policy "Global admins can read AI memory" on public.ai_memory;
create policy "Global admins can read AI memory"
on public.ai_memory for select to authenticated
using (private.is_global_admin());;

CREATE OR REPLACE FUNCTION public.admin_attach_ai_memory_source(p_memory_id uuid, p_source_type text, p_source_reference text, p_source_title text DEFAULT NULL::text, p_excerpt text DEFAULT NULL::text, p_reliability numeric DEFAULT NULL::numeric, p_accessed_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare new_source_id uuid;
begin
 if not private.is_global_admin() then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 if p_source_type is null or char_length(trim(p_source_type)) not between 2 and 80
    or p_source_reference is null or char_length(trim(p_source_reference)) not between 1 and 2000
    or (p_reliability is not null and (p_reliability<0 or p_reliability>1)) then
  raise exception 'Invalid source fields' using errcode='22023';
 end if;
 insert into public.ai_memory_sources(memory_id,source_type,source_reference,source_title,excerpt,reliability,accessed_at,created_by)
 values(p_memory_id,trim(p_source_type),trim(p_source_reference),nullif(trim(coalesce(p_source_title,'')),''),
 nullif(trim(coalesce(p_excerpt,'')),''),p_reliability,p_accessed_at,auth.uid())
 on conflict(memory_id,source_type,source_reference) do update set
 source_title=excluded.source_title,excerpt=excluded.excerpt,reliability=excluded.reliability,accessed_at=excluded.accessed_at
 returning id into new_source_id;
 return new_source_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_create_ai_memory(p_memory_scope text, p_organization_id uuid, p_user_id uuid, p_memory_type text, p_title text, p_content text, p_language_code text DEFAULT 'fa'::text, p_tags text[] DEFAULT '{}'::text[], p_source_type text DEFAULT NULL::text, p_source_reference text DEFAULT NULL::text, p_confidence numeric DEFAULT NULL::numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare new_memory_id uuid; clean_tags text[];
begin
  if not private.is_global_admin() then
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
  if p_memory_scope = 'organization' and not exists (select 1 from public.organizations o where o.id = p_organization_id) then
    raise exception 'Organization not found' using errcode = 'P0002';
  end if;
  if p_memory_scope = 'user' and not exists (select 1 from auth.users u where u.id = p_user_id) then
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
    where trim(value) <> '' limit 30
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
$function$
;

CREATE OR REPLACE FUNCTION public.admin_record_ai_memory_conflict(p_memory_id uuid, p_conflicting_memory_id uuid, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare first_id uuid; second_id uuid; conflict_id uuid;
begin
 if not private.is_global_admin() then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 if p_memory_id=p_conflicting_memory_id or char_length(trim(coalesce(p_reason,''))) not between 2 and 2000 then
  raise exception 'Invalid conflict pair or reason' using errcode='22023';
 end if;
 first_id:=least(p_memory_id,p_conflicting_memory_id);
 second_id:=greatest(p_memory_id,p_conflicting_memory_id);
 if not exists(select 1 from public.ai_memory where id=first_id)
    or not exists(select 1 from public.ai_memory where id=second_id) then
  raise exception 'Knowledge item not found' using errcode='P0002';
 end if;
 insert into public.ai_memory_conflicts(memory_id,conflicting_memory_id,reason,created_by)
 values(first_id,second_id,trim(p_reason),auth.uid())
 on conflict(memory_id,conflicting_memory_id) do update set reason=excluded.reason,status='open',resolution_note=null,resolved_by=null,resolved_at=null
 returning id into conflict_id;
 update public.ai_memory set knowledge_status='conflicting',is_active=false,updated_at=now()
 where id in (first_id,second_id) and knowledge_status='approved';
 return conflict_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_resolve_ai_memory_conflict(p_conflict_id uuid, p_status text, p_resolution_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare resolved_id uuid;
begin
 if not private.is_global_admin() then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 if p_status not in ('resolved_same','resolved_distinct','dismissed') then
  raise exception 'Invalid conflict resolution status' using errcode='22023';
 end if;
 update public.ai_memory_conflicts
 set status=p_status,resolution_note=nullif(left(trim(coalesce(p_resolution_note,'')),2000),''),
     resolved_by=auth.uid(),resolved_at=now()
 where id=p_conflict_id and status='open'
 returning id into resolved_id;
 if resolved_id is null then raise exception 'Open conflict not found' using errcode='P0002'; end if;
 return resolved_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_review_ai_memory(p_memory_id uuid, p_knowledge_status text, p_review_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare reviewed_memory_id uuid;
begin
  if not private.is_global_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_knowledge_status not in ('under_review','approved','conflicting','rejected') then
    raise exception 'Invalid review status' using errcode = '22023';
  end if;
  update public.ai_memory
  set knowledge_status = p_knowledge_status,
      is_active = (p_knowledge_status = 'approved'),
      reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(left(trim(coalesce(p_review_note,'')), 2000), ''),
      updated_at = now()
  where id = p_memory_id returning id into reviewed_memory_id;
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
