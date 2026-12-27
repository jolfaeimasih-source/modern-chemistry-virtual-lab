'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const allowedRoles = new Set([
  'admin', 'sales_manager', 'sales',
  'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
  'student', 'staff', 'billing_manager', 'viewer',
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function assignUserRole(formData) {
  const claims = await requireRole(['admin']);
  const userId = String(formData.get('userId') || '');
  const role = String(formData.get('role') || '');
  const organizationId = String(formData.get('organizationId') || '') || null;

  if (!uuidPattern.test(userId) || userId === claims.sub) {
    throw new Error('انتخاب کاربر معتبر نیست. نقش حساب مدیر کل فعلی از این بخش تغییر نمی‌کند.');
  }
  if (!allowedRoles.has(role)) {
    throw new Error('نقش انتخاب‌شده معتبر نیست.');
  }
  if (organizationId && !uuidPattern.test(organizationId)) {
    throw new Error('سازمان انتخاب‌شده معتبر نیست.');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_assign_user_role', {
    target_user_id: userId,
    target_role: role,
    target_organization_id: organizationId,
  });

  if (error) {
    console.error('Temporary admin role assignment failed:', error);
    throw new Error('تخصیص نقش انجام نشد. برای نقش‌های سازمانی، سازمان را نیز انتخاب کنید.');
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin');
  revalidatePath('/dashboard');
}
