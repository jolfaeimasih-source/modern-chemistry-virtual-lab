create or replace function private.is_learning_class_member(target_class_id uuid,target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select target_user_id=(select auth.uid())
    and exists (
      select 1 from public.learning_class_members m
      where m.class_id=target_class_id
        and m.user_id=target_user_id
        and m.membership_status='active'
    );
$$;
revoke all on function private.is_learning_class_member(uuid,uuid) from public,anon;
grant execute on function private.is_learning_class_member(uuid,uuid) to authenticated;

drop policy if exists "Class participants and organization observers read classes" on public.learning_classes;
create policy "Class participants and organization observers read classes"
on public.learning_classes for select to authenticated
using (
  teacher_user_id=(select auth.uid())
  or private.is_learning_class_member(id,(select auth.uid()))
  or private.has_organization_role(organization_id,array['owner','org_admin','viewer']::text[])
);