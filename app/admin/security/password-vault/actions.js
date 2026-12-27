'use server';

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '../../../../lib/auth/guards';

const TEST_EMAIL = /^[a-z0-9._-]+\.test@modernshimiespadan\.ir$/;
const ALLOWED_ROLES = new Set([
  'admin', 'sales_manager', 'sales', 'org_admin', 'owner', 'lab_manager',
  'researcher', 'teacher', 'student', 'staff', 'billing_manager', 'viewer',
]);

function getEncryptionKey() {
  const encoded = process.env.TEST_CREDENTIALS_ENCRYPTION_KEY;
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) {
    throw new Error('کلید رمزنگاری خزانه تنظیم نشده یا قالب آن معتبر نیست.');
  }
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) throw new Error('کلید رمزنگاری باید دقیقاً ۳۲ بایت باشد.');
  return key;
}

function encryptPassword(password) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), nonce);
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return {
    password_ciphertext: ciphertext.toString('base64'),
    password_nonce: nonce.toString('base64'),
    password_auth_tag: cipher.getAuthTag().toString('base64'),
    encryption_version: 1,
  };
}

function decryptPassword(row) {
  if (row.encryption_version !== 1) throw new Error('نسخه رمزنگاری این رکورد پشتیبانی نمی‌شود.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(row.password_nonce, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(row.password_auth_tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(row.password_ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

async function requireVaultAdmin() {
  const claims = await requireRole(['admin']);
  if (String(claims.email || '').toLowerCase() !== 'jolfa@gmail.com') {
    throw new Error('دسترسی خزانه فقط برای حساب اصلی مدیر کل مجاز است.');
  }
  return claims;
}

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('تنظیمات امن اتصال سرور به Supabase کامل نیست.');
  return createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function saveTestCredentialAction(_previousState, formData) {
  try {
    const claims = await requireVaultAdmin();
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const displayName = String(formData.get('displayName') || '').trim();
    const role = String(formData.get('role') || '').trim();
    const password = String(formData.get('password') || '');

    if (!TEST_EMAIL.test(email)) return { error: 'فقط ایمیل حساب‌های آزمایشی با الگوی ‎.test@modernshimiespadan.ir‎ مجاز است.' };
    if (!displayName || displayName.length > 160) return { error: 'نام نمایشی را وارد کنید.' };
    if (!ALLOWED_ROLES.has(role)) return { error: 'نقش انتخاب‌شده معتبر نیست.' };
    if (password.length < 10 || password.length > 256) return { error: 'گذرواژه باید بین ۱۰ تا ۲۵۶ نویسه باشد.' };

    const encrypted = encryptPassword(password);
    const admin = getServiceClient();
    const { data, error } = await admin
      .from('test_account_credentials_vault')
      .upsert({
        email, display_name: displayName, role, ...encrypted,
        updated_by: claims.sub,
      }, { onConflict: 'email' })
      .select('id,email')
      .single();
    if (error) throw new Error('ذخیره رمزنگاری‌شده انجام نشد.');

    const { error: auditError } = await admin.from('test_account_credential_access_log').insert({
      credential_id: data.id,
      email_snapshot: email,
      action: 'credential_saved',
      actor_id: claims.sub,
    });
    if (auditError) throw new Error('رکورد ذخیره شد، اما ثبت رویداد امنیتی ناموفق بود. لطفاً گزارش را بررسی کنید.');

    revalidatePath('/admin/security/password-vault');
    return { success: true, message: 'اطلاعات حساب آزمایشی به‌صورت رمزنگاری‌شده ذخیره شد.' };
  } catch (error) {
    return { error: error.message || 'ذخیره اطلاعات انجام نشد.' };
  }
}

export async function revealTestCredentialPassword(credentialId) {
  const claims = await requireVaultAdmin();
  const admin = getServiceClient();
  const { data: row, error } = await admin
    .from('test_account_credentials_vault')
    .select('id,email,password_ciphertext,password_nonce,password_auth_tag,encryption_version')
    .eq('id', credentialId)
    .single();
  if (error || !row || !TEST_EMAIL.test(row.email)) {
    return { error: 'رکورد آزمایشی موردنظر پیدا نشد.' };
  }

  const { error: auditError } = await admin.from('test_account_credential_access_log').insert({
    credential_id: row.id,
    email_snapshot: row.email,
    action: 'password_revealed',
    actor_id: claims.sub,
  });
  if (auditError) return { error: 'به دلیل ثبت‌نشدن رویداد امنیتی، نمایش رمز متوقف شد.' };

  try {
    return { password: decryptPassword(row) };
  } catch {
    return { error: 'رمزگشایی ناموفق بود؛ کلید محرمانه و نسخه رمزنگاری را بررسی کنید.' };
  }
}
