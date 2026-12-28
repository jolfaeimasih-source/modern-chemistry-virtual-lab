'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value = (formData, key, max) => String(formData.get(key) || '').trim().slice(0, max);
const list = (formData, key) => value(formData,key,1000).split(/[,،;]/).map((item)=>item.trim()).filter(Boolean).slice(0,30);

export async function updateOwnProfile(formData) {
  const claims = await requireUser();
  const fullName = value(formData,'fullName',120);
  const countryCode = value(formData,'countryCode',2).toUpperCase();
  const educationLevel = value(formData,'educationLevel',24);
  const preferredLanguage = value(formData,'preferredLanguage',2) || 'fa';
  if (fullName.length < 2) throw new Error('نام و نام خانوادگی معتبر نیست.');
  if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) throw new Error('کد کشور باید دو حرف انگلیسی باشد.');
  if (educationLevel && !['school','diploma','associate','bachelor','master','doctorate','postdoctoral','other'].includes(educationLevel)) throw new Error('سطح تحصیلات معتبر نیست.');
  if (!['fa','en','ar'].includes(preferredLanguage)) throw new Error('زبان انتخابی معتبر نیست.');

  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({
    full_name: fullName,
    phone: value(formData,'phone',32) || null,
    country_code: countryCode || null,
    city: value(formData,'city',120) || null,
    organization_name: value(formData,'organizationName',180) || null,
    job_title: value(formData,'jobTitle',120) || null,
    department: value(formData,'department',120) || null,
    education_level: educationLevel || null,
    institution_name: value(formData,'institutionName',180) || null,
    field_of_study: value(formData,'fieldOfStudy',160) || null,
    grade_level: value(formData,'gradeLevel',80) || null,
    professional_title: value(formData,'professionalTitle',120) || null,
    specialties: list(formData,'specialties'),
    research_interests: list(formData,'researchInterests'),
    preferred_language: preferredLanguage,
    bio: value(formData,'bio',2000) || null,
    profile_completed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq('id',claims.sub);
  if (error) throw new Error(error.message);
  revalidatePath('/profile');
  revalidatePath('/workspace');
}
