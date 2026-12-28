-- CRM and classroom foundations for role-specific workspaces.
create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  contact_type text not null default 'lead' check (contact_type in ('lead','customer','partner')),
  company_name text,
  full_name text not null,
  email text,
  phone text,
  source text,
  lifecycle_stage text not null default 'new' check (lifecycle_stage in ('new','contacted','qualified','customer','inactive')),
  assigned_to uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (nullif(trim(full_name),'') is not null)
);
create table public.crm_opportunities (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.crm_contacts(id) on delete restrict,
  title text not null,
  stage text not null default 'prospecting' check (stage in ('prospecting','qualification','proposal','negotiation','won','lost')),
  estimated_value numeric(20,6) check (estimated_value is null or estimated_value >= 0),
  currency text not null default 'IRR' check (currency ~ '^[A-Z]{3}$'),
  probability numeric(5,2) not null default 0 check (probability between 0 and 100),
  expected_close_on date,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (nullif(trim(title),'') is not null)
);
create table public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.crm_contacts(id) on delete cascade,
  opportunity_id uuid references public.crm_opportunities(id) on delete cascade,
  activity_type text not null check (activity_type in ('call','email','meeting','task','note')),
  subject text not null,
  details text,
  status text not null default 'pending' check (status in ('pending','completed','cancelled')),
  due_at timestamptz,
  completed_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contact_id is not null or opportunity_id is not null),
  check (nullif(trim(subject),'') is not null)
);
create index crm_contacts_owner_stage_idx on public.crm_contacts(assigned_to,lifecycle_stage,updated_at desc);
create index crm_opportunities_owner_stage_idx on public.crm_opportunities(assigned_to,stage,expected_close_on);
create index crm_activities_owner_due_idx on public.crm_activities(assigned_to,status,due_at);
alter table public.crm_contacts enable row level security;
alter table public.crm_opportunities enable row level security;
alter table public.crm_activities enable row level security;
revoke all on public.crm_contacts,public.crm_opportunities,public.crm_activities from public,anon,authenticated;
grant select,insert,update,delete on public.crm_contacts,public.crm_opportunities,public.crm_activities to authenticated;

create policy "Sales team reads assigned CRM contacts"
on public.crm_contacts for select to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and (assigned_to=(select auth.uid()) or created_by=(select auth.uid())))
);
create policy "Sales team creates CRM contacts"
on public.crm_contacts for insert to authenticated
with check (
  created_by=(select auth.uid()) and (
    ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
    or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
  )
);
create policy "Sales team updates CRM contacts"
on public.crm_contacts for update to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
)
with check (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
);
create policy "Sales managers delete CRM contacts"
on public.crm_contacts for delete to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'));

create policy "Sales team reads assigned CRM opportunities"
on public.crm_opportunities for select to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and (assigned_to=(select auth.uid()) or created_by=(select auth.uid())))
);
create policy "Sales team creates CRM opportunities"
on public.crm_opportunities for insert to authenticated
with check (
  created_by=(select auth.uid()) and (
    ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
    or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
  )
);
create policy "Sales team updates CRM opportunities"
on public.crm_opportunities for update to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
)
with check (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
);
create policy "Sales managers delete CRM opportunities"
on public.crm_opportunities for delete to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'));

create policy "Sales team reads assigned CRM activities"
on public.crm_activities for select to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and (assigned_to=(select auth.uid()) or created_by=(select auth.uid())))
);
create policy "Sales team creates CRM activities"
on public.crm_activities for insert to authenticated
with check (
  created_by=(select auth.uid()) and (
    ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
    or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
  )
);
create policy "Sales team updates CRM activities"
on public.crm_activities for update to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
)
with check (
  ((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager')
  or (((select auth.jwt())->'app_metadata'->>'role')='sales' and assigned_to=(select auth.uid()))
);
create policy "Sales managers delete CRM activities"
on public.crm_activities for delete to authenticated
using (((select auth.jwt())->'app_metadata'->>'role') in ('admin','sales_manager'));

create table public.learning_classes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  teacher_user_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  subject text,
  grade_level text,
  description text,
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (nullif(trim(title),'') is not null)
);
create table public.learning_class_members (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.learning_classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'student' check (member_role='student'),
  membership_status text not null default 'active' check (membership_status in ('invited','active','suspended')),
  enrolled_at timestamptz not null default now(),
  unique (class_id,user_id)
);
create table public.learning_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.learning_classes(id) on delete cascade,
  title text not null,
  instructions text not null default '',
  due_at timestamptz,
  max_score numeric(8,2) not null default 100 check (max_score>0),
  status text not null default 'draft' check (status in ('draft','published','closed')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (nullif(trim(title),'') is not null)
);
create table public.learning_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.learning_assignments(id) on delete cascade,
  student_user_id uuid not null references auth.users(id) on delete cascade,
  response_text text,
  result_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(result_payload)='object'),
  status text not null default 'submitted' check (status in ('submitted','graded','returned')),
  score numeric(8,2),
  feedback text,
  submitted_at timestamptz not null default now(),
  graded_by uuid references auth.users(id) on delete restrict,
  graded_at timestamptz,
  unique (assignment_id,student_user_id),
  check (score is null or score>=0)
);
create index learning_classes_org_teacher_idx on public.learning_classes(organization_id,teacher_user_id,status);
create index learning_class_members_user_idx on public.learning_class_members(user_id,membership_status);
create index learning_assignments_class_due_idx on public.learning_assignments(class_id,status,due_at);
create index learning_submissions_student_idx on public.learning_submissions(student_user_id,status,submitted_at desc);
alter table public.learning_classes enable row level security;
alter table public.learning_class_members enable row level security;
alter table public.learning_assignments enable row level security;
alter table public.learning_submissions enable row level security;
revoke all on public.learning_classes,public.learning_class_members,public.learning_assignments,public.learning_submissions from public,anon,authenticated;
grant select,insert,update,delete on public.learning_classes,public.learning_class_members,public.learning_assignments,public.learning_submissions to authenticated;

