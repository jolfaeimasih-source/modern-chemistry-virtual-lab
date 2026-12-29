'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value = (formData, key, max = 2000) => String(formData.get(key) || '').trim().slice(0, max);

export async function createCrmContact(formData) {
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
  const fullName = value(formData, 'fullName', 160);
  if (!fullName) throw new Error('نام مخاطب الزامی است.');
  const supabase = await createClient();
  const companyName = value(formData, 'companyName', 200) || null;
  let accountId = null;
  if (companyName) {
    const normalizedName = companyName.normalize('NFKC')
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
      .replace(/\s+/g, ' ').trim().toLocaleLowerCase('fa');
    const { data: existingAccount, error: accountLookupError } = await supabase
      .from('crm_accounts').select('id').eq('normalized_name', normalizedName).maybeSingle();
    if (accountLookupError) throw new Error(accountLookupError.message);
    accountId = existingAccount?.id || null;
    if (!accountId) {
      const { data: createdAccount, error: accountCreateError } = await supabase
        .from('crm_accounts')
        .insert({ name: companyName, assigned_to: claims.sub, created_by: claims.sub })
        .select('id').single();
      if (accountCreateError?.code === '23505') {
        const { data: racedAccount, error: racedLookupError } = await supabase
          .from('crm_accounts').select('id').eq('normalized_name', normalizedName).maybeSingle();
        if (racedLookupError || !racedAccount) throw new Error(racedLookupError?.message || 'پرونده شرکت هم‌زمان ایجاد شد؛ دوباره تلاش کنید.');
        accountId = racedAccount.id;
      } else if (accountCreateError) {
        throw new Error(accountCreateError.message);
      } else {
        accountId = createdAccount.id;
      }
    }
  }
  const { error } = await supabase.from('crm_contacts').insert({
    full_name: fullName,
    company_name: companyName,
    account_id: accountId,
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
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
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
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
  const contactId = value(formData, 'contactId', 50);
  const subject = value(formData, 'subject', 180);
  if (!contactId || !subject) throw new Error('مخاطب و عنوان پیگیری الزامی است.');
  const dueRaw = value(formData, 'dueAt', 40);
  const interactionRaw = value(formData, 'interactionAt', 40);
  const recurrenceDays = Number(value(formData, 'recurrenceDays', 4) || 0);
  const status = value(formData, 'status', 20) || 'completed';
  if (!['completed','pending'].includes(status)) throw new Error('وضعیت ارتباط معتبر نیست.');
  if (![0,1,3,7,14,30,90].includes(recurrenceDays)) throw new Error('بازه تکرار یادآوری معتبر نیست.');
  if (recurrenceDays > 0 && !dueRaw) throw new Error('برای یادآوری دوره‌ای باید موعد بعدی تعیین شود.');
  const supabase = await createClient();
  const { data: actorProfile } = await supabase.from('profiles').select('full_name').eq('id', claims.sub).maybeSingle();
  const actorName = actorProfile?.full_name || 'کارشناس فروش';
  const { error } = await supabase.from('crm_activities').insert({
    contact_id: contactId,
    activity_type: value(formData, 'activityType', 20) || 'call',
    subject,
    details: value(formData, 'details', 5000) || null,
    outcome: value(formData, 'outcome', 500) || null,
    offered_items: value(formData, 'offeredItems', 1000) || null,
    interaction_at: interactionRaw ? new Date(interactionRaw).toISOString() : (status === 'completed' ? new Date().toISOString() : null),
    due_at: dueRaw ? new Date(dueRaw).toISOString() : null,
    recurrence_interval_days: recurrenceDays || null,
    status,
    completed_at: status === 'completed' ? new Date().toISOString() : null,
    assigned_to: claims.sub,
    created_by: claims.sub,
    assigned_to_name: actorName,
    created_by_name: actorName,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}

export async function updateCrmContactStage(formData) {
  await requireRole(['admin', 'sales_manager', 'sales']);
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
  const claims = await requireRole(['admin', 'sales_manager', 'sales']);
  const activityId = value(formData, 'activityId', 50);
  if (!activityId) throw new Error('شناسه پیگیری معتبر نیست.');
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from('crm_activities').select('id,contact_id,opportunity_id,subject,details,outcome,offered_items,recurrence_interval_days,assigned_to,assigned_to_name,created_by_name').eq('id', activityId).single();
  if (readError) throw new Error(readError.message);
  const now = new Date();
  const { error } = await supabase.from('crm_activities').update({ status: 'completed', completed_at: now.toISOString(), interaction_at: now.toISOString(), updated_at: now.toISOString() }).eq('id', activityId);
  if (!error && current.recurrence_interval_days) {
    const nextDue = new Date(now.getTime() + Number(current.recurrence_interval_days) * 86400000);
    const { error: nextError } = await supabase.from('crm_activities').insert({
      contact_id: current.contact_id, opportunity_id: current.opportunity_id,
      activity_type: 'task', subject: 'پیگیری دوره‌ای: ' + current.subject,
      details: current.details, outcome: current.outcome, offered_items: current.offered_items,
      due_at: nextDue.toISOString(), recurrence_interval_days: current.recurrence_interval_days,
      assigned_to: current.assigned_to, created_by: claims.sub, assigned_to_name: current.assigned_to_name, created_by_name: current.created_by_name, status: 'pending'
    });
    if (nextError) throw new Error(nextError.message);
  }
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}


export async function reviewMarketLead(formData) {
  await requireRole(['admin', 'sales_manager', 'sales']);
  const researchId = value(formData, 'researchId', 50);
  const decision = value(formData, 'decision', 20);
  const reviewNote = value(formData, 'reviewNote', 2000);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(researchId)
      || !['approved', 'rejected'].includes(decision)) {
    throw new Error('اطلاعات بررسی سرنخ معتبر نیست.');
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('review_market_research_lead', {
    target_research_id: researchId,
    decision,
    review_note: reviewNote || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
}
