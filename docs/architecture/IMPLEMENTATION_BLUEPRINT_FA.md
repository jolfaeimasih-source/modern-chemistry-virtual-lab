# دستورالعمل اجرایی زیرساخت پلتفرم مدرن شیمی
نسخه: 1.0  
مبنای معماری: سند معماری مرجع مدرن شیمی، نسخه 1.0  
وضعیت: نقشه اجرایی؛ هر فاز باید با migration نسخه‌بندی‌شده، RLS، تست و بازبینی همراه باشد.

## 1) اصول غیرقابل مذاکره
1. حساب کاربر مستقل از سازمان است؛ یک کاربر می‌تواند عضو چند سازمان باشد.
2. پایان عضویت، حساب کاربر و پژوهش‌ها/مقالات شخصی او را حذف نمی‌کند. عضویت باید پایان‌یافته و قابل ردیابی شود، نه hard-delete.
3. هر داده دارای مالکیت روشن است: user-owned، organization-owned، project-owned یا system-owned.
4. تمام جدول‌های public دارای RLS هستند. مجوز SQL (GRANT) و سیاست RLS دو لایه مستقل‌اند؛ دسترسی API فقط به نقش‌های لازم داده می‌شود.
5. هر مسیر بین کاربران و سازمان‌ها باید actor، target، scope، permission، وضعیت و ردپای audit داشته باشد.
6. عملیات حساس با RPC/Edge Function سمت سرور انجام می‌شود؛ کلید service_role، API token و credential هیچ‌گاه در مرورگر قرار نمی‌گیرد.
7. نتایج شبیه‌سازی از داده واقعی آزمایشگاهی با برچسب و provenance جدا می‌شوند.
8. پیشنهاد تجاری دستیار بر ایمنی، کیفیت و منفعت علمی کاربر مقدم نیست.
9. migrationها افزایشی و idempotent تا حد ممکن هستند؛ داده موجود حذف یا بازنویسی مخرب نمی‌شود.
10. هر فاز: schema → indexes → RLS/grants → RPC/events → tests → advisors → preview forms.

## 2) موجودی پایه موجود در Supabase
جداول موجود و دارای RLS: profiles، organizations، organization_members، organization_invitations، organization_review_events، ai_agents، ai_tasks، ai_agent_runs، ai_approvals، ai_memory، ai_market_research، ai_audit_logs، ai_settings.
این‌ها باید توسعه داده شوند، نه دوباره ساخته شوند.
نکته ممیزی: membership_status فعلی invited/active/suspended است؛ پایان عضویت، زمان پایان و actor/reason در schema فعلی پوشش کامل ندارند.
نکته امنیتی: leaked-password protection غیرفعال است و باید در Auth settings فعال شود.
نکته کارایی: advisor در زمان ممیزی 17 FK بدون index و 3 مورد multiple permissive policies گزارش کرد؛ indexها و policyها باید با بررسی query workload بهینه شوند.

## 3) دامنه‌ها و جداول هدف

### A. هویت و همکاری سازمانی
- profiles (موجود): پروفایل مرکزی کاربر.
- organizations (موجود): مدرسه، دانشگاه، مرکز آموزشی، آزمایشگاه فیزیکی، شرکت، صنعت و پژوهشگاه.
- organization_members (موجود، توسعه): role، status، joined_at، ended_at، ended_by، end_reason، invited_by، updated_at؛ تاریخچه عضویت حفظ شود.
- organization_invitations (موجود): دعوت ایمیلی با expiry، پذیرش/لغو/انقضا.
- organization_review_events (موجود): بررسی و تصمیم مدیر سامانه.
- organization_member_events (جدید): audit append-only برای دعوت، پذیرش، تغییر نقش، تعلیق، پایان و بازگشت.
- organization_join_requests (جدید): درخواست عضویت کاربر به سازمان و تصمیم مدیر سازمان.
- organization_messages (جدید): پیام‌های سازمانی/عضویت با visibility و مخاطب مشخص؛ پیوست‌ها در Storage.
- organization_announcements (جدید): اعلان‌های هدفمند برای اعضا/نقش‌ها.
- organization_projects (در صورت نیاز) از مسیر projects با organization_id ساخته می‌شود؛ جدول پروژه تکراری نسازید.

