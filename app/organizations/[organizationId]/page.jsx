import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const roleLabels = {
  owner: 'مالک سازمان',
  org_admin: 'مدیر سازمان',
  lab_manager: 'مدیر آزمایشگاه',
  researcher: 'پژوهشگر',
  teacher: 'مدرس',
  student: 'دانشجو / دانش‌آموز',
  staff: 'کارمند',
  billing_manager: 'مسئول مالی',
  viewer: 'فقط مشاهده',
};

const statusLabels = {
  pending: 'در انتظار تأیید',
  active: 'فعال',
  suspended: 'تعلیق‌شده',
  rejected: 'ردشده',
};

const memberStatusLabels = {
  active: 'فعال',
  invited: 'دعوت‌شده',
  suspended: 'تعلیق‌شده',
};

export default async function OrganizationDashboardPage({ params }) {
  const claims = await requireUser();
  const { organizationId } = await params;
  const supabase = await createClient();

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('member_role, membership_status')
    .eq('organization_id', organizationId)
    .eq('user_id', claims.sub)
    .eq('membership_status', 'active')
    .maybeSingle();

  if (membershipError || !membership) notFound();

  const { data: organization, error: organizationError } = await supabase
    .from('organizations')
    .select('id, display_name, organization_type, description, status, created_at')
    .eq('id', organizationId)
    .maybeSingle();

  if (organizationError || !organization) notFound();

  const { data: members, error: membersError } = await supabase
    .from('organization_members')
    .select('id, member_role, membership_status, joined_at')
    .eq('organization_id', organizationId)
    .order('joined_at', { ascending: true });

  if (membersError) {
    throw new Error('بارگذاری اعضای سازمان انجام نشد. لطفاً دوباره تلاش کنید.');
  }

  const isManager = ['owner', 'org_admin'].includes(membership.member_role);
  const activeMembers = (members || []).filter((member) => member.membership_status === 'active').length;

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">ORGANIZATION WORKSPACE</span>
        <h1>{organization.display_name}</h1>
        <p>پنل اختصاصی سازمان و مدیریت فعالیت‌های اعضا</p>
        <p><Link href="/organizations">← بازگشت به سازمان‌های من</Link></p>
      </header>

      {organization.status === 'pending' && (
        <section className="welcome-card" role="status">
          <h2>سازمان در انتظار تأیید است</h2>
          <p>فضای اختصاصی سازمان برای مالک و اعضای مجاز قابل مشاهده است؛ فعال شدن امکانات اجرایی سازمان پس از تأیید مدیر کل سامانه انجام می‌شود.</p>
        </section>
      )}

      {organization.status === 'rejected' && (
        <section className="welcome-card notice error" role="alert">
          <h2>درخواست سازمان تأیید نشده است</h2>
          <p>برای پیگیری، با پشتیبانی سامانه تماس بگیرید.</p>
        </section>
      )}

      {organization.status === 'suspended' && (
        <section className="welcome-card notice error" role="alert">
          <h2>دسترسی سازمان تعلیق شده است</h2>
          <p>برای پیگیری وضعیت، با مدیر کل سامانه تماس بگیرید.</p>
        </section>
      )}

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>نمای کلی سازمان</h2>
        <div className="feature-list">
          <article className="feature">
            <span className="feature-icon">🏢</span>
            <span><strong>وضعیت سازمان</strong><br /><small>{statusLabels[organization.status] || organization.status}</small></span>
          </article>
          <article className="feature">
            <span className="feature-icon">👤</span>
            <span><strong>نقش شما</strong><br /><small>{roleLabels[membership.member_role] || membership.member_role}</small></span>
          </article>
          <article className="feature">
            <span className="feature-icon">👥</span>
            <span><strong>اعضای فعال</strong><br /><small>{activeMembers} نفر</small></span>
          </article>
          <article className="feature">
            <span className="feature-icon">📅</span>
            <span><strong>تاریخ ایجاد</strong><br /><small>{new Date(organization.created_at).toLocaleDateString('fa-IR')}</small></span>
          </article>
        </div>
      </section>

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>اعضای سازمان</h2>
        {(members || []).length === 0 ? <p>هنوز عضوی برای این سازمان ثبت نشده است.</p> : (
          <div className="feature-list">
            {members.map((member) => (
              <article className="feature" key={member.id}>
                <span className="feature-icon">👤</span>
                <span>
                  <strong>{roleLabels[member.member_role] || member.member_role}</strong><br />
                  <small>{memberStatusLabels[member.membership_status] || member.membership_status}</small>
                </span>
              </article>
            ))}
          </div>
        )}
        {isManager && (
          <p style={{ marginTop: 20 }}>
            <Link className="submit" href="/organizations">مدیریت اعضا و دعوت همکاران</Link>
          </p>
        )}
      </section>

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>ورود به کارتابل‌های مجاز</h2>
        <div className="feature-list">
          {membership.member_role === 'billing_manager' && <article className="feature"><span className="feature-icon">💳</span><span><strong>کارتابل مالی</strong><br /><Link href="/finance">فاکتورها، خرید و گزارش مالی سازمان</Link></span></article>}
          {['owner','org_admin','lab_manager'].includes(membership.member_role) && <article className="feature"><span className="feature-icon">🧪</span><span><strong>مدیریت آزمایشگاه</strong><br /><Link href="/lab-management">تجهیزات، مواد و رزرو منابع</Link></span></article>}
          {['owner','org_admin','researcher'].includes(membership.member_role) && <article className="feature"><span className="feature-icon">🔬</span><span><strong>کارتابل پژوهش</strong><br /><Link href="/research">پروژه‌ها و اجراهای آزمایش</Link></span></article>}
          {membership.member_role === 'teacher' && <article className="feature"><span className="feature-icon">📚</span><span><strong>کارتابل مدرس</strong><br /><Link href="/teacher">کلاس‌ها، تکالیف و ارزیابی</Link></span></article>}
          {membership.member_role === 'student' && <article className="feature"><span className="feature-icon">📝</span><span><strong>کارتابل دانش‌آموز</strong><br /><Link href="/student">تمرین‌ها و پاسخ‌ها</Link></span></article>}
          {membership.member_role === 'staff' && <article className="feature"><span className="feature-icon">🧰</span><span><strong>عملیات کاری</strong><br /><Link href="/staff/operations">سفارش‌های ارجاع‌شده و گزارش انجام کار</Link></span></article>}
          {membership.member_role === 'viewer' && <article className="feature"><span className="feature-icon">📊</span><span><strong>گزارش‌های سازمانی</strong><br /><Link href="/reports">گزارش‌های فقط‌خواندنی</Link></span></article>}
          {['owner','org_admin'].includes(membership.member_role) && <article className="feature"><span className="feature-icon">👥</span><span><strong>مدیریت سازمان</strong><br /><Link href="/organizations">اعضا و دعوت همکاران</Link></span></article>}
        </div>
      </section>
    </main>
  );
}
