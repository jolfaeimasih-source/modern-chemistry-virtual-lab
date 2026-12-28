-- Consolidate overlapping permissive SELECT policies without changing access semantics.
-- Admin write permissions remain explicit and scoped to the same global-admin claim.

drop policy if exists "Authenticated users view published scientific profiles" on public.scientific_product_profiles;
drop policy if exists "Global admins manage scientific profiles" on public.scientific_product_profiles;
create policy "Users and admins view scientific profiles" on public.scientific_product_profiles
 for select to authenticated using (
   verification_status = 'published'
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "Global admins insert scientific profiles" on public.scientific_product_profiles
 for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins update scientific profiles" on public.scientific_product_profiles
 for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins delete scientific profiles" on public.scientific_product_profiles
 for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Authenticated users view accepted evidence for published profiles" on public.scientific_knowledge_evidence;
drop policy if exists "Global admins manage knowledge evidence" on public.scientific_knowledge_evidence;
create policy "Users and admins view knowledge evidence" on public.scientific_knowledge_evidence
 for select to authenticated using (
   (review_status = 'accepted' and exists (
     select 1 from public.scientific_product_profiles p
     where p.id = profile_id and p.verification_status = 'published'
   ))
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "Global admins insert knowledge evidence" on public.scientific_knowledge_evidence
 for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins update knowledge evidence" on public.scientific_knowledge_evidence
 for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins delete knowledge evidence" on public.scientific_knowledge_evidence
 for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Authenticated users view published use cases" on public.scientific_use_cases;
drop policy if exists "Global admins manage use cases" on public.scientific_use_cases;
create policy "Users and admins view scientific use cases" on public.scientific_use_cases
 for select to authenticated using (
   publication_status = 'published'
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "Global admins insert scientific use cases" on public.scientific_use_cases
 for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins update scientific use cases" on public.scientific_use_cases
 for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins delete scientific use cases" on public.scientific_use_cases
 for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users view requirements of published use cases" on public.use_case_product_requirements;
drop policy if exists "Global admins manage use case requirements" on public.use_case_product_requirements;
create policy "Users and admins view use case requirements" on public.use_case_product_requirements
 for select to authenticated using (
   exists (
     select 1 from public.scientific_use_cases u
     where u.id = use_case_id and u.publication_status = 'published'
   )
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "Global admins insert use case requirements" on public.use_case_product_requirements
 for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins update use case requirements" on public.use_case_product_requirements
 for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins delete use case requirements" on public.use_case_product_requirements
 for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users view experiment links of published use cases" on public.use_case_experiment_links;
drop policy if exists "Global admins manage use case experiment links" on public.use_case_experiment_links;
create policy "Users and admins view use case experiment links" on public.use_case_experiment_links
 for select to authenticated using (
   exists (
     select 1 from public.scientific_use_cases u
     where u.id = use_case_id and u.publication_status = 'published'
   )
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "Global admins insert use case experiment links" on public.use_case_experiment_links
 for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins update use case experiment links" on public.use_case_experiment_links
 for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
 with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins delete use case experiment links" on public.use_case_experiment_links
 for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users view their own knowledge events" on public.product_knowledge_events;
drop policy if exists "Global admins view knowledge events" on public.product_knowledge_events;
create policy "Users and admins view knowledge events" on public.product_knowledge_events
 for select to authenticated using (
   user_id = (select auth.uid())
   or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
);
