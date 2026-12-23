-- Tighten correlation predicates and null-safe authorization in organization collaboration.
drop policy if exists "Conversation participants can view conversations" on public.conversations;
create policy "Conversation participants can view conversations" on public.conversations for select to authenticated
using(exists(
 select 1 from public.conversation_members cm
 where cm.conversation_id=conversations.id
   and cm.user_id=(select auth.uid())
   and cm.membership_status='active'
));

drop policy if exists "Participants can view conversation members" on public.conversation_members;
create policy "Participants can view conversation members" on public.conversation_members for select to authenticated
using(exists(
 select 1 from public.conversation_members self_member
 where self_member.conversation_id=conversation_members.conversation_id
   and self_member.user_id=(select auth.uid())
   and self_member.membership_status='active'
));

drop policy if exists "Participants can view messages" on public.messages;
create policy "Participants can view messages" on public.messages for select to authenticated
using(exists(
 select 1 from public.conversation_members cm
 where cm.conversation_id=messages.conversation_id
   and cm.user_id=(select auth.uid())
   and cm.membership_status='active'
));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages" on public.messages for insert to authenticated
with check(sender_user_id=(select auth.uid()) and exists(
 select 1 from public.conversation_members cm
 where cm.conversation_id=messages.conversation_id
   and cm.user_id=(select auth.uid())
   and cm.membership_status='active'
));

drop policy if exists "Senders can edit own messages" on public.messages;
create policy "Senders can edit own messages" on public.messages for update to authenticated
using(sender_user_id=(select auth.uid()) and deleted_at is null and exists(
 select 1 from public.conversation_members cm
 where cm.conversation_id=messages.conversation_id and cm.user_id=(select auth.uid()) and cm.membership_status='active'
))
with check(sender_user_id=(select auth.uid()) and exists(
 select 1 from public.conversation_members cm
 where cm.conversation_id=messages.conversation_id and cm.user_id=(select auth.uid()) and cm.membership_status='active'
));

drop policy if exists "Organization members can view announcements" on public.organization_announcements;
create policy "Organization members can view announcements" on public.organization_announcements for select to authenticated
using(status='published' and private.is_organization_member(organization_id) and (
 cardinality(audience_roles)=0 or exists(
  select 1 from public.organization_members m
  where m.organization_id=organization_announcements.organization_id
    and m.user_id=(select auth.uid())
    and m.membership_status='active'
    and m.member_role=any(organization_announcements.audience_roles)
 )
));

drop policy if exists "Organization admins can update announcements" on public.organization_announcements;
create policy "Organization admins can update announcements" on public.organization_announcements for update to authenticated
using(private.has_organization_role(organization_id,array['owner','org_admin']::text[]))
with check(
 private.has_organization_role(organization_id,array['owner','org_admin']::text[])
 and created_by=(select auth.uid())
);

revoke update on public.notifications from authenticated;
grant update(read_at) on public.notifications to authenticated;

create or replace function private.end_organization_membership(target_membership_id uuid,reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); target public.organization_members%rowtype; actor_role text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into target from public.organization_members where id=target_membership_id for update;
 if target.id is null or target.membership_status not in('active','suspended','invited') then raise exception using errcode='22023',message='Membership is not active or cannot be ended'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=target.organization_id and m.user_id=actor and m.membership_status='active';
 if actor<>target.user_id and coalesce(actor_role,'') not in('owner','org_admin') then raise exception using errcode='42501',message='Insufficient organization permissions'; end if;
 if target.member_role='owner' and coalesce(actor_role,'')<>'owner' then raise exception using errcode='42501',message='Only an owner can end an owner membership'; end if;
 if target.member_role='org_admin' and coalesce(actor_role,'')<>'owner' and actor<>target.user_id then raise exception using errcode='42501',message='Only an owner can end an administrator membership'; end if;
 if target.member_role='owner' and not exists(select 1 from public.organization_members m where m.organization_id=target.organization_id and m.member_role='owner' and m.membership_status='active' and m.user_id<>target.user_id) then raise exception using errcode='23514',message='Transfer ownership before ending the only owner membership'; end if;
 perform set_config('app.membership_lifecycle_authorized','true',true);
 update public.organization_members set membership_status='ended',ended_at=now(),ended_by=actor,end_reason=nullif(left(trim(coalesce(reason,'')),500),''),updated_at=now() where id=target.id;
end;$function$;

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
 if decision not in('approved','rejected') then raise exception using errcode='22023',message='Decision must be approved or rejected'; end if;
 if decision='approved' then
  perform set_config('app.membership_lifecycle_authorized','true',true);
  insert into public.organization_members(organization_id,user_id,member_role,membership_status,joined_at,ended_at,ended_by,end_reason)
  values(req.organization_id,req.requester_user_id,req.requested_role,'active',now(),null,null,null)
  on conflict(organization_id,user_id) do update set member_role=excluded.member_role,membership_status='active',joined_at=now(),ended_at=null,ended_by=null,end_reason=null,updated_at=now()
  where public.organization_members.membership_status='ended'
  returning id into member_id;
  if member_id is null then raise exception using errcode='23505',message='User already has a current membership'; end if;
 end if;
 update public.organization_join_requests set status=decision,reviewed_by=actor,reviewed_at=now(),review_note=nullif(left(trim(coalesce(review_note,'')),2000),''),updated_at=now() where id=req.id;
end;$function$;
