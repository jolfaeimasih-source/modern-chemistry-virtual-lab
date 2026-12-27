import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { createScientificProfile, createScientificUseCase } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const sourceLabel = {
  product_catalog: 'کاتالوگ محصولات',
  materials_catalog: 'مواد آزمایشگاهی',
  equipment_catalog: 'تجهیزات',
  external_store: 'فروشگاه بیرونی',
};
const statusLabel = { draft: 'پیش‌نویس', in_review: 'در انتظار بررسی', verified: 'تأیید علمی', published: 'منتشرشده', rejected: 'ردشده' };

const notices = {
  profile_invalid: 'نام محصول، شناسه منبع و نوع منبع را درست وارد کنید.',
  profile_save: 'ذخیره پروفایل انجام نشد؛ شناسه منبع تکراری یا دسترسی پایگاه داده را بررسی کنید.',
  usecase_invalid: 'شناسه انگلیسی مسیر باید مانند water-analysis یا titration باشد و عنوان هم الزامی است.',
  usecase_save: 'ثبت مسیر کاربردی انجام نشد؛ شناسه مسیر ممکن است تکراری باشد.',
};

export default async function ProductKnowledgePage({ searchParams }) {
  await requireRole(['admin']);
  const params = await searchParams;
  const supabase = await createClient();
  const [profiles, useCases, coverage, metrics] = await Promise.all([
    supabase.from('scientific_product_profiles').select('id,source_kind,external_source_key,canonical_name,scientific_summary,verification_status,updated_at').order('updated_at', { ascending: false }).limit(50),
    supabase.from('scientific_use_cases').select('id,slug,title,application_domain,validation_level,publication_status,updated_at').order('updated_at', { ascending: false }).limit(30),
    supabase.from('product_knowledge_catalog_coverage').select('source_kind,verification_status,profile_count,with_scientific_summary,with_operating_principle,with_safety_context'),
    supabase.from('product_knowledge_monthly_metrics').select('month,event_count,unique_users,unique_organizations'),
  ]);
  const errors = [profiles.error, useCases.error, coverage.error, metrics.error].filter(Boolean);
  const notice = params?.error ? notices[String(params.error)] : '';
  const saved = params?.saved === 'profile' ? 'پروفایل علمی محصول ذخیره شد و در وضعیت پیش‌نویس قرار گرفت.' : params?.saved === 'usecase' ? 'مسیر کاربردی ذخیره شد و تا زمان بررسی منتشر نمی‌شود.' : '';
  const profileRows = profiles.data ?? [];
  const useCaseRows = useCases.data ?? [];
  const totalEvents = (metrics.data ?? []).reduce((sum, row) => sum + Number(row.event_count ?? 0), 0);
  const totalOrganizations = new Set((metrics.data ?? []).map((row) => row.month + ':' + row.unique_organizations)).size;

  return (
    <main className="workspace intelligence-shell" dir="rtl">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · SCIENTIFIC PRODUCT KNOWLEDGE</span>
        <h1>دانش علمی محصولات و مسیرهای کاربرد</h1>
        <p>برای هر محصول، دانش فنی قابل استناد، کاربرد صنعتی، الزامات ایمنی و مسیرهای استفاده در آزمایشگاه تعریف می‌شود. انتشار عمومی فقط پس از بررسی علمی انجام خواهد شد.</p>
        <p><a href="/admin">بازگشت به پنل مدیریت</a> · <a href="/admin/catalog-sync">مشاهده کاتالوگ جمع‌آوری‌شده</a></p>
      </header>

      {saved && <div className="intelligence-notice is-success" role="status">{saved}</div>}
      {notice && <div className="intelligence-notice" role="alert">{notice}</div>}
      {errors.length > 0 && <div className="intelligence-notice">خواندن بخشی از گزارش‌ها ممکن نشد. اگر migration تازه اعمال شده، دسترسی مدیر و وضعیت viewها بررسی شود.</div>}

      <section className="intelligence-metrics">
        <article className="intelligence-metric"><span>پروفایل‌های علمی</span><strong>{number(profileRows.length)}</strong></article>
        <article className="intelligence-metric"><span>مسیرهای کاربردی</span><strong>{number(useCaseRows.length)}</strong></article>
        <article className="intelligence-metric"><span>رویدادهای ثبت‌شده</span><strong>{number(totalEvents)}</strong></article>
        <article className="intelligence-metric"><span>گروه‌های سازمانی در گزارش</span><strong>{number(totalOrganizations)}</strong></article>
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">PRODUCT SCIENCE PROFILE</span><h2>افزودن دانش علمی یک محصول</h2></div></div>
        <form action={createScientificProfile} className="intelligence-task-form">
          <label>نام علمی/تجاری محصول<input name="canonical_name" required minLength={2} maxLength={240} placeholder="مثلاً سدیم هیدروکسید گرید آزمایشگاهی" /></label>
          <label>نوع منبع<select name="source_kind" defaultValue="materials_catalog"><option value="materials_catalog">مواد آزمایشگاهی</option><option value="equipment_catalog">تجهیزات آزمایشگاهی</option><option value="product_catalog">کاتالوگ محصولات</option><option value="external_store">فروشگاه بیرونی</option></select></label>
          <label>شناسه ثابت محصول در منبع<input name="external_source_key" required minLength={2} maxLength={180} placeholder="کد کالا / SKU / شناسه پایدار منبع" /></label>
          <label>خلاصه علمی<textarea name="scientific_summary" rows={3} maxLength={4000} placeholder="ماهیت، ویژگی‌ها و نقش علمی محصول" /></label>
          <label>اصل عملکرد یا سازوکار<textarea name="operating_principle" rows={3} maxLength={4000} placeholder="محصول چگونه کار می‌کند یا چه نقشی در فرایند دارد؟" /></label>
          <label>کاربردها<textarea name="applications" rows={2} maxLength={1200} placeholder="مثلاً تیتراسیون، تنظیم pH، کنترل کیفیت" /></label>
          <label>صنایع هدف<textarea name="industries" rows={2} maxLength={1200} placeholder="مثلاً آب و فاضلاب، غذایی، دارویی، پتروشیمی" /></label>
          <label>نکات ایمنی و محدودیت‌ها<textarea name="safety_context" rows={3} maxLength={4000} placeholder="خطرات، شرایط نگهداری، ناسازگاری‌ها و PPE؛ مستند و دقیق" /></label>
          <button type="submit" className="button-primary">ذخیره به‌صورت پیش‌نویس</button>
        </form>
        <p className="intelligence-muted">این فرم هنوز به فروشگاه میکسین متصل نیست. تا زمان تأیید API و شناسه‌های پایدار آن، شناسه کالا را از منبع معتبر وارد کنید؛ هیچ قیمت یا موجودی فروشگاه تغییر نمی‌کند.</p>
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">APPLICATION PATHWAY</span><h2>تعریف مسیر کاربردی یا سناریوی آزمایش</h2></div></div>
        <form action={createScientificUseCase} className="intelligence-task-form">
          <label>عنوان مسیر<input name="title" required minLength={2} maxLength={240} placeholder="مثلاً سنجش سختی آب با تیتراسیون" /></label>
          <label>شناسه انگلیسی یکتا<input name="slug" required maxLength={100} placeholder="water-hardness-titration" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
          <label>حوزه کاربرد<input name="application_domain" maxLength={120} placeholder="آنالیز آب، کنترل کیفیت، آموزش" /></label>
          <label>خلاصه و هدف<textarea name="summary" rows={3} maxLength={3000} /></label>
          <label>گام‌های پیشنهادی (هر گام در یک خط)<textarea name="ordered_steps" rows={5} maxLength={4000} placeholder="هدف و پیش‌نیازها را مشخص کنید&#10;مواد و تجهیزات لازم را تعیین کنید&#10;روش ارزیابی نتیجه را تعریف کنید" /></label>
          <label>ملاحظات ایمنی و محدودیت‌ها<textarea name="safety_notes" rows={3} maxLength={3000} /></label>
          <button type="submit" className="button-primary">ذخیره مسیر به‌صورت پیش‌نویس</button>
        </form>
        <p className="intelligence-muted">مسیرهای ثبت‌شده فعلاً مفهومی هستند و به‌عنوان روش استاندارد یا دستورالعمل تأییدشده معرفی نمی‌شوند. برای انتشار، بررسی متخصص و اتصال به پروتکل آزمایش معتبر لازم است.</p>
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">SCIENTIFIC CATALOG</span><h2>پروفایل‌های علمی ثبت‌شده</h2></div></div>
        {profileRows.length === 0 ? <p className="intelligence-empty">هنوز پروفایل علمی ثبت نشده است.</p> : profileRows.map((item) => (
          <article className="intelligence-list-row" key={item.id}>
            <div><strong>{item.canonical_name}</strong><small>{sourceLabel[item.source_kind] ?? item.source_kind} · شناسه: {item.external_source_key} · {item.scientific_summary || 'خلاصه علمی تکمیل نشده'}</small></div>
            <span className="intelligence-state">{statusLabel[item.verification_status] ?? item.verification_status}</span>
          </article>
        ))}
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">USE CASE LIBRARY</span><h2>مسیرهای کاربردی ثبت‌شده</h2></div></div>
        {useCaseRows.length === 0 ? <p className="intelligence-empty">هنوز مسیر کاربردی ثبت نشده است.</p> : useCaseRows.map((item) => (
          <article className="intelligence-list-row" key={item.id}>
            <div><strong>{item.title}</strong><small>{item.slug} · {item.application_domain || 'حوزه تعیین نشده'} · سطح اعتبار: {item.validation_level === 'concept' ? 'مفهومی' : item.validation_level}</small></div>
            <span className="intelligence-state">{item.publication_status === 'draft' ? 'پیش‌نویس' : item.publication_status}</span>
          </article>
        ))}
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">CATALOG COVERAGE</span><h2>پوشش دانش علمی کاتالوگ</h2></div></div>
        {(coverage.data ?? []).length === 0 ? <p className="intelligence-empty">گزارش پوشش پس از ثبت پروفایل‌ها نمایش داده می‌شود.</p> : (coverage.data ?? []).map((row) => (
          <article className="intelligence-list-row" key={row.source_kind + row.verification_status}>
            <div><strong>{sourceLabel[row.source_kind] ?? row.source_kind} · {statusLabel[row.verification_status] ?? row.verification_status}</strong><small>خلاصه علمی: {number(row.with_scientific_summary)} · اصل عملکرد: {number(row.with_operating_principle)} · نکات ایمنی: {number(row.with_safety_context)}</small></div>
            <span className="intelligence-state">{number(row.profile_count)} پروفایل</span>
          </article>
        ))}
      </section>
    </main>
  );
}
