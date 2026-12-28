import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { assignUserRole } from './actions';
import { createManagedUser, deleteManagedUser } from './manual-user-actions';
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
        <p>مدیریت دستی حساب‌ها، رمز ورود و سطح دسترسی کاربران سامانه.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیر کل</Link>
      </header>

      <section className="finance-notice">
        ساخت حساب، تعیین رمز اولیه، تغییر نقش و حذف حساب از این صفحه انجام می‌شود. حساب مدیر کل اصلی قابل حذف یا تغییر نقش نیست. رمزهایی که اینجا وارد می‌کنید برای ورود کاربر استفاده می‌شوند و در خزانه قابل‌بازیابی ذخیره نمی‌شوند.
      </section>


      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div><span className="eyebrow">CREATE USER</span><h2>افزودن دستی کاربر جدید</h2></div>
        </div>
        <p className="finance-empty">برای ساخت حساب آزمایشی فقط نام و نام خانوادگی، رمز اولیه و نقش را وارد کنید. شناسه ورود داخلی به‌صورت خودکار ساخته می‌شود و به کاربر نمایش داده نمی‌شود؛ ورود با نام کامل و رمز انجام می‌شود. برای نقش‌های سازمانی انتخاب سازمان الزامی است.</p>
        <form className="admin-actions" action={createManagedUser}>
          <label htmlFor="manual-user-name">نام و نام خانوادگی</label>
          <input id="manual-user-name" name="fullName" type="text" minLength="2" maxLength="120" required />
          <label htmlFor="manual-user-password">رمز عبور اولیه (حداقل ۸ نویسه)</label>
          <input id="manual-user-password" name="password" type="password" minLength="8" maxLength="128" autoComplete="new-password" required />
          <label htmlFor="manual-user-role">نقش کاربر</label>
          <select id="manual-user-role" name="role" defaultValue="student" required>
            {Object.entries(roleLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <label htmlFor="manual-user-organization">سازمان (برای نقش‌های سازمانی الزامی)</label>
          <select id="manual-user-organization" name="organizationId" defaultValue={defaultOrganizationId}>
            <option value="">بدون سازمان / نقش سراسری</option>
            {orderedOrganizations.map((organization) => (
              <option value={organization.id} key={organization.id}>{organization.display_name} · {organization.status}</option>
            ))}
          </select>
          <button className="submit" type="submit">ایجاد حساب کاربری</button>
        </form>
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
                    {/^manual-[a-f0-9]{32}\.test@modernshimiespadan\.ir$/i.test(user.email || '') ? (
                      <p>روش ورود: نام و نام خانوادگی + رمز عبور</p>
                    ) : (
                      <p dir="ltr">{user.email || 'بدون ایمیل'}</p>
                    )}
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
                  <form className="admin-actions" action={deleteManagedUser}>
                    <input type="hidden" name="userId" value={user.user_id} />
                    <label>برای حذف، {/^manual-[a-f0-9]{32}\.test@modernshimiespadan\.ir$/i.test(user.email || '') ? 'نام کامل' : 'ایمیل'} همین حساب را وارد کنید</label>
                    <input name={/^manual-[a-f0-9]{32}\.test@modernshimiespadan\.ir$/i.test(user.email || '') ? 'confirmName' : 'confirmEmail'} type="text" required autoComplete="off" placeholder={user.full_name || user.email || 'تأیید حساب'} disabled={isCurrentUser || user.email?.toLowerCase() === 'jolfa@gmail.com'} dir={/^manual-[a-f0-9]{32}\.test@modernshimiespadan\.ir$/i.test(user.email || '') ? 'rtl' : 'ltr'} />
                    <button className="submit" type="submit" disabled={isCurrentUser || user.email?.toLowerCase() === 'jolfa@gmail.com'}>
                      {isCurrentUser || user.email?.toLowerCase() === 'jolfa@gmail.com' ? 'حساب مدیر کل محافظت شده است' : 'حذف دائمی کاربر'}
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
        <p className="finance-empty">نقش‌های سراسری: مدیر کل، مدیر فروش و فروش. سایر نقش‌ها به یک سازمان مشخص متصل می‌شوند. حساب‌های آزمایشی دستی با نام کامل و رمز وارد می‌شوند و شناسه داخلی ایمیلی آن‌ها در رابط نمایش داده نمی‌شود. حذف کاربر دائمی است و با تأیید نام کامل یا ایمیل حساب انجام می‌شود.</p>
      </section>
      <TestAccountsProvisioner />
    </main>
  );
}
