-- Core research, virtual experiment, safety and article lifecycle.
create table public.research_projects(
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id) on delete restrict,
 organization_id uuid references public.organizations(id) on delete set null,
 title text not null check(char_length(trim(title)) between 2 and 180),
 description text,
 visibility text not null default 'private' check(visibility in('private','organization','public')),
 status text not null default 'draft' check(status in('draft','active','archived')),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(visibility<>'organization' or organization_id is not null)
);
create index research_projects_owner_idx on public.research_projects(owner_user_id,created_at desc);
create index research_projects_org_idx on public.research_projects(organization_id,status,created_at desc);

create table public.project_members(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 member_role text not null check(member_role in('owner','editor','reviewer','viewer')),
 membership_status text not null default 'active' check(membership_status in('active','ended')),
 added_by uuid references auth.users(id) on delete set null,joined_at timestamptz not null default now(),ended_at timestamptz,
 unique(project_id,user_id),check((membership_status='ended' and ended_at is not null) or membership_status='active')
);
create index project_members_user_status_idx on public.project_members(user_id,membership_status);
create index project_members_project_status_idx on public.project_members(project_id,membership_status);

create table public.experiment_protocols(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 2 and 180),version integer not null default 1 check(version>0),
 method jsonb not null default '{}'::jsonb check(jsonb_typeof(method)='object'),
 status text not null default 'draft' check(status in('draft','approved','retired')),
 created_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now(),
 unique(project_id,title,version)
);
create index experiment_protocols_project_idx on public.experiment_protocols(project_id,status);

create table public.experiment_runs(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 protocol_id uuid references public.experiment_protocols(id) on delete set null,
 execution_mode text not null check(execution_mode in('simulated','physical','imported')),
 status text not null default 'draft' check(status in('draft','queued','running','completed','failed','cancelled')),
 title text not null check(char_length(trim(title)) between 2 and 180),
 input_data jsonb not null default '{}'::jsonb check(jsonb_typeof(input_data)='object'),
 execution_metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(execution_metadata)='object'),
 created_by uuid not null references auth.users(id) on delete restrict,
 started_at timestamptz,completed_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index experiment_runs_project_idx on public.experiment_runs(project_id,created_at desc);
create index experiment_runs_protocol_idx on public.experiment_runs(protocol_id);
create index experiment_runs_creator_idx on public.experiment_runs(created_by,created_at desc);

create table public.experiment_observations(
 id uuid primary key default gen_random_uuid(),run_id uuid not null references public.experiment_runs(id) on delete cascade,
 observed_by uuid not null references auth.users(id) on delete restrict,
 observation_type text not null default 'measurement' check(observation_type in('measurement','note','image','event')),
 label text not null,numeric_value numeric,text_value text,unit text,observed_at timestamptz not null default now(),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object')
);
create index experiment_observations_run_idx on public.experiment_observations(run_id,observed_at);
create index experiment_observations_observer_idx on public.experiment_observations(observed_by,observed_at desc);

create table public.experiment_results(
 id uuid primary key default gen_random_uuid(),run_id uuid not null references public.experiment_runs(id) on delete cascade,
 provenance text not null check(provenance in('simulated','physical','imported')),
 summary text,result_data jsonb not null default '{}'::jsonb check(jsonb_typeof(result_data)='object'),
 limitations text,created_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now()
);
create index experiment_results_run_idx on public.experiment_results(run_id,created_at desc);
create index experiment_results_creator_idx on public.experiment_results(created_by,created_at desc);

