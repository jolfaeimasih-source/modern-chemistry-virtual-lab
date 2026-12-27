'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '../../../lib/auth/guards';

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const accounts = [
  { email: 'admin.test@modernshimiespadan.ir', name: 'مدیر کل آزمایشی', role: 'admin' },
  { email: 'salesmanager.test@modernshimiespadan.ir', name: 'مدیر فروش آزمایشی', role: 'sales_manager' },
  { email: 'sales.test@modernshimiespadan.ir', name: 'کارشناس فروش آزمایشی', role: 'sales' },
  { email: 'orgadmin.test@modernshimiespadan.ir', name: 'مدیر سازمان آزمایشی', role: 'org_admin' },
  { email: 'owner.test@modernshimiespadan.ir', name: 'مالک سازمان آزمایشی', role: 'owner' },
  { email: 'labmanager.test@modernshimiespadan.ir', name: 'مدیر آزمایشگاه آزمایشی', role: 'lab_manager' },
  { email: 'researcher.test@modernshimiespadan.ir', name: 'پژوهشگر آزمایشی', role: 'researcher' },
  { email: 'teacher.test@modernshimiespadan.ir', name: 'مدرس آزمایشی', role: 'teacher' },
  { email: 'student.test@modernshimiespadan.ir', name: 'دانش‌آموز آزمایشی', role: 'student' },
  { email: 'staff.test@modernshimiespadan.ir', name: 'کارمند آزمایشی', role: 'staff' },
  { email: 'billingmanager.test@modernshimiespadan.ir', name: 'مدیر مالی آزمایشی', role: 'billing_manager' },
  { email: 'viewer.test@modernshimiespadan.ir', name: 'مشاهده‌گر آزمایشی', role: 'viewer' },
];
const organizationRoles = new Set([
  'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
  'student', 'staff', 'billing_manager', 'viewer',
]);

export async function createTestAccountsAction(_previousState, _formData) {
  const claims = await requireRole(['admin']);
  if (!projectUrl || !serviceKey) {
    return { error: 'تنظیمات امن سرور کامل نیست؛ متغیرهای Supabase را در محیط Production بررسی کنید.' };
  }

  const admin = createSupabaseClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingOrg, error: orgLookupError } = await admin
    .from('organizations')
    .select('id')
    .eq('display_name', 'سازمان آزمایشی نقش‌های سامانه')
    .maybeSingle();
  if (orgLookupError) return { error: 'بررسی سازمان آزمایشی ناموفق بود.' };

  let organizationId = existingOrg?.id;
  if (!organizationId) {
    const { data: organization, error } = await admin
      .from('organizations')
      .insert({
        display_name: 'سازمان آزمایشی نقش‌های سامانه',
        organization_type: 'educational_center',
        description: 'سازمان اختصاصی برای آزمون کارتابل‌ها و سطح دسترسی نقش‌های سامانه.',
        status: 'active',
        created_by: claims.sub,
      })
      .select('id')
      .single();
    if (error) return { error: 'ایجاد سازمان آزمایشی ناموفق بود.' };
    organizationId = organization.id;
  }

  const credentials = [];
  const skipped = [];
  const failures = [];

  for (const account of accounts) {
    const { data: found, error: lookupError } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (lookupError) {
      failures.push({ email: account.email, reason: 'بررسی حساب موجود ناموفق بود.' });
      continue;
    }
    const existing = found.users.find((user) => user.email?.toLowerCase() === account.email);
    let userId = existing?.id;
    let password = null;

    if (!existing) {
      password = randomBytes(18).toString('base64url');
      const { data, error } = await admin.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
        app_metadata: { role: account.role },
        user_metadata: { full_name: account.name },
      });
      if (error) {
        failures.push({ email: account.email, reason: 'ساخت حساب ناموفق بود.' });
        continue;
      }
      userId = data.user.id;
      credentials.push({ email: account.email, password, role: account.role });
    } else {
      const { error } = await admin.auth.admin.updateUserById(userId, {
        app_metadata: { ...(existing.app_metadata || {}), role: account.role },
        user_metadata: { ...(existing.user_metadata || {}), full_name: account.name },
        email_confirm: true,
      });
      if (error) {
        failures.push({ email: account.email, reason: 'به‌روزرسانی نقش حساب موجود ناموفق بود.' });
        continue;
      }
      skipped.push(account.email);
    }

    if (organizationRoles.has(account.role)) {
      const { error } = await admin.from('organization_members').upsert({
        organization_id: organizationId,
        user_id: userId,
        member_role: account.role,
        membership_status: 'active',
      }, { onConflict: 'organization_id,user_id' });
      if (error) failures.push({ email: account.email, reason: 'ثبت عضویت سازمانی ناموفق بود.' });
    }
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin');
  return {
    organizationName: 'سازمان آزمایشی نقش‌های سامانه',
    created: credentials,
    skipped,
    failures,
    message: credentials.length
      ? 'حساب‌های جدید ساخته شدند. رمزها فقط در همین صفحه نمایش داده می‌شوند؛ آن‌ها را اکنون ذخیره کنید.'
      : 'حساب جدیدی ساخته نشد؛ حساب‌های موجود فقط بررسی یا همگام‌سازی شدند.',
  };
}
