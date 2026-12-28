import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';

const roleNames = {
  admin: 'مدیر کل',
  sales_manager: 'مدیر فروش',
  sales: 'کارشناس فروش',
  owner: 'مالک سازمان',
  org_admin: 'مدیر سازمان',
  lab_manager: 'مدیر آزمایشگاه',
  billing_manager: 'مدیر مالی',
  researcher: 'پژوهشگر',
  teacher: 'مدرس',
  student: 'دانش‌آموز',
  staff: 'کارمند',
  viewer: 'مشاهده‌گر',
};

const roleModules = {
  billing_manager: [
    { title: 'کارتابل مالی سازمان', description: 'اسناد مالی، فاکتورها، دریافت‌ها، پرداخت‌ها، مطالبات و گزارش‌های مالی در محدوده سازمان فعال.', status: 'در حال تکمیل', detail: 'زیرساخت‌های مالی مرکزی در سامانه وجود دارند؛ صفحه اختصاصی امن و سازمان‌محور مدیر مالی هنوز تکمیل نشده است.' },
    { title: 'گزارش‌ها و تطبیق مالی', description: 'گزارش گردش مالی، تطبیق پرداخت‌ها و سوابق قابل حسابرسی.', status: 'در حال تکمیل' },
    { title: 'سازمان فعال', description: 'مشاهده اطلاعات و عضویت سازمانی که دسترسی شما به آن تعلق دارد.', href: '/organizations', status: 'فعال' },
    { title: 'بانک علمی مواد', description: 'جست‌وجو و مشاهده اطلاعات مرجع مواد شیمیایی.', href: '/chemical-bank', status: 'فعال' },
  ],
  owner: [
    { title: 'مدیریت سازمان', description: 'مشاهده سازمان‌ها، عضویت‌ها و تنظیمات سازمانی.', href: '/organizations', status: 'فعال' },
    { title: 'مدیریت منابع و آزمایشگاه', description: 'نظارت بر ظرفیت‌ها، تجهیزات و فعالیت‌های آزمایشگاهی.', status: 'در حال تکمیل' },
    { title: 'گزارش‌های سازمان', description: 'گزارش عملکرد، منابع و فعالیت‌های سازمان.', status: 'در حال تکمیل' },
    { title: 'آزمایشگاه مجازی', description: 'ورود به محیط علمی و شبیه‌سازی.', href: '/laboratory', status: 'فعال' },
  ],
  org_admin: [
    { title: 'اعضای سازمان و دعوت‌ها', description: 'مدیریت عضویت‌ها و همکاری سازمانی.', href: '/organizations', status: 'فعال' },
    { title: 'مدیریت واحدها و دسترسی‌ها', description: 'ساختار واحدها و نقش‌های سازمانی.', status: 'در حال تکمیل' },
    { title: 'گزارش فعالیت سازمان', description: 'پیگیری رخدادها و فعالیت‌های سازمان.', status: 'در حال تکمیل' },
    { title: 'آزمایشگاه مجازی', description: 'محیط علمی و شبیه‌سازی.', href: '/laboratory', status: 'فعال' },
  ],
  lab_manager: [
    { title: 'مدیریت آزمایشگاه', description: 'تجهیزات، ایمنی، گردش‌کار و برنامه‌ریزی آزمایشگاه.', status: 'در حال تکمیل' },
    { title: 'پروژه‌ها و آزمایش‌ها', description: 'پیگیری پروژه‌ها، پروتکل‌ها و نتایج شبیه‌سازی.', status: 'در حال تکمیل' },
    { title: 'بانک علمی مواد', description: 'اطلاعات مرجع مواد و مشخصات علمی.', href: '/chemical-bank', status: 'فعال' },
    { title: 'آزمایشگاه مجازی', description: 'ورود به محیط علمی و شبیه‌سازی.', href: '/laboratory', status: 'فعال' },
  ],
  researcher: [
    { title: 'پروژه‌های پژوهشی', description: 'مدیریت پروژه، پروتکل، داده و گزارش پژوهشی.', status: 'در حال تکمیل' },
    { title: 'بانک علمی مواد', description: 'جست‌وجوی مواد و منابع علمی.', href: '/chemical-bank', status: 'فعال' },
    { title: 'آزمایشگاه مجازی', description: 'اجرای سناریوها و شبیه‌سازی علمی.', href: '/laboratory', status: 'فعال' },
  ],
  teacher: [
    { title: 'کلاس‌ها و فراگیران', description: 'مدیریت کلاس، فراگیران و فعالیت‌های آموزشی.', status: 'در حال تکمیل' },
    { title: 'طراحی تمرین و ارزیابی', description: 'تعریف تمرین و ارزیابی عملکرد.', status: 'در حال تکمیل' },
    { title: 'آزمایشگاه مجازی', description: 'طراحی و اجرای آزمایش‌های آموزشی.', href: '/laboratory', status: 'فعال' },
  ],
  student: [
    { title: 'آزمایش‌های آموزشی', description: 'مشاهده و اجرای آزمایش‌های هدایت‌شده.', href: '/student/virtual-lab', status: 'فعال' },
    { title: 'پیشرفت و نتایج', description: 'پیگیری تمرین‌ها و سوابق یادگیری.', status: 'در حال تکمیل' },
    { title: 'بانک علمی مواد', description: 'آشنایی با مواد و خواص علمی آن‌ها.', href: '/chemical-bank', status: 'فعال' },
  ],
  staff: [
    { title: 'کارتابل وظایف و سفارش‌ها', description: 'مشاهده ارجاع‌ها، مهلت‌ها و ثبت مراحل انجام کار.', href: '/staff/operations', status: 'فعال' },
    { title: 'سازمان فعال', description: 'مشاهده اطلاعات سازمانی.', href: '/organizations', status: 'فعال' },
  ],
  viewer: [
    { title: 'مشاهده اطلاعات سازمان', description: 'دسترسی فقط‌خواندنی به بخش‌های مجاز سازمان.', href: '/organizations', status: 'فعال' },
    { title: 'بانک علمی مواد', description: 'مشاهده اطلاعات مرجع علمی.', href: '/chemical-bank', status: 'فعال' },
    { title: 'آزمایشگاه مجازی', description: 'مشاهده محیط شبیه‌سازی در حدود مجوزهای شما.', href: '/laboratory', status: 'فعال' },
  ],
};

