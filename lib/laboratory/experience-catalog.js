/**
 * Data-driven routing catalog for the adaptive virtual laboratory.
 * This is a safe first routing layer; validated scientific simulations remain separate.
 */
export const LAB_ENVIRONMENTS = [
  { id: 'analytical-chemistry', title: 'شیمی تجزیه و آنالیز', stationKey: 'instruments', keywords: ['سختی آب','تعیین غلظت','تیتراسیون','hplc','gc','ftir','uv-vis','اسپکتروفتومتر','کروماتوگرافی','آنالیز','جذب اتمی'], equipment: ['ترازوی تحلیلی','بورت و پیپت','اسپکتروفتومتر','ظروف حجمی'], safety: 'مواد و روش‌ها باید بر اساس SDS و دستورالعمل مصوب انتخاب شوند.' },
  { id: 'general-chemistry', title: 'شیمی عمومی و آماده‌سازی نمونه', stationKey: 'bench', keywords: ['شیمی عمومی','محلول سازی','محلول‌سازی','رقیق سازی','رقیق‌سازی','ph','اسید و باز','رسوب','نمونه سازی','نمونه‌سازی'], equipment: ['میز آزمایش','بشر و ارلن','پیپت','همزن مغناطیسی'], safety: 'سناریوهای مواد خورنده یا واکنش‌پذیر فقط به‌صورت شبیه‌سازی کنترل‌شده ارائه می‌شوند.' },
  { id: 'microbiology', title: 'میکروبیولوژی و زیست‌شناسی', stationKey: 'hood', keywords: ['میکروب','باکتری','کشت سلول','کشت میکروبی','pcr','زیست شناسی مولکولی','زیست‌شناسی مولکولی','قارچ','ویروس','میکروبیولوژی'], equipment: ['هود ایمنی زیستی','میکروسکوپ','انکوباتور','میکروپیپت'], safety: 'فعالیت‌های زیستی صرفاً در سطح شبیه‌سازی آموزشی و مطابق محدودیت ایمنی نقش کاربر هستند.' },
  { id: 'clinical-lab', title: 'آزمایشگاه علوم پزشکی و تشخیص طبی', stationKey: 'instruments', keywords: ['هماتولوژی','cbc','خون','بیوشیمی بالینی','تشخیص طبی','پاتولوژی','سرولوژی','آزمایش ادرار','آزمایشگاه پزشکی'], equipment: ['آنالایزر هماتولوژی','سانتریفیوژ','میکروسکوپ','آنالایزر بیوشیمی'], safety: 'از داده واقعی و قابل‌شناسایی بیمار استفاده نمی‌شود؛ خروجی‌ها تشخیصی یا جایگزین نظر پزشک نیستند.' },
  { id: 'materials-testing', title: 'آزمون مواد و کنترل کیفیت صنعتی', stationKey: 'instruments', keywords: ['کشش','سختی سنجی','سختی‌سنجی','خوردگی','پلیمر','متالورژی','کنترل کیفیت','xrd','xrf','مواد معدنی','بتن','سیمان'], equipment: ['دستگاه آزمون مکانیکی','سختی‌سنج','میکروسکوپ','ابزار آنالیز مواد'], safety: 'پارامترها و استاندارد آزمون باید پیش از شبیه‌سازی مشخص شوند.' },
  { id: 'formulation', title: 'فرمولاسیون و فناوری دارویی', stationKey: 'bench', keywords: ['فرمولاسیون','داروسازی','انحلال','پایداری دارو','قرص','کپسول','مواد موثره','مواد مؤثره'], equipment: ['ترازوی تحلیلی','همزن','هات‌پلیت','تجهیزات آزمون انحلال'], safety: 'فرمول‌ها صرفاً آموزشی هستند و تأییدیه تولید یا مصرف دارویی محسوب نمی‌شوند.' },
  { id: 'environmental', title: 'آزمایشگاه محیط زیست و آب', stationKey: 'instruments', keywords: ['آب و فاضلاب','فاضلاب','آب آشامیدنی','خاک','آلودگی هوا','فلزات سنگین','محیط زیست','cod','bod'], equipment: ['pH متر','هدایت‌سنج','اسپکتروفتومتر','تجهیزات آماده‌سازی نمونه'], safety: 'نتایج شبیه‌سازی‌شده جایگزین آزمون معتبر و نمونه‌برداری میدانی نیستند.' },
];

export function recommendLabEnvironment(input = '') {
  const normalized = String(input).toLocaleLowerCase('fa').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک');
  const matches = LAB_ENVIRONMENTS
    .map((lab) => ({ lab, score: lab.keywords.reduce((sum, keyword) => sum + (normalized.includes(keyword.toLocaleLowerCase('fa')) ? Math.max(1, keyword.length / 5) : 0), 0) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!matches.length) return null;
  const best = matches[0].lab;
  return { id: best.id, title: best.title, stationKey: best.stationKey, equipment: best.equipment, safety: best.safety };
}
