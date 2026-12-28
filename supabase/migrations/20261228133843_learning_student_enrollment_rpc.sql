create or replace function private.join_learning_class(target_join_code text)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare actor uuid:=auth.uid(); class_row public.learning_classes%rowtype;
begin
  if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
  select * into class_row
  from public.learning_classes
  where join_code=upper(trim(coalesce(target_join_code,''))) and status='active'
  limit 1;
  if class_row.id is null then raise exception using errcode='P0002',message='Class code not found or class is inactive'; end if;
  if not private.has_organization_role(class_row.organization_id,array['student']::text[]) then
    raise exception using errcode='42501',message='An active student membership in this organization is required';
  end if;
  insert into public.learning_class_members(class_id,user_id,member_role,membership_status)
  values(class_row.id,actor,'student','active')
  on conflict(class_id,user_id) do update set membership_status='active';
  return class_row.id;
end;
$$;
revoke all on function private.join_learning_class(text) from public,anon;
grant execute on function private.join_learning_class(text) to authenticated;
create or replace function public.join_learning_class(target_join_code text)
returns uuid
language sql
security invoker
set search_path=''
as $$ select private.join_learning_class(target_join_code); $$;
revoke all on function public.join_learning_class(text) from public,anon;
grant execute on function public.join_learning_class(text) to authenticated;