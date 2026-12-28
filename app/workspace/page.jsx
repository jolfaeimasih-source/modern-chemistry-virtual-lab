import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';

const roles = {
  admin: { name: 'مدیر کل', intro: 'مدیریت و نظارت سراسری بر سامانه، کاربران، سازمان‌ها، عملیات و هوش مرکزی.', groups: [
    ['مدیریت کاربران و نقش‌ها','ایجاد حساب آزمایشی، تخصیص نقش و مدیریت دسترسی‌ها','/admin/users','فعال'],
    ['مدیریت سازمان‌ها','بررسی و مدیریت سازمان‌های ثبت‌شده','/admin/organizations','فعال'],
    ['عملیات و سفارش‌ها','نظارت بر سفارش‌ها و ارجاع کار','/admin/operations','فعال'],
    ['مالی و حسابداری مدیریتی','تأمین، خرید، انبار، فاکتور و دفتر مالی','/admin/finance','فعال'],
    ['هوش مرکزی و تأییدها','مدیریت عامل‌ها، وظایف و تأیید نقشه‌ها','/admin/intelligence','فعال'],
    ['امنیت و خزانه گذرواژه‌ها','کنترل دسترسی‌ها و حساب‌های آزمایشی','/admin/security/password-vault','فعال'],
  ]},
  sales_manager: { name: 'مدیر فروش', intro: 'مدیریت تیم فروش، مشتریان، فرصت‌ها، سفارش‌ها و عملکرد فروش.', groups: [
    ['تیم و عملکرد کارشناسان','مدیریت سرنخ‌ها، فرصت‌ها و پیگیری‌های فروش','/sales','فعال'],
    ['مشتریان و فرصت‌های فروش','ثبت مخاطب، فرصت فروش و پیگیری ارتباط','/sales','فعال'],
    ['سفارش‌ها و پیگیری فروش','پیگیری سفارش‌های فروشگاه و وضعیت تحویل','', 'در حال توسعه'],
    ['گزارش فروش','تحلیل فروش، مشتریان فعال و نرخ تبدیل','', 'در حال توسعه'],
  ]},
  sales: { name: 'کارشناس فروش', intro: 'کارتابل مشتریان، پیگیری‌ها، فرصت‌ها و سفارش‌های محول‌شده.', groups: [
    ['مشتریان من','اطلاعات مشتریان، سرنخ‌ها و سوابق ارتباط','/sales','فعال'],
    ['پیگیری‌ها و یادآورها','ثبت تماس، جلسه و اقدام بعدی','/sales','فعال'],
    ['سفارش‌های من','وضعیت سفارش‌ها و هماهنگی تحویل','', 'در حال توسعه'],
  ]},
  billing_manager: { name: 'مدیر مالی', intro: 'مدیریت مالی در محدوده سازمان مجاز؛ دسترسی مالی باید سازمان‌محور و قابل حسابرسی باشد.', groups: [
    ['فاکتورها و اسناد فروش','مشاهده فاکتورها و اسناد اصلاحی سازمان','/finance','فعال'],
    ['دریافت‌ها، پرداخت‌ها و مطالبات','تخصیص دریافت، پیگیری سررسید و تطبیق','', 'در حال توسعه'],
    ['دفتر مالی و گزارش سود','اسناد بدهکار/بستانکار و گزارش‌های مدیریتی','', 'در حال توسعه'],
    ['خرید و هزینه‌ها','سفارش‌های خرید، هزینه‌های تأمین و کنترل بودجه','', 'در حال توسعه'],
    ['فضای سازمانی','مشاهده سازمان‌هایی که به آن‌ها دسترسی دارید','/organizations','فعال'],
  ]},
  owner: { name: 'مالک سازمان', intro: 'نظارت بر کل فضای سازمان، اعضا، منابع، عملکرد و تنظیمات.', groups: [
    ['فضای سازمان و اعضا','مشاهده سازمان‌ها و مدیریت عضویت‌های مجاز','/organizations','فعال'],
    ['منابع و تجهیزات','ظرفیت، تجهیزات و موجودی سازمان','', 'در حال توسعه'],
    ['گزارش عملکرد سازمان','گزارش مالی، عملیاتی و آزمایشگاهی سازمان','', 'در حال توسعه'],
    ['سیاست‌ها و دسترسی‌ها','مدیریت تنظیمات و سطح دسترسی واحدها','', 'در حال توسعه'],
  ]},
  org_admin: { name: 'مدیر سازمان', intro: 'مدیریت اعضا، واحدها، دعوت‌ها و فعالیت‌های سازمان.', groups: [
    ['اعضا و دعوت‌نامه‌ها','مدیریت عضویت‌ها و دعوت همکاران','/organizations','فعال'],
    ['واحدها و نقش‌ها','ساختار واحدها و سطح دسترسی اعضا','', 'در حال توسعه'],
    ['فعالیت و گزارش سازمان','پیگیری رویدادها و گزارش عملکرد','', 'در حال توسعه'],
  ]},
  lab_manager: { name: 'مدیر آزمایشگاه', intro: 'برنامه‌ریزی و کنترل عملیات آزمایشگاه، تجهیزات، ایمنی و کیفیت.', groups: [
    ['تجهیزات و نگهداری','شناسنامه تجهیزات، موجودی و رزرو منابع','/lab-management','فعال'],
    ['درخواست‌ها و برنامه آزمایش','صف درخواست‌ها، زمان‌بندی و تخصیص منابع','', 'در حال توسعه'],
    ['ایمنی و کیفیت','چک‌لیست ایمنی، مواد و رخدادها','', 'در حال توسعه'],
    ['بانک علمی مواد','اطلاعات مرجع مواد شیمیایی','/chemical-bank','فعال'],
  ]},
  researcher: { name: 'پژوهشگر', intro: 'مدیریت پروژه‌های پژوهشی، پروتکل‌ها، داده‌ها و نتایج.', groups: [
    ['پروژه‌های پژوهشی','نمای پروژه‌ها، اجراها و مستندات پژوهش','/research','فعال'],
    ['پروتکل‌ها و مستندات','روش اجرا، نسخه‌ها و مستندات آزمایش','', 'در حال توسعه'],
    ['داده و گزارش پژوهش','ثبت داده، تحلیل و خروجی پژوهشی','', 'در حال توسعه'],
    ['بانک علمی مواد','جست‌وجوی مشخصات و منابع مواد','/chemical-bank','فعال'],
  ]},
  teacher: { name: 'مدرس', intro: 'مدیریت کلاس‌ها، محتوای آموزشی، تمرین‌ها و ارزیابی فراگیران.', groups: [
    ['کلاس‌ها و فراگیران','ایجاد کلاس و مدیریت کد عضویت دانش‌آموزان','/teacher','فعال'],
    ['محتوای آموزشی','طراحی درس، آزمایش و محتوای راهنما','', 'در حال توسعه'],
    ['تمرین و ارزیابی','انتشار تکلیف و ثبت نمره و بازخورد','/teacher','فعال'],
  ]},
  student: { name: 'دانش‌آموز', intro: 'دسترسی به آزمایش‌های آموزشی، تمرین‌ها و مسیر یادگیری.', groups: [
    ['آزمایش‌های آموزشی','ورود به محیط آزمایش و سناریوهای هدایت‌شده','/student/virtual-lab','فعال'],
    ['تمرین‌ها و تکالیف','مشاهده تکالیف و ارسال پاسخ برای مدرس','/student','فعال'],
    ['پیشرفت یادگیری','سوابق، نتایج و بازخورد مدرس','', 'در حال توسعه'],
    ['بانک علمی مواد','مطالعه خواص و اطلاعات مواد','/chemical-bank','فعال'],
  ]},
  staff: { name: 'کارمند', intro: 'پیگیری وظایف و سفارش‌های ارجاع‌شده و ثبت مراحل انجام کار.', groups: [
    ['کارتابل وظایف و سفارش‌ها','مشاهده ارجاع‌ها و ثبت مرحله‌های کار','/staff/operations','فعال'],
    ['فضای سازمانی','مشاهده اطلاعات سازمانی مجاز','/organizations','فعال'],
    ['گزارش کار','ثبت گزارش روزانه و موانع انجام کار','', 'در حال توسعه'],
  ]},
  viewer: { name: 'مشاهده‌گر', intro: 'دسترسی فقط‌خواندنی به اطلاعاتی که در محدوده مجوز سازمانی قرار دارند.', groups: [
    ['اطلاعات سازمان','مشاهده اطلاعات و عضویت سازمانی','/organizations','فعال'],
    ['گزارش‌های مجاز','مشاهده گزارش‌های منتشرشده، منابع و پروژه‌های سازمان','/reports','فعال'],
    ['بانک علمی مواد','مشاهده اطلاعات مرجع علمی','/chemical-bank','فعال'],
  ]},
};

