create or replace function private.review_organization_join_request(target_request_id uuid,decision text,review_note text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); req public.organization_join_requests%rowtype; actor_role text; member_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into req from public.organization_join_requests where id=target_request_id for update;
 if req.id is null or req.status<>'pending' then raise exception using errcode='22023',message='Pending join request not found'; end if;
 select m.member_role into actor_role from public.organization_members m where m.organization_id=req.organization_id and m.user_id=actor and m.membership_status='active';
 if coalesce(actor_role,'') not in('owner','org_admin') then raise exception using errcode='42501',message='Only organization administrators can review requests'; end if;
 if decision not in('approved','rejected','needs_info') then raise exception using errcode='22023',message='Invalid decision'; end if;
 if decision='approved' then
  perform set_config('app.membership_lifecycle_authorized','true',true);
  insert into public.organization_members(organization_id,user_id,member_role,membership_status,joined_at,ended_at,ended_by,end_reason)
  values(req.organization_id,req.requester_user_id,req.requested_role,'active',now(),null,null,null)
  on conflict(organization_id,user_id) do update set member_role=excluded.member_role,membership_status='active',joined_at=now(),ended_at=null,ended_by=null,end_reason=null,updated_at=now()
  where public.organization_members.membership_status='ended' returning id into member_id;
  if member_id is null then raise exception using errcode='23505',message='User already has a current membership'; end if;
 end if;
 update public.organization_join_requests set status=decision,reviewed_by=actor,reviewed_at=now(),review_note=nullif(left(trim(coalesce($3,'')),2000),''),updated_at=now() where id=req.id;
end;$function$;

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
 update public.safety_assessments set status=decision,reviewed_by=actor,reviewed_at=now(),review_note=nullif(left(trim(coalesce($3,'')),2000),''),updated_at=now() where id=assessment.id;
end;$function$;
