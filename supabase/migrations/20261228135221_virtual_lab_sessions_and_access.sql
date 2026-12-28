create table public.virtual_lab_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null check (role_key in ('sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer')),
  station_key text not null check (station_key in ('bench','shelf','hood','instruments','class')),
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  camera_state jsonb not null default '{}'::jsonb check (jsonb_typeof(camera_state)='object'),
  session_data jsonb not null default '{}'::jsonb check (jsonb_typeof(session_data)='object'),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint virtual_lab_session_end_after_start check (ended_at is null or ended_at >= started_at)
);

create index virtual_lab_sessions_user_started_idx
  on public.virtual_lab_sessions(user_id, started_at desc);

alter table public.virtual_lab_sessions enable row level security;
alter table public.virtual_lab_sessions force row level security;

revoke all on public.virtual_lab_sessions from anon, authenticated;
grant select on public.virtual_lab_sessions to authenticated;
grant insert (user_id, role_key, station_key, status, camera_state, session_data)
  on public.virtual_lab_sessions to authenticated;
grant update (status, camera_state, session_data, ended_at, updated_at)
  on public.virtual_lab_sessions to authenticated;

create policy "Users read their own virtual lab sessions"
  on public.virtual_lab_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Eligible roles create their own virtual lab sessions"
  on public.virtual_lab_sessions for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and role_key = ((select auth.jwt())->'app_metadata'->>'role')
    and role_key in ('sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer')
  );

create policy "Users update their own virtual lab sessions"
  on public.virtual_lab_sessions for update to authenticated
  using (
    (select auth.uid()) = user_id
    and role_key = ((select auth.jwt())->'app_metadata'->>'role')
  )
  with check (
    (select auth.uid()) = user_id
    and role_key = ((select auth.jwt())->'app_metadata'->>'role')
  );

comment on table public.virtual_lab_sessions is
  'Private per-user session state for the interactive 3D virtual laboratory. No physical experiment or real-world action is implied.';