# ممیزی محل نگهداری API Keyها و اطلاعات محرمانه

- تاریخ بررسی: 2026-12-29
- مخزن: `jolfaeimasih-source/modern-chemistry-virtual-lab`
- شاخه: `main`
- Commit مبنا: `3396d1f1c18cc0bb08d3993c11d2a63b36f354de`
- پروژه Supabase: `smmdojgkrrtyscuwhjle`
- روش: بررسی فقط‌خواندنی کد، فایل‌های پیکربندی، نام متغیرهای محیطی و metadata محیط‌های میزبانی؛ هیچ مقدار محرمانه‌ای decrypt یا نمایش داده نشد.

## خلاصه مدیریتی

در مخزن، فایل واقعی `.env` مشاهده نشد و الگوی ignore برای فایل‌های محیطی و داده‌های محلی حساس وجود دارد. متغیرهای محیطی Vercel که قابل مشاهده بودند همگی با نوع حساس/Secret ذخیره شده‌اند. با این حال دو مسئله مهم باقی است: کلید `SUPABASE_SERVICE_ROLE_KEY` برای Preview نیز تعریف شده و Worker جست‌وجوی بازار، کلید OpenAlex موردنیاز خود را در Cloudflare ندارد.

## یافته‌های تأییدشده

### 1. GitHub و فایل‌های مخزن

- در درخت فعلی مخزن، فایل `.env.example` وجود دارد اما فایل واقعی `.env` یا `.env.local` مشاهده نشد.
- `.gitignore` موارد `.env`, `.env.local`, `.env.*.local`, `.dev.vars`, پوشه‌های `.wrangler/` و `.open-next/`، فایل‌های log و پوشه backup را نادیده می‌گیرد.
- `.env.example` فقط URL نمونه Supabase، Publishable Key نمونه، تنظیمات Ollama محلی و URL عمومی Worker را دارد؛ هیچ مقدار Secret واقعی در آن نیست.
- دفترچه دسترسی پروژه صریحاً ثبت می‌کند که GitHub محل نگهداری رمزها و کلیدها نیست و مقدار محرمانه باید در Password Manager و Secret Store میزبان نگهداری شود.
- وضعیت GitHub Secret Scanning / Push Protection از اتصال فعلی قابل خواندن نبود؛ بنابراین فعال‌بودن آن تأیید نشده است. نبود فایل secret در درخت فعلی، به‌تنهایی تاریخچه کامل Git را از نظر افشای قبلی بررسی نمی‌کند.

### 2. متغیرهای Vercel

فهرست محیطی پروژه با `decrypt=false` خوانده شد؛ هیچ مقدار محرمانه‌ای درخواست یا نمایش داده نشد.

| نام متغیر | محیط | نوع/وضعیت مشاهده‌شده |
|---|---|---|
| `TEST_CREDENTIALS_ENCRYPTION_KEY` | Production و Preview | Sensitive / Secret |
| `SUPABASE_SERVICE_ROLE_KEY` | Production و Preview | Sensitive / Secret |
| `NEXT_PUBLIC_SUPABASE_URL` | Production | Sensitive |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production و Preview | Sensitive |

