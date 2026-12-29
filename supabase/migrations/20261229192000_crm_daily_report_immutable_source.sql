-- Preserve the original salesperson-authored source and identity for auditability.
create or replace function private.guard_crm_daily_report_source()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.report_date is distinct from old.report_date
     or new.raw_report is distinct from old.raw_report
     or new.author_id is distinct from old.author_id
     or new.created_by is distinct from old.created_by
     or new.author_name is distinct from old.author_name
     or new.created_at is distinct from old.created_at then
    raise exception using errcode = '42501',
      message = 'Original daily sales report source and authorship are immutable';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_crm_daily_report_source() from public;

drop trigger if exists crm_daily_reports_guard_source on public.crm_daily_reports;
create trigger crm_daily_reports_guard_source
before update on public.crm_daily_reports
for each row execute function private.guard_crm_daily_report_source();
