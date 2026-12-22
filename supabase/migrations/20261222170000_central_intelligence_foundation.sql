-- Modern Shimi Central Intelligence: governed orchestration foundation.
-- All browser writes are denied; trusted server-side services own mutations.

create table public.ai_agents (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check (slug ~ '^[a-z][a-z0-9_]{1,63}$'),
 display_name text not null check (char_length(trim(display_name)) between 2 and 120),
 category text not null check (category in ('orchestrator','market','users','organizations','laboratory','science','orders','sales','finance','safety')),
 description text not null,
 enabled boolean not null default true,
 autonomy_level text not null default 'supervised' check (autonomy_level in ('advisory','supervised','high')),
 capabilities text[] not null default '{}',
 configuration jsonb not null default '{}'::jsonb check (jsonb_typeof(configuration) = 'object'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table public.ai_tasks (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid references public.organizations(id) on delete set null,
 requested_by uuid references auth.users(id) on delete set null,
 created_by_agent text references public.ai_agents(slug) on delete set null,
 assigned_agent text references public.ai_agents(slug) on delete set null,
 task_type text not null check (char_length(trim(task_type)) between 2 and 80),
 title text not null check (char_length(trim(title)) between 2 and 200),
 description text,
 status text not null default 'queued' check (status in ('queued','planning','running','waiting_approval','succeeded','failed','cancelled')),
 priority smallint not null default 3 check (priority between 1 and 5),
 input_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(input_payload) = 'object'),
 result_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(result_payload) = 'object'),
 requires_approval boolean not null default false,
 scheduled_for timestamptz,
 started_at timestamptz,
 completed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table public.ai_agent_runs (
 id uuid primary key default gen_random_uuid(),
 task_id uuid references public.ai_tasks(id) on delete set null,
 agent_slug text not null references public.ai_agents(slug) on delete restrict,
 status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
 input_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(input_snapshot) = 'object'),
 output_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(output_payload) = 'object'),
 error_code text,
 error_message text,
 model_provider text,
 model_name text,
 tokens_input bigint check (tokens_input is null or tokens_input >= 0),
 tokens_output bigint check (tokens_output is null or tokens_output >= 0),
 started_at timestamptz,
 finished_at timestamptz,
 created_at timestamptz not null default now()
);

