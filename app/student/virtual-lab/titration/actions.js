'use server';

import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';

const isUuid = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

function validParameters(value) {
  return value && finite(value.acidConcentration) && value.acidConcentration > 0 &&
    finite(value.acidVolumeMl) && value.acidVolumeMl > 0 &&
    finite(value.baseConcentration) && value.baseConcentration > 0 &&
    finite(value.stepVolumeMl) && value.stepVolumeMl > 0 && value.stepVolumeMl <= 5;
}

function validObservations(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= 2000 &&
    value.every((point) => point && finite(point.addedBaseVolumeMl) && point.addedBaseVolumeMl >= 0 &&
      finite(point.pH) && point.pH >= 0 && point.pH <= 14 &&
      ['before', 'equivalence', 'after'].includes(point.region));
}

export async function createTitrationRun(parameters, firstObservation) {
  const claims = await requireRole(['student']);
  if (!validParameters(parameters) || !validObservations([firstObservation]) || firstObservation.addedBaseVolumeMl !== 0) {
    return { error: 'پارامترهای آغاز آزمایش معتبر نیستند.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from('virtual_experiment_runs').insert({
    user_id: claims.sub,
    experiment_slug: 'strong-acid-base-titration',
    status: 'in_progress',
    parameters,
    observations: [firstObservation],
  }).select('id').single();
  if (error) return { error: 'ذخیره آزمایش ناموفق بود. اتصال و مجوز پایگاه داده را بررسی کنید.' };
  return { id: data.id };
}

export async function updateTitrationRun(runId, observations, status) {
  const claims = await requireRole(['student']);
  if (!isUuid(runId) || !validObservations(observations) || !['in_progress', 'paused', 'completed'].includes(status)) {
    return { error: 'داده‌های ثبت آزمایش معتبر نیستند.' };
  }
  const supabase = await createClient();
  const completedAt = status === 'completed' ? new Date().toISOString() : null;
  const { data, error } = await supabase.from('virtual_experiment_runs')
    .update({ observations, status, updated_at: new Date().toISOString(), completed_at: completedAt })
    .eq('id', runId).eq('user_id', claims.sub).select('id').maybeSingle();
  if (error || !data) return { error: 'ذخیره تغییرات آزمایش انجام نشد.' };
  return { success: true };
}
