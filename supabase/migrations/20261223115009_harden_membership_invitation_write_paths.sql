create or replace function private.create_organization_invitation(target_organization_id uuid,target_email text,target_role text)
returns table(invitation_id uuid,invitation_token uuid,expires_at timestamptz)
language plpgsql security definer set search_path=''
as $function$
declare
 actor_id uuid:=auth.uid();
 actor_role text;
 organization_status text;
 normalized_email text:=lower(trim(target_email));
 created_invitation public.organization_invitations%rowtype;
begin
 if actor_id is null then raise exception 'Authentication required'; end if;
 select o.status into organization_status from public.organizations o where o.id=target_organization_id;
 if organization_status is distinct from 'active' then raise exception 'Organization is not active'; end if;
 select m.member_role into actor_role from public.organization_members m
 where m.organization_id=target_organization_id and m.user_id=actor_id and m.membership_status='active';
 if actor_role is null or actor_role not in('owner','org_admin') then raise exception 'You do not have permission to invite members'; end if;
 if normalized_email is null or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'A valid email address is required'; end if;
 if target_role is null or target_role not in('org_admin','lab_manager','researcher','teacher','student','staff','billing_manager','viewer') then raise exception 'Invalid organization role'; end if;
 if actor_role='org_admin' and target_role in('org_admin','billing_manager') then raise exception 'Organization administrators cannot assign this role'; end if;
 if exists(select 1 from public.organization_members m join auth.users u on u.id=m.user_id where m.organization_id=target_organization_id and lower(u.email)=normalized_email and m.membership_status='active') then raise exception 'This user is already an active member'; end if;
 update public.organization_invitations set invitation_status='revoked' where organization_id=target_organization_id and invited_email=normalized_email and invitation_status='pending';
 insert into public.organization_invitations(organization_id,invited_email,member_role,invited_by)
 values(target_organization_id,normalized_email,target_role,actor_id) returning * into created_invitation;
 return query select created_invitation.id,created_invitation.invitation_token,created_invitation.expires_at;
end;$function$;

create or replace function private.accept_organization_invitation(target_token uuid)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor_id uuid:=auth.uid(); actor_email text:=lower(coalesce(auth.jwt()->>'email','')); invitation public.organization_invitations%rowtype; membership_id uuid;
begin
 if actor_id is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into invitation from public.organization_invitations i where i.invitation_token=target_token and i.invitation_status='pending' for update;
 if invitation.id is null then raise exception using errcode='22023',message='Invitation is invalid or has already been used'; end if;
 if invitation.expires_at<=now() then update public.organization_invitations set invitation_status='expired' where id=invitation.id; return null; end if;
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

drop policy if exists "Organization admins can add members" on public.organization_members;
revoke insert on public.organization_members from anon,authenticated;
