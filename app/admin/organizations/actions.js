'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const allowedStatuses = new Set(['active', 'rejected', 'suspended']);

export async function reviewOrganization(formData) {
  await requireRole(['admin']);

  const organizationId = String(formData.get('organizationId') || '');
  const status = String(formData.get('status') || '');
  const note = String(formData.get('note') || '').trim().slice(0, 1000);

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
    throw new Error('شناسه سازمان معتبر نیست.');
  }
  if (!allowedStatuses.has(status)) {
    throw new Error('وضعیت درخواستی معتبر نیست.');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('review_organization', {
    target_organization_id: organizationId,
    target_status: status,
    target_note: note || null,
  });

  if (error) {
    console.error('Organization review failed:', error);
    throw new Error('ثبت تصمیم مدیریتی انجام نشد. دسترسی مدیر کل و وضعیت فعلی سازمان را بررسی کنید.');
  }

  revalidatePath('/admin');
  revalidatePath('/admin/organizations');
  revalidatePath('/organizations');
  revalidatePath(`/organizations/${organizationId}`);
}
