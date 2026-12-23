alter table public.organization_join_requests drop constraint if exists organization_join_requests_status_check;
alter table public.organization_join_requests add constraint organization_join_requests_status_check
 check(status in('pending','needs_info','approved','rejected','cancelled'));

create table public.organization_join_request_events(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.organization_join_requests(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 requester_user_id uuid not null references auth.users(id) on delete cascade,
 actor_user_id uuid references auth.users(id) on delete set null,
 event_type text not null check(event_type in('submitted','needs_info','approved','rejected','resubmitted','cancelled')),
 note text,created_at timestamptz not null default now()
);
create index organization_join_request_events_request_idx on public.organization_join_request_events(request_id,created_at);
create index organization_join_request_events_org_idx on public.organization_join_request_events(organization_id,created_at desc);
alter table public.organization_join_request_events enable row level security;
create policy "Requesters and organization admins view join request history" on public.organization_join_request_events for select to authenticated
using(requester_user_id=(select auth.uid()) or private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
revoke all on public.organization_join_request_events from anon,authenticated;
grant select on public.organization_join_request_events to authenticated;

create or replace function private.capture_join_request_event()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare event_name text; event_note text;
begin
 if tg_op='INSERT' then event_name:='submitted'; event_note:=new.request_message;
 else
  if old.status is not distinct from new.status then return new; end if;
  event_name:=case new.status when 'needs_info' then 'needs_info' when 'approved' then 'approved' when 'rejected' then 'rejected' when 'cancelled' then 'cancelled' when 'pending' then 'resubmitted' else 'submitted' end;
  event_note:=new.review_note;
 end if;
 insert into public.organization_join_request_events(request_id,organization_id,requester_user_id,actor_user_id,event_type,note)
 values(new.id,new.organization_id,new.requester_user_id,coalesce(auth.uid(),new.reviewed_by,new.requester_user_id),event_name,event_note);
 return new;
end;$function$;
create trigger organization_join_request_event_capture after insert or update of status on public.organization_join_requests
for each row execute function private.capture_join_request_event();

create or replace function private.review_organization_join_request(target_request_id uuid,decision text,review_note text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); req public.organization_join_requests%rowtype; actor_role text; member_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into req from public.organization_join_requests where id=target_request_id for update;
 if req.id is null or req.status<>'pending' then raise exception using errcode='22023',message='Pending join request not found'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=req.organization_id and m.user_id=actor and m.membership_status='active';
 if coalesce(actor_role,'') not in('owner','org_admin') then raise exception using errcode='42501',message='Only organization administrators can review requests'; end if;
 if decision not in('approved','rejected','needs_info') then raise exception using errcode='22023',message='Invalid decision'; end if;
 if decision='approved' then
  perform set_config('app.membership_lifecycle_authorized','true',true);
  insert into public.organization_members(organization_id,user_id,member_role,membership_status,joined_at,ended_at,ended_by,end_reason)
  values(req.organization_id,req.requester_user_id,req.requested_role,'active',now(),null,null,null)
  on conflict(organization_id,user_id) do update set member_role=excluded.member_role,membership_status='active',joined_at=now(),ended_at=null,ended_by=null,end_reason=null,updated_at=now()
  where public.organization_members.membership_status='ended' returning id into member_id;
  if member_id is null then raise exception using errcode='23505',message='User already has a current membership'; end if;
 end if;
 update public.organization_join_requests set status=decision,reviewed_by=actor,reviewed_at=now(),review_note=nullif(left(trim(coalesce(review_note,'')),2000),''),updated_at=now() where id=req.id;
end;$function$;

create or replace function private.resubmit_organization_join_request(target_request_id uuid,new_message text)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 update public.organization_join_requests set status='pending',request_message=nullif(left(trim(coalesce(new_message,'')),3000),''),reviewed_by=null,reviewed_at=null,review_note=null,updated_at=now()
 where id=target_request_id and requester_user_id=actor and status='needs_info';
 if not found then raise exception using errcode='22023',message='No request awaiting additional information was found'; end if;
end;$function$;
create or replace function public.resubmit_organization_join_request(target_request_id uuid,new_message text)
returns void language sql security invoker set search_path='' as $function$
 select private.resubmit_organization_join_request(target_request_id,new_message);
$function$;
revoke all on function private.resubmit_organization_join_request(uuid,text) from public,anon;
grant execute on function private.resubmit_organization_join_request(uuid,text) to authenticated;
revoke all on function public.resubmit_organization_join_request(uuid,text) from public,anon;
grant execute on function public.resubmit_organization_join_request(uuid,text) to authenticated;

create or replace function private.suspend_organization_membership(target_membership_id uuid,reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); target public.organization_members%rowtype; actor_role text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into target from public.organization_members where id=target_membership_id for update;
 if target.id is null or target.membership_status<>'active' then raise exception using errcode='22023',message='Only active memberships can be suspended'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=target.organization_id and m.user_id=actor and m.membership_status='active';
 if coalesce(actor_role,'') not in('owner','org_admin') or actor=target.user_id then raise exception using errcode='42501',message='An organization owner or administrator must suspend another member'; end if;
 if target.member_role='owner' and coalesce(actor_role,'')<>'owner' then raise exception using errcode='42501',message='Only an owner can suspend another owner'; end if;
 if target.member_role='org_admin' and coalesce(actor_role,'')<>'owner' then raise exception using errcode='42501',message='Only an owner can suspend an organization administrator'; end if;
 if target.member_role='owner' and not exists(select 1 from public.organization_members m where m.organization_id=target.organization_id and m.member_role='owner' and m.membership_status='active' and m.user_id<>target.user_id) then raise exception using errcode='23514',message='Transfer ownership before suspending the only owner'; end if;
 perform set_config('app.membership_lifecycle_authorized','true',true);
 update public.organization_members set membership_status='suspended',end_reason=nullif(left(trim(coalesce(reason,'')),500),''),updated_at=now() where id=target.id;
end;$function$;
create or replace function public.suspend_organization_membership(target_membership_id uuid,reason text default null)
returns void language sql security invoker set search_path='' as $function$
 select private.suspend_organization_membership(target_membership_id,reason);
$function$;
revoke all on function private.suspend_organization_membership(uuid,text) from public,anon;
grant execute on function private.suspend_organization_membership(uuid,text) to authenticated;
revoke all on function public.suspend_organization_membership(uuid,text) from public,anon;
grant execute on function public.suspend_organization_membership(uuid,text) to authenticated;

create or replace function private.accept_organization_invitation(target_token uuid)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor_id uuid:=auth.uid(); actor_email text:=lower(coalesce(auth.jwt()->>'email','')); invitation public.organization_invitations%rowtype; membership_id uuid;
begin
 if actor_id is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into invitation from public.organization_invitations i where i.invitation_token=target_token and i.invitation_status='pending' for update;
 if invitation.id is null then raise exception using errcode='22023',message='Invitation is invalid or has already been used'; end if;
 if invitation.expires_at<=now() then update public.organization_invitations set invitation_status='expired' where id=invitation.id; raise exception using errcode='22023',message='Invitation has expired'; end if;
 if actor_email='' or actor_email<>invitation.invited_email then raise exception using errcode='42501',message='Sign in with the email address that received this invitation'; end if;
 perform set_config('app.membership_lifecycle_authorized','true',true);
 insert into public.organization_members(organization_id,user_id,member_role,membership_status,invited_by,joined_at,ended_at,ended_by,end_reason)
 values(invitation.organization_id,actor_id,invitation.member_role,'active',invitation.invited_by,now(),null,null,null)
 on conflict(organization_id,user_id) do update set member_role=excluded.member_role,membership_status='active',invited_by=excluded.invited_by,joined_at=now(),ended_at=null,ended_by=null,end_reason=null,updated_at=now()
 where public.organization_members.membership_status in('ended','suspended') returning id into membership_id;
 if membership_id is null then raise exception using errcode='23505',message='You are already a member of this organization'; end if;
 update public.organization_invitations set invitation_status='accepted',accepted_by=actor_id,accepted_at=now() where id=invitation.id;
 return invitation.organization_id;
end;$function$;

alter publication supabase_realtime add table public.organization_join_request_events;
