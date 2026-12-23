import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import { enqueueIntelligenceTask, processLocalIntelligenceTask } from './actions';
import VoicePanel from './voice-panel';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);

const notices = {
  task_queued: 'وظیفه با موفقیت در صف ثبت شد.',
  task_completed: 'پردازش محلی با موفقیت انجام شد و نتیجه ذخیره شد.',
  invalid: 'اطلاعات وظیفه معتبر نیست. عنوان و نوع وظیفه را بررسی کنید.',
  enqueue: 'ثبت وظیفه در صف انجام نشد. دسترسی و وضعیت پایگاه داده را بررسی کنید.',
  claim: 'این وظیفه دیگر در صف آماده اجرا نیست یا دسترسی لازم وجود ندارد.',
  local_config: 'تنظیمات اتصال مدل محلی معتبر نیست.',
  ollama_model_missing: 'مدل محلی پیدا نشد. ابتدا دانلود مدل را کامل کنید.',
  ollama_unavailable: 'موتور Ollama در دسترس نیست یا زمان پاسخ‌گویی تمام شد. موتور محلی را اجرا و دوباره تلاش کنید.',
  ollama_empty_response: 'مدل محلی پاسخ متنی برنگرداند.',
  finish: 'پاسخ مدل دریافت شد، اما ثبت نتیجه در پایگاه داده کامل نشد.',
};

export default async function IntelligencePage({ searchParams }) {
  const params = await searchParams;
  const claims = await requireRole(['admin']);
  const supabase = await createClient();
  const [agents, tasks, approvals, research, runs, taskRuns] = await Promise.all([
    supabase.from('ai_agents').select('slug,display_name,category,description,enabled,autonomy_level').order('category'),
    supabase.from('ai_tasks').select('id,status,title,priority,created_at,result_payload').order('created_at', { ascending: false }).limit(8),
    supabase.from('ai_approvals').select('id,action_type,summary,status,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(8),
    supabase.from('ai_market_research').select('id', { count: 'exact', head: true }),
    supabase.from('ai_agent_runs').select('id', { count: 'exact', head: true }),
    supabase.from('ai_agent_runs').select('task_id,status,error_code,error_message').not('error_code', 'is', null).order('created_at', { ascending: false }).limit(8),
  ]);
  const errors = [agents.error,tasks.error,approvals.error,research.error,runs.error,taskRuns.error].filter(Boolean);
  const agentRows = agents.data ?? [];
  const taskRows = tasks.data ?? [];
  const pending = approvals.data ?? [];
  const taskErrors = taskRuns.data ?? [];
  const statusLabel = {queued:'در صف',planning:'در حال برنامه‌ریزی',running:'در حال اجرا',waiting_approval:'منتظر تأیید',succeeded:'موفق',failed:'ناموفق',cancelled:'لغوشده'};
  const noticeKey = params?.task_error
    ? String(params.task_error)
    : params?.task_queued === '1'
      ? 'task_queued'
      : params?.task_completed === '1'
        ? 'task_completed'
        : '';
  const noticeText = notices[noticeKey];
  const isSuccess = noticeKey === 'task_queued' || noticeKey === 'task_completed';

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
        <article className="intelligence-metric"><span>تأییدهای منتظر</span><strong>{number(pending.length)}</strong></article>
        <article className="intelligence-metric"><span>سوابق اجرای عامل‌ها</span><strong>{number(runs.count)}</strong></article>
        <article className="intelligence-metric"><span>یافته‌های تحقیقات بازار</span><strong>{number(research.count)}</strong></article>
      </section>
      <VoicePanel />
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">NEW TASK</span><h2>ثبت وظیفه برای صف اجرا</h2></div></div>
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
          {pending.length === 0 ? <p className="intelligence-empty">در حال حاضر موردی برای تأیید ثبت نشده است.</p> : pending.map((item) => <article className="intelligence-list-row" key={item.id}><div><strong>{item.summary}</strong><small>{item.action_type}</small></div><span className="intelligence-state is-pending">نیازمند بررسی</span></article>)}
        </div>
        <div className="intelligence-section"><div className="intelligence-section-heading"><div><span className="eyebrow">TASK MONITOR</span><h2>آخرین وظایف</h2></div></div>
          {taskRows.length === 0 ? <p className="intelligence-empty">هنوز وظیفه‌ای به هسته مرکزی ارسال نشده است.</p> : taskRows.map((item) => {
            const failure = taskErrors.find((run) => run.task_id === item.id);
            return <article className="intelligence-list-row" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <small>{new Date(item.created_at).toLocaleString('fa-IR')} · اولویت {item.priority}</small>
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
