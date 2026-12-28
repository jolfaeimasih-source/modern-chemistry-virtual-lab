import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleDateString('fa-IR') : '—';

export default async function OrganizationReportsPage() {
  const claims = await requireUser();
  const supabase = await createClient();
  const { data: memberships, error } = await supabase.from('organization_members')
    .select('organization_id,member_role').eq('user_id', claims.sub)
    .eq('membership_status', 'active').in('member_role', ['viewer','owner','org_admin']);
  if (error || !memberships?.length) redirect('/workspace');
  const organizationIds = [...new Set(memberships.map((item) => item.organization_id))];

  const [organizationsResult,equipmentResult,materialsResult,projectsResult,announcementsResult] = await Promise.all([
    supabase.from('organizations').select('id,display_name,organization_type,status,created_at').in('id',organizationIds).eq('status','active').order('display_name'),
    supabase.from('organization_equipment_inventory').select('id,organization_id,asset_tag,condition_status,equipment_catalog(name,category)').in('organization_id',organizationIds).limit(100),
    supabase.from('organization_material_inventory').select('id,organization_id,quantity,unit,expires_on,materials_catalog(name,hazard_class)').in('organization_id',organizationIds).limit(100),
    supabase.from('research_projects').select('id,organization_id,title,status,visibility,created_at').in('organization_id',organizationIds).order('created_at',{ascending:false}).limit(50),
    supabase.from('organization_announcements').select('id,organization_id,title,body,published_at').in('organization_id',organizationIds).eq('status','published').order('published_at',{ascending:false}).limit(20),
  ]);
  const organizations = organizationsResult.data ?? [];
  const orgNames = new Map(organizations.map((item) => [item.id,item.display_name]));
  const equipment = equipmentResult.data ?? [];
  const materials = materialsResult.data ?? [];
  const projects = projectsResult.data ?? [];
  const announcements = announcementsResult.data ?? [];

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · READ ONLY REPORTS</span>
        <h1>گزارش‌های سازمانی مجاز</h1>
        <p>نمای فقط‌خواندنی از اطلاعات منتشرشده و منابع سازمان‌هایی که به آن‌ها دسترسی دارید.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">AUTHORIZED ORGANIZATIONS</span><h2>سازمان‌های تحت دسترسی</h2></div></div>
        <div className="finance-partner-list">{organizations.map((item) => (
          <article className="finance-partner-row" key={item.id}>
            <div><strong>{item.display_name}</strong><small>{item.organization_type} · ایجاد: {date(item.created_at)}</small></div>
            <span className="finance-state is-active">{item.status}</span>
          </article>
        ))}</div>
      </section>

      <section className="finance-metrics">
        <article className="finance-metric"><span>تجهیزات ثبت‌شده</span><strong>{number(equipment.length)}</strong><small>دارایی‌های قابل مشاهده</small></article>
        <article className="finance-metric"><span>اقلام مواد</span><strong>{number(materials.length)}</strong><small>موجودی قابل مشاهده</small></article>
        <article className="finance-metric"><span>پروژه‌های پژوهشی قابل مشاهده</span><strong>{number(projects.length)}</strong><small>فقط پروژه‌های مجاز</small></article>
        <article className="finance-metric"><span>اطلاعیه‌های منتشرشده</span><strong>{number(announcements.length)}</strong><small>مطابق مخاطب و نقش شما</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">ORGANIZATION ANNOUNCEMENTS</span><h2>اطلاعیه‌های سازمانی</h2></div></div>
        {!announcements.length ? <p className="finance-empty">اطلاعیه منتشرشده‌ای برای نقش شما وجود ندارد.</p> : (
          <div className="finance-partner-list">{announcements.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{orgNames.get(item.organization_id) || 'سازمان'} · {date(item.published_at)}</small><p>{item.body}</p></div>
              <span className="finance-state">منتشرشده</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">EQUIPMENT AND MATERIALS</span><h2>منابع و موجودی قابل مشاهده</h2></div></div>
        <div className="finance-partner-list">
          {equipment.slice(0,20).map((item) => <article className="finance-partner-row" key={item.id}><div><strong>{item.equipment_catalog?.name || 'تجهیز'} · {item.asset_tag || 'بدون برچسب'}</strong><small>{orgNames.get(item.organization_id) || 'سازمان'} · {item.equipment_catalog?.category || 'دسته نامشخص'}</small></div><span className="finance-state">{item.condition_status}</span></article>)}
          {materials.slice(0,20).map((item) => <article className="finance-partner-row" key={item.id}><div><strong>{item.materials_catalog?.name || 'ماده'}</strong><small>{orgNames.get(item.organization_id) || 'سازمان'} · مقدار {number(item.quantity)} {item.unit} · انقضا {date(item.expires_on)}</small></div><span className="finance-state">{item.materials_catalog?.hazard_class || 'رده خطر نامشخص'}</span></article>)}
          {!equipment.length && !materials.length ? <p className="finance-empty">منبع یا موجودی قابل مشاهده‌ای ثبت نشده است.</p> : null}
        </div>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">RESEARCH PROJECTS</span><h2>پروژه‌های پژوهشی قابل مشاهده</h2></div></div>
        {!projects.length ? <p className="finance-empty">پروژه‌ای با مجوز مشاهده برای شما وجود ندارد.</p> : (
          <div className="finance-partner-list">{projects.map((item) => <article className="finance-partner-row" key={item.id}><div><strong>{item.title}</strong><small>{orgNames.get(item.organization_id) || 'سازمان'} · {date(item.created_at)}</small></div><span className="finance-state">{item.status}</span></article>)}</div>
        )}
      </section>
      <div className="finance-notice">این صفحه فقط‌خواندنی است؛ عملیات مالی، تغییر موجودی، ویرایش پروژه یا مدیریت اعضا در دسترس نقش مشاهده‌گر قرار نمی‌گیرد.</div>
    </main>
  );
}
