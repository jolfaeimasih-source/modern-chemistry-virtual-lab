import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createExperimentProject } from './actions';

const allowedRoles = ['sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer'];

export default async function ExperimentStudioPage() {
  const claims = await requireUser();
  if (!allowedRoles.includes(claims.app_metadata?.role)) return <main className="workspace"><h1>این بخش برای نقش حساب شما فعال نیست.</h1></main>;
  const supabase = await createClient();
  const { data } = await supabase.from('research_projects')
    .select('id,title,project_type,status,created_at')
    .eq('owner_user_id',claims.sub).order('created_at',{ascending:false}).limit(30);
  return <main className="workspace finance-shell">
    <header className="workspace-header">
      <span className="eyebrow">MODERN CHEMISTRY · AI EXPERIMENT STUDIO</span>
      <h1>طراحی آزمایش و محصول با هوش مصنوعی</h1>
      <p>ایده یا مسئله خود را با زبان ساده بنویسید؛ پروژه خصوصی شما ایجاد می‌شود و می‌توانید با دستیار علمی درباره نیازها، محدودیت‌ها، روش پیشنهادی و آزمون‌های کنترل کیفیت گفتگو کنید.</p>
      <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل</Link></div>
      <div className="finance-back-link"><Link href="/laboratory/experiments">فهرست مرکزی آزمایش‌های تکمیل‌شده</Link></div>
    </header>
    <section className="finance-panel">
      <div className="finance-panel-heading"><div><span className="eyebrow">NEW PROJECT</span><h2>درخواست جدید</h2></div></div>
      <form action={createExperimentProject} className="finance-contract-form">
        <label>عنوان درخواست<input name="title" required minLength="2" maxLength="180" placeholder="مثلاً طراحی شامپو برای موهای خشک"/></label>
        <label>نوع پروژه<select name="projectType" defaultValue="product_development">
          <option value="experiment">طراحی آزمایش جدید</option><option value="product_development">توسعه محصول</option>
          <option value="analysis">تحلیل و شناسایی</option><option value="educational">آزمایش آموزشی</option>
        </select></label>
        <label className="finance-contract-wide">چه چیزی می‌خواهید انجام دهید؟<textarea name="request" required minLength="8" maxLength="5000" rows="5" placeholder="هدف، ویژگی‌های مورد انتظار، مواد یا تجهیزات در دسترس، محدودیت هزینه و هر نکته‌ای که می‌دانید را توضیح دهید. اگر اطلاعاتی ندارید، همان را بنویسید تا دستیار سؤال بپرسد."/></label>
        <div className="finance-contract-wide"><button className="submit" type="submit">ایجاد پروژه و شروع گفتگو با دستیار علمی</button></div>
      </form>
    </section>
    <section className="finance-panel">
      <div className="finance-panel-heading"><div><span className="eyebrow">MY PROJECTS</span><h2>درخواست‌های من</h2></div></div>
      {!data?.length ? <p className="finance-empty">هنوز پروژه‌ای ایجاد نکرده‌اید.</p> : <div className="finance-partner-list">
        {data.map((item)=><article className="finance-partner-row" key={item.id}>
          <div><strong>{item.title}</strong><small>{item.project_type} · {new Date(item.created_at).toLocaleDateString('fa-IR')}</small></div>
          <Link href={'/experiment-studio/'+item.id}>ادامه پروژه ←</Link>
        </article>)}
      </div>}
    </section>
    <div className="finance-notice">پاسخ‌های هوش مصنوعی و روش‌های تولیدشده پیش‌نویس هستند؛ استاندارد یا ایمن‌بودن آن‌ها مفروض نیست. اجرای فیزیکی فقط پس از تکمیل و تأیید ارزیابی ایمنی و بازبینی مسئول مجاز است.</div>
  </main>;
}
