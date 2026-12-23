# راهنمای زیرساخت و مسیرهای پلتفرم مدرن شیمی

**نسخه:** 1.1  
**وضعیت:** زیرساخت پایگاه داده روی پروژه Supabase اعمال شده؛ رابط فرم‌ها در شاخهٔ پیش‌نمایش قرار دارد.

## 1) نقشهٔ زیرساخت

### هویت و سازمان
- `profiles`: حساب مرکزی کاربر؛ مستقل از عضویت سازمانی.
- `organizations`: سازمان‌ها و آزمایشگاه‌ها.
- `organization_members`: نقش و وضعیت عضویت.
- `organization_invitations`: دعوت‌نامهٔ ایمیلی.
- `organization_join_requests` و `organization_join_request_events`: درخواست عضویت، درخواست اطلاعات بیشتر، پذیرش/رد و تاریخچهٔ تغییرات.
- `organization_member_events`: تاریخچهٔ تغییر نقش، تعلیق، پایان و فعال‌سازی مجدد عضویت.

پایان عضویت، حساب مرکزی و سوابق پژوهشی کاربر را حذف نمی‌کند. عضویت پایان‌یافته یا تعلیق‌شده با دعوت مجدد و پذیرش کاربر قابل بازگشت است. حذف سخت عضویت از مسیر عادی مجاز نیست.

### ارتباطات سازمانی و کاربر
- `conversations` و `conversation_members`: گفت‌وگوی مستقیم یا سازمانی و اعضای آن.
- `messages`: پیام‌ها؛ فقط اعضای فعال گفت‌وگو مجاز به مشاهده و ارسال هستند.
- `organization_announcements`: اطلاعیه برای همه اعضا یا نقش‌های منتخب.
- `notifications`: اعلان شخصی؛ کاربر فقط می‌تواند اعلان خودش را خوانده‌شده علامت بزند.
- اعلان پیام و اطلاعیه به‌صورت خودکار از طریق trigger ثبت می‌شود.

### پژوهش و آزمایش
- `research_projects`, `project_members`
- `experiment_protocols`, `experiment_runs`, `experiment_observations`, `experiment_results`
- `safety_assessments`
- `research_articles`, `article_versions`, `article_collaborators`, `research_citations`
- `review_requests`, `review_comments`

منشأ دادهٔ نتیجه باید با نوع اجرای آزمایش (شبیه‌سازی، واقعی یا واردشده) یکسان باشد. اجرای آزمایش فیزیکی بدون ارزیابی ایمنی تأییدشده مسدود است. تأیید مقاله باید از مسیر داوری انجام شود و نویسنده نمی‌تواند مقالهٔ خودش را تأیید کند.

### تجهیزات، مواد و فایل‌ها
- `equipment_catalog`, `equipment_assets`
- `materials_catalog`
- `organization_equipment_inventory`, `organization_material_inventory`
- `equipment_reservations`, `project_assets`
- فضای ذخیره‌سازی خصوصی `research-assets`

الگوی مسیر فایل‌ها:
- فایل شخصی: `users/<user-uuid>/...`
- فایل پروژه: `projects/<project-uuid>/...`

فایل پروژه فقط برای همکاران دارای مجوز قابل مشاهده است؛ بارگذاری و تغییر فایل پروژه به سطح ویرایش پروژه نیاز دارد.

### خدمات آزمایشگاه فیزیکی
- `physical_lab_profiles`: پروفایل ارائه‌دهنده و وضعیت تأیید.
- `lab_service_catalog`, `lab_service_availability`
- `lab_service_requests`, `lab_service_quotes`, `lab_service_orders`
- `lab_result_deliveries`

آزمایشگاه نمی‌تواند خودش وضعیت تأییدشده بگیرد؛ تأیید فقط از مسیر مدیر کل سامانه انجام می‌شود.

### فروش کالا و پرداخت
- `product_catalog`, `carts`, `cart_items`
- `product_orders`, `order_items`, `product_order_events`
- `payment_transactions`

قیمت، عنوان و SKU هنگام ثبت سفارش در `order_items` snapshot می‌شود. کلاینت اجازهٔ ساخت مستقیم سفارش یا تغییر مبلغ سفارش را ندارد؛ سفارش از RPC امن checkout ساخته می‌شود. اطلاعات کارت بانکی یا رمز پرداخت در این جداول ذخیره نمی‌شود.

