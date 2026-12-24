import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { assignProductOrder } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : 'بدون مهلت';

export default async function AdminOperationsPage() {
  await requireRole(['admin']);
  const supabase = await createClient();
  const { data: orders, error } = await supabase
    .from('product_orders')
    .select('id,order_number,status,payment_status,total_amount,currency,created_at,order_items(id,title_snapshot,quantity,line_total),product_order_work_assignments(id,assigned_to,status,due_at,assignment_note,created_at)')
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · ORDER OPERATIONS</span>
        <h1>کارتابل سفارش‌ها و ارجاع کارکنان</h1>
        <p>مدیریت سفارش‌های ثبت‌شده در فروشگاه، تعیین مسئول پیگیری و مشاهدهٔ مهلت انجام.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیریت</Link>
      </header>

      <section className="finance-notice">
        این کارتابل از همان سفارش‌ها و تاریخچهٔ فروش موجود استفاده می‌کند و دفتر فروش یا حسابداری جداگانه‌ای نمی‌سازد. ثبت پرداخت و استرداد همچنان در مسیر مالی مستقل و کنترل‌شده باقی می‌ماند.
      </section>

      {error ? (
        <section className="finance-panel">
          <h2>زیرساخت گردش سفارش هنوز روی پایگاه داده فعال نشده است</h2>
          <p className="finance-empty">پس از بررسی و اجرای migration مربوط به کارتابل کارکنان در محیط آزمایشی، فهرست سفارش‌ها نمایش داده می‌شود.</p>
        </section>
      ) : (
        <section className="finance-panel">
          <div className="finance-panel-heading">
            <div><span className="eyebrow">LIVE ORDERS</span><h2>آخرین سفارش‌ها</h2></div>
            <span className="finance-status">{number(orders?.length)} سفارش</span>
          </div>
          {!orders?.length ? <p className="finance-empty">سفارشی برای نمایش وجود ندارد.</p> : (
            <div className="finance-partner-list">
              {orders.map((order) => {
                const active = (order.product_order_work_assignments || []).find((a) => ['assigned','accepted','in_progress'].includes(a.status));
                return (
                  <article className="finance-partner-row" key={order.id}>
                    <div className="order-ops-main">
                      <strong>{order.order_number}</strong>
                      <small>وضعیت: {order.status} · پرداخت: {order.payment_status}</small>
                      <small>{number(order.total_amount)} {order.currency} · {date(order.created_at)}</small>
                      {(order.order_items || []).map((item) => <small key={item.id}>{item.title_snapshot} × {number(item.quantity)}</small>)}
                      {active ? <small>مسئول فعلی: {active.assigned_to} · مهلت: {date(active.due_at)} · {active.status}</small> : <small>هنوز به کارمندی ارجاع نشده است.</small>}
                    </div>
                    <form className="order-ops-form" action={assignProductOrder}>
                      <input type="hidden" name="order_id" value={order.id} />
                      <label>شناسه کاربر کارمند</label>
                      <input name="employee_user_id" required placeholder="UUID حساب کارمند" />
                      <label>مهلت انجام</label>
                      <input name="due_at" type="datetime-local" />
                      <label>یادداشت ارجاع</label>
                      <input name="assignment_note" placeholder="مثلاً تماس با مشتری و آماده‌سازی کالا" />
                      <button className="submit" type="submit">ارجاع / تغییر مسئول</button>
                    </form>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
