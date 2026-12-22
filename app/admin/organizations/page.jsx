import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { reviewOrganization } from './actions';

export const dynamic = 'force-dynamic';

const statusLabels = {
  pending: 'در انتظار بررسی',
  active: 'فعال',
  suspended: 'تعلیق‌شده',
  rejected: 'ردشده',
};

const typeLabels = {
  school: 'مدرسه',
  university: 'دانشگاه',
  educational_center: 'مرکز آموزشی',
  physical_lab: 'آزمایشگاه فیزیکی',
  company: 'شرکت',
  industrial_facility: 'واحد صنعتی',
  research_institute: 'مرکز پژوهشی',
  other: 'سایر',
};

function OrganizationActions({ organization }) {
  if (organization.status === 'pending') {
    return (
      <div className="admin-actions">
        <form action={reviewOrganization}>
          <input type="hidden" name="organizationId" value={organization.id} />
          <input type="hidden" name="status" value="active" />
          <button className="submit" type="submit">تأیید و فعال‌سازی</button>
        </form>
        <form action={reviewOrganization}>
          <input type="hidden" name="organizationId" value={organization.id} />
          <input type="hidden" name="status" value="rejected" />
          <input name="note" aria-label="دلیل رد درخواست" placeholder="دلیل رد (اختیاری)" maxLength={1000} />
          <button className="secondary-button" type="submit">رد درخواست</button>
        </form>
      </div>
    );
  }
  if (organization.status === 'active') {
    return (
      <form action={reviewOrganization} className="admin-actions">
        <input type="hidden" name="organizationId" value={organization.id} />
        <input type="hidden" name="status" value="suspended" />
        <input name="note" aria-label="دلیل تعلیق" placeholder="دلیل تعلیق (اختیاری)" maxLength={1000} />
        <button className="secondary-button" type="submit">تعلیق سازمان</button>
      </form>
    );
  }
  if (organization.status === 'suspended') {
    return (
      <form action={reviewOrganization}>
        <input type="hidden" name="organizationId" value={organization.id} />
        <input type="hidden" name="status" value="active" />
        <button className="submit" type="submit">فعال‌سازی مجدد</button>
      </form>
    );
  }
  return <p className="muted">این درخواست رد شده و برای تغییر وضعیت، بررسی پشتیبانی لازم است.</p>;
}

export default async function AdminOrganizationsPage() {
  await requireRole(['admin']);
  const supabase = await createClient();

  const [{ data: organizations, error }, { data: events, error: eventsError }] = await Promise.all([
    supabase.from('organizations')
      .select('id, display_name, organization_type, description, status, created_by, created_at, reviewed_at, review_note')
      .order('created_at', { ascending: false }),
    supabase.from('organization_review_events')
      .select('id, organization_id, action, previous_status, new_status, note, created_at')
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  if (error) throw new Error('بارگذاری فهرست سازمان‌ها انجام نشد.');
  if (eventsError) throw new Error('بارگذاری سوابق بررسی سازمان‌ها انجام نشد.');

  const rows = organizations || [];
  const pendingCount = rows.filter((item) => item.status === 'pending').length;
  const activeCount = rows.filter((item) => item.status === 'active').length;

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · SUPER ADMIN</span>
        <h1>مدیریت کل سامانه</h1>
        <p>بررسی درخواست‌ها، فعال‌سازی و نظارت بر سازمان‌های عضو</p>
        <p><Link href="/organizations">بازگشت به فضای کاربری</Link></p>
      </header>

      <section className="feature-list" aria-label="خلاصه سازمان‌ها">
        <article className="feature"><strong>کل سازمان‌ها</strong><h2>{rows.length}</h2></article>
        <article className="feature"><strong>در انتظار بررسی</strong><h2>{pendingCount}</h2></article>
        <article className="feature"><strong>سازمان‌های فعال</strong><h2>{activeCount}</h2></article>
      </section>

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>درخواست‌ها و سازمان‌ها</h2>
        {rows.length === 0 ? <p>هنوز سازمانی ثبت نشده است.</p> : (
          <div className="admin-organization-list">
            {rows.map((organization) => (
              <article className="feature admin-organization" key={organization.id}>
                <div>
                  <h3>{organization.display_name}</h3>
                  <p>{typeLabels[organization.organization_type] || organization.organization_type}</p>
                  <p>وضعیت: <strong>{statusLabels[organization.status] || organization.status}</strong></p>
                  <p>تاریخ ثبت: {new Date(organization.created_at).toLocaleDateString('fa-IR')}</p>
                  {organization.description ? <p>{organization.description}</p> : null}
                  {organization.review_note ? <p>یادداشت آخرین بررسی: {organization.review_note}</p> : null}
                </div>
                <OrganizationActions organization={organization} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>آخرین سوابق مدیریتی</h2>
        {!events?.length ? <p>هنوز تصمیم مدیریتی ثبت نشده است.</p> : (
          <ul>
            {events.map((event) => (
              <li key={event.id}>
                {statusLabels[event.previous_status] || event.previous_status}
                {' ← '}
                {statusLabels[event.new_status] || event.new_status}
                {' · '}
                {new Date(event.created_at).toLocaleString('fa-IR')}
                {event.note ? ` · ${event.note}` : ''}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