نقش‌ها در سطح سازمان: owner، org_admin، lab_manager، researcher، teacher، student، staff، billing_manager، viewer. نقش global_admin فقط سطح سامانه است و نباید به‌عنوان نقش عادی سازمانی استفاده شود.

### B. پژوهش و آزمایش مجازی
- research_projects: مالک user یا organization، اعضای پروژه، وضعیت، visibility.
- project_members: نقش‌های project-level و چرخه عضویت.
- experiment_protocols: روش/نسخه پروتکل.
- experiment_runs: هر اجرای آزمایش با وضعیت، ورودی‌ها، محیط و اجراکننده.
- experiment_observations: مشاهدات/اندازه‌گیری‌ها و واحدها.
- experiment_results: خروجی، تفسیر و provenance (simulated/physical/imported).
- experiment_assets: ارجاع به مدل سه‌بعدی، تصویر، نمودار و فایل.
- safety_assessments: خطر، کنترل، PPE، دفع پسماند و تأیید لازم.

### C. تجهیزات، مواد و دارایی‌های علمی
- equipment_catalog: مشخصات فنی و کلاس تجهیز.
- equipment_assets: مدل سه‌بعدی/آیکون، فایل و نسخه.
- materials_catalog: مواد، شناسه‌ها، مشخصات، SDS و هشدار.
- organization_inventory: موجودی اختصاصی سازمان و مکان نگهداری.
- equipment_reservations: رزرو تجهیز و بازه زمانی.
- asset_files: metadata و مسیر Storage؛ فایل خصوصی و دسترسی کنترل‌شده.

### D. مقاله و داوری
- research_articles: مقاله و مالکیت.
- article_versions: نسخه‌های immutable با محتوا و شماره نسخه.
- article_collaborators: نویسنده/همکار و سطح دسترسی.
- review_requests: ارسال برای استاد، مدیر آزمایشگاه یا داور.
- review_comments: نظر داور و وضعیت رفع.
- citations/references: منابع و شناسه/URL/DOI؛ provenance حفظ شود.

### E. آزمایشگاه فیزیکی و خدمات
- physical_lab_profiles: اطلاعات ارائه‌دهنده و تأیید.
- lab_service_catalog: خدمات، تعرفه، زمان پاسخ، شرایط نمونه و ظرفیت.
- lab_availability: ظرفیت/زمان‌های قابل رزرو.
- lab_service_requests: درخواست خدمت از سوی کاربر/سازمان.
- lab_service_quotes: پیش‌فاکتور و تأیید.
- lab_service_orders: سفارش خدمت، وضعیت و تحویل نتیجه.
- lab_result_deliveries: گزارش و فایل‌های نتیجه با کنترل دسترسی.

### F. فروش کالا و مالی
- product_catalog، product_variants، product_documents.
- carts، cart_items.
- product_orders، order_items، order_events.
- invoices، payments، refunds (فقط پس از تعیین درگاه/قواعد مالی).
- مسیر کالا و مسیر خدمات آزمایشگاهی جدا هستند؛ سفارش کالا جایگزین سفارش خدمت نیست.

### G. ارتباطات، اعلان و اتصال بیرونی
- conversations، conversation_members، messages، message_attachments.
- notifications، notification_preferences، delivery_attempts.
- integration_connections، integration_webhooks، integration_events.
- provider_credentials در secret store سمت سرور؛ هرگز در public schema یا client ذخیره نشود.
- کانال‌های بله، ایتا و تلگرام از طریق adapter/Edge Function؛ هر adapter باید idempotency، امضای webhook، rate limit و audit داشته باشد.
- realtime فقط برای کانال‌های مجاز؛ RLS و authorization در server-side event path نیز بررسی شود.

### H. هوش مصنوعی
از ai_agents، ai_tasks، ai_agent_runs، ai_approvals، ai_memory، ai_audit_logs، ai_settings و ai_market_research موجود استفاده شود.
در صورت نیاز افزوده شود: ai_conversations، ai_messages، ai_context_links، ai_safety_checks، ai_tool_invocations.
هر اجرای مدل باید model/provider، نسخه prompt، ورودی/خروجی، هزینه/توکن و وضعیت تأیید ثبت کند. داده حساس فقط با حداقل‌سازی و scope مناسب وارد context شود.

