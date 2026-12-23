begin;
select plan(40);

select is((select count(*)::int from pg_tables where schemaname='public'),63,'all 63 platform tables are present');
select ok(not exists(
 select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r'
 and c.relname=any(array[
 'organization_member_events','organization_join_requests','organization_join_request_events','conversations','conversation_members','messages','organization_announcements','notifications',
 'research_projects','project_members','experiment_protocols','experiment_runs','experiment_observations','experiment_results','safety_assessments','research_articles','article_versions','article_collaborators','review_requests','review_comments','research_citations',
 'equipment_catalog','equipment_assets','materials_catalog','organization_equipment_inventory','organization_material_inventory','equipment_reservations','project_assets',
 'physical_lab_profiles','lab_service_catalog','lab_service_availability','lab_service_requests','lab_service_quotes','lab_service_orders','lab_result_deliveries',
 'product_catalog','carts','cart_items','product_orders','order_items','product_order_events','payment_transactions',
 'integration_connections','integration_webhooks','integration_events','organization_api_clients','notification_delivery_attempts','audit_events','support_tickets','system_feature_flags'
 ]) and not c.relrowsecurity
),'all newly introduced platform tables have RLS enabled');
select ok(exists(select 1 from pg_constraint where conrelid='public.organization_members'::regclass and pg_get_constraintdef(oid) like '%ended%'),'membership lifecycle supports ended status');
select ok(exists(select 1 from storage.buckets where id='research-assets' and public=false),'research asset bucket is private');

select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='end_organization_membership'),'membership end RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_organization_join_request'),'join request RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='review_organization_join_request'),'join request review RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='add_conversation_member'),'conversation membership RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='can_access_research_project'),'project access helper exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='add_project_member'),'project member RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='review_safety_assessment'),'safety review RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_article_for_review'),'article submission RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='review_article_request'),'article review RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='publish_research_article'),'article publish RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='accept_lab_service_quote'),'lab service quote acceptance RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='checkout_product_cart'),'product checkout RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='verify_physical_lab'),'physical lab verification RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='resubmit_organization_join_request'),'join request resubmission RPC exists');
select ok(exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='suspend_organization_membership'),'membership suspension RPC exists');

select ok(exists(select 1 from pg_trigger where tgname='audit_research_projects' and not tgisinternal),'research project audit trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='physical_experiment_safety_gate' and not tgisinternal),'physical experiment safety gate exists');
select ok(exists(select 1 from pg_trigger where tgname='experiment_result_provenance_guard' and not tgisinternal),'experiment provenance trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='message_notification_fanout' and not tgisinternal),'message notification trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='announcement_notification_fanout' and not tgisinternal),'announcement notification trigger exists');
select ok(exists(select 1 from pg_trigger where tgname='organization_join_request_event_capture' and not tgisinternal),'join request history trigger exists');

select ok(not has_table_privilege('authenticated','public.audit_events','INSERT'),'clients cannot write audit events directly');
select ok(not has_column_privilege('authenticated','public.organization_api_clients','key_hash','SELECT'),'API client key hashes are not readable by clients');
select ok(not has_column_privilege('authenticated','public.integration_webhooks','secret_hash','SELECT'),'webhook secret hashes are not readable by clients');
select ok(not has_column_privilege('authenticated','public.integration_connections','secret_reference','SELECT'),'secret references are not readable by clients');
select ok(not has_column_privilege('authenticated','public.physical_lab_profiles','verification_status','UPDATE'),'lab operators cannot self-verify their lab');
select ok(not has_table_privilege('authenticated','public.product_orders','INSERT'),'product orders must use the secure checkout RPC');
select ok(not has_column_privilege('authenticated','public.notifications','title','UPDATE'),'users can only mark notifications as read');
select ok(not has_column_privilege('authenticated','public.lab_service_orders','total_amount','UPDATE'),'lab operators cannot edit order totals');

select ok(not (select prosecdef from pg_proc where oid='public.end_organization_membership(uuid,text)'::regprocedure),'public membership wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid='public.checkout_product_cart(uuid,jsonb)'::regprocedure),'public checkout wrapper is SECURITY INVOKER');
select ok(not exists(select 1 from pg_policies where schemaname='public' and tablename='organization_members' and cmd='DELETE'),'membership rows cannot be hard-deleted by ordinary policies');
select ok((select relrowsecurity from pg_class where oid='public.organization_member_events'::regclass),'membership event log has RLS');
select ok((select relrowsecurity from pg_class where oid='public.messages'::regclass),'messages table has RLS');
select ok((select relrowsecurity from pg_class where oid='public.product_orders'::regclass),'product orders table has RLS');

select is((select count(*)::int from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'),16,'Realtime publication includes the collaboration and workflow tables');

select * from finish();
rollback;
