import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createSupportTicket } from './actions';

const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : '—';
const statuses = {
  open: 'ثبت‌شده',
  in_progress: 'در حال بررسی',
  waiting_user: 'نیازمند پاسخ شما',
  resolved: 'پاسخ داده‌شده / رفع‌شده',
  closed: 'بسته‌شده',
};
const priorities = { low: 'کم', normal: 'معمولی', high: 'زیاد', urgent: 'فوری' };

export default async function SupportPage({ searchParams }) {
  const claims = await requireUser();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: tickets, error } = await supabase.from('support_tickets')
    .select('id,subject,description,priority,status,created_at,updated_at')
    .eq('requester_user_id', claims.sub)
    .order('created_at', { ascending: false }).limit(50);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · USER SUPPORT</span>
        <h1>مرکز پشتیبانی</h1>
        <p>هر مشکل، خطا، پیشنهاد یا درخواست مرتبط با نرم‌افزار را از اینجا برای تیم پشتیبانی ارسال کنید و وضعیت آن را پیگیری کنید.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل</Link></div>
      </header>
      {params?.created ? <p className="finance-notice" role="status">درخواست شما با موفقیت ثبت شد و در فهرست پیگیری قرار گرفت.</p> : null}
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW REQUEST</span><h2>ثبت درخواست جدید</h2></div></div>
        <form action={createSupportTicket} className="finance-contract-form">
          <label>موضوع درخواست<input name="subject" required minLength={4} maxLength={160} placeholder="مثلاً مشکل ورود به آزمایشگاه مجازی" /></label>
          <label>اولویت
            <select name="priority" defaultValue="normal">
              <option value="low">کم</option><option value="normal">معمولی</option><option value="high">زیاد</option><option value="urgent">فوری</option>
            </select>
          </label>
          <label className="finance-contract-wide">شرح کامل مشکل یا درخواست<textarea name="description" rows={6} required minLength={10} maxLength={8000} placeholder="چه اتفاقی افتاده؟ در کدام بخش بودید؟ چه پیامی دیدید؟ هر جزئیاتی که به بررسی کمک می‌کند بنویسید." /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ارسال به پشتیبانی</button></div>
        </form>
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">MY REQUESTS</span><h2>درخواست‌های من</h2></div></div>
        {error ? <p className="finance-empty">سوابق درخواست‌ها بارگذاری نشد. می‌توانید ثبت درخواست جدید را امتحان کنید.</p> :
          !tickets?.length ? <p className="finance-empty">هنوز درخواستی ثبت نکرده‌اید.</p> :
          <div className="finance-partner-list">{tickets.map((ticket) => (
            <article className="finance-partner-row" key={ticket.id}>
              <div><strong>{ticket.subject}</strong><small>وضعیت: {statuses[ticket.status] || ticket.status} · اولویت: {priorities[ticket.priority] || ticket.priority}</small>
                <small>ثبت: {date(ticket.created_at)} · آخرین تغییر: {date(ticket.updated_at)}</small>
                <p>{ticket.description}</p>
              </div>
            </article>
          ))}</div>}
      </section>
    </main>
  );
}