export default async function RoleWorkspacePage() {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  const modules = roleModules[role] || [];
  const roleName = roleNames[role] || 'نقش تعریف‌نشده';

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · ROLE WORKSPACE</span>
        <h1>کارتابل {roleName}</h1>
        <p>فضای کاری شما بر اساس نقش و دسترسی سازمانی تنظیم شده است.</p>
        <p>نقش فعال: <strong>{roleName}</strong></p>
      </header>

      {modules.length ? (
        <section className="feature-list" aria-label="ماژول‌های نقش کاربر">
          {modules.map((item) => (
            <article className="feature" key={item.title}>
              <span className="feature-icon" aria-hidden="true">{item.href ? '▦' : '◷'}</span>
              <span>
                <strong>{item.title}</strong><br />
                <small>{item.description}</small><br />
                <small><strong>وضعیت: {item.status}</strong></small><br />
                {item.detail ? <small>{item.detail}</small> : null}
                {item.href ? <><br /><Link href={item.href}>ورود به بخش</Link></> : null}
              </span>
            </article>
          ))}
        </section>
      ) : (
        <section className="welcome-card"><h2>کارتابل این نقش در حال تعریف است</h2><p>برای این نقش هنوز ماژول اختصاصی فعالی در فهرست دسترسی‌ها ثبت نشده است.</p></section>
      )}

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>محیط آزمایشگاه مجازی</h2>
        <p>محیط آزمایشگاهی از کارتابل اختصاصی نقش شما جداست و در صورت داشتن مجوز می‌توانید مستقل وارد آن شوید.</p>
        {role !== 'admin' && role !== 'sales_manager' && role !== 'sales' ? <Link className="submit" href="/laboratory">ورود به آزمایشگاه مجازی</Link> : <p>این نقش از محیط اصلی آزمایشگاه مجازی مستثنا است.</p>}
        <p style={{ marginTop: 12 }}><Link href="/workspaces">فهرست همه فضاهای کاری مجاز</Link></p>
      </section>
    </main>
  );
}
