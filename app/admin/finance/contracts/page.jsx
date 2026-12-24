import Link from 'next/link';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';
import { createSupplierContract } from '../actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value + 'T00:00:00').toLocaleDateString('fa-IR') : '—';
const statusLabel = {
  draft: 'پیش‌نویس',
  under_review: 'در انتظار بررسی',
  active: 'فعال',
  suspended: 'معلق',
  expired: 'منقضی',
  terminated: 'خاتمه‌یافته',
};

export default async function ContractsPage() {
  await requireRole(['admin']);
  const supabase = await createClient();
  const [{ data: suppliers, error: suppliersError }, { data: contracts, error: contractsError }] = await Promise.all([
    supabase.from('business_partners').select('id, display_name').in('partner_type', ['supplier', 'both']).eq('status', 'active').order('display_name'),
    supabase.from('supplier_contracts').select('id, supplier_id, contract_number, title, status, currency, starts_on, ends_on, committed_value, payment_terms, created_at, business_partners(display_name)').order('created_at', { ascending: false }).limit(100),
  ]);

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · FINANCE</span>
        <h1>مدیریت قراردادهای تأمین</h1>
        <p>ثبت پیش‌نویس و پایش قراردادهای تأمین‌کنندگان؛ تأیید و فعال‌سازی قرارداد در مسیر کنترل‌شده انجام می‌شود.</p>
        <Link className="finance-back-link" href="/admin/finance">بازگشت به داشبورد مالی</Link>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW CONTRACT</span><h2>ثبت پیش‌نویس قرارداد</h2></div><span className="finance-state">بدون تأیید خودکار</span></div>
        {suppliersError ? <p className="finance-empty">فهرست تأمین‌کنندگان بارگذاری نشد؛ دسترسی و اتصال پایگاه داده را بررسی کنید.</p> : (
          <form action={createSupplierContract} className="finance-contract-form">
            <label>تأمین‌کننده<select name="supplierId" required defaultValue=""><option value="" disabled>انتخاب تأمین‌کننده</option>{(suppliers || []).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.display_name}</option>)}</select></label>
            <label>شماره قرارداد<input name="contractNumber" required maxLength={80} /></label>
            <label>عنوان قرارداد<input name="title" required maxLength={200} /></label>
            <label>ارز<select name="currency" defaultValue="IRR"><option value="IRR">ریال (IRR)</option><option value="USD">دلار (USD)</option><option value="EUR">یورو (EUR)</option><option value="AED">درهم (AED)</option></select></label>
            <label>مبلغ تعهد<input name="committedValue" type="number" min="0" step="0.01" /></label>
            <label>تاریخ شروع<input name="startsOn" type="date" /></label>
            <label>تاریخ پایان<input name="endsOn" type="date" /></label>
            <label>شرایط پرداخت<input name="paymentTerms" maxLength={2000} /></label>
            <label>شرایط تحویل<input name="deliveryTerms" maxLength={2000} /></label>
            <label className="finance-contract-wide">خلاصه و توضیحات<textarea name="summary" rows="3" maxLength={4000} /></label>
            <div className="finance-contract-wide"><button className="submit" type="submit" disabled={!suppliers?.length}>ذخیره به‌صورت پیش‌نویس</button></div>
          </form>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">CONTRACT REGISTER</span><h2>دفتر قراردادها</h2></div><span className="finance-status">{number(contracts?.length || 0)} قرارداد</span></div>
        {contractsError ? <p className="finance-empty">قراردادها بارگذاری نشدند. دسترسی مدیر کل و سیاست‌های RLS را بررسی کنید.</p> : !contracts?.length ? <p className="finance-empty">هنوز قراردادی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{contracts.map((contract) => (
            <article className="finance-partner-row" key={contract.id}>
              <div>
                <strong>{contract.contract_number} · {contract.title}</strong>
                <small>{contract.business_partners?.display_name || 'تأمین‌کننده'} · {contract.committed_value == null ? 'مبلغ تعیین نشده' : number(contract.committed_value) + ' ' + contract.currency} · {date(contract.starts_on)} تا {date(contract.ends_on)}</small>
              </div>
              <span className={contract.status === 'active' ? 'finance-state is-active' : 'finance-state'}>{statusLabel[contract.status] || contract.status}</span>
            </article>
          ))}</div>
        )}
      </section>
      <div className="finance-notice">در این مرحله فقط پیش‌نویس ایجاد می‌شود. فعال‌سازی، تعلیق، خاتمه، پیوست سند و تعهدات اقساطی بدون گردش تأیید و ممیزی اجرا نمی‌شوند.</div>
    </main>
  );
}