### یکپارچه‌سازی، گزارش و پشتیبانی
- `integration_connections`, `integration_webhooks`, `integration_events`
- `organization_api_clients`, `notification_delivery_attempts`
- `audit_events`, `support_tickets`, `system_feature_flags`

توکن خام پیام‌رسان‌ها و کلیدهای API در جداول عمومی ذخیره نمی‌شوند. فقط شناسهٔ مرجع امن یا hash نگهداری می‌شود. اتصال واقعی بله، ایتا، تلگرام، ایمیل و درگاه پرداخت به اعتبارنامه و Edge Function/سرور سمت امن نیاز دارد؛ این بخش هنوز فعال نشده است.

## 2) RPCهای اصلی

| مسیر | کاربرد |
|---|---|
| `accept_organization_invitation` | پذیرش دعوت‌نامه و بازگشت عضو تعلیق‌شده/پایان‌یافته |
| `end_organization_membership` | پایان عضویت با حفظ تاریخچه |
| `suspend_organization_membership` | تعلیق عضو توسط مدیر مجاز |
| `submit_organization_join_request` | ارسال درخواست عضویت |
| `review_organization_join_request` | پذیرش، رد یا درخواست اطلاعات بیشتر |
| `resubmit_organization_join_request` | تکمیل و ارسال مجدد درخواست |
| `add_conversation_member` | افزودن عضو به گفت‌وگو |
| `add_project_member` | افزودن همکار به پروژه |
| `review_safety_assessment` | تأیید یا رد ارزیابی ایمنی |
| `submit_article_for_review` | ارسال مقاله برای داوری |
| `review_article_request` | ثبت تصمیم داور |
| `publish_research_article` | انتشار مقالهٔ تأییدشده |
| `accept_lab_service_quote` | پذیرش پیش‌فاکتور خدمت آزمایشگاهی |
| `checkout_product_cart` | تبدیل سبد خرید به سفارش |
| `verify_physical_lab` | تأیید/رد آزمایشگاه توسط مدیر کل |

توابع اجرایی حساس در schema خصوصی قرار دارند و wrapperهای عمومی با `SECURITY INVOKER` فراخوانی می‌شوند.

## 3) Realtime

انتشار `supabase_realtime` برای 17 جدول اصلی همکاری و گردش‌کار فعال شده است؛ از جمله گفت‌وگو، اعضای گفت‌وگو، پیام‌ها، اعلان‌ها، اطلاعیه‌ها، درخواست عضویت، تاریخچهٔ عضویت، پروژه، اجرا و نتایج آزمایش، مقاله و داوری، درخواست/پیش‌فاکتور/سفارش خدمات و سفارش کالا. دسترسی همچنان با RLS محدود می‌شود.

## 4) کنترل امنیت و ممیزی

- RLS روی همهٔ 63 جدول عمومی فعال است.
- کلیدهای API، hash رمز webhook و ارجاع محرمانهٔ credential از دسترسی مستقیم کلاینت خارج شده‌اند.
- جدول‌های audit و تاریخچه append-only هستند.
- کلاینت نمی‌تواند مبلغ سفارش، وضعیت تأیید آزمایشگاه یا محتوای اعلان دیگران را تغییر دهد.
- Advisor فعلی: بدون هشدار مربوط به foreign key بدون index، سیاست‌های permissive تکراری یا RLS init-plan. هشدار امنیتی باقی‌مانده، غیرفعال بودن محافظت رمزهای افشاشده در تنظیمات Supabase Auth است.

## 5) وضعیت کد و پیش‌نمایش

- مسیر فرم‌های نمایشی: `/organizations/preview`
- فرم‌ها در حالت Preview هستند و داده‌ای را ذخیره نمی‌کنند.
- نوع‌های TypeScript دیتابیس: `types/database.types.ts`
- فایل‌های migration در `supabase/migrations/` با 39 نسخهٔ ثبت‌شده در تاریخچهٔ Supabase همگام شده‌اند.
- اسکریپت تست دیتابیس: `scripts/ci-db-tests.sh`
- تست pgTAP زیرساخت: `supabase/tests/platform_foundation.test.sql`

**محدودیت مهم:** این مرحله زیرساخت پایگاه داده، مجوزها، RPCها، Storage و مسیرهای Realtime را آماده کرده است. اتصال واقعی سرویس‌های بیرونی و تبدیل فرم‌های نمایشی به فرم‌های عملیاتی، مرحلهٔ بعدی توسعه است و نباید بدون تنظیم credentialهای امن انجام شود.
