'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const value = (formData, key, max = 2000) => String(formData.get(key) || '').trim().slice(0, max);

function accountFields(formData) {
  const name = value(formData, 'name', 200);
  const website = value(formData, 'website', 500);
  const countryCode = value(formData, 'countryCode', 2).toUpperCase() || 'IR';
  if (name.length < 2) throw new Error('نام شرکت باید حداقل دو نویسه باشد.');
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new Error('کد کشور معتبر نیست.');
  if (website) {
    let url;
    try { url = new URL(website); } catch { throw new Error('نشانی وب‌سایت معتبر نیست.'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('وب‌سایت شرکت باید نشانی HTTPS معتبر باشد.');
  }
  const status = value(formData, 'lifecycleStatus', 30) || 'prospect';
  if (!['prospect','active_customer','inactive','partner'].includes(status)) throw new Error('وضعیت شرکت معتبر نیست.');
  return {
    name,
    legal_name: value(formData, 'legalName', 240) || null,
    website: website || null,
    industry: value(formData, 'industry', 120) || null,
    customer_segment: value(formData, 'customerSegment', 80) || null,
    country_code: countryCode,
    region: value(formData, 'region', 120) || null,
    city: value(formData, 'city', 120) || null,
    address: value(formData, 'address', 1000) || null,
    phone: value(formData, 'phone', 40) || null,
    email: value(formData, 'email', 254).toLowerCase() || null,
    lifecycle_status: status,
    notes: value(formData, 'notes', 5000) || null,
  };
}

export async function createCrmAccount(formData) {
  const claims = await requireRole(['admin','sales_manager','sales']);
  const supabase = await createClient();
  const { error } = await supabase.from('crm_accounts').insert({
    ...accountFields(formData),
    assigned_to: claims.sub,
    created_by: claims.sub,
  });
  if (error?.code === '23505') throw new Error('این شرکت قبلاً در دفتر شرکت‌ها ثبت شده است.');
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
  revalidatePath('/sales/accounts');
}

export async function updateCrmAccount(formData) {
  await requireRole(['admin','sales_manager','sales']);
  const accountId = value(formData, 'accountId', 50);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(accountId)) {
    throw new Error('شناسه پرونده شرکت معتبر نیست.');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('crm_accounts').update({
    ...accountFields(formData),
    updated_at: new Date().toISOString(),
  }).eq('id', accountId);
  if (error?.code === '23505') throw new Error('شرکت دیگری با همین نام استاندارد ثبت شده است.');
  if (error) throw new Error(error.message);
  revalidatePath('/sales');
  revalidatePath('/sales/accounts');
  revalidatePath(`/sales/accounts/${accountId}`);
}
