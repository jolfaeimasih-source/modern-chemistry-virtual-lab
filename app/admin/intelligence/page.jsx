import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { enqueueIntelligenceTask, enqueueMarketDiscoveryTask, processLocalIntelligenceTask, reviewIntelligenceApproval, saveMarketSource, runMarketDiscoveryWorker } from './actions';
import VoicePanel from './voice-panel';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);

const notices = {
  task_queued: 'وظیفه با موفقیت در صف ثبت شد.',
  task_completed: 'پردازش محلی با موفقیت انجام شد و نتیجه ذخیره شد.',
  source_saved: 'منبع عمومی ذخیره شد. فقط منابع فعال در جست‌وجو استفاده می‌شوند.',
  worker_completed: 'یک مأموریت کشف بازار پردازش شد؛ یافته‌ها برای بررسی انسانی ثبت شدند.',
  worker_idle: 'در حال حاضر مأموریت آماده‌ای در صف وجود ندارد.',
  approval_approved: 'نقشه/درخواست تأیید شد. اگر وظیفه متصل در انتظار تأیید بود، به صف اجرا منتقل شد.',
  approval_rejected: 'نقشه/درخواست رد شد و اگر وظیفه متصل منتظر تأیید بود، لغو شد.',
  approval_invalid: 'درخواست تأیید معتبر نیست.',
  review: 'ثبت تصمیم انجام نشد؛ وضعیت درخواست را بررسی و دوباره تلاش کنید.',
  expired: 'مهلت این درخواست تأیید به پایان رسیده است.',
  invalid: 'اطلاعات وظیفه معتبر نیست. عنوان و نوع وظیفه را بررسی کنید.',
  enqueue: 'ثبت وظیفه در صف انجام نشد. دسترسی و وضعیت پایگاه داده را بررسی کنید.',
  claim: 'این وظیفه دیگر در صف آماده اجرا نیست یا دسترسی لازم وجود ندارد.',
  local_config: 'تنظیمات اتصال مدل محلی معتبر نیست.',
  ollama_model_missing: 'مدل محلی پیدا نشد. ابتدا دانلود مدل را کامل کنید.',
  ollama_unavailable: 'موتور Ollama در دسترس نیست یا زمان پاسخ‌گویی تمام شد. موتور محلی را اجرا و دوباره تلاش کنید.',
  ollama_empty_response: 'مدل محلی پاسخ متنی برنگرداند.',
  finish: 'پاسخ مدل دریافت شد، اما ثبت نتیجه در پایگاه داده کامل نشد.',
  report_sync: 'پاسخ مدل دریافت شد، اما خلاصه‌سازی گزارش روزانه به پرونده CRM متصل نشد.',
  url: 'نشانی منبع باید یک URL معتبر HTTPS باشد.',
  source_invalid: 'اطلاعات منبع معتبر نیست.',
  save: 'ذخیره منبع انجام نشد؛ دسترسی و ساختار دیتابیس را بررسی کنید.',
  worker_config: 'تنظیمات اتصال Supabase در محیط اجرای Worker کامل نیست.',
    worker_unauthorized: 'برای اجرای این عملیات باید با حساب مدیر وارد شوید.',
  worker_sources: 'هیچ منبع عمومی فعال و مجازی برای این کشور/بخش ثبت نشده است.',
  worker_failed: 'اجرای Worker ناموفق بود؛ وضعیت Edge Function و منبع ROR را بررسی کنید.',
  worker_unavailable: 'سرویس تحقیقات بازار در دسترس نیست.'
};

