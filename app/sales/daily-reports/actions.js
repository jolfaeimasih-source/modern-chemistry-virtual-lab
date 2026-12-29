'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';


const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));

function normalizeLocalSalesReportOutput(outputText) {
  if (typeof outputText !== 'string' || outputText.length < 2 || outputText.length > 12000) {
    throw new Error('خروجی مدل محلی خالی یا بیش از اندازه مجاز است.');
  }
  let parsed;
  try {
    const first = outputText.indexOf('{');
    const last = outputText.lastIndexOf('}');
    if (first < 0 || last <= first) throw new Error('JSON object not found');
    parsed = JSON.parse(outputText.slice(first, last + 1));
  } catch {
    throw new Error('پاسخ Qwen ساختار JSON معتبر ندارد؛ گزارش اصلی محفوظ است و می‌توانید دوباره تلاش کنید.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.interactions)) {
    throw new Error('ساختار خروجی Qwen برای گزارش فروش معتبر نیست.');
  }
  const clean = (value, max = 1200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const validDate = (value) => {
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(value || ''))) return null;
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value ? value : null;
  };
  const interactions = parsed.interactions.slice(0, 30).map((entry) => ({
    person_name: clean(entry?.person_name, 160) || null,
    company_name: clean(entry?.company_name, 200) || null,
    interaction_type: ['call','email','meeting','note','quote','invoice','visit','message'].includes(entry?.interaction_type) ? entry.interaction_type : 'note',
    subject: clean(entry?.subject, 240),
    details: clean(entry?.details, 2000),
    customer_information_received: clean(entry?.customer_information_received, 1200),
    company_information_sent: clean(entry?.company_information_sent, 1200),
    offered_items: clean(entry?.offered_items, 1000),
    outcome: clean(entry?.outcome, 1000),
    next_action: clean(entry?.next_action, 1000),
    follow_up_hint: clean(entry?.follow_up_hint, 300),
    follow_up_date: validDate(entry?.follow_up_date),
    confidence: Number.isFinite(Number(entry?.confidence)) ? Math.max(0, Math.min(1, Number(entry.confidence))) : null,
  }));
  const missing = Array.isArray(parsed.missing_information)
    ? parsed.missing_information.filter((item) => typeof item === 'string').slice(0, 30).map((item) => item.slice(0, 240))
    : [];
  const summary = clean(parsed.summary, 3000);
  if (!summary) throw new Error('خلاصه گزارش در پاسخ Qwen موجود نیست.');
  return {
    summary,
    interactions,
    missing_information: missing,
    schema_version: 'crm_sales_daily_report_v1',
    human_review_required: true,
  };
}

export async function claimCrmDailyReportLocalAi(reportId) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  if (!isUuid(reportId)) throw new Error('شناسه گزارش معتبر نیست.');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('claim_crm_daily_report_ai', {
    target_report_id: reportId,
  });
  if (error || !data?.id || !data?.run_id) {
    throw new Error(error?.message || 'گزارش برای پردازش محلی در دسترس نیست.');
  }
  return data;
}

export async function completeCrmDailyReportLocalAi(input) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  const reportId = String(input?.reportId || '');
  const taskId = String(input?.taskId || '');
  const runId = String(input?.runId || '');
  if (!isUuid(reportId) || !isUuid(taskId) || !isUuid(runId)) throw new Error('شناسه پردازش معتبر نیست.');

  const succeeded = input?.succeeded === true;
  const output = succeeded ? normalizeLocalSalesReportOutput(input?.outputText) : {};
  const model = String(input?.model || '').trim().slice(0, 120) || null;
  const tokensInput = Number.isInteger(input?.tokensInput) && input.tokensInput >= 0 ? input.tokensInput : null;
  const tokensOutput = Number.isInteger(input?.tokensOutput) && input.tokensOutput >= 0 ? input.tokensOutput : null;
  const allowedFailures = ['ollama_unavailable','ollama_timeout','ollama_http_error','ollama_invalid_json','ollama_model_missing'];
  const failureCode = succeeded ? null : (allowedFailures.includes(input?.failureCode) ? input.failureCode : 'local_ai_failed');
  const failureMessage = succeeded ? null : String(input?.failureMessage || 'پردازش محلی ناموفق بود.').slice(0, 1000);

  const supabase = await createClient();
  const { error } = await supabase.rpc('complete_crm_daily_report_ai', {
    target_report_id: reportId,
    target_task_id: taskId,
    target_run_id: runId,
    succeeded,
    output,
    model_name: model,
    tokens_input: tokensInput,
    tokens_output: tokensOutput,
    failure_code: failureCode,
    failure_message: failureMessage,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales/daily-reports');
  revalidatePath('/sales');
  revalidatePath('/admin/intelligence');
  return { ok: true, status: succeeded ? 'review_required' : 'failed' };
}

export async function createCrmDailyReport(formData) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  const reportDate = String(formData.get('reportDate') || '').trim();
  const reportText = String(formData.get('reportText') || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate) || reportText.length < 20 || reportText.length > 20000) {
    redirect('/sales/daily-reports?error=submit');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('submit_crm_daily_report', {
    report_date: reportDate,
    report_text: reportText,
  });
  if (error) {
    console.error('CRM daily report submission failed:', error.code || 'unknown');
    redirect('/sales/daily-reports?error=submit');
  }

  revalidatePath('/sales');
  revalidatePath('/sales/daily-reports');
  redirect('/sales/daily-reports?submitted=1');
}


export async function approveCrmDailyReport(formData) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  const reportId = String(formData.get('reportId') || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId)) {
    redirect('/sales/daily-reports?error=review');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('approve_crm_daily_report', {
    target_report_id: reportId,
  });
  if (error) {
    console.error('CRM daily report approval failed:', error.code || 'unknown');
    redirect('/sales/daily-reports?error=review');
  }

  revalidatePath('/sales');
  revalidatePath('/sales/daily-reports');
  redirect('/sales/daily-reports?approved=1');
}


export async function retryCrmDailyReportAi(formData) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  const reportId = String(formData.get('reportId') || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId)) {
    redirect('/sales/daily-reports?error=retry');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('retry_crm_daily_report_ai', {
    target_report_id: reportId,
  });
  if (error) {
    console.error('CRM daily report AI retry failed:', error.code || 'unknown');
    redirect('/sales/daily-reports?error=retry');
  }

  revalidatePath('/admin/intelligence');
  revalidatePath('/sales/daily-reports');
  redirect('/sales/daily-reports?retried=1');
}
