'use client';

import { useActionState } from 'react';
import { createTestAccountsAction } from './create-test-accounts';

const roleLabels = {
  admin: 'مدیر کل',
  sales_manager: 'مدیر فروش',
  sales: 'کارشناس فروش',
  org_admin: 'مدیر سازمان',
  owner: 'مالک سازمان',
  lab_manager: 'مدیر آزمایشگاه',
  researcher: 'پژوهشگر',
  teacher: 'مدرس',
  student: 'دانش‌آموز',
  staff: 'کارمند',
  billing_manager: 'مدیر مالی',
  viewer: 'مشاهده‌گر',
};

export default function TestAccountsProvisioner() {
  const [state, action, pending] = useActionState(createTestAccountsAction, null);

  return (
    <section className="finance-panel">
      <div className="finance-panel-heading">
        <div>
          <span className="eyebrow">TEST ENVIRONMENT</span>
          <h2>ساخت حساب‌های آزمایشی همه نقش‌ها</h2>
        </div>
      </div>
      <p className="finance-empty">
        با اجرای این عملیات، ۱۲ حساب آزمایشی مستقل ساخته می‌شود. حساب‌های آزمایشی قبلی با همین ایمیل‌ها، در صورت وجود، رمز تازه می‌گیرند. حساب مدیر کل اصلی شما تغییر نمی‌کند.
      </p>
      <form action={action}>
        <button className="submit" type="submit" disabled={pending}>
          {pending ? 'در حال ساخت حساب‌ها…' : 'ایجاد ۱۲ حساب آزمایشی'}
        </button>
      </form>
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      {state?.success && (
        <div className="admin-organization-list" aria-live="polite">
          <h3>اطلاعات ورود حساب‌های آزمایشی</h3>
          <p>{state.organization}</p>
          <p className="finance-empty">{state.note}</p>
          {state.credentials.map((item) => (
            <article className="feature admin-organization admin-user-row" key={item.email}>
              <div className="admin-user-identity">
                <h3>{item.name} · {roleLabels[item.role]}</h3>
                <p dir="ltr">{item.email}</p>
                <p dir="ltr"><strong>رمز عبور: {item.password}</strong></p>
              </div>
            </article>
          ))}
          <p className="finance-empty">این رمزها فقط در همین نتیجه نمایش داده می‌شوند؛ آن‌ها را در محل امنی نگهداری کن.</p>
        </div>
      )}
    </section>
  );
}
