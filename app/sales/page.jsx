import Link from 'next/link';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createCrmActivity, createCrmContact, createCrmOpportunity, updateCrmContactStage, completeCrmActivity, reviewMarketLead } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : 'بدون موعد';
const stageLabels = { new: 'جدید', contacted: 'تماس‌گرفته', qualified: 'واجد شرایط', customer: 'مشتری', inactive: 'غیرفعال' };

export default async function SalesWorkspacePage() {
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
  const role = claims.app_metadata?.role;
  const supabase = await createClient();
  const [contactsResult, opportunitiesResult, activitiesResult, marketLeadsResult] = await Promise.all([
    supabase.from('crm_contacts').select('id,full_name,company_name,account_id,phone,email,contact_type,lifecycle_stage,created_at').order('updated_at', { ascending: false }).limit(50),
    supabase.from('crm_opportunities').select('id,title,stage,estimated_value,currency,probability,expected_close_on,crm_contacts(full_name,company_name)').order('updated_at', { ascending: false }).limit(30),
    supabase.from('crm_activities').select('id,contact_id,subject,activity_type,status,due_at,interaction_at,details,outcome,offered_items,recurrence_interval_days,assigned_to_name,created_by_name,crm_contacts(full_name)').order('created_at', { ascending: false }).limit(100),
    supabase.from('ai_market_research').select('id,entity_name,source_name,source_url,findings,target_segment,region,confidence,demand_signals,product_categories,researched_at,crm_review_status').eq('crm_review_status', 'pending').eq('verification_status', 'unverified').not('task_id', 'is', null).order('researched_at', { ascending: false }).limit(25),
  ]);
  const contacts = contactsResult.data ?? [];
  const opportunities = opportunitiesResult.data ?? [];
  const activities = activitiesResult.data ?? [];
  const marketLeads = marketLeadsResult.data ?? [];
  const marketLeadIds = marketLeads.map((item) => item.id);
  const marketEvidenceResult = marketLeadIds.length
    ? await supabase.from('ai_market_evidence').select('id,research_id,title,source_url,snippet,relevance_score').in('research_id', marketLeadIds).order('captured_at', { ascending: false })
    : { data: [], error: null };
  const marketEvidence = marketEvidenceResult.data ?? [];
  const pendingActivities = activities.filter((item) => item.status === 'pending');
  const overdueActivities = pendingActivities.filter((item) => item.due_at && new Date(item.due_at) < new Date());
  const roleName = role === 'admin' ? 'مدیر کل' : role === 'sales_manager' ? 'مدیر فروش' : 'کارشناس فروش';

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · SALES CRM</span>
        <h1>کارتابل {roleName}</h1>
        <p>مخاطبان، سرنخ‌ها، فرصت‌های فروش، پیگیری‌ها و سوابق ارتباط با مشتری.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link> · <Link href="/sales/accounts">دفتر شرکت‌ها</Link> · <Link href="/sales/daily-reports">ثبت گزارش روزانه فروش</Link></div>
      </header>

      <section className="finance-metrics" aria-label="شاخص‌های فروش">
        <article className="finance-metric"><span>مخاطبان قابل دسترسی</span><strong>{number(contacts.length)}</strong><small>سرنخ‌ها و مشتریان</small></article>
        <article className="finance-metric"><span>فرصت‌های فروش</span><strong>{number(opportunities.length)}</strong><small>فرصت‌های ثبت‌شده</small></article>
        <article className="finance-metric"><span>پیگیری‌های باز</span><strong>{number(pendingActivities.length)}</strong><small>تماس، جلسه، ایمیل و اقدام بعدی</small></article>
        <article className="finance-metric"><span>یادآورهای سررسیدگذشته</span><strong>{number(overdueActivities.length)}</strong><small>نیازمند اقدام فوری</small></article>
        <article className="finance-metric"><span>فرصت‌های موفق</span><strong>{number(opportunities.filter((item) => item.stage === 'won').length)}</strong><small>فروش‌های برنده‌شده</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">AI MARKET LEADS · HUMAN REVIEW</span><h2>سرنخ‌های پیشنهادی هوش مرکزی</h2></div></div>
        <p>این یافته‌ها از منابع عمومی مجاز گردآوری شده‌اند و هنوز تأییدنشده‌اند. امتیاز، فقط تناسب اولیه با کلیدواژه‌ها و گروه محصولات را نشان می‌دهد؛ تأیید انسانی برای ورود به دفتر CRM الزامی است. هیچ تماس یا پیام بیرونی انجام نمی‌شود.</p>
        {!marketLeads.length ? <p className="finance-empty">در حال حاضر سرنخ تأییدنشده‌ای برای بررسی وجود ندارد.</p> : (
          <div className="finance-partner-list">{marketLeads.map((lead) => {
            const signals = lead.demand_signals ?? {};
            const evidence = marketEvidence.filter((item) => item.research_id === lead.id).slice(0, 3);
            return (
              <article className="finance-partner-row" key={lead.id}>
                <div>
                  <strong>{lead.entity_name || 'مجموعه شناسایی‌شده'}</strong>
                  <small>{lead.source_name || 'منبع عمومی'} · {lead.target_segment} · {lead.region || 'منطقه نامشخص'} · تناسب اولیه: {number(Math.round(Number(lead.confidence || 0) * 100))}٪</small>
                  <p>{lead.findings}</p>
                  {lead.product_categories?.length ? <small>گروه‌های بررسی‌شده: {lead.product_categories.join('، ')}</small> : null}
                  {signals.potential_needs?.length ? <small>نیازهای احتمالی بر پایه تطبیق متن: {signals.potential_needs.join('، ')}</small> : null}
                  {signals.fit_level ? <small>سطح تناسب اولیه: {signals.fit_level === 'high' ? 'بالا' : signals.fit_level === 'medium' ? 'متوسط' : 'پایین'}</small> : null}
                  {signals.scoring_reasons?.length ? <small>دلایل امتیاز: {signals.scoring_reasons.join('؛ ')}</small> : null}
                  {signals.recommended_next_step ? <small>اقدام پیشنهادی: {signals.recommended_next_step}</small> : null}
                  {lead.source_url ? <small><a href={lead.source_url} target="_blank" rel="noopener noreferrer">مشاهده منبع اصلی</a></small> : null}
                  {evidence.map((item) => <div className="workspace-tool-row" key={item.id}><strong>{item.title}</strong><small>{item.snippet}</small><small><a href={item.source_url} target="_blank" rel="noopener noreferrer">مشاهده شاهد</a> · امتیاز شاهد {number(Math.round(Number(item.relevance_score || 0) * 100))}٪</small></div>)}
                  <div className="admin-actions">
                    <form action={reviewMarketLead}>
                      <input type="hidden" name="researchId" value={lead.id} />
                      <input type="hidden" name="decision" value="approved" />
                      <input name="reviewNote" maxLength="2000" placeholder="یادداشت بررسی / دلیل تأیید (اختیاری)" />
                      <button className="submit" type="submit">تأیید و افزودن به CRM</button>
                    </form>
                    <form action={reviewMarketLead}>
                      <input type="hidden" name="researchId" value={lead.id} />
                      <input type="hidden" name="decision" value="rejected" />
                      <input name="reviewNote" maxLength="2000" placeholder="دلیل رد (اختیاری)" />
                      <button className="tab" type="submit">رد سرنخ</button>
                    </form>
                  </div>
                </div>
                <span className="finance-state">در انتظار بررسی</span>
              </article>
            );
          })}</div>
        )}
        {marketLeadsResult.error || marketEvidenceResult.error ? <p className="finance-empty">بخشی از شواهد سرنخ‌ها قابل بارگذاری نیست؛ دسترسی نقش و RLS را بررسی کنید.</p> : null}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW CONTACT</span><h2>ثبت مخاطب یا سرنخ</h2></div></div>
        <form action={createCrmContact} className="finance-contract-form">
          <label>نام و نام خانوادگی<input name="fullName" required maxLength="160" /></label>
          <label>شرکت / مجموعه<input name="companyName" maxLength="200" /></label>
          <label>تلفن<input name="phone" maxLength="40" /></label>
          <label>ایمیل<input name="email" type="email" maxLength="254" /></label>
          <label>نوع مخاطب<select name="contactType" defaultValue="lead"><option value="lead">سرنخ</option><option value="customer">مشتری</option><option value="partner">همکار تجاری</option></select></label>
          <label>منبع آشنایی<input name="source" placeholder="تماس، سایت، معرفی..." maxLength="80" /></label>
          <label className="finance-contract-wide">یادداشت<textarea name="notes" rows="2" maxLength="2000" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ثبت مخاطب</button></div>
        </form>
        {contactsResult.error ? <p className="finance-empty">بارگذاری مخاطبان با خطا روبه‌رو شد.</p> : null}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">CONTACT REGISTER</span><h2>دفتر مخاطبان</h2></div></div>
        {!contacts.length ? <p className="finance-empty">هنوز مخاطبی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{contacts.map((contact) => (
            <article className="finance-partner-row" key={contact.id}>
              <div><strong>{contact.full_name} {contact.account_id ? <span>· <Link href={`/sales/accounts/${contact.account_id}`}>{contact.company_name || 'پرونده شرکت'}</Link></span> : contact.company_name ? '· ' + contact.company_name : ''}</strong><small>{contact.phone || 'بدون تلفن'} · {contact.email || 'بدون ایمیل'} · {contact.contact_type}</small>
                <form action={updateCrmContactStage} className="order-ops-form"><input type="hidden" name="contactId" value={contact.id} /><select name="stage" defaultValue={contact.lifecycle_stage}>{Object.entries(stageLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><button className="tab" type="submit">به‌روزرسانی مرحله</button></form>
              </div>
              <span className="finance-state">{stageLabels[contact.lifecycle_stage] || contact.lifecycle_stage}</span>
              <details className="workspace-dropdown">
                <summary>مشاهده سوابق ارتباط با این مشتری ({number(activities.filter((entry) => entry.contact_id === contact.id).length)})</summary>
                <div className="workspace-dropdown-content">
                  {activities.filter((entry) => entry.contact_id === contact.id).length ? activities.filter((entry) => entry.contact_id === contact.id).map((entry) => (
                    <div className="workspace-tool-row" key={entry.id}>
                      <span className="workspace-tool-copy"><strong>{entry.subject}</strong><small>{date(entry.interaction_at)} · {entry.activity_type} · {entry.status === 'completed' ? 'انجام‌شده' : 'در انتظار'}</small><small>{entry.details || ''}</small><small>کارشناس مسئول: {entry.assigned_to_name || 'نامشخص'} · ثبت‌کننده: {entry.created_by_name || 'نامشخص'}</small><small>{entry.outcome ? 'نتیجه: ' + entry.outcome : ''} {entry.offered_items ? ' | ارائه‌شده: ' + entry.offered_items : ''}</small></span>
                    </div>
                  )) : <p className="finance-empty">هنوز سابقه ارتباطی برای این مشتری ثبت نشده است.</p>}
                </div>
              </details>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW OPPORTUNITY</span><h2>ثبت فرصت فروش</h2></div></div>
        <form action={createCrmOpportunity} className="finance-contract-form">
          <label>مخاطب<select name="contactId" required defaultValue=""><option value="" disabled>انتخاب مخاطب</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.full_name} {item.company_name ? '· ' + item.company_name : ''}</option>)}</select></label>
          <label>عنوان فرصت<input name="title" required maxLength="180" /></label>
          <label>مرحله<select name="stage" defaultValue="prospecting"><option value="prospecting">شناسایی</option><option value="qualification">ارزیابی</option><option value="proposal">پیشنهاد قیمت</option><option value="negotiation">مذاکره</option><option value="won">برنده</option><option value="lost">از دست‌رفته</option></select></label>
          <label>مبلغ تخمینی<input name="estimatedValue" type="number" min="0" step="0.01" /></label>
          <label>ارز<select name="currency" defaultValue="IRR"><option value="IRR">ریال</option><option value="USD">دلار</option><option value="EUR">یورو</option></select></label>
          <label>احتمال موفقیت (%)<input name="probability" type="number" min="0" max="100" defaultValue="20" /></label>
          <label>تاریخ احتمالی فروش<input name="expectedCloseOn" type="date" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit" disabled={!contacts.length}>ثبت فرصت</button></div>
        </form>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">OPPORTUNITIES</span><h2>فرصت‌های فروش</h2></div></div>
        {!opportunities.length ? <p className="finance-empty">فرصت فروشی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{opportunities.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{item.crm_contacts?.full_name || 'مخاطب'} · {item.estimated_value == null ? 'مبلغ نامشخص' : number(item.estimated_value) + ' ' + item.currency} · احتمال {number(item.probability)}٪ · موعد: {date(item.expected_close_on)}</small></div>
              <span className="finance-state">{item.stage}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">FOLLOW UPS</span><h2>ثبت و پیگیری اقدام بعدی</h2></div></div>
        <form action={createCrmActivity} className="finance-contract-form">
          <label>مخاطب<select name="contactId" required defaultValue=""><option value="" disabled>انتخاب مخاطب</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}</select></label>
          <label>نوع پیگیری<select name="activityType" defaultValue="call"><option value="call">تماس</option><option value="email">ایمیل</option><option value="meeting">جلسه</option><option value="task">اقدام</option><option value="quote">پیشنهاد قیمت / پیش‌فاکتور</option><option value="invoice">فاکتور</option><option value="visit">بازدید</option><option value="message">پیام</option><option value="note">یادداشت</option></select></label>
          <label>عنوان<input name="subject" required maxLength="180" /></label>
          <label>زمان ارتباط انجام‌شده<input name="interactionAt" type="datetime-local" /></label>
          <label>وضعیت ثبت<select name="status" defaultValue="completed"><option value="completed">ارتباط انجام شده</option><option value="pending">یادآوری / اقدام آینده</option></select></label>
          <label>موعد یادآوری بعدی<input name="dueAt" type="datetime-local" /></label>
          <label>تکرار یادآوری<select name="recurrenceDays" defaultValue="0"><option value="0">بدون تکرار</option><option value="1">هر روز</option><option value="3">هر ۳ روز</option><option value="7">هر هفته</option><option value="14">هر دو هفته</option><option value="30">هر ماه</option><option value="90">هر سه ماه</option></select></label>
          <label>نتیجه گفتگو / تماس<input name="outcome" maxLength="500" placeholder="نتیجه و توافق مشتری" /></label>
          <label>موارد ارائه‌شده<input name="offeredItems" maxLength="1000" placeholder="محصول، خدمت، پیشنهاد یا لینک معرفی‌شده" /></label>
          <label className="finance-contract-wide">شرح کامل مکالمه و جزئیات<textarea name="details" rows="3" maxLength="5000" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit" disabled={!contacts.length}>ثبت پیگیری</button></div>
        </form>
        <div className="finance-partner-list">{activities.map((item) => (
          <article className="finance-partner-row" key={item.id}>
            <div><strong>{item.subject}</strong><small>{item.crm_contacts?.full_name || 'مخاطب'} · {item.activity_type} · زمان ارتباط: {date(item.interaction_at)} · یادآوری: {date(item.due_at)}</small>{item.details ? <p>{item.details}</p> : null}<small>کارشناس مسئول: {item.assigned_to_name || 'نامشخص'} · ثبت‌کننده: {item.created_by_name || 'نامشخص'}</small>{item.outcome ? <small>نتیجه: {item.outcome}</small> : null}{item.offered_items ? <small>ارائه‌شده: {item.offered_items}</small> : null}{item.recurrence_interval_days ? <small>تکرار: هر {number(item.recurrence_interval_days)} روز</small> : null}</div>
            {item.status === 'pending' ? <form action={completeCrmActivity}><input type="hidden" name="activityId" value={item.id} /><button className="tab" type="submit">انجام شد</button></form> : <span className="finance-state">{item.status}</span>}
          </article>
        ))}</div>
      </section>
      <div className="finance-notice">مدیر فروش در این مرحله همه رکوردهای CRM را می‌بیند و کارشناس فروش فقط رکوردهای تخصیص‌یافته یا ایجادشده توسط خودش را مشاهده می‌کند. مدیریت تیم، تخصیص گروهی، اهداف و گزارش عملکرد در مرحله بعد تکمیل می‌شود.</div>
    </main>
  );
}
