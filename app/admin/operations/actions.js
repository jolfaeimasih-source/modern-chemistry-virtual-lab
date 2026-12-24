'use server';

import { revalidatePath } from 'next/cache';
import { requireRole, requireUser } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

export async function assignProductOrder(formData) {
  await requireRole(['admin']);
  const supabase = await createClient();
  const orderId = String(formData.get('order_id') || '').trim();
  const employeeId = String(formData.get('employee_user_id') || '').trim();
  const dueValue = String(formData.get('due_at') || '').trim();
  const note = String(formData.get('assignment_note') || '').trim();

  if (!orderId || !employeeId) {
    revalidatePath('/admin/operations');
    return;
  }

  const dueAt = dueValue ? new Date(`${dueValue}T23:59:59.999Z`).toISOString() : null;
  const { error } = await supabase.rpc('assign_product_order', {
    target_order_id: orderId,
    target_employee_user_id: employeeId,
    target_due_at: dueAt,
    assignment_note: note || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/admin/operations');
  revalidatePath('/staff/operations');
}

export async function recordProductOrderMilestone(formData) {
  const claims = await requireUser();
  const supabase = await createClient();
  const assignmentId = String(formData.get('assignment_id') || '').trim();
  const milestone = String(formData.get('milestone') || '').trim();
  const note = String(formData.get('event_note') || '').trim();

  if (!assignmentId || !milestone || !claims.sub) {
    throw new Error('اطلاعات ثبت مرحله کامل نیست.');
  }

  const { error } = await supabase.rpc('record_product_order_work_event', {
    target_assignment_id: assignmentId,
    target_milestone: milestone,
    event_note: note || null,
    event_metadata: {},
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/staff/operations');
  revalidatePath('/admin/operations');
}
