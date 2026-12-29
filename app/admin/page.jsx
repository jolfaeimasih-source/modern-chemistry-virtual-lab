import Link from 'next/link';
import { requireRole } from '../../lib/auth/guards';

const menuGroups = [
  {
    title: 'مدیریت و نظارت',
    description: 'کنترل کاربران، نقش‌ها و ساختار سازمانی پلتفرم.',
    items: [
      { title: 'مدیریت کاربران و نقش‌ها', description: 'مشاهده کاربران و تخصیص نقش‌های سراسری و سازمانی؛ ابزار موقت مدیریت.', href: '/admin/users', tag: 'موقت' },
      { title: 'مدیریت و تأیید سازمان‌ها', description: 'بررسی درخواست‌ها و مدیریت وضعیت سازمان‌ها.', href: '/admin/organizations' },
      { title: 'فضای سازمان‌ها', description: 'مشاهده فضاهای سازمانی و دسترسی‌های مرتبط.', href: '/organizations' },
      { title: 'مرکز پشتیبانی کاربران', description: 'مشاهده درخواست‌ها، بررسی مشکلات و تغییر وضعیت رسیدگی.', href: '/admin/support' },
      { title: 'CRM مشتریان و سوابق ارتباط', description: 'مدیریت مخاطبان، سرنخ‌های تأییدشده، فرصت‌های فروش، تاریخچه تعاملات و یادآوری‌ها.', href: '/sales' },
    ],
  },
  {
    title: 'امنیت و دسترسی',
    description: 'مدیریت امن اطلاعات ورود حساب‌های آزمایشی و بررسی سوابق دسترسی.',
    items: [
      { title: 'خزانه گذرواژه‌های آزمایشی', description: 'ثبت رمزنگاری‌شده، مشاهده کنترل‌شده و گزارش دسترسی؛ فقط برای حساب اصلی مدیر کل.', href: '/admin/security/password-vault' },
    ],
  },
  {
    title: 'هوش مصنوعی و دانش علمی',
    description: 'ابزارهای هوشمند و محتوای مرجع علمی سامانه.',
    items: [
      { title: 'مرکز کنترل هوش مرکزی', description: 'مدیریت و پایش قابلیت‌ها و عامل‌های هوشمند.', href: '/admin/intelligence' },
      { title: 'دانش علمی محصولات', description: 'مدیریت دانش علمی، منابع مرجع و مسیرهای کاربرد محصولات.', href: '/admin/product-knowledge' },
    ],
  },
  {
    title: 'کاتالوگ و اتصال فروشگاه',
    description: 'دریافت و همگام‌سازی اطلاعات کاتالوگ فروشگاه؛ اتصال فعلی فقط خواندنی است.',
    items: [
      { title: 'همگام‌سازی کاتالوگ فروشگاه', description: 'اجرای همگام‌سازی و مشاهده سوابق دریافت کاتالوگ.', href: '/admin/catalog-sync' },
      { title: 'کاتالوگ مرجع آزمایشگاه', description: 'تعریف تجهیزات و مواد مرجع برای موجودی سازمان‌ها.', href: '/admin/lab-catalog' },
    ],
  },
  {
    title: 'مالی، تدارکات و عملیات',
    description: 'مدیریت چرخه مالی، تأمین کالا و گردش سفارش‌ها.',
    items: [
      { title: 'مالی و زنجیره تأمین', description: 'تأمین‌کنندگان، پیش‌فاکتورها، قراردادها، خرید، انبار، فروش و اسناد مالی.', href: '/admin/finance' },
      { title: 'سفارش‌ها و ارجاع کارکنان', description: 'کارتابل عملیات و پیگیری سفارش‌ها و ارجاعات.', href: '/admin/operations' },
    ],
  },
];

export default async function AdminPage() {
  const claims = await requireRole(['admin']);
  return (
    <main className="workspace admin-home">
      <header className="workspace-header">
        <span className="eyebrow">CONTROL CENTER</span>
        <h1>پنل مدیریت کل</h1>
        <p>خوش آمدید، {claims.email}</p>
        <p>از منوی زیر برای ورود مستقیم به هر قابلیت فعال سامانه استفاده کنید.</p>
        <p><Link href="/workspaces" className="admin-workspaces-link">فهرست فضاهای کاری</Link></p>
      </header>
      <nav className="workspace-toolbar admin-toolbar" aria-label="منوی مدیریت کل">
        {menuGroups.map((group) => (
          <details className="workspace-dropdown" key={group.title}>
            <summary><span>▤</span> {group.title} <small>{group.items.length} گزینه</small></summary>
            <div className="workspace-dropdown-content">
              <p className="workspace-dropdown-description">{group.description}</p>
              {group.items.map((item) => (
                <div className="workspace-tool-row" key={item.href}>
                  <span className="workspace-tool-icon" aria-hidden="true">▦</span>
                  <span className="workspace-tool-copy"><strong>{item.title}</strong><small>{item.description}</small></span>
                  {item.tag ? <span className="workspace-tool-status">{item.tag}</span> : null}
                  <Link href={item.href} className="workspace-tool-link">ورود ←</Link>
                </div>
              ))}
            </div>
          </details>
        ))}
      </nav>
    </main>
  );
}
