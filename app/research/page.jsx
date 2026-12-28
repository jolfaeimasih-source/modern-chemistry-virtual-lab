import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createResearchProject } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleDateString('fa-IR') : '—';

export default async function ResearchWorkspacePage() {
  const claims = await requireUser();
  const supabase = await createClient();
  const allowedRoles = ['researcher', 'owner', 'org_admin'];
  const { data: memberships, error: membershipError } = await supabase
    .from('organization_members')
    .select('organization_id,member_role')
    .eq('user_id', claims.sub)
    .eq('membership_status', 'active')
    .in('member_role', allowedRoles);
  if (membershipError || !memberships?.length) redirect('/workspace');

  const [projectsResult, runsResult, articlesResult] = await Promise.all([
    supabase.from('research_projects').select('id,title,status,visibility,organization_id,created_at').order('updated_at', { ascending: false }).limit(50),
    supabase.from('experiment_runs').select('id,project_id,title,execution_mode,status,started_at,completed_at,created_at').order('created_at', { ascending: false }).limit(30),
    supabase.from('research_articles').select('id,project_id,title,status,current_version,updated_at').order('updated_at', { ascending: false }).limit(30),
  ]);
  const projects = projectsResult.data ?? [];
  const runs = runsResult.data ?? [];
  const articles = articlesResult.data ?? [];
  const projectNames = new Map(projects.map((item) => [item.id, item.title]));
  const organizationIds = [...new Set(memberships.map((item) => item.organization_id))];
  const { data: organizations } = await supabase.from('organizations').select('id,display_name').in('id', organizationIds).eq('status', 'active');
  const organizationNames = new Map((organizations ?? []).map((item) => [item.id, item.display_name]));

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · RESEARCH WORKSPACE</span>
        <h1>کارتابل پژوهشگر</h1>
        <p>پروژه‌ها، پروتکل‌ها، اجرای آزمایش، داده‌ها، نتایج و مقاله‌های پژوهشی در محدوده مجوز شما.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
        <div className="finance-back-link"><Link href="/chemical-bank">بانک علمی مواد</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW RESEARCH PROJECT</span><h2>ایجاد پروژه پژوهشی</h2></div></div>
        <form action={createResearchProject} className="finance-contract-form">
          <label>عنوان پروژه<input name="title" required minLength="2" maxLength="180" /></label>
          <label>فضای پروژه<select name="organizationId" defaultValue=""><option value="">شخصی و خصوصی</option>{(organizations ?? []).map((item) => <option key={item.id} value={item.id}>{item.display_name} — سازمانی</option>)}</select></label>
          <label className="finance-contract-wide">شرح پروژه<textarea name="description" rows="3" maxLength="5000" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">ایجاد پروژه</button></div>
        </form>
      </section>

      <section className="finance-metrics" aria-label="شاخص‌های پژوهش">
        <article className="finance-metric"><span>پروژه‌های قابل دسترسی</span><strong>{number(projects.length)}</strong><small>پروژه‌های شخصی و مشارکتی</small></article>
        <article className="finance-metric"><span>اجرای آزمایش</span><strong>{number(runs.length)}</strong><small>سوابق اجرای ثبت‌شده</small></article>
        <article className="finance-metric"><span>مقاله‌ها و مستندات</span><strong>{number(articles.length)}</strong><small>مقاله‌های متصل به پروژه</small></article>
        <article className="finance-metric"><span>سازمان‌های فعال</span><strong>{number(organizationNames.size)}</strong><small>عضویت‌های پژوهشی مجاز</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">RESEARCH PROJECTS</span><h2>پروژه‌های پژوهشی</h2></div></div>
        {projectsResult.error ? <p className="finance-empty">پروژه‌ها بارگذاری نشدند؛ مجوزهای پروژه بررسی شود.</p> : !projects.length ? <p className="finance-empty">هنوز پروژه‌ای برای این حساب ثبت نشده است.</p> : (
          <div className="finance-partner-list">{projects.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{organizationNames.get(item.organization_id) || 'پروژه شخصی'} · {item.visibility} · ایجاد: {date(item.created_at)}</small></div>
              <span className="finance-state">{item.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">EXPERIMENT RUNS</span><h2>اجرای آزمایش‌ها</h2></div></div>
        {runsResult.error ? <p className="finance-empty">سوابق اجرای آزمایش بارگذاری نشدند.</p> : !runs.length ? <p className="finance-empty">اجرای آزمایشی ثبت نشده است.</p> : (
          <div className="finance-partner-list">{runs.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title || 'اجرای آزمایش'}</strong><small>{projectNames.get(item.project_id) || 'پروژه'} · {item.execution_mode} · {date(item.created_at)}</small></div>
              <span className="finance-state">{item.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">RESEARCH ARTICLES</span><h2>مقاله‌ها و مستندات</h2></div></div>
        {articlesResult.error ? <p className="finance-empty">مقاله‌ها بارگذاری نشدند.</p> : !articles.length ? <p className="finance-empty">مقاله‌ای برای نمایش وجود ندارد.</p> : (
          <div className="finance-partner-list">{articles.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{projectNames.get(item.project_id) || 'پروژه'} · نسخه {number(item.current_version)} · بروزرسانی: {date(item.updated_at)}</small></div>
              <span className="finance-state">{item.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <div className="finance-notice">این مرحله نمای زنده پروژه‌ها و داده‌های پژوهشی موجود را فراهم می‌کند. ساخت/ویرایش پروتکل، ورود داده، تحلیل نتایج و گردش داوری به‌صورت گام‌های بعدی و با مجوزهای پروژه تکمیل می‌شود.</div>
    </main>
  );
}
