-- Employee shift scheduling and attendance tracking.
-- Keeps schedule and clock events separate from order fulfillment records.

create table public.employee_shifts (
  id uuid primary key default gen_random_uuid(),
  employee_user_id uuid not null references auth.users(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  break_minutes integer not null default 0 check (break_minutes between 0 and 1440),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'cancelled', 'completed')),
  shift_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (break_minutes <= extract(epoch from (ends_at - starts_at)) / 60)
);

create index employee_shifts_employee_start_idx
  on public.employee_shifts(employee_user_id, starts_at desc);
create index employee_shifts_status_start_idx
  on public.employee_shifts(status, starts_at);

create table public.employee_attendance_entries (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null unique references public.employee_shifts(id) on delete restrict,
  employee_user_id uuid not null references auth.users(id) on delete restrict,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  employee_note text,
  admin_note text,
  verified_by uuid references auth.users(id) on delete restrict,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (checked_out_at is null or checked_in_at is not null),
  check (checked_out_at is null or checked_out_at >= checked_in_at)
);

create index employee_attendance_employee_idx
  on public.employee_attendance_entries(employee_user_id, checked_in_at desc);

alter table public.employee_shifts enable row level security;
alter table public.employee_attendance_entries enable row level security;

revoke all on public.employee_shifts, public.employee_attendance_entries
  from anon, authenticated;
grant select on public.employee_shifts, public.employee_attendance_entries
  to authenticated;

create policy "Admins and assigned employees read shifts"
  on public.employee_shifts for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or employee_user_id = (select auth.uid())
  );

create policy "Admins and assigned employees read attendance"
  on public.employee_attendance_entries for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or employee_user_id = (select auth.uid())
  );

create or replace function private.create_employee_shift(
  target_employee_user_id uuid,
  target_starts_at timestamptz,
  target_ends_at timestamptz,
  target_break_minutes integer default 0,
  target_shift_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  shift_id uuid;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using errcode = '42501', message = 'Only an administrator can schedule employee shifts';
  end if;

  if target_employee_user_id is null or not exists (
    select 1 from auth.users u
    where u.id = target_employee_user_id
      and (
        u.raw_app_meta_data ->> 'role' = 'staff'
        or exists (
          select 1 from public.organization_members m
          where m.user_id = u.id and m.member_role = 'staff'
            and m.membership_status = 'active'
        )
      )
  ) then
    raise exception using errcode = '22023', message = 'An active staff account was not found';
  end if;

  if target_starts_at is null or target_ends_at is null
    or target_ends_at <= target_starts_at
    or coalesce(target_break_minutes, 0) < 0
    or coalesce(target_break_minutes, 0) > extract(epoch from (target_ends_at - target_starts_at)) / 60
  then
    raise exception using errcode = '22023', message = 'Shift time range or break duration is invalid';
  end if;

  insert into public.employee_shifts(
    employee_user_id, created_by, starts_at, ends_at, break_minutes, shift_note
  ) values (
    target_employee_user_id, actor, target_starts_at, target_ends_at,
    coalesce(target_break_minutes, 0), nullif(trim(coalesce(target_shift_note, '')), '')
  )
  returning id into shift_id;

  return shift_id;
end;
$function$;

create or replace function public.create_employee_shift(
  target_employee_user_id uuid,
  target_starts_at timestamptz,
  target_ends_at timestamptz,
  target_break_minutes integer default 0,
  target_shift_note text default null
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select private.create_employee_shift(
    target_employee_user_id, target_starts_at, target_ends_at,
    target_break_minutes, target_shift_note
  );
$function$;

create or replace function private.record_employee_attendance(
  target_shift_id uuid,
  attendance_action text,
  target_employee_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  shift_row public.employee_shifts%rowtype;
  entry_id uuid;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if attendance_action not in ('check_in', 'check_out') then
    raise exception using errcode = '22023', message = 'Unsupported attendance action';
  end if;

  select * into shift_row
  from public.employee_shifts
  where id = target_shift_id and employee_user_id = actor
  for update;

  if shift_row.id is null or shift_row.status <> 'scheduled' then
    raise exception using errcode = '42501', message = 'An active shift assigned to the current employee was not found';
  end if;

  insert into public.employee_attendance_entries(shift_id, employee_user_id)
  values (shift_row.id, actor)
  on conflict (shift_id) do nothing;

  select id into entry_id
  from public.employee_attendance_entries
  where shift_id = shift_row.id and employee_user_id = actor
  for update;

  if attendance_action = 'check_in' then
    update public.employee_attendance_entries
    set checked_in_at = coalesce(checked_in_at, now()),
        employee_note = nullif(trim(coalesce(target_employee_note, '')), ''),
        updated_at = now()
    where id = entry_id and checked_in_at is null;

    if not found then
      raise exception using errcode = '22023', message = 'Attendance has already been checked in';
    end if;
  else
    update public.employee_attendance_entries
    set checked_out_at = now(),
        employee_note = coalesce(nullif(trim(coalesce(target_employee_note, '')), ''), employee_note),
        updated_at = now()
    where id = entry_id and checked_in_at is not null and checked_out_at is null;

    if not found then
      raise exception using errcode = '22023', message = 'Check-in is required and check-out must not already exist';
    end if;
  end if;

  return entry_id;
end;
$function$;

create or replace function public.record_employee_attendance(
  target_shift_id uuid,
  attendance_action text,
  target_employee_note text default null
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select private.record_employee_attendance(
    target_shift_id, attendance_action, target_employee_note
  );
$function$;

revoke all on function private.create_employee_shift(uuid, timestamptz, timestamptz, integer, text)
  from public, anon, authenticated;
revoke all on function public.create_employee_shift(uuid, timestamptz, timestamptz, integer, text)
  from public, anon;
grant execute on function public.create_employee_shift(uuid, timestamptz, timestamptz, integer, text)
  to authenticated;

revoke all on function private.record_employee_attendance(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.record_employee_attendance(uuid, text, text)
  from public, anon;
grant execute on function public.record_employee_attendance(uuid, text, text)
  to authenticated;

comment on table public.employee_shifts is
  'Administrator-managed employee shift schedules.';
comment on table public.employee_attendance_entries is
  'Employee-owned clock-in/out records for scheduled shifts; direct writes are disabled.';
