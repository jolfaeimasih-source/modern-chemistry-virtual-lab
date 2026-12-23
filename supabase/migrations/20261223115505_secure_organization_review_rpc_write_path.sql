create or replace function public.review_organization(target_organization_id uuid,target_status text,target_note text default null)
returns table(organization_id uuid,organization_name text,organization_status text,reviewed_at timestamptz)
language plpgsql security definer set search_path=''
as $function$
declare current_status text; resulting_action text; review_timestamp timestamptz:=now();
begin
 if (select auth.jwt())->'app_metadata'->>'role' is distinct from 'admin' then raise exception 'forbidden: global administrator role required' using errcode='42501'; end if;
 if target_status not in('active','rejected','suspended') then raise exception 'invalid target status' using errcode='22023'; end if;
 select o.status into current_status from public.organizations o where o.id=target_organization_id for update;
 if current_status is null then raise exception 'organization not found' using errcode='P0002'; end if;
 if current_status='pending' and target_status='active' then resulting_action:='approved';
 elsif current_status='pending' and target_status='rejected' then resulting_action:='rejected';
 elsif current_status='active' and target_status='suspended' then resulting_action:='suspended';
 elsif current_status='suspended' and target_status='active' then resulting_action:='reactivated';
 else raise exception 'status transition not allowed: % -> %',current_status,target_status using errcode='22023';
 end if;
 update public.organizations set status=target_status,reviewed_at=review_timestamp,reviewed_by=(select auth.uid()),review_note=nullif(trim(target_note),''),updated_at=review_timestamp where id=target_organization_id;
 insert into public.organization_review_events(organization_id,actor_user_id,action,previous_status,new_status,note)
 values(target_organization_id,(select auth.uid()),resulting_action,current_status,target_status,nullif(trim(target_note),''));
 return query select o.id,o.display_name,o.status,o.reviewed_at from public.organizations o where o.id=target_organization_id;
end;$function$;
