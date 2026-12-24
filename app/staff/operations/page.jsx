import Link from 'next/link';
import { requireUser } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { recordProductOrderMilestone } from '../../admin/operations/actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : 'بدون مهلت';

const milestones = [
  ['accepted','پذیرش مسئولیت سفارش'],
  ['issue_reported','ثبت مشکل / مانع'],
  ['preparation_started','شروع آماده‌سازی'],
  ['preparation_finished','پایان آماده‌سازی'],
  ['packed','بسته‌بندی انجام شد'],
  ['shipment_recorded','ثبت ارسال'],
  ['follow_up','پیگیری مشتری'],
  ['delivery_confirmed','تأیید تحویل'],
];

export default async function StaffOperationsPage() {
  await requireUser();
  const supabase = await createClient();
  const { data: assignments, error } = await supabase
    .from('product_order_work_assignments')
    .select('id,status,due_at,assignment_note,created_at,product_orders(id,order_number,status,payment_status,total_amount,currency,order_items(id,title_snapshot,quantity,line_total)),product_order_work_events(id,milestone,note,created_at)')
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · STAFF WORKSPACE</span>
        <h1>کارتابل کاری من</h1>
        <p>سفارش‌های ارجاع‌شده، مهلت‌ها و ثبت مرحله‌های انجام کار.</p>
        <Link className="finance-back-link" href="/dashboard">بازگشت به داشبورد</Link>
      </header>

      {error ? (
        <section className="finance-panel">
          <h2>کارتابل هنوز فعال نشده است</h2>
          <p className="finance-empty">پس از فعال‌سازی زیرساخت گردش سفارش در پایگاه داده، سفارش‌های ارجاع‌شده در این بخش ظاهر می‌شوند.</p>
        </section>
      ) : !assignments?.length ? (
        <section className="finance-panel"><h2>فعلاً کاری به شما ارجاع نشده است</h2><p className="finance-empty">پس از ارجاع سفارش توسط مدیر، جزئیات و مهلت انجام آن را اینجا خواهید دید.</p></section>
      ) : (
        <section className="finance-panel">
          <div className="finance-panel-heading"><div><span className="eyebrow">MY ASSIGNMENTS</span><h2>فهرست ارجاع‌ها</h2></div></div>
          <div className="finance-partner-list">
            {assignments.map((assignment) => {
              const order = assignment.product_orders;
              return (
                <article className="finance-partner-row" key={assignment.id}>
                  <div className="order-ops-main">
                    <strong>{order?.order_number || 'سفارش'}</strong>
                    <small>وضعیت سفارش: {order?.status} · وضعیت کار: {assignment.status}</small>
                    <small>مهلت: {date(assignment.due_at)}</small>
                    {assignment.assignment_note ? <small>یادداشت مدیر: {assignment.assignment_note}</small> : null}
                    {(order?.order_items || []).map((item) => <small key={item.id}>{item.title_snapshot} × {number(item.quantity)}</small>)}
                    {(assignment.product_order_work_events || []).slice(0, 4).map((event) => <small key={event.id}>گزارش: {event.milestone} · {date(event.created_at)}{event.note ? ` · ${event.note}` : ''}</small>)}
                  </div>
                  {['assigned','accepted','in_progress'].includes(assignment.status) ? (
                    <form className="order-ops-form" action={recordProductOrderMilestone}>
                      <input type="hidden" name="assignment_id" value={assignment.id} />
                      <label>مرحلهٔ کاری</label>
                      <select name="milestone" required defaultValue="accepted">
                        {milestones.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                      <label>گزارش کوتاه</label>
                      <input name="event_note" placeholder="شرح اقدام یا نتیجه" />
                      <button className="submit" type="submit">ثبت مرحله</button>
                    </form>
                  ) : <span className="finance-state">این ارجاع بسته شده است</span>}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