### I. عملیات و حاکمیت
- audit_events: رویداد append-only برای عملیات حساس.
- moderation_cases: گزارش تخلف/محتوا و رسیدگی.
- support_tickets: درخواست پشتیبانی.
- system_feature_flags: فعال‌سازی مرحله‌ای.
- background_jobs: فقط اگر queue موجود کافی نباشد؛ از ساخت صف موازی خودداری شود.

## 4) مسیرهای ارتباطی الزامی

### مسیر عضویت
کاربر ثبت‌نام می‌کند → پروفایل مرکزی ایجاد می‌شود → سازمان ایجاد/درخواست می‌شود → مدیر سامانه سازمان را بررسی می‌کند → مدیر سازمان دعوت ایمیلی می‌فرستد یا درخواست عضویت را بررسی می‌کند → کاربر دعوت را می‌پذیرد → membership فعال می‌شود → نقش و مجوز scope-based اعمال می‌شود.
پایان: عضو یا مدیر عضویت را پایان می‌دهد → status=ended و ended_at/by/reason ثبت می‌شود → دسترسی جاری قطع می‌شود → داده‌ها و رویدادهای تاریخی باقی می‌مانند → کاربر در آینده با عضویت جدید می‌تواند برگردد.

### مسیر پروژه و پژوهش
کاربر مستقل یا عضو سازمان پروژه می‌سازد → مالکیت و visibility تعیین می‌شود → همکاران دعوت می‌شوند → پروتکل و ارزیابی ایمنی ثبت می‌شود → اجرای شبیه‌سازی یا آزمایش واقعی انجام می‌شود → داده‌ها و نتایج با provenance ذخیره می‌شوند → مقاله نسخه‌دار تولید می‌شود → برای استاد/مدیر/داور ارسال می‌شود → بازخورد و اصلاح → انتشار/اشتراک با مجوز.

### مسیر خدمت آزمایشگاه فیزیکی
کاربر/سازمان خدمت را جست‌وجو می‌کند → درخواست و اطلاعات نمونه ارسال می‌شود → آزمایشگاه ظرفیت را بررسی می‌کند → quote ارائه می‌دهد → سفارش تأیید/پرداخت می‌شود → نمونه دریافت/آزمایش انجام می‌شود → گزارش و فایل تحویل می‌شود → بازخورد و audit.

### مسیر کالا
کاربر کالا را انتخاب می‌کند → سبد خرید → سفارش و اقلام → پرداخت/تأیید → پردازش/ارسال → تحویل/مرجوعی؛ سفارش‌ها و پرداخت‌ها به کاربر و در صورت خرید سازمانی به organization_id متصل می‌شوند.

### مسیر پیام و اعلان
actor مجاز پیام/اعلان ایجاد می‌کند → audience از عضویت/نقش/اشتراک استخراج می‌شود → پیام ذخیره می‌شود → کانال داخلی یا adapter بیرونی تحویل می‌دهد → delivery status ثبت می‌شود → کاربر می‌تواند ترجیح اعلان را تنظیم کند.

## 5) مدل مجوز
- Global admin: فقط وظایف حاکمیتی سامانه، با audit و اصل حداقل دسترسی.
- Owner/org_admin: مدیریت سازمان و عضویت‌ها؛ مالکیت داده پژوهش به‌صورت خودکار منتقل نمی‌شود.
- Lab manager: عملیات آزمایشگاه، خدمات، تجهیزات و پروژه‌های مجاز.
- Teacher: مدیریت کلاس/دانش‌آموز و بازبینی پروژه‌های تخصیص‌یافته.
- Student: دسترسی به پروژه/آزمایش‌های خودش و منابعی که به او مجاز شده.
- Researcher: پروژه‌ها و آزمایش‌های مجاز.
- Billing manager: فقط سفارش/صورتحساب/پرداخت سازمان.
- Viewer: فقط خواندن منابع صریحاً به‌اشتراک‌گذاشته‌شده.
- Independent user: مالک داده شخصی خودش؛ بدون دسترسی ضمنی به سازمان‌ها.
- هیچ‌گاه صرف authenticated بودن به معنی دسترسی به داده نیست. همه queryها tenant-scoped و owner-scoped هستند.

