import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const money = (value, currency) => `${number(value)} ${currency || ''}`.trim();

async function countRows(supabase, table, configure) {
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (configure) query = configure(query);
  const { count, error } = await query;
  return error ? null : count ?? 0;
}

export default async function FinancePage() {
  await requireRole(['admin']);
  const supabase = await createClient();

  const [
    partners, catalogLinks, quotes, contracts,
    purchaseOrders, goodsReceipts, inventoryLots, stockMovements,
    invoices, creditNotes, journalEntries, paymentAllocations, paymentRefunds, bankStatements, returnReceipts,
    recentPartnerResult, recentOrderResult, recentInvoiceResult, recentRefundResult,
  ] = await Promise.all([
    countRows(supabase, 'business_partners', (q) => q.in('partner_type', ['supplier', 'both'])),
    countRows(supabase, 'supplier_catalog_items'),
    countRows(supabase, 'supplier_quotes'),
    countRows(supabase, 'supplier_contracts'),
    countRows(supabase, 'purchase_orders'),
    countRows(supabase, 'goods_receipts'),
    countRows(supabase, 'inventory_lots'),
    countRows(supabase, 'stock_movements'),
    countRows(supabase, 'sales_invoices'),
    countRows(supabase, 'sales_credit_notes'),
    countRows(supabase, 'journal_entries', (q) => q.eq('status', 'posted')),
    countRows(supabase, 'payment_allocations'),
    countRows(supabase, 'payment_refunds'),
    countRows(supabase, 'bank_statement_imports', (q) => q.eq('status', 'reconciled')),
    countRows(supabase, 'sales_return_stock_receipts'),
    supabase
      .from('business_partners')
      .select('id, display_name, supplier_role, status, created_at')
      .in('partner_type', ['supplier', 'both'])
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('purchase_orders')
      .select('id, purchase_order_number, status, total_amount, currency, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('sales_invoices')
      .select('id, invoice_number, status, total_amount, currency, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('payment_refunds')
      .select('id, amount, currency, status, reason, requested_at')
      .order('requested_at', { ascending: false })
      .limit(6),
  ]);

  const recentPartners = recentPartnerResult.error ? [] : recentPartnerResult.data ?? [];
  const recentOrders = recentOrderResult.error ? [] : recentOrderResult.data ?? [];
  const recentInvoices = recentInvoiceResult.error ? [] : recentInvoiceResult.data ?? [];
  const recentRefunds = recentRefundResult.error ? [] : recentRefundResult.data ?? [];
  const metrics = [
    { label: 'تأمین‌کنندگان ثبت‌شده', value: partners, note: 'تولیدکننده، واردکننده و توزیع‌کننده' },
    { label: 'ارتباط کالا و تأمین‌کننده', value: catalogLinks, note: 'مواد، محصولات و تجهیزات' },
    { label: 'استعلام‌های قیمت', value: quotes, note: 'با تاریخ اعتبار و شرایط خرید' },
    { label: 'قراردادهای تأمین', value: contracts, note: 'پیش‌نویس تا قرارداد فعال' },
    { label: 'سفارش‌های خرید', value: purchaseOrders, note: 'ثبت و پیگیری سفارش تأمین' },
    { label: 'رسیدهای دریافت', value: goodsReceipts, note: 'ثبت دریافت و کنترل کیفیت' },
    { label: 'لات‌های انبار', value: inventoryLots, note: 'ردیابی سری ساخت و انقضا' },
    { label: 'گردش‌های موجودی', value: stockMovements, note: 'دفتر تغییرات مقدار موجودی' },
    { label: 'فاکتورهای فروش', value: invoices, note: 'متصل به سفارش کالا و خدمات' },
    { label: 'برگشت‌های فروش', value: creditNotes, note: 'اسناد اصلاحی و برگشت' },
    { label: 'اسناد روزنامه قطعی', value: journalEntries, note: 'ثبت‌های متوازن بدهکار و بستانکار' },
    { label: 'تخصیص‌های پرداخت', value: paymentAllocations, note: 'تطبیق دریافت با فاکتور' },
    { label: 'درخواست‌های استرداد', value: paymentRefunds, note: 'درخواست و نتیجهٔ تأییدشدهٔ درگاه' },
    { label: 'صورت‌حساب‌های بانکی تطبیق‌شده', value: bankStatements, note: 'همه ردیف‌ها تطبیق و قطعی شده‌اند' },
    { label: 'رسیدهای برگشت کالا', value: returnReceipts, note: 'تفکیک مقدار پذیرفته و مردود' },
  ];

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · ERP & BUSINESS INTELLIGENCE</span>
        <h1>مالی، فروش و زنجیره تأمین</h1>
        <p>مرکز مدیریتی ثبت خرید و فروش، تحلیل سود و ردیابی مواد تا آزمایشگاه مصرف‌کننده.</p>
        <Link className="finance-back-link" href="/admin">بازگشت به پنل مدیریت</Link>
        <Link className="finance-back-link" href="/admin/finance/contracts">مدیریت قراردادهای تأمین و ثبت پیش‌نویس</Link>
      </header>

      <div className="finance-notice">
        زیرساخت خرید و موجودی، فاکتور و برگشت فروش، تخصیص پرداخت، ثبت درخواست استرداد، تطبیق صورت‌حساب بانکی و دفتر روزنامه دوبل ایجاد شده است. ثبت استرداد فقط پس از تأیید واقعی درگاه قطعی می‌شود؛ سامانه به‌تنهایی پول جابه‌جا نمی‌کند.
      </div>

      <section className="finance-metrics" aria-label="آمار مالی و زنجیره تأمین">
        {metrics.map((metric) => (
          <article className="finance-metric" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value === null ? '—' : number(metric.value)}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">PURCHASE ORDERS</span>
            <h2>آخرین سفارش‌های خرید</h2>
          </div>
          <span className="finance-status">اتصال زنده به Supabase</span>
        </div>
        {recentOrders.length === 0 ? (
          <p className="finance-empty">هنوز سفارش خریدی ثبت نشده است.</p>
        ) : (
          <div className="finance-partner-list">
            {recentOrders.map((order) => (
              <article className="finance-partner-row" key={order.id}>
                <div>
                  <strong>{order.purchase_order_number}</strong>
                  <small>{money(order.total_amount, order.currency)} · {new Date(order.created_at).toLocaleDateString('fa-IR')}</small>
                </div>
                <span className="finance-state">{order.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">SALES INVOICES</span>
            <h2>آخرین فاکتورهای فروش</h2>
          </div>
        </div>
        {recentInvoices.length === 0 ? (
          <p className="finance-empty">هنوز فاکتور فروشی ثبت نشده است.</p>
        ) : (
          <div className="finance-partner-list">
            {recentInvoices.map((invoice) => (
              <article className="finance-partner-row" key={invoice.id}>
                <div>
                  <strong>{invoice.invoice_number}</strong>
                  <small>{money(invoice.total_amount, invoice.currency)} · {new Date(invoice.created_at).toLocaleDateString('fa-IR')}</small>
                </div>
                <span className="finance-state">{invoice.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">PAYMENT REFUNDS</span>
            <h2>آخرین درخواست‌های استرداد</h2>
          </div>
        </div>
        {recentRefunds.length === 0 ? (
          <p className="finance-empty">هنوز درخواست استردادی ثبت نشده است.</p>
        ) : (
          <div className="finance-partner-list">
            {recentRefunds.map((refund) => (
              <article className="finance-partner-row" key={refund.id}>
                <div>
                  <strong>{money(refund.amount, refund.currency)}</strong>
                  <small>{refund.reason}</small>
                </div>
                <span className="finance-state">{refund.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">SUPPLIER DIRECTORY</span>
            <h2>آخرین تأمین‌کنندگان</h2>
          </div>
        </div>
        {recentPartners.length === 0 ? (
          <p className="finance-empty">هنوز تأمین‌کننده‌ای ثبت نشده است.</p>
        ) : (
          <div className="finance-partner-list">
            {recentPartners.map((partner) => (
              <article className="finance-partner-row" key={partner.id}>
                <div>
                  <strong>{partner.display_name}</strong>
                  <small>{partner.supplier_role || 'نقش تأمین‌کننده تعیین نشده'}</small>
                </div>
                <span className={partner.status === 'active' ? 'finance-state is-active' : 'finance-state'}>
                  {partner.status === 'active' ? 'فعال' : partner.status}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div>
            <span className="eyebrow">IMPLEMENTATION ROADMAP</span>
            <h2>بخش‌های سامانه</h2>
          </div>
        </div>
        <div className="finance-module-grid">
          <article><span className="finance-state is-active">زیرساخت موجود</span><h3>تأمین‌کنندگان و استعلام قیمت</h3><p>ثبت تولیدکننده، واردکننده، کالاهای قابل تأمین، قیمت‌های پیشنهادی و قراردادها.</p></article>
          <article><span className="finance-state is-active">زیرساخت موجود</span><h3>سفارش خرید و انبار</h3><p>سفارش خرید، رسید کالا، بچ/لات، کنترل کیفیت و دفتر گردش موجودی؛ تکمیل گردش امن دریافت در فاز جاری.</p></article>
          <article><span className="finance-state is-active">زیرساخت ایجاد شد</span><h3>فروش، پرداخت و تطبیق بانکی</h3><p>فاکتور، برگشت، تخصیص پرداخت، درخواست و تأیید استرداد، تطبیق صورت‌حساب و ثبت دوبل.</p></article>
          <article><span className="finance-state">مرحله بعد</span><h3>مصرف و هوش تجاری</h3><p>ردیابی مصرف بر اساس سازمان، آزمایشگاه و آزمایش؛ تحلیل سود و پیشنهاد خرید.</p></article>
        </div>
      </section>
    </main>
  );
}
