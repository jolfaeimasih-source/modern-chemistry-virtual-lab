import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';
import { getWorkspaceCatalogForRole } from '../../lib/workspaces/role-catalog';

export const metadata = {
  title: 'فضاهای کاری | آزمایشگاه مجازی شیمی مدرن',
};

export default async function WorkspaceDirectoryPage() {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  const workspaces = getWorkspaceCatalogForRole(role);

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">WORKSPACE DIRECTORY</span>
        <h1>فضاهای کاری شما</h1>
        <p>دسترسی‌ها بر اساس نقش حساب کاربری شما نمایش داده می‌شوند.</p>
      </header>

      {workspaces.length === 0 ? (
        <section className="welcome-card" role="status">
          <h2>فضای کاری اختصاصی هنوز تعریف نشده است</h2>
          <p>نقش حساب شما: {role || 'تعریف‌نشده'}</p>
          <p><Link href="/dashboard">بازگشت به داشبورد</Link></p>
        </section>
      ) : (
        <section className="feature-list" aria-label="فهرست فضاهای کاری">
          {workspaces.map((item) => (
            <article className="feature" key={item.id}>
              <span className="feature-icon" aria-hidden="true">
                {item.kind === 'laboratory' ? '🧪' : item.kind === 'science' ? '⚗️' : item.kind === 'sales' ? '📈' : '▦'}
              </span>
              <span>
                <strong>{item.title}</strong><br />
                <small>{item.description}</small><br />
                <Link href={item.href}>ورود به بخش</Link>
              </span>
            </article>
          ))}
        </section>
      )}
      <p style={{ marginTop: 24 }}><Link href="/dashboard">بازگشت به داشبورد اصلی</Link></p>
    </main>
  );
}
