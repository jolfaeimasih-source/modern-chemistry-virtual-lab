'use client';

import { useState } from 'react';
import Link from 'next/link';

const tabs = [
  ['create', 'ثبت سازمان'],
  ['invite', 'دعوت عضو'],
  ['join', 'درخواست عضویت'],
  ['review', 'بررسی درخواست'],
  ['membership', 'مدیریت عضویت'],
  ['message', 'پیام و اعلان'],
];
const roles = [
  ['lab_manager', 'مدیر آزمایشگاه'],
  ['researcher', 'پژوهشگر'],
  ['teacher', 'مدرس'],
  ['student', 'دانشجو / دانش‌آموز'],
  ['staff', 'کارمند'],
  ['billing_manager', 'مسئول مالی'],
  ['viewer', 'فقط مشاهده'],
  ['org_admin', 'مدیر سازمان'],
];

export default function OrganizationPreviewWorkspace() {
  const [active, setActive] = useState('create');
  const [notice, setNotice] = useState('');
  const [orgType, setOrgType] = useState('university');
  const [memberRole, setMemberRole] = useState('researcher');
  const [memberAction, setMemberAction] = useState('suspend');

  function previewSubmit(event, label) {
    event.preventDefault();
    setNotice(`پیش‌نمایش «${label}» ثبت شد. در این نسخه هیچ داده‌ای به Supabase ارسال نمی‌شود.`);
  }

  return (
    <main className="workspace intelligence-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · ORGANIZATION FLOWS</span>
        <h1>پیش‌نمایش فرم‌های ارتباط کاربران و سازمان‌ها</h1>
        <p>فرم‌های اصلی همکاری، دعوت، عضویت، مدیریت اعضا و ارتباطات سازمانی در یک محیط ساده.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
          <Link className="tab active" href="/organizations">بازگشت به سازمان‌های من</Link>
          <span className="role-pill">نسخه نمایشی · بدون ذخیره اطلاعات</span>
        </div>
      </header>

      <div className="intelligence-notice">
        این صفحه برای بازبینی تجربه کاربری است. دکمه‌ها فقط اعتبارسنجی نمایشی انجام می‌دهند و هنوز عملیات واقعی دیتابیس را اجرا نمی‌کنند.
      </div>

      <nav className="tabs" aria-label="فرم‌های پیش‌نمایش" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 22 }}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" className={active === id ? 'tab active' : 'tab'} onClick={() => { setActive(id); setNotice(''); }}>{label}</button>
        ))}
      </nav>

      {notice && <div className="notice" role="status" style={{ marginTop: 18 }}>{notice}</div>}

      {active === 'create' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">01 · ORGANIZATION ONBOARDING</span>
        <h2>ثبت سازمان جدید</h2>
        <p>سازمان پس از ثبت وارد مرحله بررسی مدیر سامانه می‌شود. حساب شخصی ایجادکننده مستقل باقی می‌ماند.</p>
        <form onSubmit={(event) => previewSubmit(event, 'ثبت سازمان')}>
          <div className="field"><label htmlFor="org-name">نام سازمان</label><input id="org-name" required minLength={2} maxLength={160} placeholder="مثلاً دانشگاه یا آزمایشگاه مرکزی" /></div>
          <div className="field"><label htmlFor="org-type">نوع سازمان</label><select id="org-type" value={orgType} onChange={(event) => setOrgType(event.target.value)}><option value="school">مدرسه</option><option value="university">دانشگاه</option><option value="educational_center">مرکز آموزشی</option><option value="physical_lab">آزمایشگاه فیزیکی</option><option value="company">شرکت</option><option value="industrial_facility">واحد صنعتی</option><option value="research_institute">پژوهشگاه</option><option value="other">سایر</option></select></div>
          <div className="field"><label htmlFor="org-legal">نام حقوقی (اختیاری)</label><input id="org-legal" placeholder="نام ثبت‌شده در مدارک رسمی" /></div>
          <div className="field"><label htmlFor="org-site">وب‌سایت (اختیاری)</label><input id="org-site" type="url" placeholder="https://" /></div>
          <div className="field"><label htmlFor="org-desc">معرفی کوتاه</label><textarea id="org-desc" rows={3} placeholder="زمینه فعالیت و امکانات سازمان" /></div>
          <button className="submit" type="submit">پیش‌نمایش ثبت سازمان</button>
        </form>
      </section>}

      {active === 'invite' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">02 · INVITATION</span><h2>دعوت کاربر به سازمان</h2>
        <p>مدیر مجاز، ایمیل و نقش پیشنهادی را تعیین می‌کند. دعوت‌نامه زمان انقضا دارد و فقط همان ایمیل می‌تواند آن را بپذیرد.</p>
        <form onSubmit={(event) => previewSubmit(event, 'دعوت عضو')}>
          <div className="field"><label htmlFor="invite-org">سازمان</label><select id="invite-org"><option>آزمایشگاه مرکزی (نمونه)</option><option>دانشگاه نمونه</option></select></div>
          <div className="field"><label htmlFor="invite-email">ایمیل دعوت‌شونده</label><input id="invite-email" type="email" required placeholder="user@example.com" /></div>
          <div className="field"><label htmlFor="invite-role">نقش در سازمان</label><select id="invite-role" value={memberRole} onChange={(event) => setMemberRole(event.target.value)}>{roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          <div className="field"><label htmlFor="invite-note">پیام همراه دعوت (اختیاری)</label><textarea id="invite-note" rows={2} placeholder="توضیح کوتاه برای همکار" /></div>
          <button className="submit" type="submit">پیش‌نمایش ارسال دعوت‌نامه</button>
        </form>
      </section>}

      {active === 'join' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">03 · JOIN REQUEST</span><h2>درخواست عضویت در سازمان</h2>
        <p>کاربر مستقل می‌تواند بدون ساخت حساب جدید، از حساب مرکزی خود درخواست عضویت به یک سازمان بفرستد.</p>
        <form onSubmit={(event) => previewSubmit(event, 'درخواست عضویت')}>
          <div className="field"><label htmlFor="join-org">سازمان مقصد</label><select id="join-org"><option>دانشگاه نمونه</option><option>آزمایشگاه مرکزی (نمونه)</option><option>مرکز پژوهشی نمونه</option></select></div>
          <div className="field"><label htmlFor="join-role">نقش درخواستی</label><select id="join-role"><option value="researcher">پژوهشگر</option><option value="teacher">مدرس</option><option value="student">دانشجو / دانش‌آموز</option><option value="staff">کارمند</option><option value="viewer">فقط مشاهده</option></select></div>
          <div className="field"><label htmlFor="join-reason">دلیل درخواست</label><textarea id="join-reason" required rows={4} placeholder="توضیح دهید چرا به عضویت این سازمان نیاز دارید." /></div>
          <button className="submit" type="submit">ثبت پیش‌نمایش درخواست</button>
        </form>
      </section>}

      {active === 'review' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">04 · REQUEST REVIEW</span><h2>بررسی درخواست‌های عضویت</h2>
        <p>مدیر سازمان درخواست را بررسی می‌کند؛ پذیرش، رد یا درخواست اطلاعات تکمیلی باید در تاریخچه ثبت شود.</p>
        <article className="intelligence-list-row"><div><strong>کاربر نمونه · researcher@example.com</strong><small>درخواست عضویت در آزمایشگاه مرکزی · نقش درخواستی: پژوهشگر</small></div><span className="intelligence-state is-pending">در انتظار بررسی</span></article>
        <form onSubmit={(event) => previewSubmit(event, 'بررسی درخواست عضویت')}>
          <div className="field"><label htmlFor="review-decision">تصمیم</label><select id="review-decision"><option value="approve">پذیرش درخواست</option><option value="reject">رد درخواست</option><option value="needs_info">درخواست اطلاعات بیشتر</option></select></div>
          <div className="field"><label htmlFor="review-comment">یادداشت مدیر</label><textarea id="review-comment" rows={3} placeholder="دلیل تصمیم یا اطلاعات تکمیلی موردنیاز" /></div>
          <button className="submit" type="submit">پیش‌نمایش ثبت تصمیم</button>
        </form>
      </section>}

      {active === 'membership' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">05 · MEMBERSHIP LIFECYCLE</span><h2>مدیریت وضعیت عضویت</h2>
        <p>تعلیق و پایان عضویت دسترسی جاری را محدود می‌کند، اما حساب مرکزی، پژوهش‌ها و ردپای تاریخی کاربر را حذف نمی‌کند. بازگشت پس از تعلیق یا پایان عضویت با دعوت مجدد و پذیرش کاربر انجام می‌شود.</p>
        <article className="intelligence-list-row"><div><strong>کاربر نمونه · عضو سازمان</strong><small>نقش: پژوهشگر · وضعیت فعلی: فعال</small></div><span className="intelligence-state is-enabled">فعال</span></article>
        <form onSubmit={(event) => previewSubmit(event, 'تغییر وضعیت عضویت')}>
          <div className="field"><label htmlFor="member-action">عملیات</label><select id="member-action" value={memberAction} onChange={(event) => setMemberAction(event.target.value)}><option value="suspend">تعلیق موقت</option><option value="end">پایان عضویت</option><option value="invite_again">ارسال دعوت مجدد برای بازگشت</option></select></div>
          <div className="field"><label htmlFor="member-reason">دلیل / توضیح</label><textarea id="member-reason" rows={3} placeholder="علت تغییر وضعیت را ثبت کنید" /></div>
          <div className="intelligence-notice">برای پایان عضویت مالک، ابتدا باید مالکیت به فرد دیگری منتقل شود.</div>
          <button className="submit" type="submit">پیش‌نمایش تغییر وضعیت</button>
        </form>
      </section>}

      {active === 'message' && <section className="welcome-card" style={{ marginTop: 18 }}>
        <span className="eyebrow">06 · ORGANIZATION COMMUNICATION</span><h2>ارسال پیام و اعلان سازمانی</h2>
        <p>پیام می‌تواند برای همه اعضا یا نقش‌های مشخص ارسال شود. مسیرهای بیرونی مانند بله، ایتا و تلگرام بعداً از طریق اتصال امن سمت سرور فعال می‌شوند.</p>
        <form onSubmit={(event) => previewSubmit(event, 'پیام سازمانی')}>
          <div className="field"><label htmlFor="message-audience">مخاطبان</label><select id="message-audience"><option value="all">همه اعضای فعال</option><option value="teachers">مدرسان</option><option value="students">دانشجویان / دانش‌آموزان</option><option value="researchers">پژوهشگران</option><option value="lab_managers">مدیران آزمایشگاه</option></select></div>
          <div className="field"><label htmlFor="message-title">عنوان پیام</label><input id="message-title" required placeholder="عنوان اعلان" /></div>
          <div className="field"><label htmlFor="message-body">متن پیام</label><textarea id="message-body" rows={5} required placeholder="متن پیام یا اطلاعیه سازمان" /></div>
          <div className="field"><label htmlFor="message-channel">کانال ارسال</label><select id="message-channel"><option value="in_app">اعلان داخل سامانه</option><option value="email">ایمیل</option><option value="all">داخل سامانه + ایمیل</option><option value="external">پیام‌رسان بیرونی (پس از اتصال)</option></select></div>
          <button className="submit" type="submit">پیش‌نمایش ارسال پیام</button>
        </form>
      </section>}

      <footer className="intelligence-footer" style={{ marginTop: 22 }}>
        <strong>اصل طراحی</strong>
        <p>کاربر یک حساب مرکزی دارد؛ عضویت در هر سازمان فقط یک دسترسی محدود و قابل لغو به داده‌های همان سازمان ایجاد می‌کند. فرم‌ها نیز باید همین مرز را حفظ کنند.</p>
      </footer>
    </main>
  );
}
