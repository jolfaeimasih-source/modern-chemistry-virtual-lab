'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const allowedRoles = ['sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer'];
const read = (formData, key, max=2000) => String(formData.get(key) || '').trim().slice(0,max);
const uuid = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function authorizedUser() {
  const claims = await requireUser();
  if (!allowedRoles.includes(claims.app_metadata?.role)) redirect('/workspace');
  return claims;
}

export async function createExperimentProject(formData) {
  const claims = await authorizedUser();
  const title = read(formData,'title',180);
  const request = read(formData,'request',5000);
  const projectType = read(formData,'projectType',40);
  if (title.length < 2 || request.length < 8 ||
      !['experiment','product_development','analysis','educational'].includes(projectType)) {
    throw new Error('عنوان، شرح درخواست یا نوع پروژه معتبر نیست.');
  }
  const supabase = await createClient();
  const { data: project, error } = await supabase.from('research_projects').insert({
    owner_user_id: claims.sub, created_by: claims.sub, title, description: request,
    visibility: 'private', status: 'active', project_type: projectType,
  }).select('id').single();
  if (error || !project) throw new Error('ایجاد پروژه انجام نشد. مجوز و اتصال پایگاه داده را بررسی کنید.');
  const { error: protocolError } = await supabase.from('experiment_protocols').insert({
    project_id: project.id, title: 'پروتکل پیشنهادی هوش مصنوعی', version: 1,
    status: 'draft', created_by: claims.sub,
    method: {
      source: 'user_intake', validation_status: 'unreviewed',
      intake: { title, request, project_type: projectType },
      ai_conversation: [],
      notice: 'این طرح پیش‌نویس هوش مصنوعی است و تا بررسی علمی و ایمنی، پروتکل استاندارد یا تأییدشده محسوب نمی‌شود.',
    },
  });
  if (protocolError) throw new Error('پروژه ثبت شد اما ساخت پیش‌نویس پروتکل ناموفق بود.');
  const { error: safetyError } = await supabase.from('safety_assessments').insert({
    project_id: project.id, hazard_level: 'medium',
    hazards: ['خطرات مواد، تجهیزات و شرایط اجرا هنوز باید متناسب با روش نهایی ارزیابی شوند.'],
    controls: ['بررسی SDS مواد', 'بازبینی مسئول آزمایشگاه', 'تعیین تجهیزات حفاظت فردی و روش دفع پسماند'],
    status: 'draft', created_by: claims.sub,
  });
  if (safetyError) throw new Error('پروژه ایجاد شد اما پیش‌نویس ارزیابی ایمنی ثبت نشد.');
  revalidatePath('/experiment-studio');
  redirect('/experiment-studio/' + project.id);
}

export async function startExperimentRun(formData) {
  const claims = await authorizedUser();
  const projectId = read(formData,'projectId',50);
  const protocolId = read(formData,'protocolId',50);
  const mode = read(formData,'executionMode',20);
  if (!uuid(projectId) || !uuid(protocolId) || !['simulated','physical'].includes(mode)) throw new Error('اطلاعات اجرای آزمایش معتبر نیست.');
  const supabase = await createClient();
  const [{ data: protocol }, { data: project }] = await Promise.all([
    supabase.from('experiment_protocols').select('id,project_id').eq('id',protocolId).eq('project_id',projectId).maybeSingle(),
    supabase.from('research_projects').select('id,title').eq('id',projectId).maybeSingle(),
  ]);
  if (!protocol || !project) throw new Error('پروتکل یا پروژه یافت نشد یا دسترسی ندارید.');
  const { error } = await supabase.from('experiment_runs').insert({
    project_id: projectId, protocol_id: protocolId, title: project.title,
    execution_mode: mode, status: mode === 'simulated' ? 'running' : 'queued',
    started_at: mode === 'simulated' ? new Date().toISOString() : null,
    created_by: claims.sub, input_data: { initiated_from: 'experiment_studio' },
  });
  if (error) throw new Error('شروع اجرای آزمایش انجام نشد. برای اجرای فیزیکی ابتدا باید ارزیابی ایمنی تأیید شود.');
  revalidatePath('/experiment-studio/' + projectId);
}

export async function completeExperimentRun(formData) {
  const claims = await authorizedUser();
  const runId = read(formData,'runId',50);
  const summary = read(formData,'summary',3000);
  if (!uuid(runId) || summary.length < 3) throw new Error('شناسه اجرا و خلاصه نتیجه الزامی است.');
  const supabase = await createClient();
  const { data: run } = await supabase.from('experiment_runs')
    .select('id,project_id,execution_mode,status').eq('id',runId).maybeSingle();
  if (!run || run.status !== 'running' || run.execution_mode !== 'simulated') {
    throw new Error('فقط اجرای شبیه‌سازی‌شده فعال را می‌توان از این مسیر تکمیل کرد.');
  }
  const { error: resultError } = await supabase.from('experiment_results').insert({
    run_id: run.id, provenance: 'simulated', summary,
    result_data: { recorded_by_user: true }, limitations: 'نتیجه شبیه‌سازی است و معادل آزمون فیزیکی یا تأیید محصول نیست.',
    created_by: claims.sub,
  });
  if (resultError) throw new Error('ثبت نتیجه آزمایش ناموفق بود.');
  const { error } = await supabase.from('experiment_runs').update({
    status: 'completed', completed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq('id',run.id).eq('status','running');
  if (error) throw new Error('ثبت پایان اجرا ناموفق بود.');
  revalidatePath('/laboratory/experiments');
  revalidatePath('/experiment-studio/' + run.project_id);
}