export default async function RoleWorkspacePage() {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  const config = roles[role];
  if (!config) {
    return <main className="workspace"><header className="workspace-header"><span className="eyebrow">ROLE WORKSPACE</span><h1>کارتابل در دسترس نیست</h1><p>برای نقش حساب شما هنوز پیکربندی کارتابل ثبت نشده است. با مدیر سامانه تماس بگیرید.</p></header></main>;
  }

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · PERSONAL WORKSPACE</span>
        <h1>کارتابل {config.name}</h1>
        <p>{config.intro}</p>
        <p>حساب: <strong>{claims.email || 'کاربر سامانه'}</strong> · نقش فعال: <strong>{config.name}</strong></p>
        <p className="finance-back-link"><Link href="/profile">تکمیل و ویرایش پروفایل کاربری ←</Link></p>
      </header>

      <nav className="workspace-toolbar" aria-label="انتخاب بخش‌های کارتابل">
        <details className="workspace-dropdown">
          <summary><span>▤</span> بخش‌های کارتابل <small>{config.groups.length} بخش</small></summary>
          <div className="workspace-dropdown-content">
            {config.groups.map(([title, description, href, status]) => (
              <div className="workspace-tool-row" key={title}>
                <span className="workspace-tool-icon" aria-hidden="true">{href ? '▦' : '◷'}</span>
                <span className="workspace-tool-copy"><strong>{title}</strong><small>{description}</small></span>
                <span className={href ? 'workspace-tool-status is-active' : 'workspace-tool-status'}>{status}</span>
                {href ? <Link href={href} className="workspace-tool-link">ورود ←</Link> : <span className="workspace-tool-link is-disabled">به‌زودی</span>}
              </div>
            ))}
          </div>
        </details>

        <details className="workspace-dropdown">
          <summary><span>✧</span> طراحی آزمایش و محصول <small>دستیار علمی</small></summary>
          <div className="workspace-dropdown-content workspace-dropdown-single">
            <p>درخواست یک آزمایش جدید یا توسعه محصول را ثبت کنید و با دستیار علمی برای تدوین طرح و پروتکل پیشنهادی گفتگو کنید.</p>
            <Link className="workspace-tool-link workspace-tool-primary" href="/experiment-studio">شروع طراحی آزمایش یا محصول ←</Link>
            <Link className="workspace-inline-link" href="/laboratory/experiments">فهرست مرکزی آزمایش‌های تکمیل‌شده</Link>
          </div>
        </details>

        <details className="workspace-dropdown workspace-lab-dropdown">
          <summary><span>⚗</span> آزمایشگاه مجازی <small>ورود به محیط سه‌بعدی</small></summary>
          <div className="workspace-dropdown-content workspace-dropdown-single">
            {['admin','sales_manager'].includes(role)
              ? <p>نقش مدیر کل و مدیر فروش به محیط اصلی آزمایشگاه مجازی دسترسی مستقیم ندارند.</p>
              : <><p>با انتخاب این بخش وارد محیط آزمایشگاه می‌شوید. سپس می‌توانید از راهنمای هوشمند بخواهید محیط، تجهیزات و مسیر آزمایش متناسب با نیازتان را آماده کند.</p><Link className="workspace-tool-link workspace-tool-primary" href="/laboratory">ورود به آزمایشگاه مجازی ←</Link></>}
          </div>
        </details>
      </nav>
    </main>
  );
}
