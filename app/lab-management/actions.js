'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value=(formData,key,max=2000)=>String(formData.get(key)||'').trim().slice(0,max);
async function authorizedLabManager(supabase,userId,organizationId){
  const {data,error}=await supabase.from('organization_members').select('id')
    .eq('organization_id',organizationId).eq('user_id',userId)
    .eq('membership_status','active').in('member_role',['lab_manager','owner','org_admin']).maybeSingle();
  if(error||!data) throw new Error('مجوز فعال مدیریت آزمایشگاه در این سازمان یافت نشد.');
}

export async function addEquipmentToOrganization(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const organizationId=value(formData,'organizationId',50),equipmentId=value(formData,'equipmentId',50);
  if(!organizationId||!equipmentId) throw new Error('سازمان و تجهیز مرجع را انتخاب کنید.');
  await authorizedLabManager(supabase,claims.sub,organizationId);
  const {error}=await supabase.from('organization_equipment_inventory').insert({
    organization_id:organizationId,equipment_id:equipmentId,
    asset_tag:value(formData,'assetTag',100)||null,location:value(formData,'location',160)||null,
    condition_status:value(formData,'conditionStatus',30)||'available',
    acquired_at:value(formData,'acquiredAt',10)||null,notes:value(formData,'notes',2000)||null,added_by:claims.sub
  });
  if(error) throw new Error(error.message);
  revalidatePath('/lab-management');
}

export async function addMaterialToOrganization(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const organizationId=value(formData,'organizationId',50),materialId=value(formData,'materialId',50);
  const quantity=Number(value(formData,'quantity',40));
  const unit=value(formData,'unit',40);
  if(!organizationId||!materialId||!Number.isFinite(quantity)||quantity<0||!unit) throw new Error('اطلاعات موجودی ماده معتبر نیست.');
  await authorizedLabManager(supabase,claims.sub,organizationId);
  const {error}=await supabase.from('organization_material_inventory').insert({
    organization_id:organizationId,material_id:materialId,quantity,unit,
    lot_number:value(formData,'lotNumber',100)||null,expires_on:value(formData,'expiresOn',10)||null,
    storage_location:value(formData,'storageLocation',160)||null,added_by:claims.sub
  });
  if(error) throw new Error(error.message);
  revalidatePath('/lab-management');
}

export async function updateEquipmentCondition(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const id=value(formData,'inventoryId',50),condition=value(formData,'conditionStatus',30);
  if(!id||!['available','maintenance','reserved','retired'].includes(condition)) throw new Error('وضعیت تجهیز معتبر نیست.');
  const {data:item,error:readError}=await supabase.from('organization_equipment_inventory').select('id,organization_id').eq('id',id).maybeSingle();
  if(readError||!item) throw new Error('تجهیز یافت نشد یا دسترسی ندارید.');
  await authorizedLabManager(supabase,claims.sub,item.organization_id);
  const {error}=await supabase.from('organization_equipment_inventory').update({condition_status:condition,updated_at:new Date().toISOString()}).eq('id',id);
  if(error) throw new Error(error.message);
  revalidatePath('/lab-management');
}

export async function reviewEquipmentReservation(formData){
  const claims=await requireUser(); const supabase=await createClient();
  const id=value(formData,'reservationId',50),status=value(formData,'decision',20);
  if(!id||!['approved','rejected'].includes(status)) throw new Error('تصمیم رزرو معتبر نیست.');
  const {data:reservation,error:readError}=await supabase.from('equipment_reservations')
    .select('id,inventory_item_id').eq('id',id).maybeSingle();
  if(readError||!reservation) throw new Error('درخواست رزرو یافت نشد یا دسترسی ندارید.');
  const {data:item,error:itemError}=await supabase.from('organization_equipment_inventory')
    .select('organization_id').eq('id',reservation.inventory_item_id).maybeSingle();
  if(itemError||!item) throw new Error('تجهیز رزروشده یافت نشد.');
  await authorizedLabManager(supabase,claims.sub,item.organization_id);
  const {error}=await supabase.from('equipment_reservations').update({
    status,reviewed_by:claims.sub,reviewed_at:new Date().toISOString()
  }).eq('id',id).eq('status','requested');
  if(error) throw new Error(error.message);
  revalidatePath('/lab-management');
}
