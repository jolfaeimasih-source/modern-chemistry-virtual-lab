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
