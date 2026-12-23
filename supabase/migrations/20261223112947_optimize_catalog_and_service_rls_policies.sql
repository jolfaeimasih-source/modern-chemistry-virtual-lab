-- Index remaining new foreign keys and consolidate catalog RLS policies.
create index if not exists equipment_reservations_reviewed_by_idx on public.equipment_reservations(reviewed_by);
create index if not exists integration_connections_created_by_idx on public.integration_connections(created_by);
create index if not exists lab_service_catalog_created_by_idx on public.lab_service_catalog(created_by);
create index if not exists lab_service_orders_request_idx on public.lab_service_orders(request_id);
create index if not exists organization_equipment_inventory_added_by_idx on public.organization_equipment_inventory(added_by);
create index if not exists organization_material_inventory_added_by_idx on public.organization_material_inventory(added_by);
create index if not exists organization_material_inventory_material_idx on public.organization_material_inventory(material_id);
create index if not exists physical_lab_profiles_verified_by_idx on public.physical_lab_profiles(verified_by);
create index if not exists system_feature_flags_updated_by_idx on public.system_feature_flags(updated_by);

drop policy if exists "Authenticated users can view active equipment" on public.equipment_catalog;
drop policy if exists "Global admins manage equipment catalog" on public.equipment_catalog;
create policy "Users and admins view equipment catalog" on public.equipment_catalog for select to authenticated using(active or (select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins insert equipment catalog" on public.equipment_catalog for insert to authenticated with check((select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins update equipment catalog" on public.equipment_catalog for update to authenticated using((select auth.jwt())->'app_metadata'->>'role'='admin') with check((select auth.jwt())->'app_metadata'->>'role'='admin');

drop policy if exists "Authenticated users can view equipment assets" on public.equipment_assets;
drop policy if exists "Global admins manage equipment assets" on public.equipment_assets;
create policy "Users and admins view equipment assets" on public.equipment_assets for select to authenticated using(exists(select 1 from public.equipment_catalog e where e.id=equipment_assets.equipment_id and (e.active or (select auth.jwt())->'app_metadata'->>'role'='admin')));
create policy "Global admins insert equipment assets" on public.equipment_assets for insert to authenticated with check((select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins update equipment assets" on public.equipment_assets for update to authenticated using((select auth.jwt())->'app_metadata'->>'role'='admin') with check((select auth.jwt())->'app_metadata'->>'role'='admin');

drop policy if exists "Authenticated users can view active materials" on public.materials_catalog;
drop policy if exists "Global admins manage materials catalog" on public.materials_catalog;
create policy "Users and admins view materials catalog" on public.materials_catalog for select to authenticated using(active or (select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins insert materials catalog" on public.materials_catalog for insert to authenticated with check((select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins update materials catalog" on public.materials_catalog for update to authenticated using((select auth.jwt())->'app_metadata'->>'role'='admin') with check((select auth.jwt())->'app_metadata'->>'role'='admin');

drop policy if exists "Verified labs visible to authenticated users" on public.physical_lab_profiles;
drop policy if exists "Lab managers manage their profile" on public.physical_lab_profiles;
create policy "Verified labs and their managers can view profiles" on public.physical_lab_profiles for select to authenticated using(verification_status='verified' or private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Lab managers create their profile" on public.physical_lab_profiles for insert to authenticated with check(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Lab managers update their profile" on public.physical_lab_profiles for update to authenticated using(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(organization_id,array['owner','org_admin','lab_manager']::text[]));

drop policy if exists "Verified lab services visible" on public.lab_service_catalog;
drop policy if exists "Lab managers manage services" on public.lab_service_catalog;
create policy "Verified lab services and managers view catalog" on public.lab_service_catalog for select to authenticated using(
 (active and exists(select 1 from public.physical_lab_profiles p where p.organization_id=lab_organization_id and p.verification_status='verified'))
 or private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[])
);
create policy "Lab managers create services" on public.lab_service_catalog for insert to authenticated with check(private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[]));
create policy "Lab managers update services" on public.lab_service_catalog for update to authenticated using(private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[])) with check(private.has_organization_role(lab_organization_id,array['owner','org_admin','lab_manager']::text[]));

drop policy if exists "Verified lab availability visible" on public.lab_service_availability;
drop policy if exists "Lab managers manage availability" on public.lab_service_availability;
create policy "Users and lab managers view availability" on public.lab_service_availability for select to authenticated using(
 (status='open' and exists(select 1 from public.lab_service_catalog s join public.physical_lab_profiles p on p.organization_id=s.lab_organization_id where s.id=service_id and s.active and p.verification_status='verified'))
 or exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))
);
create policy "Lab managers create availability" on public.lab_service_availability for insert to authenticated with check(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));
create policy "Lab managers update availability" on public.lab_service_availability for update to authenticated using(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))) with check(exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[])));

drop policy if exists "Requesters can cancel pending service requests" on public.lab_service_requests;
drop policy if exists "Lab managers update service requests" on public.lab_service_requests;
create policy "Requesters and lab managers update service requests" on public.lab_service_requests for update to authenticated
using(
 exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))
 or (requester_user_id=(select auth.uid()) and status in('submitted','under_review','quoted'))
)
with check(
 exists(select 1 from public.lab_service_catalog s where s.id=service_id and private.has_organization_role(s.lab_organization_id,array['owner','org_admin','lab_manager']::text[]))
 or (requester_user_id=(select auth.uid()) and status='cancelled')
);

drop policy if exists "Global admins manage products" on public.product_catalog;
drop policy if exists "Active products visible" on public.product_catalog;
create policy "Users and admins view product catalog" on public.product_catalog for select to authenticated using(active or (select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins insert products" on public.product_catalog for insert to authenticated with check((select auth.jwt())->'app_metadata'->>'role'='admin');
create policy "Global admins update products" on public.product_catalog for update to authenticated using((select auth.jwt())->'app_metadata'->>'role'='admin') with check((select auth.jwt())->'app_metadata'->>'role'='admin');

drop policy if exists "Users and org admins view support tickets" on public.support_tickets;
create policy "Users and org admins view support tickets" on public.support_tickets for select to authenticated using(requester_user_id=(select auth.uid()) or (organization_id is not null and private.has_organization_role(organization_id,array['owner','org_admin']::text[])) or ((select auth.jwt())->'app_metadata'->>'role') in('admin','support'));
drop policy if exists "Support staff update tickets" on public.support_tickets;
create policy "Support staff update tickets" on public.support_tickets for update to authenticated using(((select auth.jwt())->'app_metadata'->>'role') in('admin','support')) with check(((select auth.jwt())->'app_metadata'->>'role') in('admin','support'));

drop policy if exists "Global admins manage feature flags" on public.system_feature_flags;
create policy "Global admins manage feature flags" on public.system_feature_flags for all to authenticated using((select auth.jwt())->'app_metadata'->>'role'='admin') with check((select auth.jwt())->'app_metadata'->>'role'='admin');
