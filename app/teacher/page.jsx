import { requireRole } from '../../lib/auth/guards';

export default async function TeacherPage() {
  const claims = await requireRole(['teacher']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">TEACHING SPACE</span><h1>پنل مدرس</h1><p>خوش آمدید، {claims.email}</p><p><a href="/workspaces">فهرست فضاهای کاری</a></p></header>
      <section className="welcome-card"><span className="role-pill">TEACHER</span><h2>فضای آموزشی مدرس</h2><p>مدیریت کلاس‌ها، طراحی آزمایش و پیگیری عملکرد دانش‌آموزان در این بخش توسعه پیدا می‌کند.</p><p><a className="submit" href="/organizations">فضای سازمانی</a></p></section>
    </main>
  );
}