create policy "Class participants and organization observers read classes"
on public.learning_classes for select to authenticated
using (
  teacher_user_id=(select auth.uid())
  or exists(select 1 from public.learning_class_members m where m.class_id=id and m.user_id=(select auth.uid()) and m.membership_status='active')
  or private.has_organization_role(organization_id,array['owner','org_admin','viewer']::text[])
);
create policy "Teachers create their organization classes"
on public.learning_classes for insert to authenticated
with check (
  teacher_user_id=(select auth.uid())
  and private.has_organization_role(organization_id,array['teacher','owner','org_admin']::text[])
);
create policy "Teachers and organization admins update classes"
on public.learning_classes for update to authenticated
using (
  teacher_user_id=(select auth.uid())
  or private.has_organization_role(organization_id,array['owner','org_admin']::text[])
)
with check (
  teacher_user_id=(select auth.uid())
  or private.has_organization_role(organization_id,array['owner','org_admin']::text[])
);

create policy "Class participants read class members"
on public.learning_class_members for select to authenticated
using (
  user_id=(select auth.uid())
  or exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin','viewer']::text[])))
);
create policy "Teachers add class students"
on public.learning_class_members for insert to authenticated
with check (
  exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
);
create policy "Teachers update class membership"
on public.learning_class_members for update to authenticated
using (
  exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
)
with check (
  exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
);

create policy "Class participants read assignments"
on public.learning_assignments for select to authenticated
using (
  exists(select 1 from public.learning_classes c where c.id=class_id and (
    c.teacher_user_id=(select auth.uid())
    or private.has_organization_role(c.organization_id,array['owner','org_admin','viewer']::text[])
    or exists(select 1 from public.learning_class_members m where m.class_id=c.id and m.user_id=(select auth.uid()) and m.membership_status='active')
  ))
);
create policy "Teachers create assignments"
on public.learning_assignments for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
);
create policy "Teachers update assignments"
on public.learning_assignments for update to authenticated
using (
  exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
)
with check (
  exists(select 1 from public.learning_classes c where c.id=class_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
);

create policy "Students and class teachers read submissions"
on public.learning_submissions for select to authenticated
using (
  student_user_id=(select auth.uid())
  or exists(select 1 from public.learning_assignments a join public.learning_classes c on c.id=a.class_id where a.id=assignment_id and (
    c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin','viewer']::text[])
  ))
);
create policy "Enrolled students submit published assignments"
on public.learning_submissions for insert to authenticated
with check (
  student_user_id=(select auth.uid())
  and exists(select 1 from public.learning_assignments a join public.learning_class_members m on m.class_id=a.class_id
    where a.id=assignment_id and a.status='published' and m.user_id=(select auth.uid()) and m.membership_status='active')
);
create policy "Teachers grade submissions"
on public.learning_submissions for update to authenticated
using (
  exists(select 1 from public.learning_assignments a join public.learning_classes c on c.id=a.class_id
    where a.id=assignment_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
)
with check (
  exists(select 1 from public.learning_assignments a join public.learning_classes c on c.id=a.class_id
    where a.id=assignment_id and (c.teacher_user_id=(select auth.uid()) or private.has_organization_role(c.organization_id,array['owner','org_admin']::text[])))
);
