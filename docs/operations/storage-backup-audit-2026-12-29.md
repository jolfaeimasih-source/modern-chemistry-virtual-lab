# ممیزی پشتیبان‌گیری مستقل از فایل‌ها و Supabase Storage

- تاریخ بررسی: 2026-12-29
- مخزن: `jolfaeimasih-source/modern-chemistry-virtual-lab`
- شاخه: `main`
- Commit مبنا: `358586f5b2b8c05776c94f2e208290dc3cc21a18`
- پروژه Supabase: `smmdojgkrrtyscuwhjle`
- روش: بررسی فقط‌خواندنی Storage metadata و وضعیت Cloudflare R2؛ هیچ فایل یا bucketی تغییر نکرد.

## خلاصه مدیریتی

در Supabase Storage فقط یک bucket خصوصی با نام `research-assets` مشاهده شد. در زمان بررسی هیچ object ثبت‌شده‌ای داخل Storage وجود نداشت؛ بنابراین در حال حاضر داده باینری موجودی برای کپی‌کردن گزارش نشد. بااین‌حال bucket versioning خاموش است و هیچ مقصد پشتیبان مستقل یا فرایند زمان‌بندی‌شده‌ای راه‌اندازی نشده است.

Cloudflare R2 نیز هنوز برای حساب فعال نشده است؛ API آن صریحاً درخواست فعال‌سازی R2 از طریق Dashboard داد. هیچ bucket یا سرویس ذخیره‌سازی پولی ایجاد نشد.

## وضعیت تأییدشده Supabase Storage

| مورد | وضعیت |
|---|---|
| تعداد bucket | 1 |
| bucket | `research-assets` |
| دسترسی bucket | خصوصی (`public=false`) |
| محدودیت اندازه فایل | 50 MiB |
| تعداد object | 0 |
| حجم objectهای ثبت‌شده | 0 بایت |
| versioning | غیرفعال |
| lifecycle policy | تعریف نشده |

این bucket انواع مجاز از جمله PNG، JPEG، WebP، مدل‌های glTF، PDF، CSV و JSON را می‌پذیرد. خصوصی‌بودن bucket مناسب است؛ دسترسی فایل‌ها باید از طریق Storage policies و URLهای امضاشده/احراز هویت‌شده کنترل شود.

## وضعیت مقصد مستقل

- در حساب Cloudflare، درخواست فهرست R2 با پاسخ `403 / R2 must be enabled` مواجه شد؛ سرویس R2 هنوز فعال نیست.
- هیچ R2 bucket برای نسخه پشتیبان وجود ندارد.
- در مخزن پروژه اسکریپت یا workflow زمان‌بندی‌شده‌ای برای انتقال Storage objects به مقصد خارج از Supabase مشاهده نشد.
- مستندات Supabase تصریح می‌کند که backup دیتابیس، فایل‌های واقعی Storage را شامل نمی‌شود و فقط metadata آن‌ها در دیتابیس قرار دارد.

## نتیجه

**در حال حاضر objectای در Storage وجود ندارد؛ اما سازوکار پشتیبان‌گیری مستقل فایل‌ها آماده نیست.** به همین دلیل ریسک فعلی از نظر از دست‌رفتن objectهای موجود پایین است، ولی با شروع بارگذاری فایل‌های پژوهشی، مدل‌های سه‌بعدی یا اسناد کاربران، نبود نسخه پشتیبان مستقل به یک ریسک واقعی تبدیل می‌شود.

## طرح اجرایی پیشنهادی

1. پیش از ورود داده واقعی، مقصد خصوصی خارج از Supabase تعیین شود.
2. در صورت انتخاب Cloudflare R2، فعال‌سازی R2 و هزینه/سهمیه آن ابتدا در Dashboard بررسی و توسط مالک تأیید شود.
3. از S3-compatible API یا ابزارهایی مانند `rclone` برای کپی فایل‌ها استفاده شود؛ انتقال باید هم object و هم metadata لازم را پوشش دهد.
4. نسخه پشتیبان در مقصد خصوصی، با دسترسی حداقلی و رمزگذاری مناسب نگهداری شود.
5. برای هر اجرا، تعداد فایل‌ها، حجم کل، زمان UTC و checksum ثبت شود.
6. آزمون بازیابی فایل در محیط جداگانه انجام شود؛ صرف تطبیق تعداد objectها کافی نیست و باید صحت محتوای فایل‌ها نیز بررسی شود.
7. فعال‌سازی object versioning در bucket اصلی فقط پس از بررسی قابلیت/هزینه و تأیید مالک انجام شود؛ versioning جایگزین backup مستقل نیست.

## تصمیم‌های نیازمند مالک

- انتخاب مقصد پشتیبان مستقل (Cloudflare R2 یا سرویس سازگار با S3 دیگر).
- تأیید فعال‌سازی R2 و هرگونه هزینه احتمالی.
- تعیین دوره نگهداری نسخه‌ها و تناوب کپی.
- تصمیم درباره فعال‌سازی versioning روی bucket اصلی.

## منابع رسمی

- Supabase Database Backups: https://supabase.com/docs/guides/platform/backups
- Supabase Storage S3 Compatibility: https://supabase.com/docs/guides/storage/s3/compatibility
- Supabase Download Objects: https://supabase.com/docs/guides/storage/management/download-objects

## تغییرات این مرحله

این فایل فقط گزارش ممیزی است. هیچ object، bucket، policy، versioning setting یا سرویس R2 ساخته، حذف یا تغییر داده نشد.
