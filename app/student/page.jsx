import { requireRole } from '../../lib/auth/guards';

export default async function StudentPage() {
  const claims = await requireRole(['student']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">VIRTUAL LAB</span><h1>آزمایشگاه مجازی</h1><p>خوش آمدید، {claims.email}</p><p><a href="/workspaces">فهرست فضاهای کاری</a></p></header>
      <section className="welcome-card"><span className="role-pill">CONSUMER</span><h2>آماده شروع یادگیری و آزمایش هستید؟</h2><p>در این فضا می‌توانید آزمایش‌های مجازی را اجرا کنید، پروژه بسازید و نتایج خود را نگهداری کنید.</p><p><a className="submit" href="/student/virtual-lab">ورود به کاتالوگ آزمایش‌ها</a></p><p><a href="/organizations">مدیریت و ایجاد حساب سازمانی</a></p></section>
    </main>
  );
}
