# اجرای هوش مرکزی به‌صورت محلی در Windows

## نیازمندی‌ها

- Windows 10 یا 11، PowerShell 5.1 یا PowerShell 7
- فضای آزاد کافی: مدل Qwen3.5 4B حدود ۳٫۳ تا ۴ گیگابایت دانلود دارد؛ فضای بیشتر برای cache و اجرا لازم است.
- برای اجرای برنامه و Ollama روی همان لپ‌تاپ، Node.js مطابق نیاز پروژه نصب باشد.

## نصب و دانلود

از ریشه پروژه در PowerShell اجرا کنید:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\local-ai\scripts\install.ps1
.\local-ai\scripts\download-model.ps1

این دستور فقط مدل موجود را بررسی می‌کند و چیزی دانلود نمی‌کند. برای دانلود صریح مدل، فقط اگر واقعاً لازم بود، از `-PullIfMissing` استفاده کنید.
```

اسکریپت نصب از نصب‌کننده رسمی Ollama استفاده می‌کند. اسکریپت دانلود مدل `qwen3.5:4b` را به پوشه `local-ai/models` می‌ریزد. وزن‌ها خارج از Git نگهداری می‌شوند.

## راه‌اندازی و آزمایش

```powershell
.\local-ai\scripts\start-engine.ps1
.\local-ai\scripts\test-connection.ps1
# تست CPU بدون حذف یا دانلود مجدد مدل
.\local-ai\scripts\test-connection.ps1 -Cpu
npm run dev
```

در برنامه، صفحهٔ `/admin/intelligence` را با حساب مدیر کل باز کنید، وظیفه‌ای ثبت کنید و «پردازش محلی» را بزنید. نتیجه، وضعیت و خطای هر درخواست در داشبورد می‌آید. پردازش فقط از سمت سرور و از طریق Ollama محلی انجام می‌شود.

برای توقف:

```powershell
.\local-ai\scripts\stop-engine.ps1
```

## اتصال محلی و آفلاین

پیش‌فرض برنامه `http://127.0.0.1:11434` است. این مقدار فقط در سرور خوانده می‌شود و می‌توان آن را با `OLLAMA_BASE_URL` تغییر داد. برنامهٔ Next.js و Ollama باید روی همان لپ‌تاپ اجرا شوند؛ یک وب‌سایت میزبانی‌شده نمی‌تواند به localhost لپ‌تاپ کاربر دسترسی مطمئن داشته باشد.

پس از دانلود کامل مدل، اجرای استنتاج محلی به اینترنت نیاز ندارد. خاموش بودن شبکه را می‌توانید پس از نصب و دانلود، خودتان آزمایش کنید. درخواست به مدل محلی از دستگاه خارج نمی‌شود.

## منبع و مجوز

- Engine: [Ollama](https://github.com/ollama/ollama), MIT.
- Model source: [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B), Apache-2.0.
- Ollama model package: [qwen3.5:4b](https://ollama.com/library/qwen3.5:4b).
- Official Windows installer: [ollama.com/download/windows](https://ollama.com/download/windows).

## عیب‌یابی

- اگر پورت 11434 اشغال است، برنامهٔ Ollama موجود را ببندید و سپس `start-engine.ps1` را اجرا کنید. این پروژه عمداً پردازش را به سرور محلی خودش محدود می‌کند.
- برای خطای مدل، `ollama list` را بررسی و دوباره `download-model.ps1` را اجرا کنید.
- خطاهای اتصال و timeout در وظیفه و داشبورد ثبت می‌شوند؛ کلید API در این مسیر وجود ندارد.

## عیب‌یابی خطای CUDA

در Windows اسکریپت سلامت یک پرسش واقعی فارسی می‌فرستد، سپس `ollama ps` را برای دیدن جای اجرای مدل نشان می‌دهد. اجرای `-Cpu` درخواست را با `num_gpu=0` می‌فرستد و همان مدل نصب‌شده را استفاده می‌کند. در صورت شکست، بخش مرتبط از `%LOCALAPPDATA%\Ollama\server.log` نمایش داده می‌شود. اسکریپت‌ها مدل را حذف یا دوباره دانلود نمی‌کنند.

کد خروج `0xc0000409` به‌تنهایی علت را مشخص نمی‌کند؛ برای تشخیص GPU باید لاگ سرور همان اجرای ناموفق و نسخه/درایور دستگاه بررسی شود. Ollama امکان انتخاب CPU library را هم با `OLLAMA_LLM_LIBRARY` دارد، اما ابتدا باید نتیجهٔ تست CPU و لاگ واقعی را دید.
