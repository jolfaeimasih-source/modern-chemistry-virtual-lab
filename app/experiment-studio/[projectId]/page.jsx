import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';
import ProjectChat from './project-chat';
import { startExperimentRun, completeExperimentRun } from '../actions';

const allowedRoles = ['sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer'];

export default async function ExperimentProjectPage({ params }) {
  const { projectId } = await params;
  const claims = await requireUser();
  if (!allowedRoles.includes(claims.app_metadata?.role)) redirect('/workspace');
  const supabase = await createClient();
  const { data: project } = await supabase.from('research_projects')
    .select('id,title,description,project_type,created_at').eq('id',projectId).maybeSingle();
  if (!project) notFound();
  const [{data:protocol},{data:runs}] = await Promise.all([
    supabase.from('experiment_protocols').select('id,title,method,status,version')
      .eq('project_id',project.id).order('version',{ascending:false}).limit(1).maybeSingle(),
    supabase.from('experiment_runs').select('id,title,execution_mode,status,started_at,completed_at,created_at')
      .eq('project_id',project.id).order('created_at',{ascending:false}).limit(20),
  ]);
  const messages = Array.isArray(protocol?.method?.ai_conversation) ? protocol.method.ai_conversation : [];
  return <main className="workspace finance-shell">
    <header className="workspace-header"><span className="eyebrow">EXPERIMENT PROJECT · PRIVATE</span><h1>{project.title}</h1>
      <p>{project.description}</p><div className="finance-back-link"><Link href="/experiment-studio">بازگشت به درخواست‌ها</Link></div>
      <div className="finance-back-link"><Link href="/laboratory/experiments">فهرست مرکزی آزمایش‌ها</Link></div>
    </header>
    {protocol ? <ProjectChat projectId={project.id} initialMessages={messages}/> : <p className="finance-empty">پروتکل پروژه در دسترس نیست.</p>}
    <section className="finance-panel">
      <div className="finance-panel-heading"><div><span className="eyebrow">EXECUTION</span><h2>ثبت اجرای آزمایش</h2></div></div>
      <p>اجرای شبیه‌سازی‌شده با تکمیل نتیجه به فهرست مرکزی افزوده می‌شود. اجرای فیزیکی تا تأیید ارزیابی ایمنی در صف باقی می‌ماند.</p>
      {protocol ? <form action={startExperimentRun} className="finance-contract-form">
        <input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="protocolId" value={protocol.id}/>
        <label>نوع اجرا<select name="executionMode" defaultValue="simulated"><option value="simulated">شبیه‌سازی</option><option value="physical">فیزیکی (نیازمند تأیید ایمنی)</option></select></label>
        <div className="finance-contract-wide"><button className="submit" type="submit">ثبت شروع اجرا</button></div>
      </form> : null}
      <div className="finance-partner-list">{(runs||[]).map((run)=><article className="finance-partner-row" key={run.id}>
        <div><strong>{run.title}</strong><small>{run.execution_mode} · {run.status} · {new Date(run.created_at).toLocaleString('fa-IR')}</small></div>
        {run.status==='running' && run.execution_mode==='simulated' ? <form action={completeExperimentRun} className="order-ops-form">
          <input type="hidden" name="runId" value={run.id}/><input name="summary" required minLength="3" maxLength="3000" placeholder="خلاصه نتیجه شبیه‌سازی"/>
          <button className="tab" type="submit">ثبت نتیجه و تکمیل</button>
        </form> : null}
      </article>)}</div>
    </section>
    <div className="finance-notice">طرح و گفتگو خصوصی است. فقط فراداده پایه اجرای تکمیل‌شده (عنوان، نوع و زمان اجرا) در فهرست مشترک دیده می‌شود؛ شرح پروژه، مکالمات، نام کاربر و نتایج تفصیلی در آن فهرست منتشر نمی‌شوند.</div>
  </main>;
}
