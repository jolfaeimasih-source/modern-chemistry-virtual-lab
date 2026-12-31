-- Secure end-user retrieval for the governed central AI knowledge library.
-- Admin review/history remains restricted by the existing admin-only policies.

create policy "Authenticated users can read approved global AI memory"
on public.ai_memory
for select
to authenticated
using (
  memory_scope = 'global'
  and knowledge_status = 'approved'
  and is_active = true
  and (expires_at is null or expires_at > now())
);

create policy "Active organization members can read approved organization AI memory"
on public.ai_memory
for select
to authenticated
using (
  memory_scope = 'organization'
  and knowledge_status = 'approved'
  and is_active = true
  and (expires_at is null or expires_at > now())
  and organization_id is not null
  and private.is_organization_member(organization_id)
  and exists (
    select 1
    from public.organizations o
    where o.id = ai_memory.organization_id
      and o.status = 'active'
  )
);

create policy "Users can read their own approved personal AI memory"
on public.ai_memory
for select
to authenticated
using (
  memory_scope = 'user'
  and user_id = (select auth.uid())
  and knowledge_status = 'approved'
  and is_active = true
  and (expires_at is null or expires_at > now())
);

-- Keep privileged mutation RPCs explicitly callable by authenticated clients
-- only; each function independently verifies app_metadata.role = 'admin'.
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

create index if not exists ai_memory_approved_scope_expiry_idx
  on public.ai_memory (memory_scope, organization_id, user_id, expires_at)
  where knowledge_status = 'approved' and is_active = true;
