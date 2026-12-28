alter table public.research_projects
  add column if not exists project_type text not null default 'experiment'
  check (project_type in ('experiment','product_development','analysis','educational'));

create table public.experiment_directory_entries (
  id uuid primary key default gen_random_uuid(),
  source_type text not null check (source_type in ('project_run','virtual_run')),
  source_run_id uuid not null,
  title text not null check (char_length(trim(title)) between 2 and 180),
  category text not null default 'experiment',
  execution_mode text not null check (execution_mode in ('simulated','physical','imported')),
  completed_at timestamptz not null,
  listed_at timestamptz not null default now(),
  unique (source_type, source_run_id)
);
create index experiment_directory_completed_idx on public.experiment_directory_entries(completed_at desc);
alter table public.experiment_directory_entries enable row level security;
revoke all on public.experiment_directory_entries from anon, authenticated;
grant select on public.experiment_directory_entries to authenticated;
create policy "Signed-in users can browse completed experiment directory"
  on public.experiment_directory_entries for select to authenticated using (true);

create or replace function private.publish_completed_experiment_to_directory()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare category_value text; title_value text; mode_value text;
begin
  if new.status <> 'completed' then return new; end if;
  if tg_table_name = 'experiment_runs' then
    select p.project_type into category_value from public.research_projects p where p.id = new.project_id;
    title_value := new.title;
    mode_value := new.execution_mode;
    insert into public.experiment_directory_entries
      (source_type, source_run_id, title, category, execution_mode, completed_at)
    values ('project_run', new.id, title_value, coalesce(category_value, 'experiment'),
      mode_value, coalesce(new.completed_at, now()))
    on conflict (source_type, source_run_id) do update
      set title=excluded.title, category=excluded.category,
          execution_mode=excluded.execution_mode, completed_at=excluded.completed_at;
  elsif tg_table_name = 'virtual_experiment_runs' then
    title_value := case new.experiment_slug
      when 'strong-acid-base-titration' then 'تیتراسیون اسید قوی و باز قوی'
      else replace(new.experiment_slug, '-', ' ')
    end;
    insert into public.experiment_directory_entries
      (source_type, source_run_id, title, category, execution_mode, completed_at)
    values ('virtual_run', new.id, title_value, 'educational', 'simulated', coalesce(new.completed_at, now()))
    on conflict (source_type, source_run_id) do nothing;
  end if;
  return new;
end;
$function$;
revoke all on function private.publish_completed_experiment_to_directory() from public, anon, authenticated;

drop trigger if exists publish_project_experiment_to_directory on public.experiment_runs;
create trigger publish_project_experiment_to_directory
  after insert or update of status on public.experiment_runs
  for each row when (new.status = 'completed')
  execute function private.publish_completed_experiment_to_directory();

drop trigger if exists publish_virtual_experiment_to_directory on public.virtual_experiment_runs;
create trigger publish_virtual_experiment_to_directory
  after insert or update of status on public.virtual_experiment_runs
  for each row when (new.status = 'completed')
  execute function private.publish_completed_experiment_to_directory();
