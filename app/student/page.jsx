import Link from 'next/link';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { joinLearningClass, submitLearningAssignment } from './actions';

const date = (value) => value ? new Date(value).toLocaleString('fa-IR') : 'بدون مهلت';
const number = (value) => new Intl.NumberFormat('fa-IR').format(value ?? 0);

export default async function StudentPage() {
  const claims = await requireRole(['student']);
  const supabase = await createClient();
  const { data: enrollments, error: enrollmentsError } = await supabase.from('learning_class_members')
    .select('id,class_id,membership_status,enrolled_at').eq('user_id', claims.sub).eq('membership_status', 'active');
  const classIds = [...new Set((enrollments ?? []).map((item) => item.class_id))];
  const [{ data: classes }, assignmentsResult, submissionsResult] = await Promise.all([
    classIds.length ? supabase.from('learning_classes').select('id,title,subject,grade_level,organization_id,teacher_user_id').in('id', classIds) : Promise.resolve({ data: [] }),
    classIds.length ? supabase.from('learning_assignments').select('id,class_id,title,instructions,due_at,max_score,status').in('class_id', classIds).eq('status', 'published').order('due_at', { ascending: true }) : Promise.resolve({ data: [], error: null }),
    supabase.from('learning_submissions').select('id,assignment_id,status,score,feedback,submitted_at').eq('student_user_id', claims.sub),
  ]);
  const assignments = assignmentsResult.data ?? [];
  const submissions = submissionsResult.data ?? [];
  const submissionMap = new Map(submissions.map((item) => [item.assignment_id, item]));
  const classNames = new Map((classes ?? []).map((item) => [item.id, item.title]));

  return (
    <main className="workspace finance-shell">
      <header className="workspace-header">
        <span className="eyebrow">MODERN CHEMISTRY · STUDENT WORKSPACE</span>
        <h1>کارتابل دانش‌آموز</h1>
        <p>کلاس‌های عضو، تمرین‌های منتشرشده، ارسال پاسخ و بازخورد مدرس.</p>
        <div className="finance-back-link"><Link href="/workspace">بازگشت به کارتابل نقش</Link></div>
        <div className="finance-back-link"><Link href="/laboratory">ورود به محیط سه‌بعدی و شروع گشت‌وگذار</Link></div>
        <div className="finance-back-link"><Link href="/student/virtual-lab">مشاهده کاتالوگ آزمایش‌های آموزشی</Link></div>
      </header>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">JOIN A CLASS</span><h2>عضویت در کلاس با کد مدرس</h2></div></div>
        <form action={joinLearningClass} className="finance-contract-form">
          <label>کد عضویت<input name="joinCode" required maxLength="20" autoComplete="off" /></label>
          <div className="finance-contract-wide"><button className="submit" type="submit">عضویت در کلاس</button></div>
        </form>
        {enrollmentsError ? <p className="finance-empty">فهرست کلاس‌ها بارگذاری نشد.</p> : null}
      </section>

      <section className="finance-metrics">
        <article className="finance-metric"><span>کلاس‌های من</span><strong>{number(classes?.length ?? 0)}</strong><small>عضویت‌های فعال</small></article>
        <article className="finance-metric"><span>تمرین‌های منتشرشده</span><strong>{number(assignments.length)}</strong><small>تکالیف قابل انجام</small></article>
        <article className="finance-metric"><span>ارسال‌های من</span><strong>{number(submissions.length)}</strong><small>پاسخ‌های ثبت‌شده</small></article>
        <article className="finance-metric"><span>در انتظار بازخورد</span><strong>{number(submissions.filter((item) => item.status !== 'graded').length)}</strong><small>ارسال‌های ارزیابی‌نشده</small></article>
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">MY CLASSES</span><h2>کلاس‌های من</h2></div></div>
        {!classes?.length ? <p className="finance-empty">هنوز عضو کلاسی نیستید؛ کد عضویت را از مدرس دریافت کنید.</p> : (
          <div className="finance-partner-list">{classes.map((item) => (
            <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{item.subject || 'درس نامشخص'} · {item.grade_level || 'سطح نامشخص'}</small></div>
              <span className="finance-state is-active">عضو</span>
            </article>
          ))}</div>
        )}
      </section>

      <section className="finance-panel">
        <div className="finance-panel-heading"><div><span className="eyebrow">ASSIGNMENTS</span><h2>تمرین‌ها و تکالیف</h2></div></div>
        {!assignments.length ? <p className="finance-empty">تمرین منتشرشده‌ای برای کلاس‌های شما وجود ندارد.</p> : (
          <div className="finance-partner-list">{assignments.map((item) => {
            const submission = submissionMap.get(item.id);
            return <article className="finance-partner-row" key={item.id}>
              <div><strong>{item.title}</strong><small>{classNames.get(item.class_id) || 'کلاس'} · مهلت: {date(item.due_at)} · سقف نمره: {number(item.max_score)}</small>
                {item.instructions ? <p>{item.instructions}</p> : null}
                {submission ? <><small>وضعیت ارسال: {submission.status} · تاریخ ارسال: {date(submission.submitted_at)}</small>{submission.status === 'graded' ? <small>نمره: {number(submission.score)} · بازخورد: {submission.feedback || 'ثبت نشده'}</small> : null}</> : (
                  <form action={submitLearningAssignment} className="order-ops-form"><input type="hidden" name="assignmentId" value={item.id} /><label>پاسخ شما</label><textarea name="responseText" rows="3" required maxLength="10000" /><button className="submit" type="submit">ارسال پاسخ</button></form>
                )}
              </div>
            </article>;
          })}</div>
        )}
      </section>
    </main>
  );
}
