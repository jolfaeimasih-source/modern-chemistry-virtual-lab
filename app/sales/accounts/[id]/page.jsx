import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';
import { updateCrmAccount } from '../actions';
import { createCrmContact } from '../../actions';

const statuses = { prospect:'مجموعه بالقوه', active_customer:'مشتری فعال', inactive:'غیرفعال', partner:'همکار تجاری' };
const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : '—';

export default async function SalesAccountDetailPage({ params }) {
  await requireRole(['admin','sales_manager','sales']);
  const { id } = await params;
  const supabase = await createClient();
  const { data: account, error } = await supabase.from('crm_accounts')
    .select('id,name,legal_name,website,industry,customer_segment,country_code,region,city,address,phone,email,lifecycle_status,notes,created_at,updated_at,crm_contacts(id,full_name,phone,email,contact_type,lifecycle_stage,assigned_to,created_at)')
    .eq('id', id).maybeSingle();
  if (error || !account) notFound();
  const contactIds = (account.crm_contacts || []).map(x=>x.id);
  const [activitiesResult, opportunitiesResult] = contactIds.length ? await Promise.all([
    supabase.from('crm_activities').select('id,contact_id,subject,activity_type,status,interaction_at,due_at,details,outcome,offered_items,assigned_to_name,created_by_name').in('contact_id',contactIds).order('interaction_at',{ascending:false}).limit(150),
    supabase.from('crm_opportunities').select('id,contact_id,title,stage,estimated_value,currency,probability,expected_close_on').in('contact_id',contactIds).order('updated_at',{ascending:false}).limit(50),
  ]) : [{data:[],error:null},{data:[],error:null}];
  const activities = activitiesResult.data || [];
  const opportunities = opportunitiesResult.data || [];

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">CRM · CUSTOMER 360</span>
        <h1>{account.name}</h1>
        <p>{account.legal_name || 'پرونده سازمانی مشتری'} · {statuses[account.lifecycle_status] || account.lifecycle_status}</p>
        <div className="finance-back-link"><Link href="/sales/accounts">بازگشت به دفتر شرکت‌ها</Link> · <Link href="/sales">CRM</Link></div>
      </header>
      <section className="finance-metrics">
        <article className="finance-metric"><span>اشخاص مرتبط</span><strong>{account.crm_contacts?.length || 0}</strong></article>
        <article className="finance-metric"><span>تعامل‌ها و پیگیری‌ها</span><strong>{activities.length}</strong></article>
        <article className="finance-metric"><span>فرصت‌های فروش</span><strong>{opportunities.length}</strong></article>
        <article className="finance-metric"><span>فرصت‌های برنده</span><strong>{opportunities.filter(x=>x.stage==='won').length}</strong></article>
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">COMPANY PROFILE</span><h2>اطلاعات شرکت</h2></div></div>
        <form action={updateCrmAccount} className="finance-contract-form">
          <input type="hidden" name="accountId" value={account.id} />
          <label>نام شرکت<input name="name" required defaultValue={account.name} maxLength={200} /></label>
          <label>نام حقوقی<input name="legalName" defaultValue={account.legal_name || ''} maxLength={240} /></label>
          <label>حوزه فعالیت<input name="industry" defaultValue={account.industry || ''} maxLength={120} /></label>
          <label>گروه مشتری<select name="customerSegment" defaultValue={account.customer_segment || 'other'}><option value="laboratories">آزمایشگاه</option><option value="universities">دانشگاه و پژوهشگاه</option><option value="industrial_qc">صنعت و کنترل کیفیت</option><option value="schools">مرکز آموزشی</option><option value="medical_labs">آزمایشگاه تشخیص طبی</option><option value="other">سایر</option></select></label>
          <label>وب‌سایت<input name="website" type="url" defaultValue={account.website || ''} /></label>
          <label>تلفن شرکت<input name="phone" defaultValue={account.phone || ''} maxLength={40} /></label>
          <label>ایمیل سازمانی<input name="email" type="email" defaultValue={account.email || ''} maxLength={254} /></label>
          <label>کشور<input name="countryCode" defaultValue={account.country_code || 'IR'} maxLength={2} /></label>
          <label>استان / منطقه<input name="region" defaultValue={account.region || ''} maxLength={120} /></label>
          <label>شهر<input name="city" defaultValue={account.city || ''} maxLength={120} /></label>
          <label>وضعیت<select name="lifecycleStatus" defaultValue={account.lifecycle_status}><option value="prospect">مجموعه بالقوه</option><option value="active_customer">مشتری فعال</option><option value="inactive">غیرفعال</option><option value="partner">همکار تجاری</option></select></label>
          <label className="finance-contract-wide">نشانی<input name="address" defaultValue={account.address || ''} maxLength={1000} /></label>
          <label className="finance-contract-wide">یادداشت<textarea name="notes" rows={3} defaultValue={account.notes || ''} maxLength={5000} /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ذخیره تغییرات شرکت</button></div>
        </form>
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">ADD COMPANY CONTACT</span><h2>ثبت شخص جدید در این شرکت</h2></div></div>
        <form action={createCrmContact} className="finance-contract-form">
          <input type="hidden" name="companyName" value={account.name} />
          <label>نام و نام خانوادگی<input name="fullName" required maxLength={160} /></label>
          <label>تلفن مستقیم<input name="phone" maxLength={40} /></label>
          <label>ایمیل<input name="email" type="email" maxLength={254} /></label>
          <label>نوع مخاطب<select name="contactType" defaultValue="lead"><option value="lead">سرنخ</option><option value="customer">مشتری</option><option value="partner">همکار تجاری</option></select></label>
          <label>منبع آشنایی<input name="source" maxLength={80} placeholder="تماس، معرفی، وب‌سایت..." /></label>
          <label className="finance-contract-wide">یادداشت<textarea name="notes" rows={2} maxLength={2000} /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">افزودن شخص به پرونده شرکت</button></div>
        </form>
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">PEOPLE AT THIS COMPANY</span><h2>اشخاص و مخاطبان مرتبط</h2></div></div>
        {!account.crm_contacts?.length ? <p className="finance-empty">هنوز شخصی به این شرکت متصل نشده است. هنگام ثبت مخاطب با همین نام شرکت، ارتباط خودکار برقرار می‌شود.</p> : (
          <div className="finance-partner-list">{account.crm_contacts.map(person=>(
            <article className="finance-partner-row" key={person.id}>
              <div><strong>{person.full_name}</strong><small>{person.phone || 'بدون تلفن'} · {person.email || 'بدون ایمیل'} · {person.contact_type} · {person.lifecycle_stage}</small><small>ثبت: {date(person.created_at)}</small></div>
            </article>
          ))}</div>
        )}
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">COMMUNICATION TIMELINE</span><h2>تاریخچه تعاملات با شرکت</h2></div></div>
        {!activities.length ? <p className="finance-empty">هنوز تعامل یا پیگیری ثبت نشده است.</p> : (
          <div className="finance-partner-list">{activities.map(activity=>(
            <article className="finance-partner-row" key={activity.id}>
              <div><strong>{activity.subject}</strong><small>{date(activity.interaction_at || activity.due_at)} · {activity.activity_type} · {activity.status==='completed'?'انجام‌شده':activity.status==='pending'?'در انتظار':'لغوشده'}</small><p>{activity.details || ''}</p><small>{activity.outcome ? 'نتیجه: '+activity.outcome : ''} {activity.offered_items ? ' · ارائه‌شده: '+activity.offered_items : ''}</small><small>کارشناس: {activity.assigned_to_name || 'نامشخص'} · ثبت‌کننده: {activity.created_by_name || 'نامشخص'}</small></div>
            </article>
          ))}</div>
        )}
      </section>
      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">SALES OPPORTUNITIES</span><h2>فرصت‌های فروش این شرکت</h2></div></div>
        {!opportunities.length ? <p className="finance-empty">فرصت فروشی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{opportunities.map(op=>(
            <article className="finance-partner-row" key={op.id}><div><strong>{op.title}</strong><small>{op.stage} · {op.estimated_value ? new Intl.NumberFormat('fa-IR').format(op.estimated_value)+' '+op.currency : 'مبلغ ثبت نشده'} · احتمال {op.probability}٪</small></div><span className="finance-state">{op.expected_close_on || 'بدون موعد'}</span></article>
          ))}</div>
        )}
      </section>
    </main>
  );
}