export default async function IntelligencePage({ searchParams }) {
  const params = await searchParams;
  const claims = await requireRole(['admin']);
  const supabase = await createClient();
  const [agents, tasks, approvals, research, runs, taskRuns, sources] = await Promise.all([
    supabase.from('ai_agents').select('slug,display_name,category,description,enabled,autonomy_level').order('category'),
    supabase.from('ai_tasks').select('id,status,title,priority,created_at,result_payload,task_type')import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { enqueueIntelligenceTask, enqueueMarketDiscoveryTask, processLocalIntelligenceTask, reviewIntelligenceApproval, saveMarketSource, runMarketDiscoveryWorker } from './actions';
import VoicePanel from './voice-panel';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);

const notices = {
  task_queued: 'وظیفه با موفقیت در صف ثبت شد.',
  task_completed: 'پردازش محلی با موفقیت انجام شد و نتیجه ذخیره شد.',
  source_saved: 'منبع عمومی ذخیره شد. فقط منابع فعال در جست‌وجو استفاده می‌شوند.',
  worker_completed: 'یک مأموریت کشف بازار پردازش شد؛ یافته‌ها برای بررسی انسانی ثبت شدند.',
  worker_idle: 'در حال حاضر مأموریت آماده‌ای در صف وجود ندارد.',
  approval_approved: 'نقشه/درخواست تأیید شد. اگر وظیفه متصل در انتظار تأیید بود، به صف اجرا منتقل شد.',
  approval_rejected: 'نقشه/درخواست رد شد و اگر وظیفه متصل منتظر تأیید بود، لغو شد.',
  approval_invalid: 'درخواست تأیید معتبر نیست.',
  review: 'ثبت تصمیم انجام نشد؛ وضعیت درخواست را بررسی و دوباره تلاش کنید.',
  expired: 'مهلت این درخواست تأیید به پایان رسیده است.',
  invalid: 'اطلاعات وظیفه معتبر نیست. عنوان و نوع وظیفه را بررسی کنید.',
  enqueue: 'ثبت وظیفه در صف انجام نشد. دسترسی و وضعیت پایگاه داده را بررسی کنید.',
  claim: 'این وظیفه دیگر در صف آماده اجرا نیست یا دسترسی لازم وجود ندارد.',
  local_config: 'تنظیمات اتصال مدل محلی معتبر نیست.',
  ollama_model_missing: 'مدل محلی پیدا نشد. ابتدا دانلود مدل را کامل کنید.',
  ollama_unavailable: 'موتور Ollama در دسترس نیست یا زمان پاسخ‌گویی تمام شد. موتور محلی را اجرا و دوباره تلاش کنید.',
  ollama_empty_response: 'مدل محلی پاسخ متنی برنگرداند.',
  finish: 'پاسخ مدل دریافت شد، اما ثبت نتیجه در پایگاه داده کامل نشد.',
  report_sync: 'پاسخ مدل دریافت شد، اما خلاصه‌سازی گزارش روزانه به پرونده CRM متصل نشد.',
  url: 'نشانی منبع باید یک URL معتبر HTTPS باشد.',
  source_invalid: 'اطلاعات منبع معتبر نیست.',
  save: 'ذخیره منبع انجام نشد؛ دسترسی و ساختار دیتابیس را بررسی کنید.',
  worker_config: 'تنظیمات اتصال Supabase در محیط اجرای Worker کامل نیست.',
    worker_unauthorized: 'برای اجرای این عملیات باید با حساب مدیر وارد شوید.',
  worker_sources: 'هیچ منبع عمومی فعال و مجازی برای این کشور/بخش ثبت نشده است.',
  worker_failed: 'اجرای Worker ناموفق بود؛ وضعیت Edge Function و منبع ROR را بررسی کنید.',
  worker_unavailable: 'سرویس تحقیقات بازار در دسترس نیست.'
};

export default async function IntelligencePage({ searchParams }) {
  const params = await searchParams;
  const claims = await requireRole(['admin']);
  const supabase = await createClient();
  const [agents, tasks, approvals, research, runs, taskRuns, sources] = await Promise.all([
    supabase.from('ai_agents').select('slug,display_name,category,description,enabled,autonomy_level').order('category'),
    supabase.from('ai_tasks').select('id,status,title,priority,created_at,result_payload,task_type').order('created_at', { ascending: false }).limit(8),
    supabase.from('ai_approvals').select('id,task_id,action_type,summary,details,status,created_at,expires_at,reviewed_at').order('created_at', { ascending: false }).limit(8),
    supabase.from('ai_market_research').select('id', { count: 'exact', head: true }),
    supabase.from('ai_agent_runs').select('id', { count: 'exact', head: true }),
    supabase.from('ai_agent_runs').select('task_id,status,error_code,error_message').not('error_code', 'is', null).order('created_at', { ascending: false }).limit(8),
    supabase.from('ai_market_sources').select('source_key,display_name,base_url,country_code,target_segments,trust_weight,enabled').order('display_name'),
  ]);
  const errors = [agents.error,tasks.error,approvals.error,research.error,runs.error,taskRuns.error,sources.error].filter(Boolean);
  const agentRows = agents.data ?? [];
  const taskRows = tasks.data ?? [];
  const approvalRows = approvals.data ?? [];
  const pendingCount = approvalRows.filter((item) => item.status === 'pending').length;
  const taskErrors = taskRuns.data ?? [];
  const sourceRows = sources.data ?? [];
  const statusLabel = {queued:'در صف',planning:'در حال برنامه‌ریزی',running:'در حال اجرا',waiting_approval:'منتظر تأیید',succeeded:'موفق',failed:'ناموفق',cancelled:'لغوشده'};
  const approvalStatusLabel = {pending:'در انتظار تأیید',approved:'تأییدشده',rejected:'ردشده',expired:'منقضی‌شده',cancelled:'لغوشده'};
  const noticeKey = params?.task_error
    ? String(params.task_error)
    : params?.task_queued === '1'
      ? 'task_queued'
      : params?.task_completed === '1'
        ? 'task_completed'
        : params?.approval_approved === '1'
          ? 'approval_approved'
          : params?.approval_rejected === '1'
            ? 'approval_rejected'
            : params?.approval_error
              ? (String(params.approval_error) === 'invalid' ? 'approval_invalid' : String(params.approval_error))
              : params?.source_saved === '1'
                ? 'source_saved'
                : params?.source_error
                  ? (String(params.source_error) === 'url' ? 'url' : String(params.source_error) === 'invalid' ? 'source_invalid' : 'save')
                  : params?.worker_completed === '1'
                    ? 'worker_completed'
                    : params?.worker_idle === '1'
                      ? 'worker_idle'
                      : params?.worker_error
                        ? (String(params.worker_error) === 'config' ? 'worker_config' : String(params.worker_error) === 'sources' ? 'worker_sources' : String(params.worker_error) === 'unavailable' ? 'worker_unavailable' : 'worker_failed')
                        : '';
  const noticeText = notices[noticeKey];
  const isSuccess = ['task_queued', 'task_completed', 'source_saved', 'worker_completed'].includes(noticeKey);

  return (
    <main className="workspace intelligence-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · CENTRAL INTELLIGENCE</span>
        <h1>مرکز کنترل هوش مرکزی</h1>
        <p>خوش آمدید، {claims.email}. وضعیت عامل‌ها، وظایف، تحقیقات و تأییدهای مدیریتی در این بخش نمایش داده می‌شود.</p>
      </header>
      <section className="intelligence-policy-grid">
        <article className="intelligence-policy-card"><span>سطح استقلال</span><strong>خودکارِ تحت نظارت</strong><p>تحقیق، تحلیل و برنامه‌ریزی خودکار؛ عملیات مهم فقط پس از تأیید مدیر مجاز.</p></article>
        <article className="intelligence-policy-card"><span>محدوده تحقیقات بازار</span><strong>ایران با پوشش جهانی</strong><p>اولویت جمع‌آوری و اعتبارسنجی داده‌ها با بازار ایران است.</p></article>
      </section>
      {noticeText && <div className={isSuccess ? 'intelligence-notice is-success' : 'intelligence-notice'} role="status">{noticeText}</div>}
      {errors.length > 0 && <div className="intelligence-notice">بخشی از اطلاعات هنوز قابل خواندن نیست. اعمال migration و دسترسی جداول را بررسی کنید.</div>}
      <section className="intelligence-metrics">
        <article className="intelligence-metric"><span>عامل‌های تعریف‌شده</span><strong>{number(agentRows.length)}</strong></article>
        <article className="intelligence-metric"><span>وظایف اخیر</span><strong>{number(taskRows.length)}</strong></article>
        <article className="intelligence-metric"><span>تأییدهای منتظر (در فهرست اخیر)</span><strong>{number(pendingCount)}</strong></article>
        <article className="intelligence-metric"><span>سوابق اجرای عامل‌ها</span><strong>{number(runs.count)}</strong></article>
        <article className="intelligence-metric"><span>یافته‌های تحقیقات بازار</span><strong>{number(research.count)}</strong></article>
      </section>
      <VoicePanel />
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">TRUSTED PUBLIC SOURCES</span><h2>مدیریت منابع مجاز تحقیقات بازار</h2></div></div>
        <p className="intelligence-muted">فقط دامنه‌هایی که مدیر بررسی و فعال می‌کند قابل جست‌وجو هستند. آدرس‌های غیر HTTPS پذیرفته نمی‌شوند. یافته‌ها ابتدا «تأییدنشده» می‌مانند و به‌صورت خودکار وارد CRM یا برای کسی ارسال نمی‌شوند.</p>
        <form action={saveMarketSource} className="intelligence-task-form">
          <label>شناسه منبع<input name="source_key" required pattern="[a-z][a-z0-9_]{1,63}" placeholder="iran_lab_directory" /></label>
          <label>نام نمایشی<input name="display_name" required maxLength={160} placeholder="فهرست رسمی آزمایشگاه‌ها" /></label>
          <label>دامنه HTTPS<input name="base_url" type="url" required placeholder="https://example.ir" /></label>
          <label>کشور<input name="country_code" required minLength={2} maxLength={2} defaultValue="IR" /></label>
          <label>وزن اعتماد (۰ تا ۱)<input name="trust_weight" type="number" min="0" max="1" step="0.05" defaultValue="0.7" /></label>
          <div className="intelligence-task-form-wide">
            <span className="intelligence-muted">بخش‌های مجاز منبع</span>
            <div className="intelligence-task-form">
              <label><input type="checkbox" name="target_segments" value="laboratories" defaultChecked /> آزمایشگاه‌ها</label>
              <label><input type="checkbox" name="target_segments" value="universities" /> دانشگاه‌ها و پژوهشگاه‌ها</label>
              <label><input type="checkbox" name="target_segments" value="industrial_qc" /> صنعت و کنترل کیفیت</label>
              <label><input type="checkbox" name="target_segments" value="schools" /> مدارس و مراکز آموزشی</label>
              <label><input type="checkbox" name="target_segments" value="medical_labs" /> آزمایشگاه‌های تشخیص طبی</label>
              <label><input type="checkbox" name="target_segments" value="all" /> همه بخش‌ها</label>
            </div>
            <label><input type="checkbox" name="enabled" /> فعال‌سازی پس از بررسی منبع</label>
          </div>
          <div className="intelligence-task-form-wide"><button type="submit" className="button-primary">ذخیره منبع عمومی</button></div>
        </form>
        <div className="intelligence-task-list">
          {sourceRows.length === 0 ? <p className="intelligence-muted">هنوز منبعی ثبت نشده است؛ تا ثبت و فعال‌سازی منبع، موتور جست‌وجو اجرا نمی‌شود.</p> : sourceRows.map((source) => (
            <article className="intelligence-task-row" key={source.source_key}>
              <div><strong>{source.display_name}</strong><p className="intelligence-muted">{source.base_url} · {source.country_code} · {source.target_segments.join('، ')}</p></div>
              <span className={source.enabled ? 'status-pill is-success' : 'status-pill'}>{source.enabled ? 'فعال' : 'غیرفعال'}</span>
            </article>
          ))}
        </div>
        <form action={runMarketDiscoveryWorker}>
          <button type="submit" className="button-primary">اجرای یک مأموریت آماده در صف</button>
        </form>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">MARKET LEAD DISCOVERY</span><h2>تعریف مأموریت کشف مشتریان بالقوه</h2></div></div>
        <p className="intelligence-muted">این فرم یک مأموریت ساخت‌یافته برای عامل تحقیقات بازار در صف هوش مرکزی ثبت می‌کند. پس از ثبت منابع مجاز و تنظیم کلیدهای اتصال worker، مأموریت با جست‌وجوی عمومی پردازش می‌شود؛ نتایج همچنان نیازمند بررسی انسانی هستند.</p>
        <form action={enqueueMarketDiscoveryTask} className="intelligence-task-form">
          <label>کشور (کد دوحرفی)<input name="country_code" required minLength={2} maxLength={2} defaultValue="IR" /></label>
          <label>استان / منطقه<input name="region" maxLength={120} placeholder="مثلاً تهران، اصفهان، خراسان رضوی" /></label>
          <label>بخش هدف بازار<select name="target_segment" defaultValue="laboratories"><option value="laboratories">آزمایشگاه‌ها</option><option value="universities">دانشگاه‌ها و مراکز پژوهشی</option><option value="industrial_qc">کارخانه‌ها و کنترل کیفیت</option><option value="schools">مدارس و مراکز آموزشی</option><option value="medical_labs">آزمایشگاه‌های تشخیص طبی</option><option value="all">همه بخش‌ها</option></select></label>
          <label>گروه محصولات / نیاز<input name="product_categories" maxLength={500} placeholder="مواد شیمیایی، تجهیزات، شیشه‌آلات..." /></label>
          <label>کلیدواژه‌های جست‌وجو<input name="keywords" maxLength={500} placeholder="آزمایشگاه آب، کنترل کیفیت، تحقیق و توسعه..." /></label>
          <label>تعداد حداکثر نتایج<input name="max_results" type="number" min={5} max={100} defaultValue={25} /></label>
          <div className="intelligence-task-form-wide"><button type="submit" className="button-primary">ثبت مأموریت در صف هوش مرکزی</button></div>
        </form>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">NEW TASK</span><h2>ثبت وظیفه عمومی برای صف اجرا</h2></div></div>
        <form action={enqueueIntelligenceTask} className="intelligence-task-form">
          <label>نوع وظیفه<input name="task_type" required minLength={2} maxLength={80} placeholder="market_analysis" /></label>
          <label>عنوان<input name="title" required minLength={2} maxLength={200} /></label>
          <label>شرح<textarea name="description" rows={3} /></label>
          <label>عامل پیشنهادی<select name="assigned_agent"><option value="">انتخاب هنگام برنامه‌ریزی</option>{agentRows.filter((agent) => agent.enabled).map((agent) => <option key={agent.slug} value={agent.slug}>{agent.display_name}</option>)}</select></label>
          <label>اولویت<select name="priority" defaultValue="3"><option value="1">۱ · بالا</option><option value="2">۲</option><option value="3">۳ · معمولی</option><option value="4">۴</option><option value="5">۵ · پایین</option></select></label>
          <button type="submit" className="button-primary">افزودن به صف</button>
        </form>
        <p className="intelligence-muted">پس از ثبت وظیفه، گزینه «پردازش محلی با Qwen» آن را با مدل Qwen از طریق Ollama روی همین دستگاه اجرا می‌کند. برای این کار باید Ollama و برنامهٔ مدرن شیمی روی یک لپ‌تاپ در حال اجرا باشند.</p>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">SPECIALIST AGENTS</span><h2>عامل‌های تخصصی</h2></div><span className="intelligence-muted">عامل‌های تعریف‌شده برای توسعه تدریجی</span></div>
        <div className="intelligence-agent-grid">
          {agentRows.map((agent) => <article className="intelligence-agent-card" key={agent.slug}>
            <div className="intelligence-agent-top"><span className="intelligence-agent-category">{agent.category}</span><span className={agent.enabled ? 'intelligence-state is-enabled' : 'intelligence-state'}>{agent.enabled ? 'فعال در فهرست' : 'غیرفعال'}</span></div>
            <h3>{agent.display_name}</h3><p>{agent.description}</p>
            <small>سطح اختیار: {agent.autonomy_level === 'supervised' ? 'تحت نظارت' : agent.autonomy_level === 'high' ? 'بالا' : 'پیشنهادی'}</small>
          </article>)}
        </div>
      </section>
      <section className="intelligence-two-columns">
        <div className="intelligence-section"><div className="intelligence-section-heading"><div><span className="eyebrow">APPROVAL QUEUE</span><h2>در انتظار تأیید مدیر</h2></div></div>
          {approvalRows.length === 0 ? <p className="intelligence-empty">در حال حاضر موردی برای تأیید ثبت نشده است.</p> : approvalRows.map((item) => <article className="intelligence-list-row" key={item.id}>
            <div>
              <strong>{item.summary}</strong>
              <small>{item.action_type} · ثبت: {new Date(item.created_at).toLocaleString('fa-IR')}</small>
              {item.task_id && <small>وظیفه متصل: {item.task_id}</small>}
              {item.status === 'pending' ? <div className="admin-actions" style={{ marginTop: 10 }}>
                <form action={reviewIntelligenceApproval}>
                  <input type="hidden" name="approval_id" value={item.id} />
                  <input type="hidden" name="decision" value="approved" />
                  <input name="review_note" placeholder="یادداشت تأیید (اختیاری)" maxLength={2000} />
                  <button type="submit" className="button-primary">تأیید نقشه و انتقال به صف اجرا</button>
                </form>
                <form action={reviewIntelligenceApproval}>
                  <input type="hidden" name="approval_id" value={item.id} />
                  <input type="hidden" name="decision" value="rejected" />
                  <input name="review_note" placeholder="دلیل رد (اختیاری)" maxLength={2000} />
                  <button type="submit" className="secondary-button">رد نقشه</button>
                </form>
              </div> : item.reviewed_at ? <small>بررسی شده: {new Date(item.reviewed_at).toLocaleString('fa-IR')}</small> : null}
            </div>
            <span className={item.status === 'pending' ? 'intelligence-state is-pending' : item.status === 'approved' ? 'intelligence-state is-enabled' : 'intelligence-state'}>{approvalStatusLabel[item.status] ?? item.status}</span>
          </article>)}
        </div>
        <div className="intelligence-section"><div className="intelligence-section-heading"><div><span className="eyebrow">TASK MONITOR</span><h2>آخرین وظایف</h2></div></div>
          {taskRows.length === 0 ? <p className="intelligence-empty">هنوز وظیفه‌ای به هسته مرکزی ارسال نشده است.</p> : taskRows.map((item) => {
            const failure = taskErrors.find((run) => run.task_id === item.id);
            return <article className="intelligence-list-row" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <small>{new Date(item.created_at).toLocaleString('fa-IR')} · اولویت {item.priority}</small>
                {item.task_type === 'crm_sales_daily_report_parse' ? <small>گزارش روزانه فروش · خلاصه‌سازی و استخراج پیش‌نویس با نیاز به تأیید کارشناس</small> : null}
                {item.status === 'succeeded' && item.result_payload?.text && <p className="intelligence-task-result">{item.result_payload.text}</p>}
                {failure && <p className="intelligence-notice">خطا: {failure.error_message || failure.error_code}</p>}
                {item.status === 'queued' && <form action={processLocalIntelligenceTask}><input type="hidden" name="task_id" value={item.id} /><button type="submit" className="button-primary">پردازش محلی با Qwen</button></form>}
              </div>
              <span className="intelligence-state">{statusLabel[item.status] ?? item.status}</span>
            </article>;
          })}
        </div>
      </section>
      <footer className="intelligence-footer"><strong>حاکمیت و امنیت</strong><p>پردازش مدل زبانی در این مسیر فقط به Ollama محلی متصل است. خرید، پرداخت، تغییر قیمت، ارسال سفارش یا عملیات فیزیکی آزمایشگاهی بدون گردش تأیید مستقل اجرا نمی‌شود.</p></footer>
    </main>
  );
}