## 6) فازبندی پیاده‌سازی
1. تکمیل هویت/عضویت: ended membership، join requests، member events، تست دعوت/پذیرش/خروج/بازگشت و حفظ داده.
2. همکاری و ارتباطات سازمانی: پیام، اعلان، گفتگو و دسترسی realtime.
3. هسته پژوهش: projects، project_members، protocols، runs، observations، results و safety.
4. تجهیزات و مواد: catalog، assets، inventory، reservations و Storage.
5. مقاله و داوری: articles، versions، reviews و citations.
6. آزمایشگاه فیزیکی: provider، service catalog، capacity، request، quote، order و delivery.
7. تجارت کالا: catalog، cart، product orders و payment integration.
8. AI orchestration: اتصال به مدل محلی/سرویس‌ها، context، safety gate و approval.
9. کانال‌های بیرونی و داشبوردهای مدیریتی.
10. فرم‌های preview و اتصال UI به مسیرهای واقعی.

## 7) استاندارد migration و امنیت
- هر فاز migration مستقل با نام snake_case و timestamp توسط ابزار رسمی CLI ایجاد شود؛ هیچ migration قدیمی بازنویسی نشود.
- ابتدا در branch توسعه و محیط تست اجرا شود؛ سپس پس از تست و بازبینی به production منتقل شود.
- همه جدول‌های public: RLS فعال، policyهای SELECT/INSERT/UPDATE/DELETE تفکیک‌شده، GRANT حداقلی.
- هر UPDATE policy باید USING و WITH CHECK داشته باشد.
- توابع privileged فقط در صورت ضرورت، با search_path ثابت، EXECUTE محدود، بررسی auth.uid و audit.
- Storage bucketها private؛ دانلود با signed URL کوتاه‌عمر و policy روی storage.objects.
- هر foreign key پرتکرار index داشته باشد؛ index فقط با توجه به workload ساخته شود.
- تست‌ها: مالکیت، tenant isolation، cross-org denial، role matrix، خروج عضویت، برگشت، دعوت منقضی، replay webhook، duplicate request، و تفکیک simulated/physical.
- پس از هر فاز: تست SQL/pgTAP، build برنامه، Supabase security/performance advisors، ثبت نتیجه.

## 8) فرم‌های پیش‌نمایش
فرم‌ها پس از تثبیت قرارداد داده و API هر فاز ساخته می‌شوند. فرم‌ها در ابتدا Preview-only هستند و عملیات واقعی را بدون تأیید/اتصال API اجرا نمی‌کنند.
مجموعه فرم‌های پایه:
1. ایجاد سازمان و اطلاعات تکمیلی.
2. دعوت عضو و تعیین نقش.
3. درخواست عضویت و بررسی درخواست.
4. مدیریت اعضا، تغییر نقش، تعلیق و پایان عضویت.
5. پیام سازمانی و اعلان.
6. ایجاد پروژه پژوهشی و افزودن همکار.
7. تعریف آزمایش، مواد/تجهیزات و ارزیابی ایمنی.
8. اجرای آزمایش و ثبت نتایج با انتخاب شبیه‌سازی/واقعی.
9. ساخت/ویرایش مقاله و ارسال برای داوری.
10. ثبت آزمایشگاه فیزیکی و خدمات/ظرفیت.
11. درخواست خدمت آزمایشگاهی و تأیید پیش‌فاکتور.
12. فهرست کالا، سبد خرید و سفارش.
13. تنظیم دستیار و تأیید عملیات حساس.
14. اتصال کانال پیام‌رسان و وضعیت webhook.

## 9) معیار پایان هر فاز
فاز فقط وقتی Done است که migration در repo ثبت شده، روی محیط هدف اعمال شده، schema با برنامه همگام، RLS و GRANT تست شده، تست‌های مثبت و منفی پاس شده، advisors بررسی شده، و فرم Preview مربوطه قابل مشاهده باشد.
