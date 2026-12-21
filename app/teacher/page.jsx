import { requireRole } from '../../lib/auth/guards';

export default async function TeacherPage() {
  const claims = await requireRole(['teacher', 'admin']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">TEACHING SPACE</span><h1>پنل مدرس</h1><p>خوش آمدید، {claims.email}</p></header>
      <section className="welcome-card"><span className="role-pill">TEACHER</span><h2>فضای آموزشی مدرس</h2><p>مدیریت کلاس‌ها، طراحی آزمایش و پیگیری عملکرد دانش‌آموزان در مراحل بعدی به این بخش افزوده می‌شود.</p></section>
    </main>
  );
}
