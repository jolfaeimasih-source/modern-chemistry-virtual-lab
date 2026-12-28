import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { addEquipmentToOrganization, addMaterialToOrganization, updateEquipmentCondition, reviewEquipmentReservation } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleDateString('fa-IR') : '—';

export default async function LaboratoryManagementPage() {
  const claims = await requireUser();
  const supabase = await createClient();
  const allowedRoles = ['lab_manager', 'owner', 'org_admin'];
  const { data: memberships, error: membershipError } = await supabase
    .from('organization_members')
    .select('organization_id, member_role')
    .eq('user_id', claims.sub)
    .eq('membership_status', 'active')
    .in('member_role', allowedRoles);
  if (membershipError || !memberships?.length) redirect('/workspace');

  const organizationIds = [...new Set(memberships.map((item) => item.organization_id))];
  const [
    organizationsResult, equipmentResult, materialsResult, reservationsResult, equipmentCatalogResult, materialsCatalogResult,
  ] = await Promise.all([
    supabase.from('organizations').select('id,display_name').in('id', organizationIds).eq('status', 'active').order('display_name'),
    supabase.from('organization_equipment_inventory')
      .select('id,organization_id,asset_tag,location,condition_status,acquired_at,updated_at,equipment_catalog(name,category,manufacturer,model)')
      .in('organization_id', organizationIds).order('updated_at', { ascending: false }).limit(50),
    supabase.from('organization_material_inventory')
      .select('id,organization_id,quantity,unit,lot_number,expires_on,storage_location,materials_catalog(name,cas_number,hazard_class)')
      .in('organization_id', organizationIds).order('expires_on', { ascending: true }).limit(50),
    supabase.from('equipment_reservations')
      .select('id,inventory_item_id,starts_at,ends_at,status,notes,organization_equipment_inventory(asset_tag,organization_id,equipment_catalog(name))')
      .order('starts_at', { ascending: true }).limit(50),
    supabase.from('equipment_catalog').select('id,name,category').eq('active',true).order('name'),
    supabase.from('materials_catalog').select('id,name,cas_number').eq('active',true).order('name'),
  ]);

  const organizations = organizationsResult.data ?? [];
  const organizationNames = new Map(organizations.map((item) => [item.id, item.display_name]));
  const equipment = equipmentResult.data ?? [];
  const materials = materialsResult.data ?? [];
  const reservations = reservationsResult.data ?? [];
  const equipmentCatalog = equipmentCatalogResult.data ?? [];
  const materialsCatalog = materialsCatalogResult.data ?? [];
  const activeReservations = reservations.filter((item) => ['requested', 'approved'].includes(item.status));
  const needsAttention = equipment.filter((item) => ['maintenance'].includes(item.condition_status));
  const expiredMaterials = materials.filter((item) => item.expires_on && item.expires_on < new Date().toISOString().slice(0, 10));

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · LAB OPERATIONS</span>
        <h1>مدیریت عملیات آزمایشگاه</h1>
        <p>شناسنامه تجهیزات، موجودی مواد، رزرو منابع و موارد نیازمند رسیدگی در سازمان‌های مجاز.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
        <div className="finance-back-link"><Link href="/organizations">فضای سازمانی</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">AUTHORIZED LABS</span><h2>آزمایشگاه‌ها و سازمان‌ها</h2></div><span className="finance-status">{number(organizations.length)} سازمان</span></div>
        <div className="finance-partner-list">{organizations.map((organization) => (
          <article className="finance-partner-row" key={organization.id}>
            <strong>{organization.display_name}</strong>
            <span className="finance-state is-active">{memberships.filter((m) => m.organization_id === organization.id).map((m) => m.member_role).join('، ')}</span>
          </article>
        ))}</div>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">REGISTER EQUIPMENT</span><h2>افزودن تجهیز به موجودی سازمان</h2></div></div>
        {!equipmentCatalog.length ? <p className="finance-empty">کاتالوگ تجهیزات هنوز خالی است؛ مدیر کل باید ابتدا تجهیزات مرجع را در پنل مدیریت تعریف کند.</p> : (
          <form action={addEquipmentToOrganization} className="finance-contract-form">
            <label>سازمان<select name="organizationId" required>{organizations.map((item)=><option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
            <label>تجهیز مرجع<select name="equipmentId" required>{equipmentCatalog.map((item)=><option key={item.id} value={item.id}>{item.name} · {item.category}</option>)}</select></label>
            <label>برچسب دارایی<input name="assetTag" maxLength="100"/></label>
            <label>محل استقرار<input name="location" maxLength="160"/></label>
            <label>وضعیت<select name="conditionStatus" defaultValue="available"><option value="available">آماده‌به‌کار</option><option value="maintenance">در تعمیر / سرویس</option><option value="reserved">رزروشده</option><option value="retired">خارج از چرخه</option></select></label>
            <label>تاریخ تهیه<input name="acquiredAt" type="date"/></label>
            <label className="finance-contract-wide">یادداشت<textarea name="notes" rows="2" maxLength="2000"/></label>
            <div className="finance-contract-wide"><button className="submit" type="submit">ثبت تجهیز</button></div>
          </form>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">REGISTER MATERIAL</span><h2>افزودن ماده به موجودی سازمان</h2></div></div>
        {!materialsCatalog.length ? <p className="finance-empty">کاتالوگ مواد هنوز خالی است؛ مدیر کل باید ابتدا مواد مرجع را تعریف کند.</p> : (
          <form action={addMaterialToOrganization} className="finance-contract-form">
            <label>سازمان<select name="organizationId" required>{organizations.map((item)=><option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
            <label>ماده مرجع<select name="materialId" required>{materialsCatalog.map((item)=><option key={item.id} value={item.id}>{item.name} · CAS {item.cas_number||'—'}</option>)}</select></label>
            <label>مقدار<input name="quantity" type="number" min="0" step="0.001" required/></label>
            <label>واحد<input name="unit" required maxLength="40" placeholder="g، kg، mL، L..."/></label>
            <label>شماره لات<input name="lotNumber" maxLength="100"/></label>
            <label>تاریخ انقضا<input name="expiresOn" type="date"/></label>
            <label className="finance-contract-wide">محل نگهداری<input name="storageLocation" maxLength="160"/></label>
            <div className="finance-contract-wide"><button className="submit" type="submit">ثبت موجودی ماده</button></div>
          </form>
        )}
      </section>

      <section className="finance-metrics" aria-label="شاخص‌های آزمایشگاه">
        <article className="finance-metric"><span>تجهیزات ثبت‌شده</span><strong>{number(equipment.length)}</strong><small>دارایی‌های تجهیزاتی سازمان</small></article>
        <article className="finance-metric"><span>تجهیزات نیازمند رسیدگی</span><strong>{number(needsAttention.length)}</strong><small>تعمیر، سرویس یا خروج از خدمت</small></article>
        <article className="finance-metric"><span>اقلام مواد ثبت‌شده</span><strong>{number(materials.length)}</strong><small>موجودی سازمانی مواد</small></article>
        <article className="finance-metric"><span>رزروهای فعال و در انتظار</span><strong>{number(activeReservations.length)}</strong><small>درخواست یا رزرو منابع</small></article>
        <article className="finance-metric"><span>مواد منقضی‌شده</span><strong>{number(expiredMaterials.length)}</strong><small>نیازمند بررسی و تعیین تکلیف ایمنی</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">EQUIPMENT REGISTER</span><h2>دفتر تجهیزات</h2></div></div>
        {equipmentResult.error ? <p className="finance-empty">دفتر تجهیزات بارگذاری نشد؛ مجوز و اتصال داده بررسی شود.</p> : !equipment.length ? <p className="finance-empty">هنوز تجهیزی در سازمان‌های مجاز ثبت نشده است.</p> : (
          <div className="finance-partner-list">{equipment.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.equipment_catalog?.name || 'تجهیز ثبت‌شده'} · {item.asset_tag || 'بدون برچسب دارایی'}</strong><small>{item.equipment_catalog?.category || 'دسته نامشخص'} · {item.location || 'محل نامشخص'} · {organizationNames.get(item.organization_id) || 'سازمان'}</small></div>
              <form action={updateEquipmentCondition} className="order-ops-form"><input type="hidden" name="inventoryId" value={item.id}/><select name="conditionStatus" defaultValue={item.condition_status}><option value="available">آماده‌به‌کار</option><option value="maintenance">در تعمیر / سرویس</option><option value="reserved">رزروشده</option><option value="retired">خارج از چرخه</option></select><button className="tab" type="submit">ثبت وضعیت</button></form>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">MATERIAL INVENTORY</span><h2>موجودی مواد آزمایشگاهی</h2></div></div>
        {materialsResult.error ? <p className="finance-empty">موجودی مواد بارگذاری نشد.</p> : !materials.length ? <p className="finance-empty">موجودی مواد سازمانی هنوز ثبت نشده است.</p> : (
          <div className="finance-partner-list">{materials.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.materials_catalog?.name || 'ماده ثبت‌شده'}</strong><small>CAS: {item.materials_catalog?.cas_number || '—'} · مقدار: {number(item.quantity)} {item.unit} · لات: {item.lot_number || '—'} · انقضا: {date(item.expires_on)}</small></div>
              <span className="finance-state">{item.materials_catalog?.hazard_class || 'رده خطر ثبت نشده'}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">EQUIPMENT RESERVATIONS</span><h2>رزرو تجهیزات</h2></div></div>
        {reservationsResult.error ? <p className="finance-empty">فهرست رزروها بارگذاری نشد.</p> : !reservations.length ? <p className="finance-empty">درخواست رزروی برای نمایش وجود ندارد.</p> : (
          <div className="finance-partner-list">{reservations.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.organization_equipment_inventory?.equipment_catalog?.name || 'تجهیز'} · {item.organization_equipment_inventory?.asset_tag || ''}</strong><small>{date(item.starts_at)} تا {date(item.ends_at)} · {organizationNames.get(item.organization_equipment_inventory?.organization_id) || 'سازمان'}</small></div>
              {item.status === 'requested' ? <form action={reviewEquipmentReservation} className="order-ops-form"><input type="hidden" name="reservationId" value={item.id}/><button className="tab" type="submit" name="decision" value="approved">تأیید رزرو</button><button className="tab" type="submit" name="decision" value="rejected">رد رزرو</button></form> : <span className="finance-state">{item.status}</span>}
            </article>
          ))}</div>
        )}
      </section>

      <div className="finance-notice">این مرحله دفترهای زنده و گزارش وضعیت را فعال می‌کند. ثبت سرویس، کالیبراسیون، چک‌لیست ایمنی و تأیید/رد رزرو به‌عنوان گردش‌های کنترل‌شده مرحله بعد اضافه می‌شوند.</div>
    </main>
  );
}
