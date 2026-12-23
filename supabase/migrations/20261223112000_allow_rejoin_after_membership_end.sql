create or replace function private.accept_organization_invitation(target_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  actor_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  invitation public.organization_invitations%rowtype;
  membership_id uuid;
begin
  if actor_id is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;

  select * into invitation
  from public.organization_invitations i
  where i.invitation_token=target_token
    and i.invitation_status='pending'
  for update;

  if invitation.id is null then
    raise exception using errcode='22023', message='Invitation is invalid or has already been used';
  end if;

  if invitation.expires_at <= now() then
    update public.organization_invitations
    set invitation_status='expired'
    where id=invitation.id;
    raise exception using errcode='22023', message='Invitation has expired';
  end if;

  if actor_email='' or actor_email<>invitation.invited_email then
    raise exception using errcode='42501', message='Sign in with the email address that received this invitation';
  end if;

  insert into public.organization_members(
    organization_id,user_id,member_role,membership_status,invited_by,joined_at,
    ended_at,ended_by,end_reason
  ) values (
    invitation.organization_id,actor_id,invitation.member_role,'active',
    invitation.invited_by,now(),null,null,null
  )
  on conflict (organization_id,user_id) do update
    set member_role=excluded.member_role,
        membership_status='active',
        invited_by=excluded.invited_by,
        joined_at=now(),
        ended_at=null,
        ended_by=null,
        end_reason=null,
        updated_at=now()
    where public.organization_members.membership_status='ended'
  returning id into membership_id;

  if membership_id is null then
    raise exception using errcode='23505', message='You are already a member of this organization';
  end if;

  update public.organization_invitations
  set invitation_status='accepted',accepted_by=actor_id,accepted_at=now()
  where id=invitation.id;

  return invitation.organization_id;
end;
$function$;
