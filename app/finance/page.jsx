import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createOrganizationFinancePeriod, createOrganizationInvoice, postOrganizationInvoice } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const money = (value, currency) => [number(value), currency].filter(Boolean).join(' ');
const date = (value) => value ? new Date(value).toLocaleDateString('fa-IR') : '—';

async function countRows(supabase, table, organizationIds, configure) {
  let query = supabase.from(table).select('id', { count: 'exact', head: true }).in('organization_id', organizationIds);
  if (configure) query = configure(query);
  const { count, error } = await query;
  return error ? null : count ?? 0;
}

export default async function OrganizationFinancePage() {
  const claims = await requireUser();
  const supabase = await createClient();
  const permittedRoles = ['owner', 'org_admin', 'billing_manager'];
  const { data: memberships, error: membershipError } = await supabase
    .from('organization_members')
    .select('organization_id, member_role')
    .eq('user_id', claims.sub)
    .eq('membership_status', 'active')
    .in('member_role', permittedRoles);

  if (membershipError || !memberships?.length) redirect('/workspace');

  const membershipIds = [...new Set(memberships.map((item) => item.organization_id))];
  const { data: organizations, error: organizationsError } = await supabase
    .from('organizations')
    .select('id, display_name, status')
    .in('id', membershipIds)
    .eq('status', 'active')
    .order('display_name');

  if (organizationsError || !organizations?.length) redirect('/workspace');
  const organizationIds = organizations.map((item) => item.id);
  const today = new Date().toISOString().slice(0, 10);

  const [
    invoices, openInvoices, purchaseOrders, postedEntries, openPeriods,
    pendingBankImports, expiredLots, recentInvoicesResult,
    recentOrdersResult, recentEntriesResult, recentBankResult,
    periodsResult, organizationOrdersResult, organizationInvoicesResult,
  ] = await Promise.all([
    countRows(supabase, 'sales_invoices', organizationIds),
    countRows(supabase, 'sales_invoices', organizationIds, (q) => q.in('status', ['issued', 'partially_paid'])),
    countRows(supabase, 'purchase_orders', organizationIds),
    countRows(supabase, 'journal_entries', organizationIds, (q) => q.eq('status', 'posted')),
    countRows(supabase, 'finance_periods', organizationIds, (q) => q.eq('status', 'open')),
    countRows(supabase, 'bank_statement_imports', organizationIds, (q) => q.eq('status', 'imported')),
    countRows(supabase, 'inventory_lots', organizationIds, (q) => q.lt('expires_on', today)),
    supabase.from('sales_invoices')
      .select('id, invoice_number, status, total_amount, currency, due_on, created_at, organization_id')
      .in('organization_id', organizationIds).order('created_at', { ascending: false }).limit(8),
    supabase.from('purchase_orders')
      .select('id, purchase_order_number, status, total_amount, currency, expected_on, created_at, organization_id')
      .in('organization_id', organizationIds).order('created_at', { ascending: false }).limit(8),
    supabase.from('journal_entries')
      .select('id, entry_number, entry_date, description, status, total_debit, currency, organization_id')
      .in('organization_id', organizationIds).order('entry_date', { ascending: false }).limit(8),
    supabase.from('bank_statement_imports')
      .select('id, bank_account_label, currency, starts_on, ends_on, status, created_at, organization_id')
      .in('organization_id', organizationIds).order('created_at', { ascending: false }).limit(8),
    supabase.from('finance_periods').select('id,organization_id,period_name,starts_on,ends_on,status').in('organization_id',organizationIds).order('starts_on',{ascending:false}).limit(20),
    supabase.from('product_orders').select('id,organization_id,order_number,status,payment_status,total_amount,currency,created_at').in('organization_id',organizationIds).neq('status','cancelled').order('created_at',{ascending:false}).limit(30),
    supabase.from('sales_invoices').select('id,organization_id,source_order_id,invoice_number,status,total_amount,currency,due_on,created_at').in('organization_id',organizationIds).order('created_at',{ascending:false}).limit(30),
  ]);

  const recentInvoices = recentInvoicesResult.error ? [] : recentInvoicesResult.data ?? [];
  const recentOrders = recentOrdersResult.error ? [] : recentOrdersResult.data ?? [];
  const recentEntries = recentEntriesResult.error ? [] : recentEntriesResult.data ?? [];
  const recentBankImports = recentBankResult.error ? [] : recentBankResult.data ?? [];
  const periods = periodsResult.error ? [] : periodsResult.data ?? [];
  const organizationOrders = organizationOrdersResult.error ? [] : organizationOrdersResult.data ?? [];
  const organizationInvoices = organizationInvoicesResult.error ? [] : organizationInvoicesResult.data ?? [];
  const invoicedOrderIds = new Set(organizationInvoices.map((item) => item.source_order_id).filter(Boolean));
  const organizationName = new Map(organizations.map((item) => [item.id, item.display_name]));
  const metrics = [
    { label: 'کل فاکتورهای سازمانی', value: invoices, note: 'اسناد فروش قابل مشاهده در سازمان‌های مجاز' },
    { label: 'فاکتورهای باز', value: openInvoices, note: 'صادرشده یا دارای مانده پرداخت' },
    { label: 'سفارش‌های خرید', value: purchaseOrders, note: 'سفارش‌های تأمین ثبت‌شده' },
    { label: 'اسناد روزنامه قطعی', value: postedEntries, note: 'ثبت‌های حسابداری قطعی' },
    { label: 'دوره‌های مالی باز', value: openPeriods, note: 'دوره‌های قابل ثبت در حسابداری' },
    { label: 'صورت‌حساب بانکی در انتظار تطبیق', value: pendingBankImports, note: 'صورت‌حساب‌هایی که هنوز قطعی نشده‌اند' },
    { label: 'لات‌های منقضی‌شده', value: expiredLots, note: 'نیازمند بررسی موجودی و تعیین تکلیف' },
  ];

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · ORGANIZATION FINANCE</span>
        <h1>کارتابل مالی سازمانی</h1>
        <p>نمای یکپارچه فاکتورها، خرید، دفتر حسابداری، تطبیق بانکی و موجودی؛ فقط در محدوده عضویت‌های فعال شما.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
        <div className="finance-back-link"><Link href="/organizations">مدیریت فضای سازمانی</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading">
          <div><span className="eyebrow">AUTHORIZED ORGANIZATIONS</span><h2>سازمان‌های تحت دسترسی</h2></div>
          <span className="finance-status">{number(organizations.length)} سازمان فعال</span>
        </div>
        <div className="finance-partner-list">
          {organizations.map((organization) => {
            const roles = memberships.filter((item) => item.organization_id === organization.id).map((item) => item.member_role);
            return <article className="finance-partner-row" key={organization.id}>
              <div><strong>{organization.display_name}</strong><small>نقش‌های فعال: {roles.join('، ')}</small></div>
              <span className="finance-state is-active">مجاز</span>
            </article>;
          })}
        </div>
      </section>

      <section className="finance-metrics" aria-label="شاخص‌های مالی سازمان">
        {metrics.map((metric) => (
          <article className="finance-metric" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value === null ? '—' : number(metric.value)}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">SALES INVOICES</span><h2>آخرین فاکتورهای فروش</h2></div><span className="finance-status">نمایش محدود به سازمان مجاز</span></div>
        {!recentInvoices.length ? <p className="finance-empty">در سازمان‌های مجاز هنوز فاکتوری ثبت نشده است.</p> : (
          <div className="finance-partner-list">{recentInvoices.map((invoice) => (
            <article className="finance-partner-row" key={invoice.id}>
              <div><strong>{invoice.invoice_number}</strong><small>{money(invoice.total_amount, invoice.currency)} · سررسید: {date(invoice.due_on)} · {organizationName.get(invoice.organization_id) || 'سازمان'}</small></div>
              <span className="finance-state">{invoice.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">PURCHASE ORDERS</span><h2>آخرین سفارش‌های خرید</h2></div></div>
        {!recentOrders.length ? <p className="finance-empty">سفارش خریدی در سازمان‌های مجاز ثبت نشده است.</p> : (
          <div className="finance-partner-list">{recentOrders.map((order) => (
            <article className="finance-partner-row" key={order.id}>
              <div><strong>{order.purchase_order_number}</strong><small>{money(order.total_amount, order.currency)} · موعد تحویل: {date(order.expected_on)} · {organizationName.get(order.organization_id) || 'سازمان'}</small></div>
              <span className="finance-state">{order.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">GENERAL LEDGER</span><h2>آخرین اسناد دفتر روزنامه</h2></div></div>
        {!recentEntries.length ? <p className="finance-empty">سند قطعی حسابداری برای نمایش وجود ندارد.</p> : (
          <div className="finance-partner-list">{recentEntries.map((entry) => (
            <article className="finance-partner-row" key={entry.id}>
              <div><strong>{entry.entry_number} · {entry.description}</strong><small>{date(entry.entry_date)} · {money(entry.total_debit, entry.currency)} · {organizationName.get(entry.organization_id) || 'سازمان'}</small></div>
              <span className="finance-state">{entry.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">BANK RECONCILIATION</span><h2>صورت‌حساب‌های بانکی</h2></div></div>
        {!recentBankImports.length ? <p className="finance-empty">صورت‌حساب بانکی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{recentBankImports.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.bank_account_label}</strong><small>{item.currency} · {date(item.starts_on)} تا {date(item.ends_on)} · {organizationName.get(item.organization_id) || 'سازمان'}</small></div>
              <span className="finance-state">{item.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <div className="finance-notice">این نسخه داشبورد عملیاتیِ فقط‌خواندنی است. ثبت یا قطعی‌کردن سند، پرداخت، استرداد و تطبیق بانکی از مسیرهای کنترل‌شده و مجاز انجام می‌شود؛ هیچ عملیات مالی خارجی یا انتقال وجهی به‌صورت خودکار انجام نمی‌شود.</div>
    </main>
  );
}
