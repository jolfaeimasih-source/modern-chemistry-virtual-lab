-- User-to-organization membership requests and secure in-app communication.
create table if not exists public.organization_join_requests (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 requester_user_id uuid not null references auth.users(id) on delete cascade,
 requested_role text not null check(requested_role in('lab_manager','researcher','teacher','student','staff','viewer')),
 request_message text,
 status text not null default 'pending' check(status in('pending','approved','rejected','cancelled')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists organization_join_requests_one_pending_idx
 on public.organization_join_requests(organization_id,requester_user_id) where status='pending';
create index if not exists organization_join_requests_org_status_idx
 on public.organization_join_requests(organization_id,status,created_at desc);
create index if not exists organization_join_requests_requester_idx
 on public.organization_join_requests(requester_user_id,created_at desc);
alter table public.organization_join_requests enable row level security;
create policy "Users and organization admins can view join requests"
 on public.organization_join_requests for select to authenticated
 using(requester_user_id=(select auth.uid()) or private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
revoke all on public.organization_join_requests from anon,authenticated;
grant select on public.organization_join_requests to authenticated;

create table if not exists public.conversations (
 id uuid primary key default gen_random_uuid(),
 conversation_type text not null check(conversation_type in('direct','organization','project')),
 organization_id uuid references public.organizations(id) on delete cascade,
 project_id uuid,
 title text,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((conversation_type='organization' and organization_id is not null) or (conversation_type in('direct','project') and organization_id is null))
);
create index if not exists conversations_org_created_idx on public.conversations(organization_id,created_at desc);
create index if not exists conversations_created_by_idx on public.conversations(created_by,created_at desc);

create table if not exists public.conversation_members (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 member_role text not null default 'participant' check(member_role in('owner','participant','moderator')),
 membership_status text not null default 'active' check(membership_status in('active','left')),
 added_by uuid references auth.users(id) on delete set null,
 joined_at timestamptz not null default now(),
 left_at timestamptz,
 unique(conversation_id,user_id)
);
create index if not exists conversation_members_user_status_idx on public.conversation_members(user_id,membership_status);
create index if not exists conversation_members_conversation_idx on public.conversation_members(conversation_id,membership_status);

create table if not exists public.messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 12000),
 message_type text not null default 'text' check(message_type in('text','system','file')),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default now(),
 edited_at timestamptz,
 deleted_at timestamptz
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at desc);
create index if not exists messages_sender_created_idx on public.messages(sender_user_id,created_at desc);

create table if not exists public.organization_announcements (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 2 and 180),
 body text not null check(char_length(trim(body)) between 2 and 12000),
 audience_roles text[] not null default '{}',
 status text not null default 'draft' check(status in('draft','published','archived')),
 published_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(audience_roles <@ array['owner','org_admin','lab_manager','researcher','teacher','student','staff','billing_manager','viewer']::text[])
);
create index if not exists organization_announcements_org_status_idx on public.organization_announcements(organization_id,status,published_at desc);
create index if not exists organization_announcements_creator_idx on public.organization_announcements(created_by,created_at desc);

create table if not exists public.notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 organization_id uuid references public.organizations(id) on delete cascade,
 notification_type text not null,
 title text not null,
 body text,
 source_type text,
 source_id uuid,
 resource_path text,
 read_at timestamptz,
 created_at timestamptz not null default now(),
 unique(user_id,source_type,source_id)
);
create index if not exists notifications_user_created_idx on public.notifications(user_id,created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications(user_id,created_at desc) where read_at is null;
create index if not exists notifications_org_idx on public.notifications(organization_id,created_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.organization_announcements enable row level security;
alter table public.notifications enable row level security;

create policy "Conversation participants can view conversations" on public.conversations for select to authenticated
 using(exists(select 1 from public.conversation_members cm where cm.conversation_id=id and cm.user_id=(select auth.uid()) and cm.membership_status='active'));
create policy "Users can create allowed conversations" on public.conversations for insert to authenticated
 with check(created_by=(select auth.uid()) and (organization_id is null or private.is_organization_member(organization_id)));
create policy "Participants can view conversation members" on public.conversation_members for select to authenticated
 using(exists(select 1 from public.conversation_members self_member where self_member.conversation_id=conversation_id and self_member.user_id=(select auth.uid()) and self_member.membership_status='active'));
create policy "Participants can view messages" on public.messages for select to authenticated
 using(exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.user_id=(select auth.uid()) and cm.membership_status='active'));
create policy "Participants can send messages" on public.messages for insert to authenticated
 with check(sender_user_id=(select auth.uid()) and exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.user_id=(select auth.uid()) and cm.membership_status='active'));
