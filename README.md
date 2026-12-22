# آزمایشگاه مجازی شیمی مدرن | Modern Chemistry Virtual Lab

سامانه آموزشی و آزمایشگاهی تعاملی شیمی مدرن سپادان.

## فناوری‌ها
- Next.js App Router
- React
- Supabase Auth و PostgreSQL
- نشست امن مبتنی بر Cookie با `@supabase/ssr`

## راه‌اندازی محلی
1. Node.js نسخه 20.9 یا بالاتر نصب کنید.
2. وابستگی‌ها را نصب کنید: `npm install`
3. فایل `.env.example` را به `.env.local` کپی کنید.
4. مقادیر `NEXT_PUBLIC_SUPABASE_URL` و `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` را از پروژه Supabase وارد کنید.
5. اجرا: `npm run dev`

## نقش‌ها و امنیت
- `student`: نقش پیش‌فرض ثبت‌نام عمومی.
- `teacher`: تخصیص فقط توسط مدیر سامانه.
- `admin`: تخصیص فقط توسط مدیر سامانه.

نقش‌ها در `auth.users.raw_app_meta_data` نگهداری می‌شوند؛ `user_metadata` قابل‌ویرایش توسط کاربر است و مبنای مجوزدهی قرار نمی‌گیرد. مسیرهای پنل در سمت سرور با JWT claims بررسی می‌شوند. جدول `public.profiles` نیز دارای RLS است و کاربر فقط پروفایل خودش را می‌خواند و نام خودش را ویرایش می‌کند.

برای ارتقای کاربر به مدرس یا مدیر، از محیط امن مدیریتی Supabase و با دسترسی مالک پروژه، مقدار `app_metadata.role` را روی `teacher` یا `admin` تنظیم کنید. هرگز کلید `service_role` یا کلید secret را در متغیرهای `NEXT_PUBLIC_` یا کد مرورگر قرار ندهید.

## متغیرهای محیطی
از `.env.example` الگو بگیرید. فایل `.env.local` هرگز نباید وارد Git شود.

## مسیرهای فعلی
- `/login` ورود و ثبت‌نام
- `/dashboard` هدایت بر اساس نقش
- `/admin` پنل مدیر
- `/teacher` پنل مدرس
- `/student` پنل دانش‌آموز

## وضعیت توسعه
مرحله اول: پایه برنامه، ورود/ثبت‌نام ایمیل و رمز عبور، نشست SSR، نقش‌ها و محافظت از مسیرها.
