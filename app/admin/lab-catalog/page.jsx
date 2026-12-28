import Link from 'next/link';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { createEquipmentCatalogItem, createMaterialCatalogItem } from './actions';

const number=(value)=>new Intl.NumberFormat('fa-IR').format(value??0);

export default async function AdminLabCatalogPage(){
  await requireRole(['admin']);
  const supabase=await createClient();
  const [equipmentResult,materialsResult]=await Promise.all([
    supabase.from('equipment_catalog').select('id,name,category,manufacturer,model,active').order('name'),
    supabase.from('materials_catalog').select('id,name,cas_number,chemical_formula,grade,hazard_class,active').order('name')
  ]);
  const equipment=equipmentResult.data??[],materials=materialsResult.data??[];
  return <main className="workspace finance-shell">
    <header className="workspace-header"><span className="eyebrow">GLOBAL ADMIN · LAB REFERENCE CATALOG</span><h1>کاتالوگ مرجع آزمایشگاه</h1><p>تعریف تجهیزات و مواد مرجع برای استفاده سازمان‌ها در دفتر موجودی آزمایشگاه.</p><div className="finance-back-link"><Link href="/admin">بازگشت به پنل مدیریت</Link></div></header>
    <section className="finance-metrics"><article className="finance-metric"><span>تجهیزات مرجع</span><strong>{number(equipment.length)}</strong><small>قابل انتخاب در موجودی سازمان</small></article><article className="finance-metric"><span>مواد مرجع</span><strong>{number(materials.length)}</strong><small>قابل انتخاب در موجودی سازمان</small></article></section>
    <section className="finance-panel"><div className="finance-panel-heading"><div><span className="eyebrow">EQUIPMENT CATALOG</span><h2>افزودن تجهیز مرجع</h2></div></div>
      <form action={createEquipmentCatalogItem} className="finance-contract-form">
        <label>نام تجهیز<input name="name" required maxLength="160"/></label><label>دسته‌بندی<input name="category" required maxLength="80" placeholder="شیشه‌آلات، اندازه‌گیری، حرارتی..."/></label>
        <label>سازنده<input name="manufacturer" maxLength="120"/></label><label>مدل<input name="model" maxLength="120"/></label>
        <label>کلاس شبیه‌سازی<input name="simulationClass" maxLength="80"/></label><label className="finance-contract-wide">توضیحات<textarea name="description" rows="2" maxLength="2000"/></label>
        <div className="finance-contract-wide"><button className="submit" type="submit">افزودن تجهیز به کاتالوگ</button></div>
      </form>
      <div className="finance-partner-list">{equipment.map(item=><article className="finance-partner-row" key={item.id}><div><strong>{item.name}</strong><small>{item.category} · {item.manufacturer||'سازنده نامشخص'} · {item.model||'مدل نامشخص'}</small></div><span className="finance-state">{item.active?'فعال':'غیرفعال'}</span></article>)}</div>
    </section>
    <section className="finance-panel"><div className="finance-panel-heading"><div><span className="eyebrow">MATERIALS CATALOG</span><h2>افزودن ماده مرجع</h2></div></div>
      <form action={createMaterialCatalogItem} className="finance-contract-form">
        <label>نام ماده<input name="name" required maxLength="160"/></label><label>شماره CAS<input name="casNumber" maxLength="80"/></label>
        <label>فرمول شیمیایی<input name="formula" maxLength="120"/></label><label>گرید<input name="grade" maxLength="80"/></label>
        <label>رده خطر<input name="hazardClass" maxLength="120"/></label><label>پیوند SDS<input name="sdsUrl" type="url" maxLength="1000"/></label>
        <label className="finance-contract-wide">توضیحات<textarea name="description" rows="2" maxLength="2000"/></label>
        <div className="finance-contract-wide"><button className="submit" type="submit">افزودن ماده به کاتالوگ</button></div>
      </form>
      <div className="finance-partner-list">{materials.map(item=><article className="finance-partner-row" key={item.id}><div><strong>{item.name}</strong><small>CAS: {item.cas_number||'—'} · فرمول: {item.chemical_formula||'—'} · گرید: {item.grade||'—'}</small></div><span className="finance-state">{item.active?'فعال':'غیرفعال'}</span></article>)}</div>
    </section>
    <div className="finance-notice">کاتالوگ مرجع فقط اطلاعات پایه را نگهداری می‌کند؛ مقدار موجودی، شماره لات، محل نگهداری و وضعیت هر قلم در سطح سازمان و توسط مدیر آزمایشگاه ثبت می‌شود.</div>
  </main>;
}
