begin;

select plan(4);

insert into auth.users (id, aud, role, email, raw_app_meta_data)
values
  ('20000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'titration-student-one@example.test', '{"role":"student"}'::jsonb),
  ('20000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'titration-student-two@example.test', '{"role":"student"}'::jsonb)
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);

select lives_ok(
  $$insert into public.virtual_experiment_runs(user_id, experiment_slug, parameters, observations)
    values ('20000000-0000-4000-8000-000000000001', 'strong-acid-base-titration',
      '{"acidConcentration":0.1,"acidVolumeMl":25,"baseConcentration":0.1,"stepVolumeMl":0.5}'::jsonb,
      '[{"addedBaseVolumeMl":0,"pH":1,"region":"before"}]'::jsonb)$$,
  'authenticated student can save own titration run'
);

select is(
  (select count(*)::integer from public.virtual_experiment_runs),
  1,
  'student can read own titration run'
);

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);

select is(
  (select count(*)::integer from public.virtual_experiment_runs),
  0,
  'another student cannot read the first student run'
);

select throws_ok(
  $$insert into public.virtual_experiment_runs(user_id, experiment_slug, parameters)
    values ('20000000-0000-4000-8000-000000000001', 'strong-acid-base-titration',
      '{"acidConcentration":0.1,"acidVolumeMl":25,"baseConcentration":0.1,"stepVolumeMl":0.5}'::jsonb)$$,
  '42501',
  'new row violates row-level security policy for table "virtual_experiment_runs"',
  'RLS rejects inserting a run for another user'
);

select * from finish();
rollback;
