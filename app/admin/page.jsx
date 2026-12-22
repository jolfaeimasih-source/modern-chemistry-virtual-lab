import { requireRole } from '../../lib/auth/guards';

export default async function AdminPage() {
  const claims = await requireRole(['admin']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">CONTROL CENTER</span><h1>پنل مدیریت</h1><p>خوش آمدید، {claims.email}</p></header>
      <section className="welcome-card"><span className="role-pill">ADMIN</span><h2>مدیریت آزمایشگاه مجازی</h2><p>زیرساخت احراز هویت فعال است. مدیریت کاربران، سازمان‌ها و آزمایش‌ها در این پنل توسعه پیدا می‌کند.</p><p><a className="submit" href="/organizations">مشاهده سازمان‌ها</a></p></section>
    </main>
  );
}
