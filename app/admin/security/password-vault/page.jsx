import Link from 'next/link';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import PasswordVaultClient from './password-vault-client';

export const dynamic = 'force-dynamic';

export default async function TestPasswordVaultPage() {
  const claims = await requireRole(['admin']);
  if (String(claims.email || '').toLowerCase() !== 'jolfaeimasih@gmail.com') {
    return <main className="workspace finance-shell"><section className="finance-notice">این بخش فقط برای حساب اصلی مدیر کل فعال است.</section></main>;
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const encodedVaultKey = process.env.TEST_CREDENTIALS_ENCRYPTION_KEY || '';
  const keyConfigured = /^[A-Za-z0-9+/]{43}=$/.test(encodedVaultKey) && Buffer.from(encodedVaultKey, 'base64').length === 32;
  if (!serviceKey || !projectUrl) {
    return <main className="workspace finance-shell"><section className="finance-notice">تنظیمات اتصال امن سرور کامل نیست.</section></main>;
  }

  const admin = createSupabaseClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const [{ data, error }, { data: auditEvents, error: auditError }] = await Promise.all([
    admin.from('test_account_credentials_vault')
      .select('id,email,display_name,role,updated_at')
      .order('updated_at', { ascending: false }),
    admin.from('test_account_credential_access_log')
      .select('id,email_snapshot,action,actor_id,created_at')
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (error || auditError) throw new Error('دریافت اطلاعات خزانه یا گزارش امنیتی انجام نشد. دسترسی service_role و migration را بررسی کنید.');

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">SECURITY CENTER · TEST ACCOUNTS ONLY</span>
        <h1>خزانه گذرواژه‌های آزمایشی</h1>
        <p>مدیریت رمزهای حساب‌های آزمایشی با رمزنگاری سمت سرور و ثبت رویدادهای امنیتی.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیر کل</Link>
      </header>
      <section className="finance-notice">
        دسترسی این صفحه علاوه بر نقش مدیر کل، به ایمیل حساب اصلی مدیر کل محدود شده است. رمزهای کاربران واقعی در این خزانه ذخیره نمی‌شوند.
      </section>
      <PasswordVaultClient entries={data || []} auditEvents={auditEvents || []} keyConfigured={keyConfigured} />
    </main>
  );
}
