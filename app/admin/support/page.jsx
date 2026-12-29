import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { updateSupportTicketStatus } from '../../support/actions';

const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : '—';
const statuses = [
  ['open', 'ثبت‌شده'], ['in_progress', 'در حال بررسی'], ['waiting_user', 'نیازمند پاسخ کاربر'],
  ['resolved', 'رفع‌شده'], ['closed', 'بسته‌شده'],
];
const priorities = { low: 'کم', normal: 'معمولی', high: 'زیاد', urgent: 'فوری' };

export default async function AdminSupportPage() {
  await requireRole(['admin', 'support']);
  const supabase = await createClient();
  const { data: tickets, error } = await supabase.from('support_tickets')
    .select('id,requester_user_id,organization_id,subject,description,priority,status,assigned_to,created_at,updated_at')
    .order('created_at', { ascending: false }).limit(100);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">SUPPORT OPERATIONS</span>
        <h1>کارتابل پشتیبانی کاربران</h1>
        <p>درخواست‌های ثبت‌شده را بررسی کنید و وضعیت رسیدگی را به‌روزرسانی کنید.</p>
        <div className="finance-back-link"><Link href="/admin">بازگشت به پنل مدیریت</Link></div>
      </header>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">INCOMING REQUESTS</span><h2>درخواست‌های ورودی</h2></div><span className="finance-status">{tickets?.length ?? 0} مورد</span></div>
        {error ? <p className="finance-empty">فهرست پشتیبانی در دسترس نیست. دسترسی پایگاه داده و migration پشتیبانی را بررسی کنید.</p> :
          !tickets?.length ? <p className="finance-empty">درخواست جدیدی ثبت نشده است.</p> :
          <div className="finance-partner-list">{tickets.map((ticket) => (
            <article className="finance-partner-row" key={ticket.id}>
              <div><strong>{ticket.subject}</strong>
                <small>کاربر: {ticket.requester_user_id}</small>
                {ticket.organization_id ? <small>سازمان: {ticket.organization_id}</small> : null}
                <small>اولویت: {priorities[ticket.priority] || ticket.priority} · وضعیت: {ticket.status}</small>
                <small>تاریخ ثبت: {date(ticket.created_at)} · آخرین تغییر: {date(ticket.updated_at)}</small>
                <p>{ticket.description}</p>
              </div>
              <form action={updateSupportTicketStatus} className="order-ops-form">
                <input type="hidden" name="ticketId" value={ticket.id} />
                <label>وضعیت رسیدگی</label>
                <select name="status" defaultValue={ticket.status}>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <button className="submit" type="submit">ثبت وضعیت</button>
              </form>
            </article>
          ))}</div>}
      </section>
    </main>
  );
}
