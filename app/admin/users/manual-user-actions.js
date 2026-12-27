'use server';

import { revalidatePath } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '../../../lib/auth/guards';

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ROOT_ADMIN_EMAIL = 'jolfa@gmail.com';
const allowedRoles = new Set([
  'admin', 'sales_manager', 'sales',
  'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
  'student', 'staff', 'billing_manager', 'viewer',
]);
const organizationRoles = new Set([
  'owner', 'org_admin', 'lab_manager', 'researcher', 'teacher',
  'student', 'staff', 'billing_manager', 'viewer',
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getAuthorizedAdmin() {
  const claims = await requireRole(['admin']);
  if (String(claims.email || '').toLowerCase() !== ROOT_ADMIN_EMAIL) {
    throw new Error('این عملیات فقط برای مدیر کل اصلی مجاز است.');
  }
  if (!projectUrl || !serviceKey) throw new Error('تنظیمات امن مدیریت کاربران روی سرور کامل نیست.');
  return createSupabaseClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function createManagedUser(formData) {
  const admin = await getAuthorizedAdmin();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const fullName = String(formData.get('fullName') || '').trim();
  const password = String(formData.get('password') || '');
  const role = String(formData.get('role') || '');
  const organizationId = String(formData.get('organizationId') || '') || null;

  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email === ROOT_ADMIN_EMAIL) {
    throw new Error('ایمیل واردشده معتبر نیست یا برای این عملیات مجاز نیست.');
  }
  if (fullName.length < 2 || fullName.length > 120) throw new Error('نام کاربر باید بین ۲ تا ۱۲۰ نویسه باشد.');
  if (password.length < 12 || password.length > 128) throw new Error('رمز عبور باید حداقل ۱۲ و حداکثر ۱۲۸ نویسه باشد.');
  if (!allowedRoles.has(role)) throw new Error('نقش انتخاب‌شده معتبر نیست.');
  if (organizationRoles.has(role) && !organizationId) throw new Error('برای این نقش باید سازمان را انتخاب کنید.');
  if (organizationId && !uuidPattern.test(organizationId)) throw new Error('شناسه سازمان معتبر نیست.');

  if (organizationId) {
    const { data: organization, error } = await admin.from('organizations').select('id').eq('id', organizationId).maybeSingle();
    if (error || !organization) throw new Error('سازمان انتخاب‌شده پیدا نشد.');
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role },
    user_metadata: { full_name: fullName },
  });
  if (createError) {
    console.error('Manual user creation failed:', createError);
    throw new Error(createError.code === 'email_exists' ? 'این ایمیل از قبل حساب کاربری دارد.' : 'ساخت حساب انجام نشد؛ اطلاعات را بررسی کنید.');
  }

  if (organizationRoles.has(role)) {
    const { error: membershipError } = await admin.from('organization_members').upsert({
      organization_id: organizationId,
      user_id: created.user.id,
      member_role: role,
      membership_status: 'active',
    }, { onConflict: 'organization_id,user_id' });

    if (membershipError) {
      await admin.auth.admin.deleteUser(created.user.id);
      console.error('Manual user membership setup failed:', membershipError);
      throw new Error('عضویت سازمانی ثبت نشد؛ حساب ایجادشده نیز برای جلوگیری از دسترسی ناقص حذف شد.');
    }
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin');
}

export async function deleteManagedUser(formData) {
  const admin = await getAuthorizedAdmin();
  const userId = String(formData.get('userId') || '');
  const confirmEmail = String(formData.get('confirmEmail') || '').trim().toLowerCase();

  if (!uuidPattern.test(userId)) throw new Error('شناسه کاربر معتبر نیست.');
  if (!confirmEmail) throw new Error('برای حذف، ایمیل حساب را در کادر تأیید وارد کنید.');

  const { data, error: lookupError } = await admin.auth.admin.getUserById(userId);
  if (lookupError || !data?.user) throw new Error('حساب کاربر پیدا نشد.');
  const targetEmail = String(data.user.email || '').toLowerCase();

  if (!targetEmail || targetEmail !== confirmEmail) throw new Error('ایمیل تأیید با ایمیل حساب یکسان نیست.');
  if (targetEmail === ROOT_ADMIN_EMAIL || userId === (await requireRole(['admin'])).sub) {
    throw new Error('حذف حساب مدیر کل اصلی یا حسابی که با آن وارد شده‌اید ممنوع است.');
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('Manual user deletion failed:', deleteError);
    throw new Error('حذف کاربر انجام نشد.');
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin');
}
