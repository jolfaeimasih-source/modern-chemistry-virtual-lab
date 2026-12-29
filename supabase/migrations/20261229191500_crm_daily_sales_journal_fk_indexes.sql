-- Cover the foreign keys introduced by the daily sales journal.
create index if not exists crm_daily_reports_created_by_idx
  on public.crm_daily_reports(created_by);

create index if not exists crm_daily_reports_reviewed_by_idx
  on public.crm_daily_reports(reviewed_by)
  where reviewed_by is not null;

create index if not exists crm_daily_report_activities_contact_idx
  on public.crm_daily_report_activities(contact_id, created_at desc)
  where contact_id is not null;
