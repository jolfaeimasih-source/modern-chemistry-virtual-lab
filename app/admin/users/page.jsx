import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { assignUserRole } from './actions';
import TestAccountsProvisioner from './test-accounts-provisioner';

export const dynamic = 'force-dynamic';

const roleLabels = {
  student: 'دانش‌آموز',
  teacher: 'مدرس',
  researcher: 'پژوهشگر',
  lab_manager: 'مدیر آزمایشگاه',
  org_admin: 'مدیر سازمان',
  owner: 'مالک سازمان',
  staff: 'کارمند',
  sales: 'فروش',
  sales_manager: 'مدیر فروش',
  admin: 'مدیر کل',
  billing_manager: 'مدیر مالی',
  viewer: 'مشاهده‌گر',
};
const globalRoles = new Set(['admin', 'sales_manager', 'sales']);

export default async function AdminUsersPage() {
  const claims = await requireRole(['admin']);
  const supabase = await createClient();
  const [{ data: users, error: usersError }, { data: organizations, error: organizationsError }] = await Promise.all([
    supabase.rpc('admin_list_users'),
    supabase.from('organizations').select('id, display_name, status').order('created_at', { ascending: false }),
  ]);

  if (usersError) throw new Error('دریافت فهرست کاربران انجام نشد. migration مدیریت کاربران باید اجرا شده باشد.');
  if (organizationsError) throw new Error('دریافت فهرست سازمان‌ها انجام نشد.');

  const testOrganizationName = 'سازمان آزمایشی نقش‌های سامانه';
  const defaultOrganizationId =
    organizations?.find((organization) => organization.display_name === testOrganizationName)?.id ||
    organizations?.[0]?.id ||
    '';
  const orderedOrganizations = [...(organizations || [])].sort((a, b) => {
    if (a.display_name === testOrganizationName) return -1;
    if (b.display_name === testOrganizationName) return 1;
    return a.display_name.localeCompare(b.display_name, 'fa');
  });

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · TEMPORARY ADMIN TOOL</span>
        <h1>مدیریت کاربران و تخصیص نقش</h1>
        <p>ابزار موقت برای بازبینی کارتابل‌ها و تعیین نقش کاربران آزمایشی.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیر کل</Link>
      </header>

      <section className="finance-notice">
        این ابزار موقت است. نقش‌های سازمانی باید همراه با انتخاب سازمان ثبت شوند. نقش حساب مدیر کل فعلی از این صفحه قابل تغییر نیست.
        پس از تغییر نقش، کاربر باید یک‌بار خارج شود و دوباره وارد شود تا مجوز جدید در نشست او اعمال شود.
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div><span className="eyebrow">USER DIRECTORY</span><h2>فهرست کاربران</h2></div>
          <span className="finance-status">{users?.length ?? 0} کاربر</span>
        </div>
        {!users?.length ? <p className="finance-empty">کاربری ثبت نشده است.</p> : (
          <div className="admin-organization-list">
            {users.map((user) => {
              const isCurrentUser = user.user_id === claims.sub;
              return (
                <article className="feature admin-organization admin-user-row" key={user.user_id}>
                  <div className="admin-user-identity">
                    <h3>{user.full_name || 'بدون نام نمایشی'}</h3>
                    <p dir="ltr">{user.email || 'بدون ایمیل'}</p>
                    <p>نقش فعلی: <strong>{roleLabels[user.app_role] || user.app_role || 'دانش‌آموز'}</strong></p>
                    <small className="muted">شناسه: {user.user_id}</small>
                  </div>
                  <form className="admin-actions" action={assignUserRole}>
                    <input type="hidden" name="userId" value={user.user_id} />
                    <label>نقش جدید</label>
                    <select name="role" defaultValue={user.app_role || 'student'} disabled={isCurrentUser}>
                      {Object.entries(roleLabels).map(([value, label]) => (
                        <option value={value} key={value}>{label}</option>
                      ))}
                    </select>
                    <label>سازمان (برای نقش‌های سازمانی الزامی)</label>
                    <select name="organizationId" defaultValue={defaultOrganizationId} disabled={isCurrentUser}>
                      <option value="">بدون سازمان / فقط نقش سراسری</option>
                      {orderedOrganizations.map((organization) => (
                        <option value={organization.id} key={organization.id}>
                          {organization.display_name} · {organization.status}
                        </option>
                      ))}
                    </select>
                    {!defaultOrganizationId && (
                      <small className="muted">هنوز سازمانی ثبت نشده است؛ ابتدا سازمان آزمایشی را ایجاد کنید.</small>
                    )}
                    <button className="submit" type="submit" disabled={isCurrentUser}>
                      {isCurrentUser ? 'حساب مدیر کل محافظت شده است' : 'ثبت نقش'}
                    </button>
                  </form>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <section className="finance-panel">
        <h2>محدوده نقش‌ها</h2>
        <p className="finance-empty">نقش‌های سراسری: مدیر کل، مدیر فروش و فروش. سایر نقش‌ها به یک سازمان مشخص متصل می‌شوند. ساخت حساب جدید و تأیید ایمیل در این نسخه انجام نمی‌شود.</p>
      </section>
      <TestAccountsProvisioner />
    </main>
  );
}
