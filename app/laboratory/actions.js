'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const allowedRoles = ['sales','billing_manager','owner','org_admin','lab_manager','researcher','teacher','student','staff','viewer'];
const allowedStations = ['bench','shelf','hood','instruments','class'];

export async function startVirtualLabSession(stationKey) {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  if (!allowedRoles.includes(role)) throw new Error('نقش حساب شما مجوز ورود به آزمایشگاه مجازی را ندارد.');
  if (!allowedStations.includes(stationKey)) throw new Error('ایستگاه انتخاب‌شده معتبر نیست.');
  const supabase = await createClient();
  const { data: activeSession } = await supabase.from('virtual_lab_sessions').select('id').eq('user_id', claims.sub).eq('status', 'active').order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (activeSession?.id) return { id: activeSession.id, resumed: true };
  const { data, error } = await supabase.from('virtual_lab_sessions').insert({
    user_id: claims.sub,
    role_key: role,
    station_key: stationKey,
    status: 'active',
    session_data: { scene_version: 'webgl-lab-v1', entry_point: 'laboratory' },
  }).select('id').single();
  if (error) throw new Error(error.message);
  revalidatePath('/laboratory');
  return { id: data.id };
}

export async function finishVirtualLabSession(sessionId) {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  if (!allowedRoles.includes(role)) throw new Error('نقش حساب شما مجوز این عملیات را ندارد.');
  if (typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId)) throw new Error('شناسه جلسه معتبر نیست.');
  const supabase = await createClient();
  const { data, error } = await supabase.from('virtual_lab_sessions').update({
    status: 'completed',
    ended_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq('id', sessionId).eq('user_id', claims.sub).eq('status', 'active').select('id').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('جلسه فعال یافت نشد یا دسترسی آن متعلق به حساب شما نیست.');
  revalidatePath('/laboratory');
  return { success: true };
}
