'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value=(formData,key,max=200)=>String(formData.get(key)||'').trim().slice(0,max);
async function requireFinanceMembership(supabase,userId,organizationId){
  const {data,error}=await supabase.from('organization_members').select('id')
    .eq('organization_id',organizationId).eq('user_id',userId).eq('membership_status','active')
    .in('member_role',['billing_manager','owner','org_admin']).maybeSingle();
  if(error||!data) throw new Error('عضویت مالی فعال در این سازمان یافت نشد.');
}

export async function createOrganizationFinancePeriod(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const organizationId=value(formData,'organizationId',50),name=value(formData,'periodName',120);
  const startsOn=value(formData,'startsOn',10),endsOn=value(formData,'endsOn',10);
  if(!organizationId||!name||!startsOn||!endsOn||endsOn<startsOn) throw new Error('نام و بازه دوره مالی معتبر نیست.');
  await requireFinanceMembership(supabase,claims.sub,organizationId);
  const {error}=await supabase.rpc('create_finance_period',{
    target_name:name,target_start:startsOn,target_end:endsOn,target_organization_id:organizationId
  });
  if(error) throw new Error(error.message);
  revalidatePath('/finance');
}

export async function createOrganizationInvoice(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const organizationId=value(formData,'organizationId',50),orderId=value(formData,'orderId',50);
  const dueOn=value(formData,'dueOn',10)||null;
  if(!organizationId||!orderId) throw new Error('سازمان و سفارش معتبر را انتخاب کنید.');
  await requireFinanceMembership(supabase,claims.sub,organizationId);
  const {data:order,error:orderError}=await supabase.from('product_orders')
    .select('id,organization_id').eq('id',orderId).eq('organization_id',organizationId).maybeSingle();
  if(orderError||!order) throw new Error('سفارش در محدوده سازمان مجاز یافت نشد.');
  const {error}=await supabase.rpc('create_sales_invoice_from_order',{
    target_order_type:'product',target_order_id:orderId,target_due_on:dueOn
  });
  if(error) throw new Error(error.message);
  revalidatePath('/finance');
}

export async function postOrganizationInvoice(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const invoiceId=value(formData,'invoiceId',50);
  if(!invoiceId) throw new Error('شناسه فاکتور معتبر نیست.');
  const {data:invoice,error:readError}=await supabase.from('sales_invoices')
    .select('id,organization_id,status').eq('id',invoiceId).maybeSingle();
  if(readError||!invoice?.organization_id) throw new Error('فاکتور سازمانی یافت نشد.');
  await requireFinanceMembership(supabase,claims.sub,invoice.organization_id);
  const {error}=await supabase.rpc('post_sales_invoice',{target_invoice_id:invoiceId});
  if(error) throw new Error(error.message);
  revalidatePath('/finance');
}
