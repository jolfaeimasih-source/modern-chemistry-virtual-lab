import { requireRole } from '../../lib/auth/guards';

export default async function AdminPage() {
  const claims = await requireRole(['admin']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">CONTROL CENTER</span><h1>پنل مدیریت</h1><p>خوش آمدید، {claims.email}</p><p><a href="/workspaces">فهرست فضاهای کاری</a></p></header>
      <section className="welcome-card"><span className="role-pill">ADMIN</span><h2>مدیریت مدرن شیمی</h2><p>مدیریت کاربران، سازمان‌ها، آزمایش‌ها و هوش مرکزی از این بخش انجام می‌شود.</p><p><a className="submit" href="/admin/users">مدیریت کاربران و تخصیص نقش (موقت)</a></p><p><a className="submit" href="/admin/intelligence">ورود به مرکز کنترل هوش مرکزی</a></p><p><a className="submit" href="/admin/product-knowledge">دانش علمی محصولات و مسیرهای کاربرد</a></p><p><a className="submit" href="/admin/catalog-sync">موتور جمع‌آوری و به‌روزرسانی کاتالوگ</a></p><p><a className="submit" href="/admin/organizations">مدیریت و تأیید سازمان‌ها</a></p><p><a className="submit" href="/admin/finance">مالی، فروش و زنجیره تأمین</a></p><p><a className="submit" href="/admin/operations">کارتابل سفارش‌ها و ارجاع کارکنان</a></p><p><a className="submit" href="/organizations">مشاهده سازمان‌ها</a></p></section>
    </main>
  );
}
