'use server';

import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';
import { calculateStrongAcidBaseTitration } from '../../../../lib/chemistry/strong-acid-base-titration.mjs';

const isUuid = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

function validParameters(value) {
  return value && finite(value.acidConcentration) && value.acidConcentration >= 0.001 && value.acidConcentration <= 5 &&
    finite(value.acidVolumeMl) && value.acidVolumeMl >= 1 && value.acidVolumeMl <= 250 &&
    finite(value.baseConcentration) && value.baseConcentration >= 0.001 && value.baseConcentration <= 5 &&
    finite(value.stepVolumeMl) && value.stepVolumeMl >= 0.05 && value.stepVolumeMl <= 5;
}

function measuredPoint(parameters, addedBaseVolumeMl) {
  const result = calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl });
  return { addedBaseVolumeMl, pH: result.pH, region: result.region };
}

function validVolumeSequence(value, parameters) {
  return Array.isArray(value) && value.length > 0 && value.length <= 2000 &&
    value.every((point, index) => point && finite(point.addedBaseVolumeMl) && point.addedBaseVolumeMl >= 0 &&
      (index === 0 ? point.addedBaseVolumeMl === 0 : point.addedBaseVolumeMl > value[index - 1].addedBaseVolumeMl) &&
      (index === 0 || point.addedBaseVolumeMl - value[index - 1].addedBaseVolumeMl <= parameters.stepVolumeMl + 1e-7));
}

export async function createTitrationRun(parameters, firstObservation) {
  const claims = await requireRole(['student']);
  if (!validParameters(parameters) || !firstObservation || firstObservation.addedBaseVolumeMl !== 0) {
    return { error: 'پارامترهای آغاز آزمایش معتبر نیستند.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from('virtual_experiment_runs').insert({
    user_id: claims.sub,
    experiment_slug: 'strong-acid-base-titration',
    status: 'in_progress',
    parameters,
    observations: [measuredPoint(parameters, 0)],
  }).select('id').single();
  if (error) return { error: 'ذخیره آزمایش ناموفق بود. اتصال و مجوز پایگاه داده را بررسی کنید.' };
  return { id: data.id };
}

export async function updateTitrationRun(runId, observations, status) {
  const claims = await requireRole(['student']);
  if (!isUuid(runId) || !Array.isArray(observations) || observations.length > 2000 ||
      !['in_progress', 'paused', 'completed'].includes(status)) {
    return { error: 'داده‌های ثبت آزمایش معتبر نیستند.' };
  }
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from('virtual_experiment_runs')
    .select('parameters, observations, status').eq('id', runId).eq('user_id', claims.sub).maybeSingle();
  if (readError || !current || current.status === 'completed' || !validParameters(current.parameters) ||
      !validVolumeSequence(observations, current.parameters) || observations.length < current.observations.length ||
      current.observations.some((point, index) => point.addedBaseVolumeMl !== observations[index].addedBaseVolumeMl)) {
    return { error: 'اجرای آزمایش در دسترس نیست یا داده‌ها با سوابق ثبت‌شده سازگار نیستند.' };
  }

  const trustedObservations = observations.map((point) => measuredPoint(current.parameters, point.addedBaseVolumeMl));
  const completedAt = status === 'completed' ? new Date().toISOString() : null;
  const { data, error } = await supabase.from('virtual_experiment_runs')
    .update({ observations: trustedObservations, status, updated_at: new Date().toISOString(), completed_at: completedAt })
    .eq('id', runId).eq('user_id', claims.sub).select('id').maybeSingle();
  if (error || !data) return { error: 'ذخیره تغییرات آزمایش انجام نشد.' };
  return { success: true };
}
