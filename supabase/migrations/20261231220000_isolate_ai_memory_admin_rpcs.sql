-- Move privileged AI memory implementations out of the exposed Data API schema.
-- Public RPC names remain as SECURITY INVOKER compatibility wrappers.

alter function public.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) set schema private;
alter function public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) set schema private;
alter function public.admin_record_ai_memory_conflict(uuid,uuid,text) set schema private;
alter function public.admin_resolve_ai_memory_conflict(uuid,text,text) set schema private;
alter function public.admin_review_ai_memory(uuid,text,text) set schema private;

grant usage on schema private to authenticated;
revoke all on function private.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) from public, anon;
revoke all on function private.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) from public, anon;
revoke all on function private.admin_record_ai_memory_conflict(uuid,uuid,text) from public, anon;
revoke all on function private.admin_resolve_ai_memory_conflict(uuid,text,text) from public, anon;
revoke all on function private.admin_review_ai_memory(uuid,text,text) from public, anon;
grant execute on function private.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) to authenticated;
grant execute on function private.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) to authenticated;
grant execute on function private.admin_record_ai_memory_conflict(uuid,uuid,text) to authenticated;
grant execute on function private.admin_resolve_ai_memory_conflict(uuid,text,text) to authenticated;
grant execute on function private.admin_review_ai_memory(uuid,text,text) to authenticated;

create function public.admin_attach_ai_memory_source(
 p_memory_id uuid, p_source_type text, p_source_reference text,
 p_source_title text default null, p_excerpt text default null,
 p_reliability numeric default null, p_accessed_at timestamptz default null
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_attach_ai_memory_source($1,$2,$3,$4,$5,$6,$7); $$;

create function public.admin_create_ai_memory(
 p_memory_scope text, p_organization_id uuid, p_user_id uuid,
 p_memory_type text, p_title text, p_content text,
 p_language_code text default 'fa', p_tags text[] default '{}',
 p_source_type text default null, p_source_reference text default null,
 p_confidence numeric default null
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_create_ai_memory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11); $$;

create function public.admin_record_ai_memory_conflict(
 p_memory_id uuid, p_conflicting_memory_id uuid, p_reason text
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_record_ai_memory_conflict($1,$2,$3); $$;

create function public.admin_resolve_ai_memory_conflict(
 p_conflict_id uuid, p_status text, p_resolution_note text default null
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_resolve_ai_memory_conflict($1,$2,$3); $$;

create function public.admin_review_ai_memory(
 p_memory_id uuid, p_knowledge_status text, p_review_note text default null
) returns uuid language sql security invoker set search_path = ''
as $$ select private.admin_review_ai_memory($1,$2,$3); $$;

revoke all on function public.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) from public, anon;
revoke all on function public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) from public, anon;
revoke all on function public.admin_record_ai_memory_conflict(uuid,uuid,text) from public, anon;
revoke all on function public.admin_resolve_ai_memory_conflict(uuid,text,text) from public, anon;
revoke all on function public.admin_review_ai_memory(uuid,text,text) from public, anon;
grant execute on function public.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) to authenticated;
grant execute on function public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric) to authenticated;
grant execute on function public.admin_record_ai_memory_conflict(uuid,uuid,text) to authenticated;
grant execute on function public.admin_resolve_ai_memory_conflict(uuid,text,text) to authenticated;
grant execute on function public.admin_review_ai_memory(uuid,text,text) to authenticated;
