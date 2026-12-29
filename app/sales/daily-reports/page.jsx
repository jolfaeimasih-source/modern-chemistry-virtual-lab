import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { createCrmDailyReport, approveCrmDailyReport, retryCrmDailyReportAi } from './actions';
import LocalQwenReportProcessor from './local-qwen-processor';

const statusLabels = {
  captured: 'ثبت‌شده',
  queued: 'در صف تحلیل هوشمند',
  awaiting_ai: 'منتظر اتصال هوش مرکزی',
  review_required: 'آماده بررسی کارشناس',
  reviewed: 'بررسی‌شده',
  failed: 'تحلیل ناموفق؛ متن اصلی محفوظ است',
};

const dateLabel = (value) => value ? new Date(value + 'T12:00:00').toLocaleDateString('fa-IR') : '—';

export default async function SalesDailyReportsPage({ searchParams }) {
  const params = await searchParams;
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
  const role = claims.app_metadata?.role;
  const supabase = await createClient();
  const { data: reports, error } = await supabase
    .from('crm_daily_reports')
    .select('id,report_date,raw_report,author_name,author_id,processing_status,ai_summary,ai_output,created_at,reviewed_at')
    .order('report_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(40);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · SALES JOURNAL</span>
        <h1>گزارش روزانه کارشناسان فروش</h1>
        <p>گزارش مکالمه‌ها و فعالیت‌های روزانه را با زبان طبیعی بنویسید. متن اصلی همیشه محفوظ می‌ماند و خروجی هوش مصنوعی تا زمان تأیید، پیش‌نویس است.</p>
        <div className="finance-back-link"><Link href="/sales">بازگشت به CRM</Link></div>
      </header>

      {params?.submitted ? <p className="finance-notice">گزارش شما ثبت شد. متن اصلی در پرونده کاری محفوظ است و برای خلاصه‌سازی هوشمند در صف قرار گرفت.</p> : null}
      {params?.approved ? <p className="finance-notice">گزارش تأیید شد و تعامل‌ها و پیگیری‌های استخراج‌شده به تاریخچه مشترک CRM منتقل شدند.</p> : null}
      {params?.retried ? <p className="finance-notice">گزارش برای پردازش مجدد به صف هوش مرکزی ارسال شد.</p> : null}
      {params?.error === 'submit' ? <p className="finance-empty">ثبت گزارش انجام نشد. دوباره تلاش کنید.</p> : null}
      {params?.error === 'review' ? <p className="finance-empty">تأیید گزارش انجام نشد؛ وضعیت گزارش یا مجوز دسترسی را بررسی کنید.</p> : null}
      {params?.error === 'retry' ? <p className="finance-empty">ارسال مجدد گزارش انجام نشد؛ دسترسی و وضعیت هوش مرکزی را بررسی کنید.</p> : null}

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NATURAL LANGUAGE ENTRY</span><h2>ثبت گزارش با زبان خودتان</h2></div></div>
        <form action={createCrmDailyReport} className="finance-contract-form">
          <label>تاریخ گزارش<input type="date" name="reportDate" required defaultValue={new Date().toISOString().slice(0, 10)} /></label>
          <label className="finance-contract-wide">شرح فعالیت‌ها و مکالمات روزانه
            <textarea name="reportText" rows="9" minLength={20} maxLength={20000} required placeholder="مثلاً امروز با آقای جلالی از شرکت زرنوش درباره خرید دستگاه ... صحبت کردم. مشخصات و قیمت را ارسال کردم. مشتری گفت پیشنهاد را بررسی می‌کند و هفته آینده پاسخ می‌دهد." />
          </label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ثبت گزارش روزانه</button></div>
        </form>
        <p className="finance-notice">نام مشتری، شرکت، محصول، اطلاعات ردوبدل‌شده، قیمت یا پیش‌فاکتور، نتیجه مذاکره و اقدام بعدی باید فقط از متن شما استخراج شوند. سیستم بدون تأیید شما مشتری جدید یا فعالیت قطعی ایجاد نمی‌کند.</p>
        <p className="finance-notice">برای تحلیل هر گزارش می‌توانید Qwen را مستقیماً در مرورگر و روی همین دستگاه اجرا کنید. متن اصلی در سرور محفوظ می‌ماند و خروجی تا تأیید انسانی فقط پیش‌نویس است.</p>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">TEAM JOURNAL</span><h2>{role === 'sales' ? 'گزارش‌های ثبت‌شده من' : 'گزارش‌های تیم فروش'}</h2></div></div>
        {error ? <p className="finance-empty">بارگذاری گزارش‌ها با خطا روبه‌رو شد.</p> : !reports?.length ? <p className="finance-empty">هنوز گزارشی ثبت نشده است.</p> : (
          <div className="finance-partner-list">
            {reports.map((report) => {
              const parsed = report.ai_output || {};
              const interactions = Array.isArray(parsed.interactions) ? parsed.interactions : [];
              const missing = Array.isArray(parsed.missing_information) ? parsed.missing_information : [];
              return (
                <article className="finance-partner-row" key={report.id}>
                  <div>
                    <strong>{dateLabel(report.report_date)} · {report.author_name || 'کارشناس فروش'}</strong>
                    <small>{statusLabels[report.processing_status] || report.processing_status} · ثبت: {new Date(report.created_at).toLocaleString('fa-IR')}</small>
                    {report.ai_summary ? <p><strong>خلاصه هوشمند:</strong> {report.ai_summary}</p> : null}
                    {interactions.length ? (
                      <div className="workspace-dropdown-content">
                        <strong>تعامل‌های استخراج‌شده برای بررسی</strong>
                        {interactions.map((entry, index) => (
                          <div className="workspace-tool-row" key={index}>
                            <strong>{entry.subject || entry.company_name || 'تعامل استخراج‌شده'}</strong>
                            <small>{[entry.person_name, entry.company_name, entry.interaction_type].filter(Boolean).join(' · ')}</small>
                            {entry.offered_items ? <small>ارائه‌شده از طرف شرکت: {entry.offered_items}</small> : null}
                            {entry.customer_information_received ? <small>دریافتی از مشتری: {entry.customer_information_received}</small> : null}
                            {entry.company_information_sent ? <small>ارسالی به مشتری: {entry.company_information_sent}</small> : null}
                            {entry.outcome ? <small>نتیجه: {entry.outcome}</small> : null}
                            {entry.next_action || entry.follow_up_hint ? <small>اقدام بعدی: {entry.next_action || entry.follow_up_hint}</small> : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {missing.length ? <small>اطلاعات نیازمند تکمیل: {missing.join('، ')}</small> : null}
                    {report.processing_status === 'review_required' && interactions.length ? <form action={approveCrmDailyReport}><input type="hidden" name="reportId" value={report.id} /><button className="submit" type="submit">تأیید و ثبت در تاریخچه مشتریان و پیگیری‌ها</button></form> : null}
                    {['captured','queued','awaiting_ai','failed'].includes(report.processing_status) ? <LocalQwenReportProcessor reportId={report.id} preferredModel={process.env.LOCAL_AI_MODEL || 'qwen3.5-4b-local:latest'} /> : null}
                    {report.processing_status === 'reviewed' ? <small>تعامل‌های تأییدشده در تاریخچه مشترک مشتریان ثبت شده‌اند.</small> : null}
                    {['failed','awaiting_ai'].includes(report.processing_status) ? <form action={retryCrmDailyReportAi}><input type="hidden" name="reportId" value={report.id} /><button className="tab" type="submit">تلاش مجدد برای خلاصه‌سازی هوشمند</button></form> : null}
                    <details className="workspace-dropdown">
                      <summary>مشاهده متن اصلی گزارش</summary>
                      <div className="workspace-dropdown-content"><p>{report.raw_report}</p></div>
                    </details>
                  </div>
                  <span className="finance-state">{statusLabels[report.processing_status] || report.processing_status}</span>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
