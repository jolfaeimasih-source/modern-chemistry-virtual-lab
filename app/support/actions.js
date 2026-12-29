'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser, requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const ticketStatuses = ['open', 'in_progress', 'waiting_user', 'resolved', 'closed'];

export async function createSupportTicket(formData) {
  const claims = await requireUser();
  const subject = String(formData.get('subject') || '').trim().slice(0, 160);
  const description = String(formData.get('description') || '').trim().slice(0, 8000);
  const priority = String(formData.get('priority') || 'normal');
  if (subject.length < 4 || description.length < 10) {
    throw new Error('عنوان و شرح درخواست را کامل‌تر وارد کنید.');
  }
  if (!['low', 'normal', 'high', 'urgent'].includes(priority)) {
    throw new Error('اولویت انتخاب‌شده معتبر نیست.');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('support_tickets').insert({
    requester_user_id: claims.sub,
    subject,
    description,
    priority,
    status: 'open',
  });
  if (error) throw new Error('ثبت درخواست پشتیبانی انجام نشد. لطفاً دوباره تلاش کنید.');
  revalidatePath('/support');
  redirect('/support?created=1');
}

export async function updateSupportTicketStatus(formData) {
  await requireRole(['admin', 'support']);
  const ticketId = String(formData.get('ticketId') || '').trim();
  const status = String(formData.get('status') || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticketId) || !ticketStatuses.includes(status)) {
    throw new Error('درخواست یا وضعیت انتخاب‌شده معتبر نیست.');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('support_tickets')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', ticketId);
  if (error) throw new Error('به‌روزرسانی وضعیت درخواست انجام نشد.');
  revalidatePath('/admin/support');
  revalidatePath('/support');
}
