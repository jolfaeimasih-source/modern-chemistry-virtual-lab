create table public.virtual_experiment_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  experiment_slug text not null check (experiment_slug = 'strong-acid-base-titration'),
  status text not null default 'in_progress' check (status in ('in_progress', 'paused', 'completed')),
  parameters jsonb not null check (jsonb_typeof(parameters) = 'object'),
  observations jsonb not null default '[]'::jsonb check (jsonb_typeof(observations) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint virtual_experiment_runs_completion_consistent
    check ((status = 'completed') = (completed_at is not null))
);

create index virtual_experiment_runs_user_created_idx
  on public.virtual_experiment_runs (user_id, created_at desc);

alter table public.virtual_experiment_runs enable row level security;

create policy "Users read their own virtual experiment runs"
  on public.virtual_experiment_runs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create their own virtual experiment runs"
  on public.virtual_experiment_runs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own virtual experiment runs"
  on public.virtual_experiment_runs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.virtual_experiment_runs to authenticated;
