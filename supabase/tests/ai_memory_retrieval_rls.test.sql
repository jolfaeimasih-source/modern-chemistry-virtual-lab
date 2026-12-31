begin;
select plan(8);

select is(
  (select count(*)::integer from pg_policies
   where schemaname='public' and tablename='ai_memory'
     and policyname='Authenticated users can read approved global AI memory'
     and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),
  1, 'global approved-memory read policy exists'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname='public' and tablename='ai_memory'
     and policyname='Active organization members can read approved organization AI memory'
     and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),
  1, 'organization approved-memory read policy exists'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname='public' and tablename='ai_memory'
     and policyname='Users can read their own approved personal AI memory'
     and cmd='SELECT' and roles @> ARRAY['authenticated']::name[]),
  1, 'personal approved-memory read policy exists'
);
select ok(
  (select qual like '%knowledge_status%approved%'
          and qual like '%is_active%'
          and qual like '%expires_at%'
   from pg_policies where schemaname='public' and tablename='ai_memory'
     and policyname='Authenticated users can read approved global AI memory'),
  'global policy requires approved, active, non-expired memory'
);
select ok(
  (select qual like '%private.is_organization_member%'
          and qual like '%organizations%'
          and qual like '%active%'
   from pg_policies where schemaname='public' and tablename='ai_memory'
     and policyname='Active organization members can read approved organization AI memory'),
  'organization policy checks membership and active organization'
);
select ok(
  (select qual like '%auth.uid%'
   from pg_policies where schemaname='public' and tablename='ai_memory'
     and policyname='Users can read their own approved personal AI memory'),
  'personal policy binds access to the authenticated user'
);
select ok(
  not has_function_privilege('anon',
    'public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric)',
    'EXECUTE'),
  'anonymous users cannot execute privileged memory creation RPC'
);
select ok(
  has_function_privilege('authenticated',
    'public.admin_create_ai_memory(text,uuid,uuid,text,text,text,text,text[],text,text,numeric)',
    'EXECUTE'),
  'authenticated clients retain the admin-guarded memory creation RPC'
);

select * from finish();
rollback;