create table public.ai_approvals (
 id uuid primary key default gen_random_uuid(),
 task_id uuid references public.ai_tasks(id) on delete set null,
 requested_by_agent text references public.ai_agents(slug) on delete set null,
 action_type text not null check (char_length(trim(action_type)) between 2 and 100),
 summary text not null check (char_length(trim(summary)) between 2 and 500),
 details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
 status text not null default 'pending' check (status in ('pending','approved','rejected','expired','cancelled')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 expires_at timestamptz,
 created_at timestamptz not null default now()
);

create table public.ai_memory (
 id uuid primary key default gen_random_uuid(),
 memory_scope text not null check (memory_scope in ('global','organization','user')),
 organization_id uuid references public.organizations(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 memory_type text not null check (char_length(trim(memory_type)) between 2 and 80),
 title text not null check (char_length(trim(title)) between 2 and 200),
 content text not null,
 metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
 source_type text,
 source_reference text,
 confidence numeric(4,3) check (confidence is null or confidence between 0 and 1),
 is_active boolean not null default true,
 expires_at timestamptz,
 created_by_agent text references public.ai_agents(slug) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint ai_memory_scope_owner_check check (
  (memory_scope = 'global' and organization_id is null and user_id is null) or
  (memory_scope = 'organization' and organization_id is not null and user_id is null) or
  (memory_scope = 'user' and organization_id is null and user_id is not null)
 )
);

create table public.ai_market_research (
 id uuid primary key default gen_random_uuid(),
 country_code char(2) not null default 'IR',
 region text,
 target_segment text not null,
 entity_name text,
 source_url text,
 source_name text,
 findings text not null,
 demand_signals jsonb not null default '{}'::jsonb check (jsonb_typeof(demand_signals) = 'object'),
 product_categories text[] not null default '{}',
 confidence numeric(4,3) check (confidence is null or confidence between 0 and 1),
 verification_status text not null default 'unverified' check (verification_status in ('unverified','partially_verified','verified','rejected')),
 researched_at timestamptz not null default now(),
 expires_at timestamptz,
 created_by_agent text references public.ai_agents(slug) on delete set null,
 created_at timestamptz not null default now()
);

create table public.ai_audit_logs (
 id bigint generated always as identity primary key,
 actor_type text not null check (actor_type in ('user','agent','system')),
 actor_user_id uuid references auth.users(id) on delete set null,
 actor_agent text references public.ai_agents(slug) on delete set null,
 action text not null,
 entity_type text,
 entity_id text,
 outcome text not null default 'success' check (outcome in ('success','failure','blocked','pending')),
 summary text not null,
 metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
 created_at timestamptz not null default now()
);

create table public.ai_settings (
 id uuid primary key default gen_random_uuid(),
 setting_key text not null unique check (char_length(trim(setting_key)) between 2 and 100),
 setting_value jsonb not null,
 description text not null,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);

create index ai_tasks_status_priority_created_idx on public.ai_tasks(status, priority, created_at desc);
create index ai_tasks_org_created_idx on public.ai_tasks(organization_id, created_at desc) where organization_id is not null;
create index ai_runs_task_created_idx on public.ai_agent_runs(task_id, created_at desc);
create index ai_runs_agent_status_idx on public.ai_agent_runs(agent_slug, status, created_at desc);
create index ai_approvals_pending_created_idx on public.ai_approvals(created_at desc) where status = 'pending';
create index ai_memory_global_active_idx on public.ai_memory(memory_type, updated_at desc) where memory_scope = 'global' and is_active;
create index ai_memory_org_active_idx on public.ai_memory(organization_id, memory_type, updated_at desc) where memory_scope = 'organization' and is_active;
create index ai_market_country_segment_idx on public.ai_market_research(country_code, target_segment, researched_at desc);
create index ai_market_verified_idx on public.ai_market_research(verification_status, researched_at desc);
create index ai_audit_created_idx on public.ai_audit_logs(created_at desc);
create index ai_audit_entity_idx on public.ai_audit_logs(entity_type, entity_id, created_at desc);

alter table public.ai_agents enable row level security;
alter table public.ai_tasks enable row level security;
alter table public.ai_agent_runs enable row level security;
alter table public.ai_approvals enable row level security;
alter table public.ai_memory enable row level security;
alter table public.ai_market_research enable row level security;
alter table public.ai_audit_logs enable row level security;
alter table public.ai_settings enable row level security;

create policy "Global admins can read AI agents" on public.ai_agents for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI tasks" on public.ai_tasks for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI agent runs" on public.ai_agent_runs for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI approvals" on public.ai_approvals for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI memory" on public.ai_memory for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI market research" on public.ai_market_research for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI audit logs" on public.ai_audit_logs for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI settings" on public.ai_settings for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

revoke all on public.ai_agents, public.ai_tasks, public.ai_agent_runs, public.ai_approvals,
 public.ai_memory, public.ai_market_research, public.ai_audit_logs, public.ai_settings from anon;
revoke insert, update, delete, truncate, references, trigger on public.ai_agents, public.ai_tasks,
 public.ai_agent_runs, public.ai_approvals, public.ai_memory, public.ai_market_research,
 public.ai_audit_logs, public.ai_settings from authenticated;
grant select on public.ai_agents, public.ai_tasks, public.ai_agent_runs, public.ai_approvals,
 public.ai_memory, public.ai_market_research, public.ai_audit_logs, public.ai_settings to authenticated;
grant all on public.ai_agents, public.ai_tasks, public.ai_agent_runs, public.ai_approvals,
 public.ai_memory, public.ai_market_research, public.ai_audit_logs, public.ai_settings to service_role;
grant usage, select on sequence public.ai_audit_logs_id_seq to service_role;

insert into public.ai_agents (slug,display_name,category,description,capabilities) values
('central_orchestrator','هوش مرکزی و هماهنگ‌کننده','orchestrator','برنامه‌ریزی، تقسیم وظایف، پایش اجرا و هماهنگی عامل‌های تخصصی.','{planning,task_routing,supervision,reporting}'),
('market_intelligence','هوش تحقیقات بازار','market','شناسایی مراکز هدف، تحلیل نیاز آزمایشگاه‌ها و کشف فرصت‌های بازار ایران و جهان با اولویت ایران.','{market_research,lead_discovery,demand_analysis}'),
('user_intelligence','هوش مدیریت کاربران','users','تحلیل نیاز کاربران، دسته‌بندی و پیشنهاد مسیر استفاده از سامانه.','{user_segmentation,onboarding,support_triage}'),
('organization_intelligence','هوش سازمان‌ها','organizations','شناخت ساختار، اعضا، ظرفیت‌ها و نیازهای هر سازمان با رعایت جداسازی داده‌ها.','{organization_analysis,membership_workflows}'),
('laboratory_intelligence','هوش آزمایشگاه مجازی','laboratory','کمک به طراحی گردش کار آزمایشگاهی مجازی و مدیریت پروژه‌ها و نتایج.','{experiment_planning,virtual_lab_workflows}'),
('scientific_intelligence','هوش علمی و فنی','science','ارزیابی علمی روش‌ها، مواد، سازگاری‌ها و محدودیت‌های ایمنی.','{scientific_review,method_analysis,safety_screening}'),
('order_intelligence','هوش سفارش و تأمین','orders','تطبیق نیاز با کاتالوگ و موجودی و آماده‌سازی پیشنهاد سفارش برای تأیید.','{catalog_matching,demand_to_order,quotation_drafts}'),
('sales_intelligence','هوش فروش و ارتباطات','sales','اولویت‌بندی فرصت‌ها و آماده‌سازی پیشنهادها و پیگیری‌های فروش.','{lead_scoring,sales_assistance,follow_up_drafts}'),
('finance_intelligence','هوش مالی و عملیات','finance','تحلیل هزینه، درآمد، موجودی و شاخص‌های عملیاتی با دسترسی محدود.','{cost_analysis,operational_reporting}'),
('safety_governance','هوش ایمنی و حاکمیت','safety','بازبینی ریسک عملیات، سطح دسترسی و الزام تأیید انسانی برای اقدامات حساس.','{risk_review,approval_routing,audit_review}')
on conflict (slug) do update set display_name=excluded.display_name,category=excluded.category,description=excluded.description,capabilities=excluded.capabilities,updated_at=now();

insert into public.ai_settings (setting_key,setting_value,description) values
('autonomy_policy','{"mode":"highly_automated_supervised","require_human_approval_for":["payments","purchases","final_price_changes","external_order_submission","data_deletion","permission_changes","safety_critical_lab_actions"],"allow_autonomous":["research","analysis","classification","drafting","reporting","task_planning"]}'::jsonb,'سطح استقلال هوش مرکزی و عملیات نیازمند تأیید مدیر'),
('market_scope','{"countries":["IR","GLOBAL"],"priority_country":"IR","priority_order":["IR","GLOBAL"]}'::jsonb,'محدوده تحقیقات بازار با اولویت ایران'),
('governance_policy','{"tenant_isolation":true,"least_privilege":true,"audit_all_agent_actions":true,"human_approval_required_for_high_impact":true,"never_expose_provider_secrets_to_clients":true}'::jsonb,'قواعد پایه حاکمیت، امنیت و نظارت هوش مرکزی')
on conflict (setting_key) do update set setting_value=excluded.setting_value,description=excluded.description,updated_at=now();
