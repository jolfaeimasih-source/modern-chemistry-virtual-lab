create or replace function private.can_review_research_project(target_project_id uuid,target_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=''
as $function$
 select
  (auth.jwt()->'app_metadata'->>'role')='admin'
  or exists(select 1 from public.project_members pm where pm.project_id=target_project_id and pm.user_id=target_user_id and pm.membership_status='active' and pm.member_role='reviewer')
  or exists(select 1 from public.research_projects p join public.organization_members om on om.organization_id=p.organization_id
    where p.id=target_project_id and om.user_id=target_user_id and om.membership_status='active' and om.member_role in('owner','org_admin','lab_manager'));
$function$;
revoke all on function private.can_review_research_project(uuid,uuid) from public,anon;
grant execute on function private.can_review_research_project(uuid,uuid) to authenticated;

revoke update on public.safety_assessments from authenticated;
grant update(hazards,controls,ppe,waste_disposal,updated_at) on public.safety_assessments to authenticated;
revoke update on public.research_articles from authenticated;
grant update(title,current_version,updated_at) on public.research_articles to authenticated;

drop policy if exists "Project editors can add article collaborators" on public.article_collaborators;
create policy "Project editors can add article collaborators" on public.article_collaborators for insert to authenticated
with check(added_by=(select auth.uid()) and exists(
 select 1 from public.research_articles a
 join public.project_members pm on pm.project_id=a.project_id
 where a.id=article_collaborators.article_id and pm.user_id=article_collaborators.user_id
 and pm.membership_status='active' and private.can_edit_research_project(a.project_id,(select auth.uid()))
));

drop policy if exists "Project editors can request review" on public.review_requests;
create policy "Project editors can request review" on public.review_requests for insert to authenticated
with check(requester_user_id=(select auth.uid()) and exists(
 select 1 from public.research_articles a where a.id=review_requests.article_id
 and private.can_edit_research_project(a.project_id,(select auth.uid()))
 and (review_requests.reviewer_user_id is null or private.can_review_research_project(a.project_id,review_requests.reviewer_user_id))
));

create or replace function private.review_safety_assessment(target_assessment_id uuid,decision text,review_note text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); assessment public.safety_assessments%rowtype;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into assessment from public.safety_assessments where id=target_assessment_id for update;
 if assessment.id is null then raise exception using errcode='22023',message='Safety assessment not found'; end if;
 if not private.can_review_research_project(assessment.project_id,actor) then raise exception using errcode='42501',message='Safety reviewer permission required'; end if;
 if decision not in('approved','rejected','pending_review') then raise exception using errcode='22023',message='Invalid safety review decision'; end if;
 if decision='approved' and assessment.created_by=actor and assessment.hazard_level in('high','critical') then
  raise exception using errcode='42501',message='High-risk assessments require an independent reviewer';
 end if;
 update public.safety_assessments set status=decision,reviewed_by=actor,reviewed_at=now(),review_note=nullif(left(trim(coalesce(review_note,'')),2000),''),updated_at=now() where id=assessment.id;
end;$function$;
create or replace function public.review_safety_assessment(target_assessment_id uuid,decision text,review_note text default null)
returns void language sql security invoker set search_path='' as $function$
 select private.review_safety_assessment(target_assessment_id,decision,review_note);
$function$;
revoke all on function private.review_safety_assessment(uuid,text,text) from public,anon;
grant execute on function private.review_safety_assessment(uuid,text,text) to authenticated;
revoke all on function public.review_safety_assessment(uuid,text,text) from public,anon;
grant execute on function public.review_safety_assessment(uuid,text,text) to authenticated;

create or replace function private.submit_article_for_review(target_article_id uuid,target_reviewer_user_id uuid default null)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); article public.research_articles%rowtype; request_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into article from public.research_articles where id=target_article_id for update;
 if article.id is null or not private.can_edit_research_project(article.project_id,actor) then raise exception using errcode='42501',message='Project editor permission required'; end if;
 if article.status not in('draft','revision_requested') then raise exception using errcode='22023',message='Article is not ready for submission'; end if;
 if target_reviewer_user_id is not null and not private.can_review_research_project(article.project_id,target_reviewer_user_id) then raise exception using errcode='22023',message='Selected reviewer is not authorized for this project'; end if;
 insert into public.review_requests(article_id,requester_user_id,reviewer_user_id,status) values(article.id,actor,target_reviewer_user_id,'pending') returning id into request_id;
 update public.research_articles set status='in_review',updated_at=now() where id=article.id;
 return request_id;
