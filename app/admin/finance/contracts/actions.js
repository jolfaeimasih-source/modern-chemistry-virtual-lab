'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createSupplierContract(formData) {
  await requireRole(['admin']);
  const supplierId = String(formData.get('supplierId') || '');
  const contractNumber = String(formData.get('contractNumber') || '').trim().slice(0, 80);
  const title = String(formData.get('title') || '').trim().slice(0, 200);
  const currency = String(formData.get('currency') || 'IRR').trim().toUpperCase();
  const startsOn = String(formData.get('startsOn') || '').trim() || null;
  const endsOn = String(formData.get('endsOn') || '').trim() || null;
  const valueRaw = String(formData.get('committedValue') || '').trim();
  const committedValue = valueRaw ? Number(valueRaw) : null;
  const paymentTerms = String(formData.get('paymentTerms') || '').trim().slice(0, 2000) || null;
  const deliveryTerms = String(formData.get('deliveryTerms') || '').trim().slice(0, 2000) || null;
  const summary = String(formData.get('summary') || '').trim().slice(0, 4000);

  if (!uuidPattern.test(supplierId)) throw new Error('تأمین‌کننده انتخاب‌شده معتبر نیست.');
  if (!contractNumber || !title) throw new Error('شماره و عنوان قرارداد الزامی است.');
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('کد ارز باید سه حرف انگلیسی باشد.');
  if (committedValue !== null && (!Number.isFinite(committedValue) || committedValue < 0)) {
    throw new Error('مبلغ تعهد باید عددی و غیرمنفی باشد.');
  }
  if (startsOn && endsOn && endsOn < startsOn) throw new Error('تاریخ پایان نمی‌تواند پیش از تاریخ شروع باشد.');

  const supabase = await createClient();
  const { error } = await supabase.from('supplier_contracts').insert({
    supplier_id: supplierId,
    contract_number: contractNumber,
    title,
    status: 'draft',
    currency,
    starts_on: startsOn,
    ends_on: endsOn,
    committed_value: committedValue,
    payment_terms: paymentTerms,
    delivery_terms: deliveryTerms,
    terms: summary ? { summary } : {},
  });

  if (error) {
    console.error('Supplier contract creation failed:', error);
    if (error.code === '23505') throw new Error('شماره قرارداد تکراری است.');
    throw new Error('ثبت پیش‌نویس قرارداد انجام نشد. دسترسی مدیر کل و اطلاعات تأمین‌کننده را بررسی کنید.');
  }

  revalidatePath('/admin/finance');
  revalidatePath('/admin/finance/contracts');
}
