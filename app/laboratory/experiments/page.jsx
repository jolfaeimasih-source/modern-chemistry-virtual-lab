import Link from 'next/link';
import { requireUser } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const labels = {simulated:'شبیه‌سازی',physical:'فیزیکی',imported:'داده واردشده',experiment:'آزمایش',product_development:'توسعه محصول',analysis:'تحلیل',educational:'آموزشی'};

export default async function CompletedExperimentsPage() {
  await requireUser();
  const supabase = await createClient();
  const {data,error} = await supabase.from('experiment_directory_entries')
    .select('id,title,category,execution_mode,completed_at,listed_at')
    .order('completed_at',{ascending:false}).limit(100);
  return <main className="workspace finance-shell">
    <header className="workspace-header"><span className="eyebrow">MODERN CHEMISTRY · SHARED LAB DIRECTORY</span>
      <h1>فهرست مرکزی آزمایش‌های انجام‌شده</h1>
      <p>آزمایش‌هایی که اجرای آن‌ها تکمیل و ثبت شده است. این فهرست از آزمایش‌های پروژه‌ای و کاتالوگ تعاملی تغذیه می‌شود.</p>
      <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل</Link></div>
      <div className="finance-back-link"><Link href="/experiment-studio">ثبت آزمایش یا محصول جدید</Link></div>
    </header>
    {error ? <p className="finance-empty">فهرست بارگذاری نشد؛ اتصال و مجوز پایگاه داده را بررسی کنید.</p> :
      !data?.length ? <section className="finance-panel"><p className="finance-empty">هنوز اجرای تکمیل‌شده‌ای ثبت نشده است. پس از تکمیل نخستین آزمایش، آن در این فهرست ظاهر می‌شود.</p></section> :
      <section className="finance-panel"><div className="finance-panel-heading"><div><span className="eyebrow">COMPLETED RUNS</span><h2>{data.length} اجرای ثبت‌شده</h2></div></div>
        <div className="finance-partner-list">{data.map(item=><article className="finance-partner-row" key={item.id}>
          <div><strong>{item.title}</strong><small>{labels[item.category]||item.category} · {labels[item.execution_mode]||item.execution_mode} · تکمیل: {new Date(item.completed_at).toLocaleString('fa-IR')}</small></div>
          <span className="finance-state is-active">تکمیل‌شده</span>
        </article>)}</div>
      </section>}
    <div className="finance-notice">برای حفظ حریم خصوصی، این فهرست نام کاربر، شرح خصوصی پروژه، گفتگوی دستیار، داده خام و نتیجه تفصیلی را نشان نمی‌دهد. فقط فراداده پایه اجرای تکمیل‌شده نمایش داده می‌شود.</div>
  </main>;
}
