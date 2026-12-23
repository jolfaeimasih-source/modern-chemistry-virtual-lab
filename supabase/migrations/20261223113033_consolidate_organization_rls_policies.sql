drop policy if exists "Global admins can view all organization memberships" on public.organization_members;
drop policy if exists "Members can view their organization membership" on public.organization_members;
create policy "Admins and organization members can view memberships" on public.organization_members for select to authenticated
using(((select auth.jwt())->'app_metadata'->>'role')='admin' or private.is_organization_member(organization_id));

drop policy if exists "Global admins can view all organizations" on public.organizations;
drop policy if exists "Organization members can view their organizations" on public.organizations;
create policy "Admins and organization members can view organizations" on public.organizations for select to authenticated
using(((select auth.jwt())->'app_metadata'->>'role')='admin' or private.is_organization_member(id));

drop policy if exists "Global admins can review organizations" on public.organizations;
drop policy if exists "Organization admins can update organization details" on public.organizations;
create policy "Global and organization admins update organizations" on public.organizations for update to authenticated
using(((select auth.jwt())->'app_metadata'->>'role')='admin' or private.has_organization_role(id,array['owner','org_admin']::text[]))
with check(((select auth.jwt())->'app_metadata'->>'role')='admin' or private.has_organization_role(id,array['owner','org_admin']::text[]));
