-- Expand personal profiles for every supported platform and organization role.
-- Role claims remain server-managed in auth.users.raw_app_meta_data.
alter table public.profiles
  add column if not exists phone text,
  add column if not exists country_code char(2),
  add column if not exists city text,
  add column if not exists organization_name text,
  add column if not exists job_title text,
  add column if not exists department text,
  add column if not exists education_level text,
  add column if not exists institution_name text,
  add column if not exists field_of_study text,
  add column if not exists grade_level text,
  add column if not exists professional_title text,
  add column if not exists specialties text[] not null default '{}',
  add column if not exists research_interests text[] not null default '{}',
  add column if not exists bio text,
  add column if not exists preferred_language text not null default 'fa',
  add column if not exists profile_completed_at timestamptz;

alter table public.profiles
  add constraint profiles_phone_length_check check (phone is null or char_length(phone) between 5 and 32),
  add constraint profiles_country_code_check check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  add constraint profiles_city_length_check check (city is null or char_length(city) <= 120),
  add constraint profiles_organization_name_length_check check (organization_name is null or char_length(organization_name) <= 180),
  add constraint profiles_job_title_length_check check (job_title is null or char_length(job_title) <= 120),
  add constraint profiles_department_length_check check (department is null or char_length(department) <= 120),
  add constraint profiles_education_level_check check (education_level is null or education_level in ('school','diploma','associate','bachelor','master','doctorate','postdoctoral','other')),
  add constraint profiles_institution_name_length_check check (institution_name is null or char_length(institution_name) <= 180),
  add constraint profiles_field_of_study_length_check check (field_of_study is null or char_length(field_of_study) <= 160),
  add constraint profiles_grade_level_length_check check (grade_level is null or char_length(grade_level) <= 80),
  add constraint profiles_professional_title_length_check check (professional_title is null or char_length(professional_title) <= 120),
  add constraint profiles_bio_length_check check (bio is null or char_length(bio) <= 2000),
  add constraint profiles_preferred_language_check check (preferred_language in ('fa','en','ar'));

-- Users may edit only their own descriptive profile fields. Role claims and account
-- status are deliberately not exposed through profile updates.
revoke update on table public.profiles from authenticated;
grant update (
  full_name, phone, country_code, city, organization_name, job_title,
  department, education_level, institution_name, field_of_study, grade_level,
  professional_title, specialties, research_interests, bio, preferred_language,
  profile_completed_at, updated_at
) on table public.profiles to authenticated;

comment on table public.profiles is
  'Personal identity and role-relevant profile details. Authorization roles are stored separately in server-managed auth app_metadata and organization_members.';
