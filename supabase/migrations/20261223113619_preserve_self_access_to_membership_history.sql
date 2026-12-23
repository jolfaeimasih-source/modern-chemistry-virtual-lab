drop policy if exists "Admins and organization members can view memberships" on public.organization_members;
create policy "Admins and organization members can view memberships" on public.organization_members for select to authenticated
using(user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin' or private.is_organization_member(organization_id));
