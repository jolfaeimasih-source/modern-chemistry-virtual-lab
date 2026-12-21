import { requireRole } from '../../lib/auth/guards';

export default async function StudentPage() {
  const claims = await requireRole(['student', 'teacher', 'admin']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">VIRTUAL LAB</span><h1>آزمایشگاه دانش‌آموز</h1><p>خوش آمدید، {claims.email}</p></header>
      <section className="welcome-card"><span className="role-pill">STUDENT</span><h2>آماده شروع یادگیری هستید؟</h2><p>محیط اجرای آزمایش‌های مجازی، مشاهده محتوای درسی و ثبت نتایج در مراحل بعدی در این صفحه قرار می‌گیرد.</p></section>
    </main>
  );
}
