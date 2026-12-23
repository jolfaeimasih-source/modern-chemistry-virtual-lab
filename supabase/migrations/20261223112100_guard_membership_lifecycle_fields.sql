alter table public.organization_members
  add constraint organization_members_ended_fields_check
  check ((membership_status='ended' and ended_at is not null and ended_by is not null) or membership_status<>'ended');

create or replace function private.guard_membership_lifecycle_fields()
returns trigger language plpgsql set search_path=''
as $function$
begin
  if (old.membership_status is distinct from new.membership_status
      or old.ended_at is distinct from new.ended_at
      or old.ended_by is distinct from new.ended_by
      or old.end_reason is distinct from new.end_reason)
     and current_setting('app.membership_lifecycle_authorized',true) is distinct from 'true' then
    raise exception using errcode='42501',message='Use the approved membership lifecycle action';
  end if;
  return new;
end;$function$;
drop trigger if exists organization_membership_lifecycle_guard on public.organization_members;
create trigger organization_membership_lifecycle_guard before update on public.organization_members for each row execute function private.guard_membership_lifecycle_fields();

-- The two lifecycle RPC implementations set this transaction-local flag before a valid end/rejoin.
-- This prevents direct client UPDATEs from bypassing the audited workflow.
create or replace function private.end_organization_membership(target_membership_id uuid,reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); target public.organization_members%rowtype; actor_role text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into target from public.organization_members where id=target_membership_id for update;
 if target.id is null or target.membership_status not in('active','suspended','invited') then raise exception using errcode='22023',message='Membership is not active or cannot be ended'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=target.organization_id and m.user_id=actor and m.membership_status='active';
 if actor<>target.user_id and actor_role not in('owner','org_admin') then raise exception using errcode='42501',message='Insufficient organization permissions'; end if;
 if target.member_role='owner' and actor_role<>'owner' then raise exception using errcode='42501',message='Only an owner can end an owner membership'; end if;
 if target.member_role='org_admin' and actor_role<>'owner' and actor<>target.user_id then raise exception using errcode='42501',message='Only an owner can end an administrator membership'; end if;
 if target.member_role='owner' and not exists(select 1 from public.organization_members m where m.organization_id=target.organization_id and m.member_role='owner' and m.membership_status='active' and m.user_id<>target.user_id) then raise exception using errcode='23514',message='Transfer ownership before ending the only owner membership'; end if;
 perform set_config('app.membership_lifecycle_authorized','true',true);
 update public.organization_members set membership_status='ended',ended_at=now(),ended_by=actor,end_reason=nullif(left(trim(coalesce(reason,'')),500),''),updated_at=now() where id=target.id;
end;$function$;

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
 where public.organization_members.membership_status='ended'
 returning id into membership_id;
 if membership_id is null then raise exception using errcode='23505',message='You are already a member of this organization'; end if;
 update public.organization_invitations set invitation_status='accepted',accepted_by=actor_id,accepted_at=now() where id=invitation.id;
 return invitation.organization_id;
end;$function$;