create policy "Senders can edit own messages" on public.messages for update to authenticated
 using(sender_user_id=(select auth.uid()) and deleted_at is null)
 with check(sender_user_id=(select auth.uid()));
create policy "Organization members can view announcements" on public.organization_announcements for select to authenticated
 using(status='published' and private.is_organization_member(organization_id) and (cardinality(audience_roles)=0 or exists(select 1 from public.organization_members m where m.organization_id=organization_id and m.user_id=(select auth.uid()) and m.membership_status='active' and m.member_role=any(audience_roles))));
create policy "Organization admins can create announcements" on public.organization_announcements for insert to authenticated
 with check(created_by=(select auth.uid()) and private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Organization admins can update announcements" on public.organization_announcements for update to authenticated
 using(private.has_organization_role(organization_id,array['owner','org_admin']::text[]))
 with check(private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
create policy "Users can view own notifications" on public.notifications for select to authenticated
 using(user_id=(select auth.uid()));
create policy "Users can mark own notifications read" on public.notifications for update to authenticated
 using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid()));

revoke all on public.conversations,public.conversation_members,public.messages,public.organization_announcements,public.notifications from anon,authenticated;
grant select,insert on public.conversations to authenticated;
grant select on public.conversation_members to authenticated;
grant select,insert,update on public.messages to authenticated;
grant select,insert,update on public.organization_announcements to authenticated;
grant select,update on public.notifications to authenticated;

create or replace function private.add_conversation_member(target_conversation_id uuid,target_user_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); convo public.conversations%rowtype;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into convo from public.conversations where id=target_conversation_id;
 if convo.id is null then raise exception using errcode='22023',message='Conversation not found'; end if;
 if actor<>convo.created_by and not exists(select 1 from public.conversation_members cm where cm.conversation_id=convo.id and cm.user_id=actor and cm.membership_status='active') then
  raise exception using errcode='42501',message='Only a conversation participant can add members';
 end if;
 if convo.organization_id is not null and not private.is_organization_member(convo.organization_id,target_user_id) then
  raise exception using errcode='42501',message='Target user must be an active organization member';
 end if;
 insert into public.conversation_members(conversation_id,user_id,member_role,added_by)
 values(convo.id,target_user_id,'participant',actor)
 on conflict(conversation_id,user_id) do update set membership_status='active',left_at=null,added_by=actor,joined_at=now();
end;$function$;
create or replace function public.add_conversation_member(target_conversation_id uuid,target_user_id uuid)
returns void language sql security invoker set search_path='' as $function$
 select private.add_conversation_member(target_conversation_id,target_user_id);
$function$;
revoke all on function private.add_conversation_member(uuid,uuid) from public,anon;
grant execute on function private.add_conversation_member(uuid,uuid) to authenticated;
revoke all on function public.add_conversation_member(uuid,uuid) from public,anon;
grant execute on function public.add_conversation_member(uuid,uuid) to authenticated;

create or replace function private.create_conversation_owner_membership()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 insert into public.conversation_members(conversation_id,user_id,member_role,added_by)
 values(new.id,new.created_by,'owner',new.created_by)
 on conflict(conversation_id,user_id) do nothing;
 return new;
end;$function$;
drop trigger if exists conversation_owner_membership on public.conversations;
create trigger conversation_owner_membership after insert on public.conversations
for each row execute function private.create_conversation_owner_membership();

