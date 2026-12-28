-- Extend CRM interaction history and recurring follow-up reminders.
alter table public.crm_activities
  add column if not exists interaction_at timestamptz,
  add column if not exists outcome text,
  add column if not exists offered_items text,
  add column if not exists recurrence_interval_days integer;

alter table public.crm_activities drop constraint if exists crm_activities_recurrence_interval_days_check;
alter table public.crm_activities add constraint crm_activities_recurrence_interval_days_check check (recurrence_interval_days is null or recurrence_interval_days in (1,3,7,14,30,90));

create index if not exists crm_activities_contact_history_idx on public.crm_activities(contact_id, interaction_at desc, created_at desc);
create index if not exists crm_activities_reminder_due_idx on public.crm_activities(status, due_at) where status = 'pending' and due_at is not null;

comment on column public.crm_activities.interaction_at is 'Actual date and time of the customer interaction.';
comment on column public.crm_activities.outcome is 'Outcome, customer response, and agreed next step.';
comment on column public.crm_activities.offered_items is 'Products, services, quotations, or links presented to the customer.';
comment on column public.crm_activities.recurrence_interval_days is 'When completed, create the next pending reminder after this many days.';
