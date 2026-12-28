import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTitrationCurve, calculateStrongAcidBaseTitration } from '../lib/chemistry/strong-acid-base-titration.mjs';

const base = { acidConcentration: 0.1, acidVolumeMl: 25, baseConcentration: 0.1 };

test('پیش از هم‌ارزی: غلظت H+ با حجم کل محاسبه می‌شود', () => {
  const point = calculateStrongAcidBaseTitration({ ...base, addedBaseVolumeMl: 10 });
  assert.equal(point.region, 'before');
  assert.ok(Math.abs(point.totalVolumeMl - 35) < 1e-12);
  assert.ok(Math.abs(point.pH - 1.367976786) < 1e-8);
  assert.ok(Math.abs(point.equivalenceVolumeMl - 25) < 1e-12);
});

test('در هم‌ارزی اسید قوی و باز قوی در ۲۵ درجه pH برابر ۷ است', () => {
  const point = calculateStrongAcidBaseTitration({ ...base, addedBaseVolumeMl: 25 });
  assert.equal(point.region, 'equivalence');
  assert.equal(point.pH, 7);
  assert.ok(Math.abs(point.totalVolumeMl - 50) < 1e-12);
});

test('پس از هم‌ارزی: غلظت OH- اضافی با حجم کل محاسبه می‌شود', () => {
  const point = calculateStrongAcidBaseTitration({ ...base, addedBaseVolumeMl: 30 });
  assert.equal(point.region, 'after');
  assert.ok(Math.abs(point.pH - 11.958607315) < 1e-8);
  assert.equal(point.totalVolumeMl, 55);
});

test('منحنی شامل نقطه آغاز و انتهای واقعی دامنه است', () => {
  const curve = buildTitrationCurve(base, 50, 20);
  assert.equal(curve.length, 21);
  assert.equal(curve[0].addedBaseVolumeMl, 0);
  assert.equal(curve.at(-1).addedBaseVolumeMl, 50);
});

test('جرم نظری NaOH برای تهیه محلول از غلظت و حجم نهایی محاسبه می‌شود', async () => {
  const { calculateNaOHPreparationMass } = await import('../lib/chemistry/strong-acid-base-titration.mjs');
  assert.ok(Math.abs(calculateNaOHPreparationMass({ concentrationMolL: 0.1, finalVolumeMl: 100 }) - 0.4) < 1e-12);
  assert.ok(Math.abs(calculateNaOHPreparationMass({ concentrationMolL: 0.1, finalVolumeMl: 100, purityFraction: 0.8 }) - 0.5) < 1e-12);
  assert.throws(() => calculateNaOHPreparationMass({ concentrationMolL: 0.1, finalVolumeMl: 100, purityFraction: 0 }), RangeError);
});

test('ورودی فیزیکی نامعتبر رد می‌شود', () => {
  assert.throws(() => calculateStrongAcidBaseTitration({ ...base, addedBaseVolumeMl: -1 }), RangeError);
  assert.throws(() => calculateStrongAcidBaseTitration({ ...base, acidConcentration: 0 }), RangeError);
});
