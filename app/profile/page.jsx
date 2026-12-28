import Link from 'next/link';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { updateOwnProfile } from './actions';

const roleLabels = {
  admin: 'مدیر کل', sales_manager: 'مدیر فروش', sales: 'کارشناس فروش',
  billing_manager: 'مدیر مالی', owner: 'مالک سازمان', org_admin: 'مدیر سازمان',
  lab_manager: 'مدیر آزمایشگاه', researcher: 'پژوهشگر', teacher: 'مدرس',
  student: 'دانش‌آموز / دانشجو', staff: 'کارمند', viewer: 'مشاهده‌گر',
};
const educationOptions = [
  ['school','مدرسه'],['diploma','دیپلم'],['associate','کاردانی'],
  ['bachelor','کارشناسی'],['master','کارشناسی ارشد'],['doctorate','دکتری'],
  ['postdoctoral','پسادکتری'],['other','سایر'],
];

export default async function ProfilePage() {
  const claims = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', claims.sub).maybeSingle();
  const role = claims.app_metadata?.role || 'student';
  const educationRole = ['student','teacher'].includes(role);
  const scienceRole = ['researcher','lab_manager','staff'].includes(role);
  return <main className="workspace finance-shell">
    <header className="workspace-header">
      <span className="eyebrow">MODERN CHEMISTRY · ACCOUNT PROFILE</span>
      <h1>پروفایل کاربری</h1>
      <p>نقش فعال: {roleLabels[role] || role} · نقش و سطح دسترسی از این صفحه قابل تغییر نیست.</p>
      <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل</Link></div>
    </header>
    <section className="finance-panel">
      <form action={updateOwnProfile} className="finance-contract-form">
        <label>نام و نام خانوادگی<input name="fullName" required minLength="2" maxLength="120" defaultValue={profile?.full_name || ''}/></label>
        <label>ایمیل حساب<input value={claims.email || ''} readOnly /></label>
        <label>شماره تماس<input name="phone" type="tel" maxLength="32" defaultValue={profile?.phone || ''}/></label>
        <label>کشور (کد دوحرفی)<input name="countryCode" maxLength="2" placeholder="IR" defaultValue={profile?.country_code || ''}/></label>
        <label>شهر<input name="city" maxLength="120" defaultValue={profile?.city || ''}/></label>
        <label>سازمان / محل فعالیت<input name="organizationName" maxLength="180" defaultValue={profile?.organization_name || ''}/></label>
        <label>عنوان شغلی / نقش حرفه‌ای<input name="jobTitle" maxLength="120" defaultValue={profile?.job_title || ''}/></label>
        <label>واحد / دپارتمان<input name="department" maxLength="120" defaultValue={profile?.department || ''}/></label>
        {educationRole ? <>
          <label>سطح تحصیلات<select name="educationLevel" defaultValue={profile?.education_level || ''}><option value="">انتخاب نشده</option>{educationOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label>مؤسسه آموزشی<input name="institutionName" maxLength="180" defaultValue={profile?.institution_name || ''}/></label>
          <label>رشته / درس<input name="fieldOfStudy" maxLength="160" defaultValue={profile?.field_of_study || ''}/></label>
          <label>پایه / سطح آموزشی<input name="gradeLevel" maxLength="80" defaultValue={profile?.grade_level || ''}/></label>
        </> : null}
        {scienceRole ? <>
          <label>عنوان حرفه‌ای<input name="professionalTitle" maxLength="120" defaultValue={profile?.professional_title || ''}/></label>
          <label>تخصص‌ها (با ویرگول جدا کنید)<input name="specialties" maxLength="1000" defaultValue={(profile?.specialties || []).join('، ')}/></label>
          <label>زمینه‌های پژوهشی (با ویرگول جدا کنید)<input name="researchInterests" maxLength="1000" defaultValue={(profile?.research_interests || []).join('، ')}/></label>
        </> : null}
        <label>زبان ترجیحی<select name="preferredLanguage" defaultValue={profile?.preferred_language || 'fa'}><option value="fa">فارسی</option><option value="en">English</option><option value="ar">العربية</option></select></label>
        <label className="finance-contract-wide">معرفی کوتاه<textarea name="bio" rows="4" maxLength="2000" defaultValue={profile?.bio || ''}/></label>
        <div className="finance-contract-wide"><button className="submit" type="submit">ذخیره پروفایل</button></div>
      </form>
    </section>
  </main>;
}
