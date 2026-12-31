import Link from 'next/link';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';
import { createKnowledgeMemory, reviewKnowledgeMemory, attachKnowledgeSource, recordKnowledgeConflict, resolveKnowledgeConflict, enqueueKnowledgeCurationTask, importKnowledgeCurationResult } from './actions';
import LocalQwenTaskProcessor from '../local-qwen-task-processor';

const statusLabels = {
  received: 'دریافت‌شده',
  under_review: 'در حال بررسی',
  approved: 'تأییدشده',
  conflicting: 'دارای تعارض',
  rejected: 'ردشده',
};
const scopeLabels = { global: 'عمومی', organization: 'سازمانی', user: 'شخصی' };

export default async function CentralKnowledgePage({ searchParams }) {
  await requireRole(['admin']);
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data: memories, error }, { data: organizations }, { data: conflicts, error: conflictError }, { data: curationTasks, error: curationError }] = await Promise.all([
    supabase.from('ai_memory')
      .select('id,memory_scope,organization_id,user_id,memory_type,title,content,language_code,tags,source_type,source_reference,confidence,knowledge_status,review_note,created_at,updated_at,ai_memory_sources(id,source_type,source_reference,source_title,reliability,created_at),ai_memory_versions(version_number,change_kind,created_at)')
      .order('updated_at', { ascending: false }).limit(50),
    supabase.from('organizations').select('id,display_name').order('display_name').limit(100),
    supabase.from('ai_memory_conflicts').select('id,memory_id,conflicting_memory_id,status,reason,resolution_note,created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('ai_tasks').select('id,status,title,created_at,input_payload,result_payload').eq('task_type', 'knowledge_curation').order('created_at', { ascending: false }).limit(20),
  ]);

  const notice = params?.curationQueued === '1' ? 'منبع برای ساخت پیش‌نویس به صف Qwen فرستاده شد.'
    : params?.curationImported === '1' ? 'پیش‌نویس Qwen با وضعیت «دریافت‌شده» وارد کتابخانه شد؛ هنوز منتشر نشده است.'
      : params?.alreadyImported === '1' ? 'این وظیفه قبلاً به کتابخانه وارد شده است.'
        : params?.importedWithoutSource === '1' ? 'پیش‌نویس ثبت شد، اما اتصال منبع کامل نشد؛ منبع را دستی اضافه کنید.'
          : params?.error === 'curation' ? 'ورودی یا خروجی Qwen معتبر نبود؛ محدوده دسترسی، منبع و JSON را بررسی کنید.'
    : params?.created === '1' ? 'دانش جدید با وضعیت «دریافت‌شده» ثبت شد و هنوز در پاسخ‌های کاربران استفاده نمی‌شود.'
    : params?.reviewed === '1' ? 'وضعیت بازبینی دانش ذخیره شد.'
      : params?.sourceAdded === '1' ? 'منبع جدید به دانش متصل شد.'
      : params?.conflictAdded === '1' ? 'تعارض بین دو ورودی ثبت شد و دانش‌های تأییدشده غیرفعال شدند.'
        : params?.conflictResolved === '1' ? 'نتیجه بررسی تعارض ثبت شد؛ فعال‌سازی دانش‌ها نیازمند بازبینی جداگانه است.'
        : params?.error === 'source' ? 'ثبت منبع انجام نشد؛ نوع، نشانی و میزان اعتبار را بررسی کنید.'
          : params?.error === 'conflict' ? 'ثبت تعارض انجام نشد؛ دو ورودی متفاوت و دلیل معتبر لازم است.'
            : params?.error === 'invalid' ? 'اطلاعات واردشده معتبر نیست؛ محدوده، شناسه و طول فیلدها را بررسی کنید.'
        : params?.error ? 'ذخیره یا بازبینی انجام نشد؛ دسترسی و خطای ثبت را بررسی کنید.' : null;

  return (
    <main className="workspace intelligence-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN SHIMI · CENTRAL KNOWLEDGE</span>
        <h1>کتابخانه دانش هوش مرکزی</h1>
        <p>ورود دانش از منابع مختلف، ثبت محدوده دسترسی و بازبینی انسانی پیش از انتشار.</p>
        <Link href="/admin/intelligence">بازگشت به مرکز کنترل هوش مرکزی</Link>
      </header>

      {notice && <div className={params?.created === '1' || params?.reviewed === '1' ? 'intelligence-notice is-success' : 'intelligence-notice'} role="status">{notice}</div>}
      {(error || conflictError) && <div className="intelligence-notice">بخشی از فهرست دانش یا تعارض‌ها بارگذاری نشد.</div>}

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">QWEN KNOWLEDGE CURATION</span><h2>ساخت پیش‌نویس دانش با Qwen</h2></div></div>
        <p className="intelligence-muted">متن منبع را وارد کنید تا Qwen روی همین دستگاه آن را ساختاربندی کند. نتیجه ابتدا فقط یک وظیفه پردازش‌شده است؛ با انتخاب شما به‌صورت «دریافت‌شده» وارد کتابخانه می‌شود و انتشار خودکار ندارد.</p>
        <form action={enqueueKnowledgeCurationTask} className="intelligence-task-form">
          <label>محدوده دانش
            <select name="memory_scope" defaultValue="global">
              <option value="global">عمومی</option>
              <option value="organization">سازمانی</option>
              <option value="user">شخصی</option>
            </select>
          </label>
          <label>سازمان (برای دانش سازمانی)
            <select name="organization_id" defaultValue="">
              <option value="">انتخاب سازمان</option>
              {(organizations ?? []).map((org) => <option key={org.id} value={org.id}>{org.display_name}</option>)}
            </select>
          </label>
          <label>شناسه کاربر (برای دانش شخصی)<input name="user_id" placeholder="UUID حساب کاربر" /></label>
          <label>نوع منبع<input name="source_type" required maxLength={80} placeholder="conversation / paper / manual / official_database" /></label>
          <label>نشانی یا شناسه منبع<input name="source_reference" required maxLength={2000} placeholder="URL یا شناسه گفتگو/سند" /></label>
          <label>عنوان منبع<input name="source_title" maxLength={300} /></label>
          <label className="intelligence-task-form-wide">متن خام منبع<textarea name="raw_text" required minLength={20} maxLength={16000} rows={8} placeholder="متن علمی، یادداشت گفتگو، بخش مستندات یا محتوای منبع را وارد کنید…" /></label>
          <div className="intelligence-task-form-wide"><button type="submit" className="button-primary">ارسال برای پردازش محلی Qwen</button></div>
        </form>
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">CURATION QUEUE</span><h2>صف ساخت پیش‌نویس دانش</h2></div><span className="intelligence-muted">{(curationTasks ?? []).length} وظیفه اخیر</span></div>
        {curationError ? <p className="intelligence-muted">صف وظایف در حال حاضر قابل خواندن نیست.</p> : null}
        {(curationTasks ?? []).length === 0 ? <p className="intelligence-empty">هنوز وظیفه‌ای برای ساخت پیش‌نویس ثبت نشده است.</p> : (curationTasks ?? []).map((task) => (
          <article className="intelligence-list-row" key={task.id}>
            <div>
              <strong>{task.title}</strong>
              <small>{new Date(task.created_at).toLocaleString('fa-IR')} · {task.input_payload?.source_type || 'منبع نامشخص'} · {task.input_payload?.source_reference || ''}</small>
              {task.status === 'queued' ? <LocalQwenTaskProcessor taskId={task.id} preferredModel={process.env.LOCAL_AI_MODEL || 'qwen3.5-4b-local:latest'} /> : null}
              {task.status === 'succeeded' ? <>
                <p className="intelligence-task-result">{task.result_payload?.text || 'خروجی متنی ثبت نشده است.'}</p>
                <form action={importKnowledgeCurationResult}>
                  <input type="hidden" name="task_id" value={task.id} />
                  <button type="submit" className="button-primary">ورود پیش‌نویس به کتابخانه برای بازبینی</button>
                </form>
              </> : null}
              {task.status === 'failed' ? <small>پردازش ناموفق بود؛ از مرکز کنترل هوش مرکزی جزئیات خطا را بررسی کنید.</small> : null}
            </div>
            <span className="intelligence-state">{task.status}</span>
          </article>
        ))}
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">KNOWLEDGE INTAKE</span><h2>ثبت دانش جدید</h2></div></div>
        <p className="intelligence-muted">هر ورودی ابتدا غیرفعال و در وضعیت «دریافت‌شده» ذخیره می‌شود. فقط پس از تأیید مدیر می‌تواند در بازیابی دانش قرار گیرد.</p>
        <form action={createKnowledgeMemory} className="intelligence-task-form">
          <label>محدوده دانش
            <select name="memory_scope" defaultValue="global">
              <option value="global">عمومی</option>
              <option value="organization">سازمانی</option>
              <option value="user">شخصی</option>
            </select>
          </label>
          <label>شناسه سازمان (فقط برای دانش سازمانی)
            <select name="organization_id" defaultValue="">
              <option value="">انتخاب سازمان</option>
              {(organizations ?? []).map((org) => <option key={org.id} value={org.id}>{org.display_name} · {org.id}</option>)}
            </select>
          </label>
          <label>شناسه کاربر (فقط برای دانش شخصی)<input name="user_id" placeholder="UUID حساب کاربر" /></label>
          <label>نوع دانش<input name="memory_type" required minLength={2} maxLength={80} placeholder="scientific_fact / procedure / preference" /></label>
          <label>عنوان<input name="title" required minLength={2} maxLength={200} /></label>
          <label>زبان<input name="language_code" defaultValue="fa" pattern="[a-z]{2}(-[A-Z]{2})?" /></label>
          <label>برچسب‌ها<input name="tags" placeholder="شیمی، ایمنی، تجهیزات آزمایشگاهی" /></label>
          <label>نوع منبع<input name="source_type" maxLength={80} placeholder="official_database / paper / manual / conversation" /></label>
          <label>نشانی یا شناسه منبع<input name="source_reference" maxLength={2000} /></label>
          <label>اطمینان (۰ تا ۱)<input name="confidence" type="number" min="0" max="1" step="0.001" /></label>
          <label className="intelligence-task-form-wide">محتوای دانش<textarea name="content" required minLength={1} maxLength={20000} rows={7} /></label>
          <div className="intelligence-task-form-wide"><button type="submit" className="button-primary">ثبت برای بازبینی</button></div>
        </form>
      </section>

      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">KNOWLEDGE REGISTER</span><h2>آخرین ورودی‌ها</h2></div><span className="intelligence-muted">{(memories ?? []).length} مورد اخیر</span></div>
        {(memories ?? []).length === 0 ? <p className="intelligence-empty">هنوز دانشی در کتابخانه ثبت نشده است.</p> : (memories ?? []).map((item) => (
          <article className="intelligence-list-row" key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <small>{scopeLabels[item.memory_scope] ?? item.memory_scope} · {item.memory_type} · {item.language_code} · {new Date(item.created_at).toLocaleString('fa-IR')}</small>
              <p className="intelligence-task-result">{item.content}</p>
              {item.tags?.length ? <small>برچسب‌ها: {item.tags.join('، ')}</small> : null}
              {item.source_reference ? <small>منبع اولیه: {item.source_type || 'نامشخص'} · {item.source_reference}</small> : null}
              <small>نسخه‌ها: {item.ai_memory_versions?.length ?? 0} · منابع تکمیلی: {item.ai_memory_sources?.length ?? 0}</small>
              {(item.ai_memory_sources ?? []).map((source) => <small key={source.id}>منبع: {source.source_title || source.source_type} · {source.source_reference}{source.reliability !== null ? ` · اعتبار ${source.reliability}` : ''}</small>)}
              {item.review_note ? <small>یادداشت بازبینی: {item.review_note}</small> : null}
              <details>
                <summary>افزودن منبع مستقل</summary>
                <form action={attachKnowledgeSource} className="admin-actions">
                  <input type="hidden" name="memory_id" value={item.id} />
                  <label>نوع منبع<input name="source_type" required maxLength={80} placeholder="paper / official_database / manual" /></label>
                  <label>نشانی یا شناسه منبع<input name="source_reference" required maxLength={2000} /></label>
                  <label>عنوان منبع<input name="source_title" maxLength={500} /></label>
                  <label>اعتبار منبع (۰ تا ۱)<input name="reliability" type="number" min="0" max="1" step="0.001" /></label>
                  <label>گزیده مرتبط<textarea name="excerpt" rows={2} maxLength={4000} /></label>
                  <button type="submit" className="secondary-button">اتصال منبع</button>
                </form>
              </details>
              {(memories ?? []).length > 1 ? <details>
                <summary>ثبت تعارض با ورودی دیگر</summary>
                <form action={recordKnowledgeConflict} className="admin-actions">
                  <input type="hidden" name="memory_id" value={item.id} />
                  <label>ورودی مقایسه‌ای<select name="conflicting_memory_id" required defaultValue=""><option value="" disabled>انتخاب ورودی</option>{(memories ?? []).filter((candidate) => candidate.id !== item.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.title}</option>)}</select></label>
                  <label>دلیل تعارض<input name="reason" required maxLength={2000} /></label>
                  <button type="submit" className="secondary-button">ثبت تعارض و توقف انتشار</button>
                </form>
              </details> : null}
              {['received','under_review','conflicting'].includes(item.knowledge_status) ? (
                <form action={reviewKnowledgeMemory} className="admin-actions" style={{ marginTop: 10 }}>
                  <input type="hidden" name="memory_id" value={item.id} />
                  <label>یادداشت بازبینی<input name="review_note" maxLength={2000} /></label>
                  <button name="knowledge_status" value="under_review" className="secondary-button">شروع بررسی</button>
                  <button name="knowledge_status" value="approved" className="button-primary">تأیید و انتشار</button>
                  <button name="knowledge_status" value="conflicting" className="secondary-button">علامت تعارض</button>
                  <button name="knowledge_status" value="rejected" className="secondary-button">رد دانش</button>
                </form>
              ) : null}
            </div>
            <span className={item.knowledge_status === 'approved' ? 'intelligence-state is-enabled' : item.knowledge_status === 'received' ? 'intelligence-state is-pending' : 'intelligence-state'}>{statusLabels[item.knowledge_status] ?? item.knowledge_status}</span>
          </article>
        ))}
      </section>
      <section className="intelligence-section">
        <div className="intelligence-section-heading"><div><span className="eyebrow">CONFLICT REGISTER</span><h2>دفتر تعارض‌ها</h2></div><span className="intelligence-muted">{(conflicts ?? []).length} مورد اخیر</span></div>
        {(conflicts ?? []).length === 0 ? <p className="intelligence-empty">تعارض ثبت‌شده‌ای وجود ندارد.</p> : (conflicts ?? []).map((conflict) => {
          const left = (memories ?? []).find((item) => item.id === conflict.memory_id);
          const right = (memories ?? []).find((item) => item.id === conflict.conflicting_memory_id);
          return <article className="intelligence-list-row" key={conflict.id}>
            <div>
              <strong>{left?.title ?? 'ورودی دانش'} ↔ {right?.title ?? 'ورودی مقایسه‌ای'}</strong>
              <small>{conflict.status} · {new Date(conflict.created_at).toLocaleString('fa-IR')}</small>
              <p className="intelligence-task-result">{conflict.reason}</p>
              {conflict.resolution_note ? <small>نتیجه: {conflict.resolution_note}</small> : null}
              {conflict.status === 'open' ? <form action={resolveKnowledgeConflict} className="admin-actions">
                <input type="hidden" name="conflict_id" value={conflict.id} />
                <label>یادداشت نتیجه<input name="resolution_note" maxLength={2000} /></label>
                <button name="status" value="resolved_same" className="secondary-button">یکسان / تکراری</button>
                <button name="status" value="resolved_distinct" className="secondary-button">متفاوت / بدون تعارض</button>
                <button name="status" value="dismissed" className="secondary-button">رد گزارش تعارض</button>
              </form> : null}
            </div>
            <span className="intelligence-state">{conflict.status}</span>
          </article>;
        })}
      </section>
      <footer className="intelligence-footer"><strong>حاکمیت دانش</strong><p>این نسخه فقط برای مدیر کل قابل مدیریت است. دسترسی کاربران و سازمان‌ها و نسخه‌بندی/تشخیص تعارض چندمنبعی در مراحل بعدی تکمیل می‌شود.</p></footer>
    </main>
  );
}
