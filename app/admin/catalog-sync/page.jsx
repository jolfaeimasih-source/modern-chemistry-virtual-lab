import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { syncMiksinStoreCatalog } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const statusLabel = {
  running: 'در حال اجرا',
  completed: 'تکمیل‌شده',
  completed_with_warnings: 'تکمیل با هشدار',
  failed: 'ناموفق',
};

export default async function CatalogSyncPage({ searchParams }) {
  await requireRole(['admin']);
  const params = await searchParams;
  const supabase = await createClient();
  const [runs, items] = await Promise.all([
    supabase.from('store_catalog_sync_runs').select('id,status,pages_fetched,products_received,products_upserted,variants_received,error_summary,started_at,completed_at').order('started_at', { ascending: false }).limit(10),
    supabase.from('store_catalog_items').select('id,external_id,title,sku,brand,category,price_amount,price_currency,availability,image_url,product_url,has_variants,last_synced_at').order('last_synced_at', { ascending: false }).limit(100),
  ]);
  const runRows = runs.data ?? [];
  const productRows = items.data ?? [];
  const runError = params?.error === 'sync' ? 'همگام‌سازی انجام نشد. نشست مدیر، Secret با نام MIKSIN_API_KEY و گزارش تابع را بررسی کنید.' : '';
  const queryError = runs.error || items.error;
  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · STORE ↔ VIRTUAL LAB</span>
        <h1>اتصال کاتالوگ فروشگاه به آزمایشگاه مجازی</h1>
        <p>کاتالوگ رسمی مدرن شیمی اسپادانا از API میکسین خوانده و به‌صورت آینهٔ داخلی در آزمایشگاه ذخیره می‌شود. این فرایند فقط خواندنی است و هیچ محصول، قیمت یا موجودی‌ای را در فروشگاه تغییر نمی‌دهد.</p>
        <p><a href="/admin">بازگشت به پنل مدیریت</a></p>
      </header>
      {runError && <div className="intelligence-notice">{runError}</div>}
      {queryError && <div className="intelligence-notice">خواندن کاتالوگ کامل نیست. ابتدا migration اتصال فروشگاه را روی پروژه آزمایشگاه اعمال کنید.</div>}
      <section className="intelligence-section">
        <div className="intelligence-section-heading">
          <div><span className="eyebrow">READ-ONLY STORE API</span><h2>همگام‌سازی کاتالوگ میکسین</h2></div>
        </div>
        <form action={syncMiksinStoreCatalog} className="intelligence-task-form">
          <label>حداکثر تعداد صفحهٔ محصولات
            <select name="max_pages" defaultValue="5">
              <option value="1">۱ صفحه</option>
              <option value="2">۲ صفحه</option>
              <option value="5">۵ صفحه</option>
              <option value="10">۱۰ صفحه</option>
              <option value="20">۲۰ صفحه</option>
            </select>
          </label>
          <button type="submit" className="button-primary">دریافت و همگام‌سازی محصولات فروشگاه</button>
        </form>
        <p className="intelligence-muted">اطلاعات پایه، شناسهٔ پایدار، SKU، برند، دسته‌بندی، قیمت نمایشی، تصویر، وضعیت موجودی و تنوع‌ها در پایگاه آزمایشگاه ثبت می‌شوند. قیمت‌ها صرفاً snapshot هستند و هیچ عملیات نوشتن به فروشگاه وجود ندارد.</p>
        <div className="intelligence-list-row">
          <div><strong>محصولات آینه‌شده</strong><small>آخرین ۱۰۰ محصول همگام‌شده</small></div>
          <strong>{number(productRows.length)}</strong>
        </div>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">SYNC HISTORY</span><h2>سوابق همگام‌سازی</h2></div></div>
        {runRows.length === 0 ? <p className="intelligence-empty">هنوز اجرای همگام‌سازی ثبت نشده است.</p> : runRows.map((run) => (
          <article className="intelligence-list-row" key={run.id}>
            <div>
              <strong>{statusLabel[run.status] ?? run.status}</strong>
              <small>{new Date(run.started_at).toLocaleString('fa-IR')} · صفحات: {number(run.pages_fetched)} · محصولات دریافتی: {number(run.products_received)} · ثبت‌شده: {number(run.products_upserted)} · تنوع‌ها: {number(run.variants_received)}</small>
              {Array.isArray(run.error_summary) && run.error_summary.length > 0 && <small>{run.error_summary.join('، ')}</small>}
            </div>
            <span className="intelligence-state">{run.id.slice(0, 8)}</span>
          </article>
        ))}
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">STORE PRODUCTS</span><h2>محصولات دریافت‌شده از فروشگاه</h2></div><span className="intelligence-muted">{number(productRows.length)} مورد اخیر</span></div>
        {productRows.length === 0 ? <p className="intelligence-empty">هنوز محصولی در کاتالوگ آزمایشگاه ثبت نشده است.</p> : productRows.map((item) => (
          <article className="intelligence-list-row" key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <small>{[item.brand,item.sku,item.category,item.price_amount === null ? null : number(item.price_amount),item.price_currency,item.availability,item.has_variants ? 'دارای تنوع' : null].filter(Boolean).join(' · ') || 'اطلاعات تکمیلی در API فروشگاه'}</small>
              <small>شناسه فروشگاه: {item.external_id} · بروزرسانی: {new Date(item.last_synced_at).toLocaleString('fa-IR')}</small>
            </div>
            {item.product_url ? <a href={item.product_url} target="_blank" rel="noreferrer">مشاهده در فروشگاه</a> : <span className="intelligence-state">ثبت‌شده</span>}
          </article>
        ))}
      </section>
    </main>
  );
}
