import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { createCrmAccount } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const statuses = { prospect:'مجموعه بالقوه', active_customer:'مشتری فعال', inactive:'غیرفعال', partner:'همکار تجاری' };

export default async function SalesAccountsPage({ searchParams }) {
  const params = await searchParams;
  await requireRole(['admin','sales_manager','sales']);
  const supabase = await createClient();
  const q = String(params?.q || '').trim().slice(0, 100);
  let query = supabase.from('crm_accounts')
    .select('id,name,legal_name,industry,customer_segment,country_code,region,city,website,phone,email,lifecycle_status,updated_at,crm_contacts(id,full_name,phone,email,contact_type)')
    .order('updated_at', { ascending: false }).limit(100);
  if (q) {
    const safe = q.replace(/[,%()]/g, ' ').trim();
    if (safe) query = query.or(`name.ilike.%${safe}%,legal_name.ilike.%${safe}%,industry.ilike.%${safe}%,city.ilike.%${safe}%`);
  }
  const { data: accounts, error } = await query;

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · CRM ACCOUNTS</span>
        <h1>پرونده شرکت‌ها و مشتریان سازمانی</h1>
        <p>هر شرکت یک پرونده مستقل دارد و می‌تواند چندین مخاطب، کارشناس فروش، فرصت و سابقه ارتباط داشته باشد.</p>
        <div className="finance-back-link"><Link href="/sales">بازگشت به CRM</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW COMPANY ACCOUNT</span><h2>ایجاد پرونده شرکت</h2></div></div>
        <form action={createCrmAccount} className="finance-contract-form">
          <label>نام شرکت / مجموعه<input name="name" required maxLength={200} /></label>
          <label>نام حقوقی<input name="legalName" maxLength={240} /></label>
          <label>حوزه فعالیت<input name="industry" placeholder="دانشگاهی، دارویی، پتروشیمی، غذایی..." maxLength={120} /></label>
          <label>گروه مشتری<select name="customerSegment" defaultValue="laboratories"><option value="laboratories">آزمایشگاه</option><option value="universities">دانشگاه و پژوهشگاه</option><option value="industrial_qc">صنعت و کنترل کیفیت</option><option value="schools">مرکز آموزشی</option><option value="medical_labs">آزمایشگاه تشخیص طبی</option><option value="other">سایر</option></select></label>
          <label>وب‌سایت<input name="website" type="url" placeholder="https://example.ir" /></label>
          <label>تلفن شرکت<input name="phone" maxLength={40} /></label>
          <label>ایمیل سازمانی<input name="email" type="email" maxLength={254} /></label>
          <label>کشور<input name="countryCode" defaultValue="IR" maxLength={2} /></label>
          <label>استان / منطقه<input name="region" maxLength={120} /></label>
          <label>شهر<input name="city" maxLength={120} /></label>
          <label>وضعیت<select name="lifecycleStatus" defaultValue="prospect"><option value="prospect">مجموعه بالقوه</option><option value="active_customer">مشتری فعال</option><option value="inactive">غیرفعال</option><option value="partner">همکار تجاری</option></select></label>
          <label className="finance-contract-wide">نشانی<input name="address" maxLength={1000} /></label>
          <label className="finance-contract-wide">یادداشت شرکت<textarea name="notes" rows={3} maxLength={5000} /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ایجاد پرونده شرکت</button></div>
        </form>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">COMPANY REGISTER</span><h2>دفتر شرکت‌ها</h2></div></div>
        <form method="get" className="finance-contract-form">
          <label className="finance-contract-wide">جست‌وجوی شرکت، صنعت یا شهر<input name="q" defaultValue={q} placeholder="نام شرکت یا شهر..." /></label>
          <div className="finance-contract-wide"><button className="tab" type="submit">جست‌وجو</button> <Link href="/sales/accounts">پاک‌کردن جست‌وجو</Link></div>
        </form>
        {error ? <p className="finance-empty">دفتر شرکت‌ها قابل بارگذاری نیست. مجوز جدول و RLS را بررسی کنید.</p> : !accounts?.length ? <p className="finance-empty">شرکتی با این مشخصات پیدا نشد.</p> : (
          <div className="finance-partner-list">
            {accounts.map((account) => (
              <article className="finance-partner-row" key={account.id}>
                <div>
                  <strong><Link href={`/sales/accounts/${account.id}`}>{account.name}</Link></strong>
                  <small>{account.legal_name || 'نام حقوقی ثبت نشده'} · {account.industry || 'حوزه فعالیت نامشخص'} · {[account.city,account.region,account.country_code].filter(Boolean).join('، ')}</small>
                  <small>{account.phone || 'بدون تلفن'} · {account.email || 'بدون ایمیل'} · {account.website || 'بدون وب‌سایت'}</small>
                  <small>مخاطبان مرتبط: {number(account.crm_contacts?.length)} · {account.crm_contacts?.slice(0,4).map(x=>x.full_name).join('، ')}</small>
                </div>
                <span className="finance-state">{statuses[account.lifecycle_status] || account.lifecycle_status}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
