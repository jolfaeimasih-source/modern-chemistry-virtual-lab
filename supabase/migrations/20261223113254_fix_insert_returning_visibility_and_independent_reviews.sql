drop policy if exists "Project collaborators can view projects" on public.research_projects;
create policy "Project collaborators can view projects" on public.research_projects for select to authenticated
using(owner_user_id=(select auth.uid()) or private.can_access_research_project(id,(select auth.uid())));

drop policy if exists "Conversation participants can view conversations" on public.conversations;
create policy "Conversation participants can view conversations" on public.conversations for select to authenticated
using(created_by=(select auth.uid()) or private.is_conversation_member(conversations.id,(select auth.uid())));

create or replace function private.review_article_request(target_review_request_id uuid,decision text,comment_text text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); review public.review_requests%rowtype; article public.research_articles%rowtype; next_article_status text;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into review from public.review_requests where id=target_review_request_id for update;
 if review.id is null or review.status not in('pending','accepted','revision_requested') then raise exception using errcode='22023',message='Review request is not open'; end if;
 select * into article from public.research_articles where id=review.article_id for update;
 if review.requester_user_id=actor or article.created_by=actor then raise exception using errcode='42501',message='Authors cannot review their own article'; end if;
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
