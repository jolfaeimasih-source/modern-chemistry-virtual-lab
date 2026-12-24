'use client';
import { useState } from 'react';
const roles = [
{ id:'admin',title:'مدیر کل',group:'مدیریت سامانه',summary:'کنترل کل سامانه، کاربران، سازمان‌ها، امور مالی و نظارت بر فعالیت‌ها.',modules:['نمای کلی سامانه','مدیریت کاربران و نقش‌ها','مدیریت و تأیید سازمان‌ها','مالی، فروش و زنجیره تأمین','کارتابل سفارش‌ها و ارجاع کارکنان','مرکز کنترل هوش مصنوعی']},
{ id:'owner',title:'مالک سازمان',group:'مدیریت سازمانی',summary:'مدیریت مالکیت، تنظیمات و ساختار کل سازمان.',modules:['داشبورد سازمان','اطلاعات و تنظیمات سازمان','مدیریت مدیران و اعضا','گزارش عملکرد سازمان','منابع و آزمایشگاه‌ها']},
{ id:'org_admin',title:'مدیر سازمان',group:'مدیریت سازمانی',summary:'مدیریت اعضا، واحدها، کلاس‌ها و فعالیت‌های سازمان.',modules:['داشبورد سازمان','مدیریت اعضا و دعوت‌ها','مدیریت واحدها و کلاس‌ها','مدیریت آزمایشگاه‌ها','گزارش فعالیت‌ها']},
{ id:'lab_manager',title:'مدیر آزمایشگاه',group:'مدیریت سازمانی',summary:'مدیریت تجهیزات، مواد، ایمنی و برنامه‌های آزمایشگاه.',modules:['داشبورد آزمایشگاه','تجهیزات و موجودی','مواد شیمیایی و SDS','برنامه‌ریزی آزمایش‌ها','ایمنی و گزارش رخداد']},
{ id:'billing_manager',title:'مدیر مالی',group:'مدیریت سازمانی',summary:'پیگیری اسناد مالی، پرداخت‌ها، فاکتورها و گزارش‌های مالی.',modules:['داشبورد مالی','فاکتورها و اسناد','پرداخت‌ها و دریافت‌ها','خرید و تأمین‌کنندگان','گزارش‌های مالی']},
{ id:'researcher',title:'پژوهشگر',group:'کاربران تخصصی',summary:'مدیریت پروژه‌های پژوهشی، طراحی آزمایش و ثبت نتایج.',modules:['میزکار پژوهش','پروژه‌های تحقیقاتی','طراحی و اجرای آزمایش','بانک داده و نتایج','گزارش پژوهش']},
{ id:'teacher',title:'دبیر / مدرس',group:'کاربران آموزشی',summary:'مدیریت کلاس‌ها، طراحی فعالیت آموزشی و ارزیابی دانش‌آموزان.',modules:['داشبورد آموزشی','کلاس‌ها و فراگیران','آزمایش‌های آموزشی','تکالیف و ارزیابی','گزارش پیشرفت']},
{ id:'student',title:'دانش‌آموز / دانشجو',group:'کاربران آموزشی',summary:'یادگیری، اجرای آزمایش‌های مجازی و مشاهده نتایج.',modules:['میزکار یادگیری','کاتالوگ آزمایش‌ها','آزمایشگاه مجازی','پروژه‌ها و تکالیف','سوابق و نتایج']},
{ id:'staff',title:'کارمند',group:'عملیات و پشتیبانی',summary:'مشاهده وظایف ارجاع‌شده و ثبت مراحل انجام کار.',modules:['کارتابل کاری من','سفارش‌های ارجاع‌شده','ثبت مرحله و گزارش کار','برنامه شیفت‌ها','سوابق عملکرد']},
{ id:'viewer',title:'مشاهده‌گر',group:'دسترسی محدود',summary:'مشاهده اطلاعات و گزارش‌های مجاز بدون امکان ویرایش.',modules:['داشبورد مشاهده','گزارش‌های مجاز','اطلاعات سازمان','سوابق قابل مشاهده']}
];
export default function LocalRolePreview(){
 const [selectedId,setSelectedId]=useState('admin');
 const selected=roles.find(role=>role.id===selectedId)||roles[0];
 return <main className="workspace role-preview-shell">
  <header className="workspace-header"><span className="eyebrow">MODERN CHEMISTRY · LOCAL ROLE PREVIEW</span><h1>مرکز آزمایش نقش‌های کاربری</h1><p>از این صفحه می‌توانید نمای کارتابل تمام نقش‌های تعریف‌شده را به‌صورت آزمایشی بررسی کنید.</p></header>
  <div className="role-preview-warning" role="note"><strong>حالت آزمایشی محلی</strong><span>این صفحه فقط برای پیش‌نمایش رابط کاربری است؛ ورود واقعی، سطح دسترسی پایگاه داده، اطلاعات کاربران و عملیات مالی یا اجرایی را تغییر نمی‌دهد. این مسیر در محیط production غیرفعال است.</span></div>
  <section className="role-preview-layout">
   <aside className="role-preview-sidebar"><div className="role-preview-sidebar-title"><h2>همه نقش‌ها</h2><span>{roles.length} نقش</span></div>
    {roles.map(role=><button key={role.id} type="button" className={`role-preview-option ${selectedId===role.id?'active':''}`} onClick={()=>setSelectedId(role.id)} aria-pressed={selectedId===role.id}><span className="role-preview-option-name">{role.title}</span><span className="role-preview-option-id" dir="ltr">{role.id}</span></button>)}
   </aside>
   <section className="role-preview-dashboard" aria-live="polite">
    <div className="role-preview-dashboard-top"><div><span className="role-preview-kicker">{selected.group}</span><h2>کارتابل {selected.title}</h2><p>{selected.summary}</p></div><span className="role-preview-badge">PREVIEW · {selected.id}</span></div>
    <div className="role-preview-stats"><article><span>نقش انتخاب‌شده</span><strong>{selected.title}</strong></article><article><span>ماژول‌های نمایشی</span><strong>{selected.modules.length}</strong></article><article><span>وضعیت محیط</span><strong>آزمایشی</strong></article></div>
    <div className="role-preview-modules-heading"><h3>بخش‌های کارتابل</h3><span>نمایش ساختار پیشنهادی</span></div>
    <div className="role-preview-module-grid">{selected.modules.map((module,index)=><article className="role-preview-module" key={module}><span className="role-preview-module-number">{String(index+1).padStart(2,'0')}</span><div><h4>{module}</h4><p>پیش‌نمایش بخش {module}</p></div><span className="role-preview-module-arrow" aria-hidden="true">←</span></article>)}</div>
    <p className="role-preview-footnote">برای بررسی نقش دیگر، از فهرست سمت راست انتخاب کنید. این پیش‌نمایش داده ساختگی یا عملیات واقعی ایجاد نمی‌کند.</p>
   </section>
  </section>
  <footer className="role-preview-footer"><a href="/login">بازگشت به صفحه ورود</a><span>Modern Chemistry Spadan · Local Preview</span></footer>
 </main>;
}
