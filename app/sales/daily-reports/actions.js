'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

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
