'use client';

import { useMemo, useState, useActionState } from 'react';
import { revealTestCredentialPassword, saveTestCredentialAction } from './actions';

const roleLabels = {
  admin: 'مدیر کل', sales_manager: 'مدیر فروش', sales: 'کارشناس فروش',
  org_admin: 'مدیر سازمان', owner: 'مالک سازمان', lab_manager: 'مدیر آزمایشگاه',
  researcher: 'پژوهشگر', teacher: 'مدرس', student: 'دانش‌آموز',
  staff: 'کارمند', billing_manager: 'مدیر مالی', viewer: 'مشاهده‌گر',
};

export default function PasswordVaultClient({ entries, auditEvents, keyConfigured }) {
  const [state, formAction, pending] = useActionState(saveTestCredentialAction, null);
  const [search, setSearch] = useState('');
  const [revealed, setRevealed] = useState({});
  const [busy, setBusy] = useState({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) =>
      [entry.email, entry.display_name, entry.role].some((value) => String(value || '').toLowerCase().includes(q)),
    );
  }, [entries, search]);

  async function reveal(id) {
    setBusy((current) => ({ ...current, [id]: true }));
    try {
      const result = await revealTestCredentialPassword(id);
      setRevealed((current) => ({ ...current, [id]: result }));
    } catch {
      setRevealed((current) => ({ ...current, [id]: { error: 'درخواست نمایش رمز ناموفق بود.' } }));
    } finally {
      setBusy((current) => ({ ...current, [id]: false }));
    }
  }

  async function copy(value) {
    await navigator.clipboard.writeText(value);
  }

  return (
    <>
      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div><span className="eyebrow">ADD TEST LOGIN</span><h2>ثبت یا به‌روزرسانی حساب آزمایشی</h2></div>
        </div>
        <p className="finance-empty">این فرم فقط ایمیل‌های آزمایشی دامنه مشخص‌شده را می‌پذیرد. رمز پس از رمزنگاری سمت سرور ذخیره می‌شود و در متن ساده وارد پایگاه داده نمی‌شود.</p>
        {!keyConfigured && <p className="notice error" role="alert">کلید رمزنگاری هنوز در تنظیمات محرمانه Vercel ثبت نشده است؛ تا آن زمان امکان ذخیره یا نمایش رمز وجود ندارد.</p>}
        <form action={formAction} className="admin-actions">
          <label htmlFor="vault-name">نام نمایشی</label>
          <input id="vault-name" name="displayName" required maxLength={160} placeholder="نام کاربر آزمایشی" />
          <label htmlFor="vault-email">ایمیل آزمایشی</label>
          <input id="vault-email" name="email" type="email" required placeholder="user.test@modernshimiespadan.ir" dir="ltr" />
          <label htmlFor="vault-role">نقش</label>
          <select id="vault-role" name="role" defaultValue="student">
            {Object.entries(roleLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <label htmlFor="vault-password">گذرواژه حساب آزمایشی</label>
          <input id="vault-password" name="password" type="password" minLength={10} maxLength={256} autoComplete="new-password" required />
          <button className="submit" type="submit" disabled={pending || !keyConfigured}>
            {pending ? 'در حال ذخیره امن…' : 'ذخیره در خزانه'}
          </button>
        </form>
        {state?.error && <p className="notice error" role="alert">{state.error}</p>}
        {state?.message && <p className="finance-notice" role="status">{state.message}</p>}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div><span className="eyebrow">TEST CREDENTIALS</span><h2>حساب‌های ثبت‌شده</h2></div>
          <span className="finance-status">{entries.length} حساب</span>
        </div>
        <input aria-label="جست‌وجو در خزانه" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جست‌وجو بر اساس نام، ایمیل یا نقش…" />
        {!filtered.length ? <p className="finance-empty">حساب آزمایشی مطابق جست‌وجو پیدا نشد.</p> : (
          <div className="admin-organization-list">
            {filtered.map((entry) => (
              <article className="feature admin-organization" key={entry.id}>
                <h3>{entry.display_name}</h3>
                <p dir="ltr">{entry.email}</p>
                <p>نقش: <strong>{roleLabels[entry.role] || entry.role}</strong></p>
                <small className="muted">آخرین به‌روزرسانی: {new Date(entry.updated_at).toLocaleString('fa-IR')}</small>
                <div className="admin-actions">
                  <button type="button" className="submit" disabled={!keyConfigured || busy[entry.id]} onClick={() => reveal(entry.id)}>
                    {busy[entry.id] ? 'در حال بررسی…' : revealed[entry.id]?.password ? 'نمایش مجدد رمز' : 'نمایش رمز با ثبت در گزارش امنیتی'}
                  </button>
                  {revealed[entry.id]?.error && <p role="alert" className="notice error">{revealed[entry.id].error}</p>}
                  {revealed[entry.id]?.password && (
                    <div className="finance-notice">
                      <p dir="ltr"><code>{revealed[entry.id].password}</code></p>
                      <button type="button" className="finance-back-link" onClick={() => copy(revealed[entry.id].password)}>کپی گذرواژه</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">SECURITY AUDIT</span><h2>گزارش دسترسی به خزانه</h2></div></div>
        {!auditEvents.length ? <p className="finance-empty">هنوز رویدادی ثبت نشده است.</p> : (
          <div className="admin-organization-list">
            {auditEvents.map((event) => (
              <article className="feature admin-organization" key={event.id}>
                <strong>{event.action === 'password_revealed' ? 'نمایش گذرواژه' : 'ثبت یا به‌روزرسانی گذرواژه'}</strong>
                <p dir="ltr">{event.email_snapshot}</p>
                <small className="muted">{new Date(event.created_at).toLocaleString('fa-IR')} · شناسه مدیر: {event.actor_id}</small>
              </article>
            ))}
          </div>
        )}
      </section>
      <p className="muted">هر بار نمایش گذرواژه، پیش از رمزگشایی در گزارش امنیتی ثبت می‌شود. این خزانه برای حساب‌های واقعی و کاربران عادی کاربرد ندارد.</p>
    </>
  );
}
