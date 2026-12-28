begin;
select plan(18);

select has_column('public','profiles','phone','profile phone field exists');
select has_column('public','profiles','country_code','profile country field exists');
select has_column('public','profiles','city','profile city field exists');
select has_column('public','profiles','organization_name','profile organization field exists');
select has_column('public','profiles','job_title','profile job title field exists');
select has_column('public','profiles','department','profile department field exists');
select has_column('public','profiles','education_level','profile education field exists');
select has_column('public','profiles','institution_name','profile institution field exists');
select has_column('public','profiles','field_of_study','profile field of study exists');
select has_column('public','profiles','grade_level','profile grade level exists');
select has_column('public','profiles','professional_title','profile professional title exists');
select has_column('public','profiles','specialties','profile specialties exist');
select has_column('public','profiles','research_interests','profile research interests exist');
select has_column('public','profiles','bio','profile biography exists');
select has_column('public','profiles','preferred_language','profile language exists');
select has_column('public','profiles','profile_completed_at','profile completion marker exists');
select ok(not has_column_privilege('authenticated','public.profiles','id','UPDATE'),'users cannot change profile identity');
select ok(not has_column_privilege('authenticated','public.profiles','email','UPDATE'),'users cannot change verified email through profile form');

select * from finish();
rollback;