end;$function$;
create or replace function public.submit_article_for_review(target_article_id uuid,target_reviewer_user_id uuid default null)
returns uuid language sql security invoker set search_path='' as $function$
 select private.submit_article_for_review(target_article_id,target_reviewer_user_id);
$function$;
revoke all on function private.submit_article_for_review(uuid,uuid) from public,anon;
grant execute on function private.submit_article_for_review(uuid,uuid) to authenticated;
revoke all on function public.submit_article_for_review(uuid,uuid) from public,anon;
grant execute on function public.submit_article_for_review(uuid,uuid) to authenticated;

create or replace function private.review_article_request(target_review_request_id uuid,decision text,comment_text text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); review public.review_requests%rowtype; article public.research_articles%rowtype; next_article_status text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into review from public.review_requests where id=target_review_request_id for update;
 if review.id is null or review.status not in('pending','accepted','revision_requested') then raise exception using errcode='22023',message='Review request is not open'; end if;
 select * into article from public.research_articles where id=review.article_id for update;
 if review.reviewer_user_id is not null and review.reviewer_user_id<>actor then raise exception using errcode='42501',message='This review is assigned to another reviewer'; end if;
 if not private.can_review_research_project(article.project_id,actor) then raise exception using errcode='42501',message='Reviewer permission required'; end if;
 if decision not in('accepted','revision_requested','approved','rejected') then raise exception using errcode='22023',message='Invalid review decision'; end if;
 next_article_status:=case when decision='revision_requested' then 'revision_requested' when decision='approved' then 'approved' when decision='rejected' then 'archived' else 'in_review' end;
 update public.review_requests set status=decision,updated_at=now() where id=review.id;
 update public.research_articles set status=next_article_status,updated_at=now() where id=article.id;
 if nullif(trim(coalesce(comment_text,'')),'') is not null then
  insert into public.review_comments(review_request_id,author_user_id,comment) values(review.id,actor,left(trim(comment_text),6000));
 end if;
end;$function$;
create or replace function public.review_article_request(target_review_request_id uuid,decision text,comment_text text default null)
returns void language sql security invoker set search_path='' as $function$
 select private.review_article_request(target_review_request_id,decision,comment_text);
$function$;
revoke all on function private.review_article_request(uuid,text,text) from public,anon;
grant execute on function private.review_article_request(uuid,text,text) to authenticated;
revoke all on function public.review_article_request(uuid,text,text) from public,anon;
grant execute on function public.review_article_request(uuid,text,text) to authenticated;

create or replace function private.publish_research_article(target_article_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); article public.research_articles%rowtype;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into article from public.research_articles where id=target_article_id for update;
 if article.id is null or not private.can_edit_research_project(article.project_id,actor) then raise exception using errcode='42501',message='Project editor permission required'; end if;
 if article.status<>'approved' then raise exception using errcode='23514',message='Only an approved article can be published'; end if;
 update public.research_articles set status='published',updated_at=now() where id=article.id;
end;$function$;
create or replace function public.publish_research_article(target_article_id uuid)
returns void language sql security invoker set search_path='' as $function$
 select private.publish_research_article(target_article_id);
$function$;
revoke all on function private.publish_research_article(uuid) from public,anon;
grant execute on function private.publish_research_article(uuid) to authenticated;
revoke all on function public.publish_research_article(uuid) from public,anon;
grant execute on function public.publish_research_article(uuid) to authenticated;
