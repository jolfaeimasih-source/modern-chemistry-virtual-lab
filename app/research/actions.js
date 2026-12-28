'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

export async function createResearchProject(formData) {
  const claims = await requireRole(['researcher']);
  const title = String(formData.get('title') || '').trim().slice(0,180);
  const description = String(formData.get('description') || '').trim().slice(0,5000);
  const organizationId = String(formData.get('organizationId') || '').trim();
  if (title.length < 2) throw new Error('عنوان پروژه باید حداقل دو نویسه داشته باشد.');
  const supabase = await createClient();
  if (organizationId) {
    const { data: membership, error: membershipError } = await supabase.from('organization_members')
      .select('id').eq('organization_id',organizationId).eq('user_id',claims.sub)
      .eq('member_role','researcher').eq('membership_status','active').maybeSingle();
    if (membershipError || !membership) throw new Error('عضویت پژوهشگر در این سازمان فعال نیست.');
  }
  const { error } = await supabase.from('research_projects').insert({
    owner_user_id: claims.sub,
    created_by: claims.sub,
    organization_id: organizationId || null,
    title,
    description: description || null,
    visibility: organizationId ? 'organization' : 'private',
    status: 'draft',
  });
  if (error) throw new Error(error.message);
  revalidatePath('/research');
}