create or replace function private.notify_conversation_message()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 insert into public.notifications(user_id,notification_type,title,body,source_type,source_id,resource_path)
 select cm.user_id,'message','پیام جدید',left(new.body,180),'message',new.id,'/messages/'||new.conversation_id::text
 from public.conversation_members cm
 where cm.conversation_id=new.conversation_id and cm.membership_status='active' and cm.user_id<>new.sender_user_id
 on conflict(user_id,source_type,source_id) do nothing;
 return new;
end;$function$;
drop trigger if exists message_notification_fanout on public.messages;
create trigger message_notification_fanout after insert on public.messages
for each row execute function private.notify_conversation_message();

create or replace function private.notify_organization_announcement()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 if new.status='published' and (tg_op='INSERT' or old.status is distinct from 'published') then
  insert into public.notifications(user_id,organization_id,notification_type,title,body,source_type,source_id,resource_path)
  select m.user_id,new.organization_id,'announcement',new.title,left(new.body,240),'announcement',new.id,'/organizations/'||new.organization_id::text
  from public.organization_members m
  where m.organization_id=new.organization_id and m.membership_status='active'
    and (cardinality(new.audience_roles)=0 or m.member_role=any(new.audience_roles))
  on conflict(user_id,source_type,source_id) do nothing;
 end if;
 return new;
end;$function$;
drop trigger if exists announcement_notification_fanout on public.organization_announcements;
create trigger announcement_notification_fanout after insert or update of status on public.organization_announcements
for each row execute function private.notify_organization_announcement();

create or replace function private.submit_organization_join_request(target_organization_id uuid,target_role text,request_message text default null)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); request_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if target_role not in('lab_manager','researcher','teacher','student','staff','viewer') then raise exception using errcode='22023',message='Requested role is invalid'; end if;
 if not exists(select 1 from public.organizations o where o.id=target_organization_id and o.status='active') then raise exception using errcode='22023',message='Organization is not accepting join requests'; end if;
 if exists(select 1 from public.organization_members m where m.organization_id=target_organization_id and m.user_id=actor and m.membership_status='active') then raise exception using errcode='23505',message='You are already an active member'; end if;
 insert into public.organization_join_requests(organization_id,requester_user_id,requested_role,request_message)
 values(target_organization_id,actor,target_role,nullif(left(trim(coalesce(request_message,'')),3000),''))
 returning id into request_id;
 return request_id;
end;$function$;
create or replace function public.submit_organization_join_request(target_organization_id uuid,target_role text,request_message text default null)
returns uuid language sql security invoker set search_path='' as $function$
 select private.submit_organization_join_request(target_organization_id,target_role,request_message);
$function$;
revoke all on function private.submit_organization_join_request(uuid,text,text) from public,anon;
grant execute on function private.submit_organization_join_request(uuid,text,text) to authenticated;
revoke all on function public.submit_organization_join_request(uuid,text,text) from public,anon;
grant execute on function public.submit_organization_join_request(uuid,text,text) to authenticated;

create or replace function private.review_organization_join_request(target_request_id uuid,decision text,review_note text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); req public.organization_join_requests%rowtype; actor_role text; member_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into req from public.organization_join_requests where id=target_request_id for update;
 if req.id is null or req.status<>'pending' then raise exception using errcode='22023',message='Pending join request not found'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=req.organization_id and m.user_id=actor and m.membership_status='active';
 if actor_role not in('owner','org_admin') then raise exception using errcode='42501',message='Only organization administrators can review requests'; end if;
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
create or replace function public.review_organization_join_request(target_request_id uuid,decision text,review_note text default null)
returns void language sql security invoker set search_path='' as $function$
 select private.review_organization_join_request(target_request_id,decision,review_note);
$function$;
revoke all on function private.review_organization_join_request(uuid,text,text) from public,anon;
grant execute on function private.review_organization_join_request(uuid,text,text) to authenticated;
revoke all on function public.review_organization_join_request(uuid,text,text) from public,anon;
grant execute on function public.review_organization_join_request(uuid,text,text) to authenticated;
