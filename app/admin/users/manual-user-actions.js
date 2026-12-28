'use server';

import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '../../../lib/auth/guards';

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ROOT_ADMIN_EMAIL = 'jolfaeimasih@gmail.com';
const TEST_EMAIL = /^[a-z0-9._-]+\.test@modernshimiespadan\.ir$/;
const INTERNAL_MANUAL_EMAIL = /^manual-[a-f0-9]{32}\.test@modernshimiespadan\.ir$/;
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

function encryptTestPassword(password) {
  const encoded = process.env.TEST_CREDENTIALS_ENCRYPTION_KEY;
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) {
    throw new Error('کلید رمزنگاری خزانه روی سرور تنظیم نشده است.');
  }
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) throw new Error('کلید رمزنگاری خزانه معتبر نیست.');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return {
    password_ciphertext: ciphertext.toString('base64'),
    password_nonce: nonce.toString('base64'),
    password_auth_tag: cipher.getAuthTag().toString('base64'),
    encryption_version: 1,
  };
}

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
  const fullName = String(formData.get('fullName') || '').trim().replace(/\s+/g, ' ');
  const password = String(formData.get('password') || '');
  const role = String(formData.get('role') || '');
  const organizationId = String(formData.get('organizationId') || '') || null;

  if (fullName.length < 2 || fullName.length > 120) throw new Error('نام و نام خانوادگی باید بین ۲ تا ۱۲۰ نویسه باشد.');
  if (password.length < 8 || password.length > 128) throw new Error('رمز عبور باید حداقل ۸ و حداکثر ۱۲۸ نویسه باشد.');

  const normalizedName = fullName.normalize('NFKC').toLocaleLowerCase('fa');
  const emailHash = createHash('sha256').update(normalizedName, 'utf8').digest('hex').slice(0, 32);
  const internalEmail = `manual-${emailHash}.test@modernshimiespadan.ir`;
  const { data: existingUsers, error: usersLookupError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (usersLookupError) throw new Error('بررسی نام کاربران موجود انجام نشد.');
  const duplicateName = existingUsers.users.some((user) =>
    String(user.user_metadata?.full_name || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('fa') === normalizedName
  );
  if (duplicateName) throw new Error('این نام و نام خانوادگی قبلاً ثبت شده است؛ برای ورود بدون ایمیل، نام کامل هر کاربر باید یکتا باشد.');
  const email = internalEmail;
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

  const actorId = (await requireRole(['admin'])).sub;
  let membershipCreated = false;
  let vaultCredentialId = null;
  try {
    if (organizationRoles.has(role)) {
      const { error: membershipError } = await admin.from('organization_members').upsert({
        organization_id: organizationId,
        user_id: created.user.id,
        member_role: role,
        membership_status: 'active',
      }, { onConflict: 'organization_id,user_id' });
      if (membershipError) throw new Error('ثبت عضویت سازمانی ناموفق بود.');
      membershipCreated = true;
    }

    const encrypted = encryptTestPassword(password);
    const { data: vaultRow, error: vaultError } = await admin.from('test_account_credentials_vault').insert({
      email,
      display_name: fullName,
      role,
      ...encrypted,
      created_by: actorId,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    }).select('id').single();
    if (vaultError || !vaultRow) throw new Error('ذخیره رمزنگاری‌شده در خزانه ناموفق بود.');
    vaultCredentialId = vaultRow.id;

    const { error: auditError } = await admin.from('test_account_credential_access_log').insert({
      credential_id: vaultCredentialId,
      email_snapshot: email,
      action: 'credential_saved',
      actor_id: actorId,
    });
    if (auditError) throw new Error('ثبت رویداد امنیتی خزانه ناموفق بود.');
  } catch (error) {
    if (vaultCredentialId) {
      await admin.from('test_account_credentials_vault').delete().eq('id', vaultCredentialId);
    }
    if (membershipCreated) {
      await admin.from('organization_members').delete().eq('user_id', created.user.id);
    }
    await admin.auth.admin.deleteUser(created.user.id);
    console.error('Manual test user setup rolled back:', error);
    throw new Error(error.message || 'ساخت حساب آزمایشی و ذخیره امن رمز کامل نشد؛ حساب ایجادشده حذف شد.');
  }

  revalidatePath('/admin/users');
  revalidatePath('/admin/security/password-vault');
  revalidatePath('/admin');
}

export async function deleteManagedUser(formData) {
  const admin = await getAuthorizedAdmin();
  const userId = String(formData.get('userId') || '');
  const confirmation = String(formData.get('confirmName') || formData.get('confirmEmail') || '').trim();

  if (!uuidPattern.test(userId)) throw new Error('شناسه کاربر معتبر نیست.');
  if (!confirmation) throw new Error('برای تأیید حذف، نام کامل یا ایمیل حساب را وارد کنید.');

  const { data, error: lookupError } = await admin.auth.admin.getUserById(userId);
  if (lookupError || !data?.user) throw new Error('حساب کاربر پیدا نشد.');
  const targetEmail = String(data.user.email || '').toLowerCase();
  const isInternalTestAccount = INTERNAL_MANUAL_EMAIL.test(targetEmail);
  const targetName = String(data.user.user_metadata?.full_name || '').trim();
  const expectedConfirmation = isInternalTestAccount ? targetName : targetEmail;

  if (!expectedConfirmation || confirmation.normalize('NFKC').toLocaleLowerCase('fa') !== expectedConfirmation.normalize('NFKC').toLocaleLowerCase('fa')) {
    throw new Error(isInternalTestAccount ? 'نام واردشده با نام کامل حساب یکسان نیست.' : 'ایمیل تأیید با ایمیل حساب یکسان نیست.');
  }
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
