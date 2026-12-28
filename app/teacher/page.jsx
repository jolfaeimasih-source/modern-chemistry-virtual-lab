import Link from 'next/link';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { createLearningClass, createLearningAssignment, gradeLearningSubmission } from './actions';

const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);
const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : 'بدون موعد';

export default async function TeacherPage() {
  const claims = await requireRole(['teacher']);
  const supabase = await createClient();
  const { data: memberships } = await supabase.from('organization_members')
    .select('organization_id').eq('user_id', claims.sub).eq('member_role', 'teacher').eq('membership_status', 'active');
  const organizationIds = [...new Set((memberships ?? []).map((item) => item.organization_id))];
  const [{ data: organizations }, { data: classes, error: classesError }] = await Promise.all([
    organizationIds.length ? supabase.from('organizations').select('id,display_name').in('id', organizationIds).eq('status', 'active') : Promise.resolve({ data: [] }),
    supabase.from('learning_classes').select('id,organization_id,title,subject,grade_level,join_code,status,created_at').eq('teacher_user_id', claims.sub).order('created_at', { ascending: false }),
  ]);
  const classIds = (classes ?? []).map((item) => item.id);
  const assignmentsResult = classIds.length ? await supabase.from('learning_assignments').select('id,class_id,title,status,due_at,max_score').in('class_id', classIds).order('created_at', { ascending: false }) : { data: [], error: null };
  const assignments = assignmentsResult.data ?? [];
  const assignmentIds = assignments.map((item) => item.id);
  const submissionsResult = assignmentIds.length ? await supabase.from('learning_submissions').select('id,assignment_id,student_user_id,status,score,feedback,submitted_at').in('assignment_id', assignmentIds).order('submitted_at', { ascending: false }) : { data: [], error: null };
  const submissions = submissionsResult.data ?? [];
  const classNames = new Map((classes ?? []).map((item) => [item.id, item.title]));
  const assignmentNames = new Map(assignments.map((item) => [item.id, item.title]));

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · TEACHING WORKSPACE</span>
        <h1>کارتابل مدرس</h1>
        <p>مدیریت کلاس‌ها، انتشار تکلیف و ارزیابی پاسخ دانش‌آموزان.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
      </header>

      <section className="finance-metrics">
        <article className="finance-metric"><span>کلاس‌های من</span><strong>{number(classes?.length ?? 0)}</strong><small>کلاس‌های ایجادشده توسط شما</small></article>
        <article className="finance-metric"><span>تکالیف منتشرشده</span><strong>{number(assignments.length)}</strong><small>تمرین‌های قابل مشاهده برای دانش‌آموز</small></article>
        <article className="finance-metric"><span>پاسخ‌های دریافت‌شده</span><strong>{number(submissions.length)}</strong><small>ارسال‌های ثبت‌شده</small></article>
        <article className="finance-metric"><span>در انتظار ارزیابی</span><strong>{number(submissions.filter((item) => item.status !== 'graded').length)}</strong><small>پاسخ‌های بررسی‌نشده</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW CLASS</span><h2>ایجاد کلاس</h2></div></div>
        {!organizations?.length ? <p className="finance-empty">برای ایجاد کلاس، ابتدا باید عضویت فعال مدرس در یک سازمان داشته باشید.</p> : (
          <form action={createLearningClass} className="finance-contract-form">
            <label>سازمان<select name="organizationId" required>{organizations.map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
            <label>نام کلاس<input name="title" required maxLength="160" /></label>
            <label>درس / رشته<input name="subject" maxLength="100" /></label>
            <label>پایه / سطح<input name="gradeLevel" maxLength="60" /></label>
            <label className="finance-contract-wide">توضیحات<textarea name="description" rows="2" maxLength="2000" /></label>
            <div className="finance-contract-wide"><button className="submit" type="submit">ایجاد کلاس</button></div>
          </form>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">MY CLASSES</span><h2>کلاس‌های من و کد عضویت</h2></div></div>
        {classesError ? <p className="finance-empty">کلاس‌ها بارگذاری نشدند.</p> : !classes?.length ? <p className="finance-empty">هنوز کلاسی ایجاد نکرده‌اید.</p> : (
          <div className="finance-partner-list">{classes.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{item.subject || 'درس نامشخص'} · {item.grade_level || 'سطح نامشخص'} · کد عضویت دانش‌آموز: <strong>{item.join_code}</strong></small></div>
              <span className="finance-state">{item.status}</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">NEW ASSIGNMENT</span><h2>انتشار تکلیف یا تمرین</h2></div></div>
        <form action={createLearningAssignment} className="finance-contract-form">
          <label>کلاس<select name="classId" required defaultValue=""><option value="" disabled>انتخاب کلاس</option>{(classes ?? []).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>عنوان تکلیف<input name="title" required maxLength="180" /></label>
          <label>حداکثر نمره<input name="maxScore" type="number" min="1" step="0.5" defaultValue="100" /></label>
          <label>مهلت ارسال<input name="dueAt" type="datetime-local" /></label>
          <label className="finance-contract-wide">دستورالعمل<textarea name="instructions" rows="3" maxLength="5000" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit" disabled={!classes?.length}>انتشار تکلیف</button></div>
        </form>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">SUBMISSIONS</span><h2>پاسخ‌های دانش‌آموزان و ارزیابی</h2></div></div>
        {!submissions.length ? <p className="finance-empty">هنوز پاسخی ارسال نشده است.</p> : (
          <div className="finance-partner-list">{submissions.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{assignmentNames.get(item.assignment_id) || 'تکلیف'}</strong><small>شناسه دانش‌آموز: {item.student_user_id} · ارسال: {date(item.submitted_at)} · وضعیت: {item.status}</small>
                {item.feedback ? <small>بازخورد قبلی: {item.feedback}</small> : null}
                {item.status !== 'graded' ? <form action={gradeLearningSubmission} className="order-ops-form"><input type="hidden" name="submissionId" value={item.id} /><label>نمره</label><input name="score" type="number" min="0" max={assignments.find((a) => a.id === item.assignment_id)?.max_score ?? 100} step="0.5" required /><label>بازخورد</label><input name="feedback" maxLength="2000" /><button className="submit" type="submit">ثبت ارزیابی</button></form> : <strong>نمره: {number(item.score)}</strong>}
              </div>
            </article>
          ))}</div>
        )}
      </section>
      <div className="finance-notice">کد عضویت هر کلاس را فقط با دانش‌آموزان همان کلاس به اشتراک بگذارید. دسترسی به تکالیف و پاسخ‌ها با عضویت کلاس و سیاست‌های پایگاه داده محدود شده است.</div>
    </main>
  );
}