create table public.safety_assessments(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 run_id uuid references public.experiment_runs(id) on delete cascade,
 hazard_level text not null default 'low' check(hazard_level in('low','medium','high','critical')),
 hazards jsonb not null default '[]'::jsonb check(jsonb_typeof(hazards)='array'),
 controls jsonb not null default '[]'::jsonb check(jsonb_typeof(controls)='array'),
 ppe text,waste_disposal text,status text not null default 'draft' check(status in('draft','pending_review','approved','rejected')),
 created_by uuid not null references auth.users(id) on delete restrict,
 reviewed_by uuid references auth.users(id) on delete set null,reviewed_at timestamptz,review_note text,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index safety_assessments_project_idx on public.safety_assessments(project_id,status);
create index safety_assessments_run_idx on public.safety_assessments(run_id,status);

create table public.research_articles(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.research_projects(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 2 and 240),
 status text not null default 'draft' check(status in('draft','in_review','revision_requested','approved','published','archived')),
 created_by uuid not null references auth.users(id) on delete restrict,current_version integer not null default 1 check(current_version>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index research_articles_project_idx on public.research_articles(project_id,status,updated_at desc);
create index research_articles_creator_idx on public.research_articles(created_by,created_at desc);

create table public.article_versions(
 id uuid primary key default gen_random_uuid(),article_id uuid not null references public.research_articles(id) on delete cascade,
 version_number integer not null check(version_number>0),abstract text,content_markdown text not null,
 generated_by text not null default 'user' check(generated_by in('user','ai_assisted','ai_generated')),
 provenance jsonb not null default '{}'::jsonb check(jsonb_typeof(provenance)='object'),
 created_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now(),
 unique(article_id,version_number)
);
create index article_versions_article_idx on public.article_versions(article_id,version_number desc);
create index article_versions_creator_idx on public.article_versions(created_by,created_at desc);

create table public.article_collaborators(
 id uuid primary key default gen_random_uuid(),article_id uuid not null references public.research_articles(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 collaborator_role text not null check(collaborator_role in('author','editor','reviewer','viewer')),
 added_by uuid not null references auth.users(id) on delete restrict,created_at timestamptz not null default now(),
 unique(article_id,user_id)
);
create index article_collaborators_user_idx on public.article_collaborators(user_id);

create table public.review_requests(
 id uuid primary key default gen_random_uuid(),article_id uuid not null references public.research_articles(id) on delete cascade,
 requester_user_id uuid not null references auth.users(id) on delete restrict,
 reviewer_user_id uuid references auth.users(id) on delete set null,
 status text not null default 'pending' check(status in('pending','accepted','revision_requested','approved','rejected','cancelled')),
 due_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index review_requests_article_idx on public.review_requests(article_id,status,created_at desc);
create index review_requests_reviewer_idx on public.review_requests(reviewer_user_id,status);

create table public.review_comments(
 id uuid primary key default gen_random_uuid(),review_request_id uuid not null references public.review_requests(id) on delete cascade,
 author_user_id uuid not null references auth.users(id) on delete restrict,
 comment text not null check(char_length(trim(comment)) between 1 and 6000),resolved boolean not null default false,
 created_at timestamptz not null default now()
);
create index review_comments_request_idx on public.review_comments(review_request_id,created_at);

create table public.research_citations(
 id uuid primary key default gen_random_uuid(),article_version_id uuid not null references public.article_versions(id) on delete cascade,
 citation_text text not null,doi text,source_url text,position integer not null default 0,created_at timestamptz not null default now()
);
create index research_citations_version_idx on public.research_citations(article_version_id,position);

create or replace function private.can_access_research_project(target_project_id uuid,target_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=''
as $function$
 select exists(select 1 from public.research_projects p where p.id=target_project_id and (
  p.owner_user_id=target_user_id or p.visibility='public'
  or exists(select 1 from public.project_members pm where pm.project_id=p.id and pm.user_id=target_user_id and pm.membership_status='active')
  or (p.visibility='organization' and exists(select 1 from public.organization_members om where om.organization_id=p.organization_id and om.user_id=target_user_id and om.membership_status='active'))
 ));
$function$;
create or replace function private.can_edit_research_project(target_project_id uuid,target_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=''
as $function$
 select exists(select 1 from public.research_projects p where p.id=target_project_id and (
  p.owner_user_id=target_user_id
  or exists(select 1 from public.project_members pm where pm.project_id=p.id and pm.user_id=target_user_id and pm.membership_status='active' and pm.member_role in('owner','editor'))
  or exists(select 1 from public.organization_members om where om.organization_id=p.organization_id and om.user_id=target_user_id and om.membership_status='active' and om.member_role in('owner','org_admin','lab_manager'))
 ));
$function$;
revoke all on function private.can_access_research_project(uuid,uuid) from public,anon;
revoke all on function private.can_edit_research_project(uuid,uuid) from public,anon;
grant execute on function private.can_access_research_project(uuid,uuid) to authenticated;
grant execute on function private.can_edit_research_project(uuid,uuid) to authenticated;

create or replace function private.create_project_owner_membership() returns trigger language plpgsql security definer set search_path='' as $function$
begin insert into public.project_members(project_id,user_id,member_role,added_by) values(new.id,new.owner_user_id,'owner',new.created_by) on conflict(project_id,user_id) do nothing; return new; end;$function$;
create trigger research_project_owner_membership after insert on public.research_projects for each row execute function private.create_project_owner_membership();

create or replace function private.add_project_member(target_project_id uuid,target_user_id uuid,target_role text)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); project_org uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if target_role not in('editor','reviewer','viewer') then raise exception using errcode='22023',message='Invalid project role'; end if;
 if not private.can_edit_research_project(target_project_id,actor) then raise exception using errcode='42501',message='Project management permission required'; end if;
 select organization_id into project_org from public.research_projects where id=target_project_id;
 if project_org is not null and not exists(select 1 from public.organization_members om where om.organization_id=project_org and om.user_id=target_user_id and om.membership_status='active') then raise exception using errcode='42501',message='Target user must be an active member of the organization'; end if;
 insert into public.project_members(project_id,user_id,member_role,membership_status,added_by,joined_at,ended_at)
 values(target_project_id,target_user_id,target_role,'active',actor,now(),null)
 on conflict(project_id,user_id) do update set member_role=excluded.member_role,membership_status='active',added_by=actor,joined_at=now(),ended_at=null;
end;$function$;
create or replace function public.add_project_member(target_project_id uuid,target_user_id uuid,target_role text)
returns void language sql security invoker set search_path='' as $function$ select private.add_project_member(target_project_id,target_user_id,target_role); $function$;
revoke all on function private.add_project_member(uuid,uuid,text) from public,anon;
grant execute on function private.add_project_member(uuid,uuid,text) to authenticated;
revoke all on function public.add_project_member(uuid,uuid,text) from public,anon;
grant execute on function public.add_project_member(uuid,uuid,text) to authenticated;

create or replace function private.enforce_experiment_result_provenance() returns trigger language plpgsql security definer set search_path='' as $function$
declare run_mode text;
begin select execution_mode into run_mode from public.experiment_runs where id=new.run_id;
 if run_mode is null or run_mode<>new.provenance then raise exception using errcode='23514',message='Result provenance must match the experiment execution mode'; end if;
 return new; end;$function$;
create trigger experiment_result_provenance_guard before insert on public.experiment_results for each row execute function private.enforce_experiment_result_provenance();

create or replace function private.enforce_physical_run_safety() returns trigger language plpgsql security definer set search_path='' as $function$
begin
 if new.execution_mode='physical' and new.status in('running','completed') and not exists(select 1 from public.safety_assessments s where s.project_id=new.project_id and s.status='approved' and (s.run_id is null or s.run_id=new.id)) then
  raise exception using errcode='23514',message='An approved safety assessment is required before a physical experiment can run';
 end if;
 return new; end;$function$;
create trigger physical_experiment_safety_gate before insert or update of status,execution_mode on public.experiment_runs for each row execute function private.enforce_physical_run_safety();

alter table public.research_projects enable row level security;
alter table public.project_members enable row level security;
alter table public.experiment_protocols enable row level security;
alter table public.experiment_runs enable row level security;
alter table public.experiment_observations enable row level security;
alter table public.experiment_results enable row level security;
alter table public.safety_assessments enable row level security;
alter table public.research_articles enable row level security;
alter table public.article_versions enable row level security;
alter table public.article_collaborators enable row level security;
alter table public.review_requests enable row level security;
alter table public.review_comments enable row level security;
alter table public.research_citations enable row level security;

create policy "Project collaborators can view projects" on public.research_projects for select to authenticated using(private.can_access_research_project(id,(select auth.uid())));
create policy "Users can create owned projects" on public.research_projects for insert to authenticated with check(owner_user_id=(select auth.uid()) and created_by=(select auth.uid()) and (organization_id is null or private.is_organization_member(organization_id)));
create policy "Project editors can update projects" on public.research_projects for update to authenticated using(private.can_edit_research_project(id,(select auth.uid()))) with check(private.can_edit_research_project(id,(select auth.uid())));
create policy "Project collaborators can view members" on public.project_members for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project collaborators can view protocols" on public.experiment_protocols for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project editors can create protocols" on public.experiment_protocols for insert to authenticated with check(created_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project editors can update protocols" on public.experiment_protocols for update to authenticated using(private.can_edit_research_project(project_id,(select auth.uid()))) with check(private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project collaborators can view runs" on public.experiment_runs for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project editors can create runs" on public.experiment_runs for insert to authenticated with check(created_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project editors can update runs" on public.experiment_runs for update to authenticated using(private.can_edit_research_project(project_id,(select auth.uid()))) with check(private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project collaborators can view observations" on public.experiment_observations for select to authenticated using(exists(select 1 from public.experiment_runs r where r.id=experiment_observations.run_id and private.can_access_research_project(r.project_id,(select auth.uid()))));
create policy "Project editors can add observations" on public.experiment_observations for insert to authenticated with check(observed_by=(select auth.uid()) and exists(select 1 from public.experiment_runs r where r.id=experiment_observations.run_id and private.can_edit_research_project(r.project_id,(select auth.uid()))));
create policy "Project collaborators can view results" on public.experiment_results for select to authenticated using(exists(select 1 from public.experiment_runs r where r.id=experiment_results.run_id and private.can_access_research_project(r.project_id,(select auth.uid()))));
create policy "Project editors can add results" on public.experiment_results for insert to authenticated with check(created_by=(select auth.uid()) and exists(select 1 from public.experiment_runs r where r.id=experiment_results.run_id and private.can_edit_research_project(r.project_id,(select auth.uid()))));
create policy "Project collaborators can view safety assessments" on public.safety_assessments for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project editors can create safety assessments" on public.safety_assessments for insert to authenticated with check(created_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project editors can update safety assessments" on public.safety_assessments for update to authenticated using(private.can_edit_research_project(project_id,(select auth.uid()))) with check(private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project collaborators can view articles" on public.research_articles for select to authenticated using(private.can_access_research_project(project_id,(select auth.uid())));
create policy "Project editors can create articles" on public.research_articles for insert to authenticated with check(created_by=(select auth.uid()) and private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project editors can update articles" on public.research_articles for update to authenticated using(private.can_edit_research_project(project_id,(select auth.uid()))) with check(private.can_edit_research_project(project_id,(select auth.uid())));
create policy "Project collaborators can view article versions" on public.article_versions for select to authenticated using(exists(select 1 from public.research_articles a where a.id=article_versions.article_id and private.can_access_research_project(a.project_id,(select auth.uid()))));
create policy "Project editors can add article versions" on public.article_versions for insert to authenticated with check(created_by=(select auth.uid()) and exists(select 1 from public.research_articles a where a.id=article_versions.article_id and private.can_edit_research_project(a.project_id,(select auth.uid()))));
create policy "Project collaborators can view article collaborators" on public.article_collaborators for select to authenticated using(exists(select 1 from public.research_articles a where a.id=article_collaborators.article_id and private.can_access_research_project(a.project_id,(select auth.uid()))));
create policy "Project editors can add article collaborators" on public.article_collaborators for insert to authenticated with check(added_by=(select auth.uid()) and exists(select 1 from public.research_articles a where a.id=article_collaborators.article_id and private.can_edit_research_project(a.project_id,(select auth.uid()))));
create policy "Review participants can view review requests" on public.review_requests for select to authenticated using(requester_user_id=(select auth.uid()) or reviewer_user_id=(select auth.uid()) or exists(select 1 from public.research_articles a where a.id=review_requests.article_id and private.can_access_research_project(a.project_id,(select auth.uid()))));
create policy "Project editors can request review" on public.review_requests for insert to authenticated with check(requester_user_id=(select auth.uid()) and exists(select 1 from public.research_articles a where a.id=review_requests.article_id and private.can_edit_research_project(a.project_id,(select auth.uid()))));
create policy "Review participants can view comments" on public.review_comments for select to authenticated using(exists(select 1 from public.review_requests rr where rr.id=review_comments.review_request_id and (rr.requester_user_id=(select auth.uid()) or rr.reviewer_user_id=(select auth.uid()) or exists(select 1 from public.research_articles a where a.id=rr.article_id and private.can_access_research_project(a.project_id,(select auth.uid()))))));
create policy "Review participants can add comments" on public.review_comments for insert to authenticated with check(author_user_id=(select auth.uid()) and exists(select 1 from public.review_requests rr where rr.id=review_comments.review_request_id and rr.status in('pending','accepted','revision_requested') and (rr.reviewer_user_id=(select auth.uid()) or rr.requester_user_id=(select auth.uid()))));
create policy "Project collaborators can view citations" on public.research_citations for select to authenticated using(exists(select 1 from public.article_versions v join public.research_articles a on a.id=v.article_id where v.id=research_citations.article_version_id and private.can_access_research_project(a.project_id,(select auth.uid()))));
create policy "Project editors can add citations" on public.research_citations for insert to authenticated with check(exists(select 1 from public.article_versions v join public.research_articles a on a.id=v.article_id where v.id=research_citations.article_version_id and private.can_edit_research_project(a.project_id,(select auth.uid()))));

revoke all on public.research_projects,public.project_members,public.experiment_protocols,public.experiment_runs,public.experiment_observations,public.experiment_results,public.safety_assessments,public.research_articles,public.article_versions,public.article_collaborators,public.review_requests,public.review_comments,public.research_citations from anon,authenticated;
grant select,insert on public.research_projects to authenticated;
grant update(title,description,visibility,status,updated_at) on public.research_projects to authenticated;
grant select on public.project_members to authenticated;
grant select,insert on public.experiment_protocols,public.experiment_runs,public.safety_assessments,public.research_articles to authenticated;
grant update(title,method,status) on public.experiment_protocols to authenticated;
grant update(status,title,input_data,execution_metadata,started_at,completed_at,updated_at) on public.experiment_runs to authenticated;
grant update(hazards,controls,ppe,waste_disposal,status,reviewed_by,reviewed_at,review_note,updated_at) on public.safety_assessments to authenticated;
grant update(title,status,current_version,updated_at) on public.research_articles to authenticated;
grant select,insert on public.experiment_observations,public.experiment_results,public.article_versions,public.article_collaborators,public.review_requests,public.review_comments,public.research_citations to authenticated;
