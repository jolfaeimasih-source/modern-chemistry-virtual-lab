-- Keep privileged invitation logic outside the exposed public API schema.
-- Public RPCs remain SECURITY INVOKER wrappers; private implementations are SECURITY DEFINER.

alter function public.create_organization_invitation(uuid, text, text) set schema private;
alter function public.accept_organization_invitation(uuid) set schema private;
alter function public.revoke_organization_invitation(uuid) set schema private;

revoke all on function private.create_organization_invitation(uuid, text, text) from public, anon;
revoke all on function private.accept_organization_invitation(uuid) from public, anon;
revoke all on function private.revoke_organization_invitation(uuid) from public, anon;
grant execute on function private.create_organization_invitation(uuid, text, text) to authenticated;
grant execute on function private.accept_organization_invitation(uuid) to authenticated;
grant execute on function private.revoke_organization_invitation(uuid) to authenticated;

create function public.create_organization_invitation(
  target_organization_id uuid,
  target_email text,
  target_role text
)
returns table(invitation_id uuid, invitation_token uuid, expires_at timestamptz)
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.create_organization_invitation(
    target_organization_id,
    target_email,
    target_role
  );
$$;

create function public.accept_organization_invitation(target_token uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.accept_organization_invitation(target_token);
$$;

create function public.revoke_organization_invitation(target_invitation_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.revoke_organization_invitation(target_invitation_id);
$$;

revoke all on function public.create_organization_invitation(uuid, text, text) from public, anon;
revoke all on function public.accept_organization_invitation(uuid) from public, anon;
revoke all on function public.revoke_organization_invitation(uuid) from public, anon;
grant execute on function public.create_organization_invitation(uuid, text, text) to authenticated;
grant execute on function public.accept_organization_invitation(uuid) to authenticated;
grant execute on function public.revoke_organization_invitation(uuid) to authenticated;
