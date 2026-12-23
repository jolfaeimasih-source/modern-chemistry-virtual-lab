drop policy if exists "Admins and organization members can view memberships" on public.organization_members;
create policy "Admins and organization members can view memberships" on public.organization_members for select to authenticated
using(
 user_id=(select auth.uid())
 or ((select auth.jwt())->'app_metadata'->>'role')='admin'
 or (
  private.is_organization_member(organization_id)
  and exists(select 1 from public.organizations o where o.id=organization_members.organization_id and o.status='active')
 )
);
