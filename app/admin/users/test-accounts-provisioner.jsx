'use client';

import { useActionState } from 'react';
import { createTestAccountsAction } from './create-test-accounts';

const roleLabels = {
  admin: 'مدیر کل', sales_manager: 'مدیر فروش', sales: 'کارشناس فروش',
  org_admin: 'مدیر سازمان', owner: 'مالک سازمان', lab_manager: 'مدیر آزمایشگاه',
  researcher: 'پژوهشگر', teacher: 'مدرس', student: 'دانش‌آموز',
  staff: 'کارمند', billing_manager: 'مدیر مالی', viewer: 'مشاهده‌گر',
};

export default function TestAccountsProvisioner() {
  const [state, action, pending] = useActionState(createTestAccountsAction, null);
  return (
    <section className="finance-panel">
      <div className="finance-panel-heading"><div><span className="eyebrow">TEST ENVIRONMENT</span><h2>ساخت حساب‌های آزمایشی همه نقش‌ها</h2></div></div>
      <p className="finance-empty">
        این عملیات برای هر ۱۲ حساب آزمایشی رمز تازه تولید می‌کند و رمزهای قبلی آن‌ها را جایگزین می‌کند. حساب مدیر کل اصلی شما تغییر نمی‌کند. رمزها فقط همین‌بار در صفحه نمایش داده می‌شوند؛ پیش از اجرا تأیید کنید.
      </p>
      <form action={action}>
        <label className="finance-empty"><input type="checkbox" name="confirmPasswordReset" value="yes" required /> بازنشانی رمز عبور هر ۱۲ حساب آزمایشی را تأیید می‌کنم.</label>
        <button className="submit" type="submit" disabled={pending}>
          {pending ? 'در حال ساخت حساب‌ها…' : 'ساخت / بازنشانی رمزهای ۱۲ حساب آزمایشی'}
        </button>
      </form>
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      {state?.message && (
        <div className="finance-notice" aria-live="polite">
          <strong>{state.message}</strong>
          {state.organizationName && <p>سازمان: {state.organizationName}</p>}
          {!!state.created?.length && <>
            <p>رمزهای جدید فقط در همین صفحه نمایش داده می‌شوند؛ لطفاً آن‌ها را ذخیره کنید.</p>
            <div className="admin-organization-list">
              {state.created.map((item) => (
                <article className="feature admin-organization" key={item.email}>
                  <h3 dir="ltr">{item.email}</h3>
                  <p>نقش: <strong>{roleLabels[item.role] || item.role}</strong></p>
                  <p dir="ltr"><code>{item.password}</code></p>
                  <button className="finance-back-link" type="button" onClick={() => navigator.clipboard?.writeText(item.email + '\\t' + item.password)}>کپی ایمیل و رمز</button>
                </article>
              ))}
            </div>
          </>}
          
          {!!state.failures?.length && <div role="alert"><strong>موارد ناموفق:</strong><ul>{state.failures.map((item) => <li key={item.email}>{item.email}: {item.reason}</li>)}</ul></div>}
        </div>
      )}
    </section>
  );
}
