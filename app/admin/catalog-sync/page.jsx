import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { collectArianCatalog } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const statusLabel = {
  queued: 'در صف', running: 'در حال اجرا', completed: 'تکمیل‌شده',
  completed_with_warnings: 'تکمیل با هشدار', failed: 'ناموفق', cancelled: 'لغوشده',
};

export default async function CatalogSyncPage({ searchParams }) {
  await requireRole(['admin']);
  const params = await searchParams;
  const supabase = await createClient();
  const [sources, runs, observations] = await Promise.all([
    supabase.from('store_sync_sources').select('id,source_key,display_name,base_url,enabled').order('display_name'),
    supabase.from('store_sync_runs').select('id,status,pages_scanned,products_found,products_stored,created_at,summary,errors').order('created_at', { ascending: false }).limit(10),
    supabase.from('store_product_observations').select('id,title,brand,sku,price_text,price_currency,source_url,observed_at').order('observed_at', { ascending: false }).limit(30),
  ]);
  const runRows = runs.data ?? [];
  const productRows = observations.data ?? [];
  const errorText = params?.error === 'collect' ? 'جمع‌آوری انجام نشد. نشست مدیر، تنظیمات تابع و گزارش اجرا را بررسی کنید.' : '';
  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · CATALOG INTELLIGENCE</span>
        <h1>موتور جمع‌آوری کاتالوگ و قیمت</h1>
        <p>اطلاعات منابع مرجع ابتدا در فضای داخلی مدرن شیمی جمع‌آوری و بررسی می‌شود؛ هیچ قیمت فروشگاهی در این مرحله تغییر نمی‌کند.</p>
        <p><a href="/admin">بازگشت به پنل مدیریت</a></p>
      </header>
      {errorText && <div className="intelligence-notice">{errorText}</div>}
      {(sources.error || runs.error || observations.error) && <div className="intelligence-notice">خواندن اطلاعات موتور کامل نیست. وضعیت migration و دسترسی مدیر را بررسی کنید.</div>}
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">SOURCE COLLECTION</span><h2>منابع تعریف‌شده</h2></div></div>
        {(sources.data ?? []).map((source) => (
          <article className="intelligence-list-row" key={source.id}>
            <div><strong>{source.display_name}</strong><small>{source.base_url}</small></div>
            <span className={source.enabled ? 'intelligence-state is-enabled' : 'intelligence-state'}>{source.enabled ? 'فعال' : 'غیرفعال'}</span>
          </article>
        ))}
        <form action={collectArianCatalog} className="intelligence-task-form">
          <label>تعداد صفحات برای بررسی (حداکثر ۲۰)
            <select name="max_pages" defaultValue="8">
              <option value="5">۵ صفحه</option><option value="8">۸ صفحه</option><option value="12">۱۲ صفحه</option><option value="20">۲۰ صفحه</option>
            </select>
          </label>
          <button type="submit" className="button-primary">شروع جمع‌آوری آزمایشی از آریان تجهیز</button>
        </form>
        <p className="intelligence-muted">این اجرا فقط اطلاعات قابل‌استخراج را در پایگاه داده مدرن شیمی ذخیره می‌کند. تطبیق کالا، تبدیل واحد قیمت و ثبت در فروشگاه در مرحله بعد انجام می‌شود.</p>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">COLLECTION RUNS</span><h2>سوابق اجرا</h2></div></div>
        {runRows.length === 0 ? <p className="intelligence-empty">هنوز اجرایی ثبت نشده است.</p> : runRows.map((run) => (
          <article className="intelligence-list-row" key={run.id}>
            <div><strong>{statusLabel[run.status] ?? run.status}</strong><small>{new Date(run.created_at).toLocaleString('fa-IR')} · صفحات: {number(run.pages_scanned)} · محصولات: {number(run.products_stored)}</small></div>
            <span className="intelligence-state">{run.id.slice(0, 8)}</span>
          </article>
        ))}
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">STAGED PRODUCTS</span><h2>محصولات جمع‌آوری‌شده</h2></div><span className="intelligence-muted">{number(productRows.length)} مورد اخیر</span></div>
        {productRows.length === 0 ? <p className="intelligence-empty">هنوز محصولی جمع‌آوری نشده است.</p> : productRows.map((item) => (
          <article className="intelligence-list-row" key={item.id}>
            <div><strong>{item.title}</strong><small>{[item.brand,item.sku,item.price_text,item.price_currency].filter(Boolean).join(' · ') || 'اطلاعات تکمیلی در صفحه منبع'}</small></div>
            <a href={item.source_url} target="_blank" rel="noreferrer">منبع</a>
          </article>
        ))}
      </section>
    </main>
  );
}
