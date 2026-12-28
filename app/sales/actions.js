'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value = (formData, key, max = 2000) => String(formData.get(key) || '').trim().slice(0, max);

export async function createCrmContact(formData) {
  const claims = await requireRole(['sales_manager', 'sales']);
  const fullName = value(formData, 'fullName', 160);
  if (!fullName) throw new Error('نام مخاطب الزامی است.');
  const supabase = await createClient();
  const { error } = await supabase.from('crm_contacts').insert({
    full_name: fullName,
    company_name: value(formData, 'companyName', 200) || null,
    email: value(formData, 'email', 254).toLowerCase() || null,
    phone: value(formData, 'phone', 40) || null,
    contact_type: value(formData, 'contactType', 20) || 'lead',
    source: value(formData, 'source', 80) || null,
    notes: value(formData, 'notes', 2000) || null,
    assigned_to: claims.sub,
    created_by: claims.sub,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}

export async function createCrmOpportunity(formData) {
  const claims = await requireRole(['sales_manager', 'sales']);
  const contactId = value(formData, 'contactId', 50);
  const title = value(formData, 'title', 180);
  const rawAmount = value(formData, 'estimatedValue', 40);
  const amount = rawAmount ? Number(rawAmount) : null;
  const probability = Number(value(formData, 'probability', 10) || 0);
  if (!contactId || !title) throw new Error('مخاطب و عنوان فرصت فروش الزامی است.');
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw new Error('مبلغ فرصت معتبر نیست.');
  if (!Number.isFinite(probability) || probability < 0 || probability > 100) throw new Error('احتمال موفقیت باید بین صفر تا صد باشد.');
  const supabase = await createClient();
  const { error } = await supabase.from('crm_opportunities').insert({
    contact_id: contactId,
    title,
    stage: value(formData, 'stage', 30) || 'prospecting',
    estimated_value: amount,
    currency: value(formData, 'currency', 3).toUpperCase() || 'IRR',
    probability,
    expected_close_on: value(formData, 'expectedCloseOn', 10) || null,
    assigned_to: claims.sub,
    created_by: claims.sub,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}

export async function createCrmActivity(formData) {
  const claims = await requireRole(['sales_manager', 'sales']);
  const contactId = value(formData, 'contactId', 50);
  const subject = value(formData, 'subject', 180);
  if (!contactId || !subject) throw new Error('مخاطب و عنوان پیگیری الزامی است.');
  const dueRaw = value(formData, 'dueAt', 40);
  const supabase = await createClient();
  const { error } = await supabase.from('crm_activities').insert({
    contact_id: contactId,
    activity_type: value(formData, 'activityType', 20) || 'call',
    subject,
    details: value(formData, 'details', 2000) || null,
    due_at: dueRaw ? new Date(dueRaw).toISOString() : null,
    assigned_to: claims.sub,
    created_by: claims.sub,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}

export async function updateCrmContactStage(formData) {
  await requireRole(['sales_manager', 'sales']);
  const contactId = value(formData, 'contactId', 50);
  const stage = value(formData, 'stage', 30);
  const allowed = ['new', 'contacted', 'qualified', 'customer', 'inactive'];
  if (!contactId || !allowed.includes(stage)) throw new Error('مرحله مخاطب معتبر نیست.');
  const supabase = await createClient();
  const { error } = await supabase.from('crm_contacts').update({ lifecycle_stage: stage, updated_at: new Date().toISOString() }).eq('id', contactId);
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}

export async function completeCrmActivity(formData) {
  await requireRole(['sales_manager', 'sales']);
  const activityId = value(formData, 'activityId', 50);
  if (!activityId) throw new Error('شناسه پیگیری معتبر نیست.');
  const supabase = await createClient();
  const { error } = await supabase.from('crm_activities').update({ status: 'completed', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', activityId);
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}
