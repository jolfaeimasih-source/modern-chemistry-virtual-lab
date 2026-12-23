import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);

async function countRows(supabase, table, configure) {
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (configure) query = configure(query);
  const { count, error } = await query;
  return error ? null : count ?? 0;
}

export default async function FinancePage() {
  await requireRole(['admin']);
  const supabase = await createClient();

  const [partners, catalogLinks, quotes, contracts, purchaseOrders, receipts, lots, movements, recentResult] = await Promise.all([
    countRows(supabase, 'business_partners', (q) => q.in('partner_type', ['supplier', 'both'])),
    countRows(supabase, 'supplier_catalog_items'),
    countRows(supabase, 'supplier_quotes'),
    countRows(supabase, 'supplier_contracts'),
    countRows(supabase, 'purchase_orders'),
    countRows(supabase, 'goods_receipts'),
    countRows(supabase, 'inventory_lots'),
    countRows(supabase, 'stock_movements'),
    supabase
      .from('business_partners')
      .select('id, display_name, supplier_role, status, created_at')
      .in('partner_type', ['supplier', 'both'])
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  const recentPartners = recentResult.error ? [] : recentResult.data ?? [];
  const metrics = [
    { label: 'تأمین‌کنندگان ثبت‌شده', value: partners, note: 'تولیدکننده، واردکننده و توزیع‌کننده' },
    { label: 'ارتباط کالا و تأمین‌کننده', value: catalogLinks, note: 'مواد، محصولات و تجهیزات' },
    { label: 'استعلام‌های قیمت', value: quotes, note: 'با تاریخ اعتبار و شرایط خرید' },
    { label: 'قراردادهای تأمین', value: contracts, note: 'پیش‌نویس تا قرارداد فعال' },
    { label: 'سفارش‌های خرید', value: purchaseOrders, note: 'ثبت سفارش و پیگیری تأمین' },
    { label: 'رسیدهای کالا', value: receipts, note: 'دریافت و کنترل محموله' },
    { label: 'لات‌های انبار', value: lots, note: 'ردیابی بچ و تاریخ انقضا' },
    { label: 'گردش‌های موجودی', value: movements, note: 'دفتر تغییرات موجودی' },
  ];

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · ERP & BUSINESS INTELLIGENCE</span>
        <h1>مالی، فروش و زنجیره تأمین</h1>
        <p>مرکز مدیریتی ثبت خرید و فروش، تحلیل سود و ردیابی مواد تا آزمایشگاه مصرف‌کننده.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیریت</Link>
      </header>

      <div className="finance-notice">
        زیرساخت تأمین‌کنندگان و پایه خرید/انبار در پایگاه داده ایجاد شده است. آمار زیر مستقیماً از Supabase خوانده می‌شود؛
        ثبت گردش موجودی فقط از مسیرهای کنترل‌شده انجام خواهد شد. فاکتور، دفتر حسابداری و تحلیل سود در فازهای بعدی متصل می‌شوند.
      </div>

      <section className="finance-metrics" aria-label="آمار زیرساخت تأمین">
        {metrics.map((metric) => (
          <article className="finance-metric" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value === null ? '—' : number(metric.value)}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">SUPPLIER DIRECTORY</span>
            <h2>آخرین تأمین‌کنندگان</h2>
          </div>
          <span className="finance-status">اتصال زنده به پایگاه داده</span>
        </div>
        {recentPartners.length === 0 ? (
          <p className="finance-empty">هنوز تأمین‌کننده‌ای ثبت نشده است. پس از تکمیل فرم ثبت، اطلاعات در این بخش نمایش داده می‌شود.</p>
        ) : (
          <div className="finance-partner-list">
            {recentPartners.map((partner) => (
              <article className="finance-partner-row" key={partner.id}>
                <div>
                  <strong>{partner.display_name}</strong>
                  <small>{partner.supplier_role || 'نقش تأمین‌کننده تعیین نشده'}</small>
                </div>
                <span className={partner.status === 'active' ? 'finance-state is-active' : 'finance-state'}>
                  {partner.status === 'active' ? 'فعال' : partner.status}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">IMPLEMENTATION ROADMAP</span>
            <h2>بخش‌های سامانه</h2>
          </div>
        </div>
        <div className="finance-module-grid">
          <article><span className="finance-state is-active">زیرساخت اولیه</span><h3>تأمین‌کنندگان و استعلام قیمت</h3><p>ثبت تولیدکننده، واردکننده، کالاهای قابل تأمین، قیمت‌های پیشنهادی و قراردادها.</p></article>
          <article><span className="finance-state is-active">زیرساخت دیتابیس</span><h3>خرید و انبار</h3><p>جداول سفارش خرید، رسید کالا، لات، گردش موجودی و کنترل ارتباط سازمانی ایجاد شده‌اند؛ گردش‌ها تا تکمیل عملیات ثبت کنترل‌شده، فقط‌خواندنی هستند.</p></article>
          <article><span className="finance-state">مرحله بعد</span><h3>فروش و حسابداری</h3><p>اتصال سفارش‌های موجود به فاکتور، دریافت‌ها، مطالبات و دفتر مالی دوبل.</p></article>
          <article><span className="finance-state">مرحله بعد</span><h3>مصرف و هوش تجاری</h3><p>ردیابی مصرف بر اساس سازمان، آزمایشگاه و آزمایش؛ تحلیل سود و پیشنهاد خرید.</p></article>
        </div>
      </section>
    </main>
  );
}
