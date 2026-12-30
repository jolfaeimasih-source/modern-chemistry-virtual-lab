create or replace function public.admin_resolve_ai_memory_conflict(
 p_conflict_id uuid,p_status text,p_resolution_note text default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare resolved_id uuid;
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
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
$function$;
revoke all on function public.admin_resolve_ai_memory_conflict(uuid,text,text) from public,anon;
grant execute on function public.admin_resolve_ai_memory_conflict(uuid,text,text) to authenticated;