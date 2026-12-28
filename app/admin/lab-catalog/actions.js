'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const value=(formData,key,max=2000)=>String(formData.get(key)||'').trim().slice(0,max);

export async function createEquipmentCatalogItem(formData) {
  await requireRole(['admin']);
  const name=value(formData,'name',160), category=value(formData,'category',80);
  if(!name||!category) throw new Error('نام و دسته‌بندی تجهیز الزامی است.');
  const supabase=await createClient();
  const {error}=await supabase.from('equipment_catalog').insert({
    name,category,manufacturer:value(formData,'manufacturer',120)||null,
    model:value(formData,'model',120)||null,description:value(formData,'description',2000)||null,
    simulation_class:value(formData,'simulationClass',80)||null,active:true
  });
  if(error) throw new Error(error.message);
  revalidatePath('/admin/lab-catalog');
  revalidatePath('/lab-management');
}

export async function createMaterialCatalogItem(formData) {
  await requireRole(['admin']);
  const name=value(formData,'name',160);
  if(!name) throw new Error('نام ماده الزامی است.');
  const supabase=await createClient();
  const {error}=await supabase.from('materials_catalog').insert({
    name,cas_number:value(formData,'casNumber',80)||null,
    chemical_formula:value(formData,'formula',120)||null,
    grade:value(formData,'grade',80)||null,hazard_class:value(formData,'hazardClass',120)||null,
    sds_url:value(formData,'sdsUrl',1000)||null,description:value(formData,'description',2000)||null,active:true
  });
  if(error) throw new Error(error.message);
  revalidatePath('/admin/lab-catalog');
  revalidatePath('/lab-management');
}
