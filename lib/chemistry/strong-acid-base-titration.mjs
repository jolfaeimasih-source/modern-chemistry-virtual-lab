const WATER_PKW = 14;

function positiveFinite(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new RangeError(`${label} باید عددی بزرگ‌تر از صفر باشد.`);
  return number;
}

/**
 * Ideal strong monoprotic acid/strong base titration at 25 °C.
 * Concentrations are mol/L and volumes are mL.
 */
export function calculateStrongAcidBaseTitration({ acidConcentration, acidVolumeMl, baseConcentration, addedBaseVolumeMl }) {
  const ca = positiveFinite(acidConcentration, 'غلظت اسید');
  const va = positiveFinite(acidVolumeMl, 'حجم اسید');
  const cb = positiveFinite(baseConcentration, 'غلظت باز');
  const vb = Number(addedBaseVolumeMl);
  if (!Number.isFinite(vb) || vb < 0) throw new RangeError('حجم باز افزوده‌شده باید صفر یا بیشتر باشد.');

  const acidMoles = ca * va / 1000;
  const baseMoles = cb * vb / 1000;
  const totalVolumeL = (va + vb) / 1000;
  const equivalenceVolumeMl = acidMoles / cb * 1000;
  const delta = acidMoles - baseMoles;
  const epsilon = Math.max(acidMoles, baseMoles, 1) * 1e-12;
  let pH;
  let region;

  if (delta > epsilon) {
    pH = -Math.log10(delta / totalVolumeL);
    region = 'before';
  } else if (delta < -epsilon) {
    const hydroxideConcentration = -delta / totalVolumeL;
    pH = WATER_PKW + Math.log10(hydroxideConcentration);
    region = 'after';
  } else {
    pH = WATER_PKW / 2;
    region = 'equivalence';
  }

  return { pH, region, acidMoles, baseMoles, totalVolumeMl: va + vb, equivalenceVolumeMl };
}

export function calculateNaOHPreparationMass({ concentrationMolL, finalVolumeMl, purityFraction = 1 }) {
  const concentration = positiveFinite(concentrationMolL, 'غلظت محلول');
  const volumeMl = positiveFinite(finalVolumeMl, 'حجم نهایی');
  const purity = Number(purityFraction);
  if (!Number.isFinite(purity) || purity <= 0 || purity > 1) {
    throw new RangeError('کسر خلوص باید بیشتر از صفر و حداکثر برابر یک باشد.');
  }
  const molarMassNaOH = 40;
  return (concentration * volumeMl / 1000 * molarMassNaOH) / purity;
}

export function buildTitrationCurve(parameters, maximumAddedVolumeMl, samples = 100) {
  const maximum = Number(maximumAddedVolumeMl);
  if (!Number.isFinite(maximum) || maximum < 0 || !Number.isInteger(samples) || samples < 2) {
    throw new RangeError('دامنه و تعداد نقاط نمودار معتبر نیست.');
  }
  return Array.from({ length: samples + 1 }, (_, index) => {
    const addedBaseVolumeMl = maximum * index / samples;
    return { addedBaseVolumeMl, ...calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl }) };
  });
}
