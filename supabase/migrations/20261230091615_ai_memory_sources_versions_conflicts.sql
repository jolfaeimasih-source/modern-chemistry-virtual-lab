create table public.ai_memory_sources (
 id uuid primary key default gen_random_uuid(), memory_id uuid not null references public.ai_memory(id) on delete cascade,
 source_type text not null check (char_length(trim(source_type)) between 2 and 80),
 source_reference text not null check (char_length(trim(source_reference)) between 1 and 2000),
 source_title text, excerpt text, reliability numeric(4,3) check (reliability is null or reliability between 0 and 1),
 accessed_at timestamptz, created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
 unique(memory_id,source_type,source_reference)
);
create index ai_memory_sources_memory_idx on public.ai_memory_sources(memory_id,created_at desc);
create table public.ai_memory_versions (
 id bigint generated always as identity primary key, memory_id uuid not null references public.ai_memory(id) on delete cascade,
 version_number integer not null check(version_number > 0), snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 change_kind text not null check(change_kind in ('created','updated')), changed_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), unique(memory_id,version_number)
);
create index ai_memory_versions_memory_idx on public.ai_memory_versions(memory_id,version_number desc);
create table public.ai_memory_conflicts (
 id uuid primary key default gen_random_uuid(), memory_id uuid not null references public.ai_memory(id) on delete cascade,
 conflicting_memory_id uuid not null references public.ai_memory(id) on delete cascade,
 status text not null default 'open' check(status in ('open','resolved_same','resolved_distinct','dismissed')),
 reason text not null check(char_length(trim(reason)) between 2 and 2000), resolution_note text,
 created_by uuid references auth.users(id) on delete set null, resolved_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), resolved_at timestamptz, check(memory_id < conflicting_memory_id),
 unique(memory_id,conflicting_memory_id)
);
create index ai_memory_conflicts_status_idx on public.ai_memory_conflicts(status,created_at desc);
alter table public.ai_memory_sources enable row level security;
alter table public.ai_memory_versions enable row level security;
alter table public.ai_memory_conflicts enable row level security;
create policy "Global admins can read AI memory sources" on public.ai_memory_sources for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Global admins can read AI memory versions" on public.ai_memory_versions for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy "Global admins can read AI memory conflicts" on public.ai_memory_conflicts for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role')='admin');
revoke all on public.ai_memory_sources,public.ai_memory_versions,public.ai_memory_conflicts from anon;
revoke insert,update,delete,truncate,references,trigger on public.ai_memory_sources,public.ai_memory_versions,public.ai_memory_conflicts from authenticated;
grant select on public.ai_memory_sources,public.ai_memory_versions,public.ai_memory_conflicts to authenticated;
grant all on public.ai_memory_sources,public.ai_memory_versions,public.ai_memory_conflicts to service_role;
grant usage,select on sequence public.ai_memory_versions_id_seq to service_role;
create or replace function public.capture_ai_memory_version()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare next_version integer;
begin
 if tg_op='INSERT' then next_version:=1;
 else
  if (to_jsonb(old) - 'updated_at') is not distinct from (to_jsonb(new) - 'updated_at') then return new; end if;
  select coalesce(max(version_number),0)+1 into next_version from public.ai_memory_versions where memory_id=new.id;
 end if;
 insert into public.ai_memory_versions(memory_id,version_number,snapshot,change_kind,changed_by)
 values(new.id,next_version,to_jsonb(new),case when tg_op='INSERT' then 'created' else 'updated' end,auth.uid());
 return new;
end;
$function$;
revoke all on function public.capture_ai_memory_version() from public,anon,authenticated;
drop trigger if exists ai_memory_capture_version on public.ai_memory;
create trigger ai_memory_capture_version after insert or update on public.ai_memory for each row execute function public.capture_ai_memory_version();
create or replace function public.admin_attach_ai_memory_source(
 p_memory_id uuid,p_source_type text,p_source_reference text,p_source_title text default null,
 p_excerpt text default null,p_reliability numeric default null,p_accessed_at timestamptz default null
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare new_source_id uuid;
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_source_type is null or char_length(trim(p_source_type)) not between 2 and 80
 or p_source_reference is null or char_length(trim(p_source_reference)) not between 1 and 2000
 or (p_reliability is not null and (p_reliability<0 or p_reliability>1)) then
 raise exception 'Invalid source fields' using errcode='22023'; end if;
 insert into public.ai_memory_sources(memory_id,source_type,source_reference,source_title,excerpt,reliability,accessed_at,created_by)
 values(p_memory_id,trim(p_source_type),trim(p_source_reference),nullif(trim(coalesce(p_source_title,'')),''),
 nullif(trim(coalesce(p_excerpt,'')),''),p_reliability,p_accessed_at,auth.uid())
 on conflict(memory_id,source_type,source_reference) do update set source_title=excluded.source_title,
 excerpt=excluded.excerpt,reliability=excluded.reliability,accessed_at=excluded.accessed_at returning id into new_source_id;
 return new_source_id;
end;
$function$;
revoke all on function public.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) from public,anon;
grant execute on function public.admin_attach_ai_memory_source(uuid,text,text,text,text,numeric,timestamptz) to authenticated;
create or replace function public.admin_record_ai_memory_conflict(p_memory_id uuid,p_conflicting_memory_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare first_id uuid; second_id uuid; conflict_id uuid;
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_memory_id=p_conflicting_memory_id or char_length(trim(coalesce(p_reason,''))) not between 2 and 2000 then
 raise exception 'Invalid conflict pair or reason' using errcode='22023'; end if;
 first_id:=least(p_memory_id,p_conflicting_memory_id); second_id:=greatest(p_memory_id,p_conflicting_memory_id);
 if not exists(select 1 from public.ai_memory where id=first_id) or not exists(select 1 from public.ai_memory where id=second_id) then
 raise exception 'Knowledge item not found' using errcode='P0002'; end if;
 insert into public.ai_memory_conflicts(memory_id,conflicting_memory_id,reason,created_by)
 values(first_id,second_id,trim(p_reason),auth.uid())
 on conflict(memory_id,conflicting_memory_id) do update set reason=excluded.reason,status='open',resolution_note=null,resolved_by=null,resolved_at=null
 returning id into conflict_id;
 update public.ai_memory set knowledge_status='conflicting',is_active=false,updated_at=now()
 where id in (first_id,second_id) and knowledge_status='approved';
 return conflict_id;
end;
$function$;
revoke all on function public.admin_record_ai_memory_conflict(uuid,uuid,text) from public,anon;
grant execute on function public.admin_record_ai_memory_conflict(uuid,uuid,text) to authenticated;