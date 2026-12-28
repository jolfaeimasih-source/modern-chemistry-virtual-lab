import { requireRole } from '../../../lib/auth/guards';

const categories = [
  { title: 'شیمی عمومی', text: 'محلول‌ها، اسید و باز و واکنش‌های پایه', items: [{ name: 'تیتراسیون اسید قوی و باز قوی', href: '/student/virtual-lab/titration', status: 'آماده اجرا', available: true }] },
  { title: 'شیمی تجزیه', text: 'اندازه‌گیری کمی و کیفی مواد', items: [{ name: 'تیتراسیون اسید و باز', href: '/student/virtual-lab/titration', status: 'آماده اجرا', available: true }, { name: 'طیف‌سنجی مرئی فرابنفش', status: 'در برنامه توسعه' }] },
  { title: 'شیمی آلی', text: 'ساختار، خواص و واکنش ترکیبات کربنی', items: [{ name: 'شناسایی گروه‌های عاملی', status: 'در برنامه توسعه' }] },
  { title: 'شیمی معدنی', text: 'ترکیبات و واکنش‌های معدنی', items: [{ name: 'تعادل کمپلکس‌های فلزی', status: 'در برنامه توسعه' }] },
  { title: 'شیمی فیزیک', text: 'تعادل، انرژی و سینتیک واکنش‌ها', items: [{ name: 'سینتیک واکنش', status: 'در برنامه توسعه' }] },
];

export default async function VirtualLabCatalogPage() {
  await requireRole(['student']);
  return (
    <main className="workspace virtual-lab-shell">
      <a className="lab-back-link" href="/student">← پنل دانش‌آموز</a>
      <header className="workspace-header"><span className="eyebrow">VIRTUAL LAB · STUDENT</span><h1>کاتالوگ آزمایش‌ها</h1><p>آزمایش‌های اجرایی و مسیرهای توسعه در شاخه‌های شیمی</p></header>
      <section className="welcome-card" style={{marginBottom:20}}><h2>آزمایش جدیدی در ذهن دارید؟</h2><p>حتی اگر در کاتالوگ نیست، درخواست خود را ثبت کنید تا دستیار علمی به شما در طراحی آن کمک کند.</p><a className="submit" href="/experiment-studio">طراحی آزمایش جدید با هوش مصنوعی</a><p><a href="/laboratory/experiments">فهرست آزمایش‌های انجام‌شده</a></p></section>
      <div className="lab-category-grid">
        {categories.map((category) => <section className="lab-category-card" key={category.title}>
          <div className="lab-category-heading"><h2>{category.title}</h2><p>{category.text}</p></div>
          <ul>{category.items.map((item) => <li key={item.name} className="lab-catalog-item">
            <div><strong>{item.name}</strong><span className={item.available ? 'lab-status lab-status-ready' : 'lab-status'}>{item.status}</span></div>
            {item.available && <a className="lab-open-link" href={item.href}>ورود به آزمایش ←</a>}
          </li>)}</ul>
        </section>)}
      </div>
    </main>
  );
}
