create or replace function private.is_conversation_member(target_conversation_id uuid,target_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=''
as $function$
 select exists(
  select 1 from public.conversation_members cm
  where cm.conversation_id=target_conversation_id
    and cm.user_id=target_user_id
    and cm.membership_status='active'
 );
$function$;
revoke all on function private.is_conversation_member(uuid,uuid) from public,anon;
grant execute on function private.is_conversation_member(uuid,uuid) to authenticated;

drop policy if exists "Conversation participants can view conversations" on public.conversations;
create policy "Conversation participants can view conversations" on public.conversations for select to authenticated
using(private.is_conversation_member(conversations.id,(select auth.uid())));

drop policy if exists "Participants can view conversation members" on public.conversation_members;
create policy "Participants can view conversation members" on public.conversation_members for select to authenticated
using(private.is_conversation_member(conversation_members.conversation_id,(select auth.uid())));

drop policy if exists "Participants can view messages" on public.messages;
create policy "Participants can view messages" on public.messages for select to authenticated
using(private.is_conversation_member(messages.conversation_id,(select auth.uid())));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages" on public.messages for insert to authenticated
with check(sender_user_id=(select auth.uid()) and private.is_conversation_member(messages.conversation_id,(select auth.uid())));

drop policy if exists "Senders can edit own messages" on public.messages;
create policy "Senders can edit own messages" on public.messages for update to authenticated
using(sender_user_id=(select auth.uid()) and deleted_at is null and private.is_conversation_member(messages.conversation_id,(select auth.uid())))
with check(sender_user_id=(select auth.uid()) and private.is_conversation_member(messages.conversation_id,(select auth.uid())));

revoke update on public.messages from authenticated;
grant update(body,edited_at,deleted_at) on public.messages to authenticated;

revoke update on public.organization_announcements from authenticated;
grant update(title,body,audience_roles,status,published_at,updated_at) on public.organization_announcements to authenticated;

drop policy if exists "Organization admins can update announcements" on public.organization_announcements;
create policy "Organization admins can update announcements" on public.organization_announcements for update to authenticated
using(private.has_organization_role(organization_id,array['owner','org_admin']::text[]))
with check(private.has_organization_role(organization_id,array['owner','org_admin']::text[]));