- تعداد متغیرهای قابل مشاهده 5 مورد بود؛ متغیر پنهان Production گزارش نشد.
- برای موارد فهرست‌شده، فیلد `securityIssues` خالی بود.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` کلید Publishable است و طبق طراحی می‌تواند در مرورگر استفاده شود؛ نباید با service_role key اشتباه گرفته شود.
- **ریسک مهم:** `SUPABASE_SERVICE_ROLE_KEY` در Preview هم موجود است. Previewها معمولاً از شاخه‌ها/تغییرات غیر Production ساخته می‌شوند؛ وجود کلید دارای دسترسی ممتاز پایگاه داده در Preview دامنه اثر یک خطای کد یا Preview ناامن را افزایش می‌دهد. پیشنهاد: برای Preview از پروژه Supabase جداگانه و کلید مجزا استفاده شود؛ یا در صورت نبود نیاز قطعی، این متغیر از Preview حذف شود. هیچ‌یک بدون تأیید مالک تغییر داده نشد.
- `TEST_CREDENTIALS_ENCRYPTION_KEY` در Production و Preview به‌عنوان Secret تعریف شده است. کد خزانه آن را فقط در Server Action و Server Component استفاده می‌کند و انتظار کلید 32 بایتی AES-256-GCM دارد.

### 3. خزانه رمزهای آزمایشی

- رمزهای آزمایشی در جدول `test_account_credentials_vault` به شکل AES-256-GCM رمزنگاری‌شده نگهداری می‌شوند؛ ciphertext، nonce، authentication tag و نسخه رمزنگاری جدا ذخیره می‌شوند.
- دسترسی جدولی برای `public`, `anon` و `authenticated` لغو شده و فقط `service_role` مجوز دارد.
- مسیر سروری خزانه علاوه بر نقش `admin`، ایمیل را به `jolfaeimasih@gmail.com` محدود می‌کند.
- ثبت رویدادهای ذخیره و نمایش رمز در جدول جداگانه انجام می‌شود و نمایش رمز بدون ثبت رویداد امنیتی متوقف می‌شود.
- این خزانه فقط ایمیل‌هایی با الگوی `.test@modernshimiespadan.ir` را می‌پذیرد؛ مطابق تصمیم مالک، برای رمز حساب‌های واقعی استفاده نمی‌شود.

### 4. Supabase Edge Functions

دو Edge Function فعال در فهرست پروژه دیده شدند:

- `telegram-webhook`: با `verify_jwt=false` منتشر شده، اما کد، درخواست را با `TELEGRAM_WEBHOOK_SECRET` در header و مقایسه constant-time کنترل می‌کند. کد همچنین `TELEGRAM_BOT_TOKEN` را برای ثبت webhook نیاز دارد.
- `miksin-store-catalog-sync`: با `verify_jwt=true` منتشر شده و علاوه بر آن نشست کاربر و نقش admin را بررسی می‌کند. کد به `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` یا `SUPABASE_SECRET_KEY` و `MIKSIN_API_KEY` نیاز دارد.

اتصال فعلی Supabase ابزار خواندن نام Secretهای Edge Function را فراهم نمی‌کند؛ بنابراین وجود و نام واقعی Secretهای تنظیم‌شده در Supabase Dashboard تأیید نشده است. فقط نام متغیرهایی که کد به آن‌ها ارجاع می‌دهد مشخص شد. هیچ مقدار یا رمز واقعی از این توابع خوانده نشد.

### 5. Cloudflare Workers

فهرست Secret bindings از API رسمی Cloudflare خوانده شد؛ خروجی فقط نام/نوع binding را درخواست می‌کرد و هیچ مقدار Secret دریافت نشد.

- Worker `modern-chemistry-virtual-lab`: هیچ Secret binding ندارد؛ تنها binding مشاهده‌شده `ASSETS` است.
- Worker `modern-chemistry-market-search`: هیچ Secret binding و هیچ متغیر binding مشاهده‌شده‌ای ندارد.
- کد Worker بازار به `env.OPENALEX_API_KEY` وابسته است و در صورت نبود آن برای درخواست‌های OpenAlex پاسخ `503 openalex_api_key_required` می‌دهد. چون در تنظیمات Worker نیز binding متناظری دیده نشد، مسیر OpenAlex در پیکربندی فعلی آماده استفاده نیست. جست‌وجوی ROR از این کلید استفاده نمی‌کند.
- هیچ کلید API یا رمز محرمانه‌ای در `wrangler.jsonc` یا `workers/market-search-worker/wrangler.toml` ثبت نشده است.

## اولویت‌های اقدام

| اولویت | اقدام | وضعیت |
|---|---|---|
| بالا | تصمیم درباره حذف service_role از Preview یا جداسازی کامل پروژه Supabase Preview | نیازمند تأیید مالک |
| بالا | تأیید نام Secretهای Edge Functions از Supabase Dashboard/Management API | ابزار فعلی دسترسی ندارد |
| بالا | تکمیل `OPENALEX_API_KEY` به‌عنوان Cloudflare Worker Secret، اگر جست‌وجوی OpenAlex لازم است | نیازمند کلید و تأیید مالک |
| متوسط | بررسی GitHub Secret Scanning و Push Protection در تنظیمات مخزن | نیازمند دسترسی تنظیمات امنیتی |
| متوسط | مرور تاریخچه Git برای کلیدهای افشاشده و بررسی هر مورد مشکوک | نیازمند اسکن تاریخچه |
| متوسط | تکمیل دفترچه دسترسی با نام متغیرها و شناسه رکورد Password Manager، بدون درج مقدار Secret | نیازمند تأیید/ثبت توسط مالک |

## محدودیت‌ها

- هیچ مقدار Secret رمزگشایی یا نمایش داده نشد.
- مقادیر Secretهای Supabase Edge Functions از اتصال فعلی قابل فهرست‌کردن نبود.
- اسکن کامل تاریخچه Git و وضعیت GitHub Secret Scanning انجام نشد.
- هیچ Secret، متغیر محیطی، binding، حساب یا تنظیمی تغییر نکرد.

## تغییرات این مرحله

این فایل فقط گزارش ممیزی است؛ در این مرحله هیچ کلید یا رمز جدیدی ساخته، تعویض، حذف یا منتقل نشد.
