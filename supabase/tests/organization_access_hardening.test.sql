begin;

select plan(22);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
 ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner@example.test', '', now(), '{"role":"student"}', '{}'),
 ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{"role":"admin"}', '{}'),
 ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'orgadmin@example.test', '', now(), '{"role":"student"}', '{}'),
 ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'student@example.test', '', now(), '{"role":"student"}', '{}'),
 ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'invitee@example.test', '', now(), '{"role":"student"}', '{}')
on conflict (id) do nothing;

insert into public.organizations (id, display_name, organization_type, status, created_by)
values
 ('20000000-0000-4000-8000-000000000001', 'Active Test Organization', 'school', 'active', '10000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002', 'Suspended Test Organization', 'school', 'suspended', '10000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000003', 'Pending Test Organization', 'school', 'pending', '10000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.organization_members (organization_id, user_id, member_role, membership_status)
values
 ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'org_admin', 'active'),
 ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'student', 'active'),
 ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'student', 'active')
on conflict (organization_id, user_id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","email":"owner@example.test","app_metadata":{"role":"student"}}', true);

select is((select count(*)::int from public.organizations), 3, 'member can still see own organization status after suspension');
select is((select count(*)::int from public.organization_members where organization_id = '20000000-0000-4000-8000-000000000001'), 3, 'active organization member can read membership roster');
select is((select count(*)::int from public.organization_members where organization_id = '20000000-0000-4000-8000-000000000002'), 1, 'suspended organization member can read only own membership row');
select throws_ok($$ select * from public.create_organization_invitation('20000000-0000-4000-8000-000000000002', 'new@example.test', 'student') $$, 'P0001', 'Organization is not active', 'suspended organization cannot issue invitations');
select throws_ok($$ insert into public.organization_members (organization_id, user_id, member_role) values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 'student') $$, '42501', 'permission denied for table organization_members', 'direct member insertion is denied');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","email":"orgadmin@example.test","app_metadata":{"role":"student"}}', true);
select throws_ok($$ update public.organization_members set member_role = 'owner' where organization_id = '20000000-0000-4000-8000-000000000001' and user_id = '10000000-0000-4000-8000-000000000004' $$, '42501', 'new row violates row-level security policy for table "organization_members"', 'organization admin cannot promote a member to owner');
select throws_ok($$ select * from public.create_organization_invitation('20000000-0000-4000-8000-000000000001', 'new-admin@example.test', 'org_admin') $$, 'P0001', 'Organization administrators cannot assign this role', 'organization admin cannot grant org_admin role');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","email":"owner@example.test","app_metadata":{"role":"student"}}', true);
select lives_ok($$ select * from public.create_organization_invitation('20000000-0000-4000-8000-000000000001', 'invitee@example.test', 'student') $$, 'owner can invite a member through the approved RPC');

reset role;
insert into public.organization_invitations (id, organization_id, invited_email, member_role, invitation_token, invited_by, expires_at)
values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'invitee@example.test', 'student', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', now() - interval '1 minute');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated","email":"invitee@example.test","app_metadata":{"role":"student"}}', true);
select is(public.accept_organization_invitation('40000000-0000-4000-8000-000000000001'), null::uuid, 'expired invitation returns a committed null result');
reset role;
select is((select invitation_status from public.organization_invitations where id = '30000000-0000-4000-8000-000000000001'), 'expired', 'expired invitation status is persisted');


set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","email":"admin@example.test","app_metadata":{"role":"admin"}}', true);
select throws_ok($$ insert into public.organization_review_events (organization_id, actor_user_id, action, previous_status, new_status) values ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'approved', 'pending', 'active') $$, '42501', 'permission denied for table organization_review_events', 'global admin cannot insert audit rows directly');
select throws_ok($$ update public.organizations set status = 'active' where id = '20000000-0000-4000-8000-000000000003' $$, '42501', 'permission denied for table organizations', 'global admin cannot bypass the review RPC with a direct status update');
select is((select organization_status from public.review_organization('20000000-0000-4000-8000-000000000003', 'active', 'approved in test')), 'active', 'admin review RPC performs a valid transition');
select is((select count(*)::int from public.organization_review_events where organization_id = '20000000-0000-4000-8000-000000000003'), 1, 'validated RPC writes exactly one audit event');

select lives_ok($$ select public.enqueue_ai_task('market_analysis', 'CI queued task') $$, 'global admin can enqueue a task');
select is((select count(*)::int from public.ai_tasks where title = 'CI queued task' and requested_by = '10000000-0000-4000-8000-000000000002'), 1, 'enqueued task is attributed to the requesting admin');

select is(jsonb_typeof(public.claim_ai_task((select id from public.ai_tasks where title = 'CI queued task'))), 'object', 'admin can atomically claim an AI task');
select is((select status from public.ai_tasks where title = 'CI queued task'), 'running', 'claimed task moves to running');
select lives_ok('select public.finish_ai_task(
  (select id from public.ai_tasks where title = ''CI queued task''),
  (select id from public.ai_agent_runs where task_id = (select id from public.ai_tasks where title = ''CI queued task'') and status = ''running'' order by created_at desc limit 1),
  true, ''{"text":"local result"}''::jsonb, null, null
)', 'admin can finish a running AI task');
select is((select result_payload ->> 'text' from public.ai_tasks where title = 'CI queued task'), 'local result', 'task result is stored for the dashboard');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated","email":"student@example.test","app_metadata":{"role":"student"}}', true);
select throws_ok('select public.enqueue_ai_task(''market_analysis'', ''Unauthorized task'')', '42501', 'Global administrator access required', 'non-admin cannot enqueue AI tasks');
select throws_ok('select public.claim_ai_task(''50000000-0000-4000-8000-000000000001''::uuid)', '42501', 'Global administrator access required', 'non-admin cannot claim AI tasks');

select * from finish();
rollback;
