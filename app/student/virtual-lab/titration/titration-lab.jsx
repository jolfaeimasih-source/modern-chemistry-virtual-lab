'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Lab3DScene from '../../../laboratory/lab-first-person-scene';
import { calculateNaOHPreparationMass, calculateStrongAcidBaseTitration } from '../../../../lib/chemistry/strong-acid-base-titration.mjs';
import { createTitrationRun, updateTitrationRun } from './actions';

const initialParameters = { acidConcentration: 0.1, acidVolumeMl: 25, baseConcentration: 0.1, stepVolumeMl: 0.5 };
const fmt = (value, digits = 2) => Number(value).toLocaleString('fa-IR', { maximumFractionDigits: digits });

function TitrationChart({ observations, equivalenceVolumeMl }) {
  const maxX = Math.max(equivalenceVolumeMl * 1.8, observations.at(-1)?.addedBaseVolumeMl ?? 0, 1);
  const points = observations.map((point) => ({
    x: 54 + point.addedBaseVolumeMl / maxX * 490,
    y: 200 - point.pH / 14 * 170,
  }));
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const eqX = 54 + equivalenceVolumeMl / maxX * 490;
  return <div className="lab-chart-wrap">
    <svg className="lab-chart" viewBox="0 0 590 250" role="img" aria-label="نمودار pH اندازه‌گیری‌شده بر حسب حجم باز افزوده‌شده">
      {[0, 2, 4, 6, 8, 10, 12, 14].map((tick) => {
        const y = 200 - tick / 14 * 170;
        return <g key={tick}><line x1="54" y1={y} x2="544" y2={y} className="lab-grid-line"/><text x="42" y={y + 4} textAnchor="end" className="lab-axis-label">{tick}</text></g>;
      })}
      <line x1="54" y1="30" x2="54" y2="200" className="lab-axis-line"/><line x1="54" y1="200" x2="544" y2="200" className="lab-axis-line"/>
      <line x1={eqX} y1="30" x2={eqX} y2="200" className="lab-equivalence-line"/>
      <text x={Math.min(eqX + 6, 465)} y="24" className="lab-axis-label">هم‌ارزی: {fmt(equivalenceVolumeMl)} mL</text>
      {points.length > 1 && <path d={path} className="lab-data-path"/>}
      {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="4" className="lab-data-point"/>)}
      <text x="300" y="235" textAnchor="middle" className="lab-axis-label">حجم باز افزوده‌شده (mL)</text>
      <text x="15" y="115" textAnchor="middle" transform="rotate(-90 15 115)" className="lab-axis-label">pH</text>
      <text x="54" y="218" className="lab-axis-label">۰</text><text x="544" y="218" textAnchor="end" className="lab-axis-label">{fmt(maxX)}</text>
    </svg>
    <p className="lab-chart-caption">هر نقطه از محاسبه شیمیایی همان گام به دست آمده و در سوابق آزمایش ثبت شده است.</p>
  </div>;
}

export default function TitrationLab({ recentRuns }) {
  const [parameters, setParameters] = useState(initialParameters);
  const [run, setRun] = useState(null);
  const [observations, setObservations] = useState([]);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [sceneInteractionMessage, setSceneInteractionMessage] = useState('برای شروع، آزمایش را آغاز کنید؛ سپس نمونه را با پیپت منتقل و با همزن یکنواخت کنید.');
  const [sampleTransferred, setSampleTransferred] = useState(false);
  const [sampleMixed, setSampleMixed] = useState(false);
  const [weighingNote, setWeighingNote] = useState('جرم نظری NaOH پس از تعامل با ترازو نمایش داده می‌شود.');
  const [reagentPrepared, setReagentPrepared] = useState(false);
  const titrationSceneEnvironment = useMemo(() => ({
    id: 'strong-acid-base-titration',
    title: 'ایستگاه تیتراسیون اسید و باز',
    stationKey: 'bench',
    equipment: ['پیپت حجمی', 'ترازوی تحلیلی', 'همزن مغناطیسی', 'بورت آزمایشگاهی', 'pH متر'],
    safety: 'این محیط صرفاً شبیه‌سازی آموزشی است؛ هیچ ماده فیزیکی جابه‌جا نمی‌شود.',
  }), []);

  const equivalenceVolumeMl = parameters.acidConcentration * parameters.acidVolumeMl / parameters.baseConcentration;
  const last = observations.at(-1);
  const reagentState = last ? calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl: last.addedBaseVolumeMl }) : null;

  function changeParameter(key, value) {
    setParameters((previous) => ({ ...previous, [key]: Number(value) }));
    if (key === 'baseConcentration') {
      setWeighingNote('جرم نظری NaOH پس از تعامل با ترازو نمایش داده می‌شود.');
      setReagentPrepared(false);
    }
  }

  async function begin() {
    if (!reagentPrepared) {
      setSceneInteractionMessage('ابتدا با ترازوی تحلیلی جرم نظری NaOH را محاسبه و مرحله آماده‌سازی تیترکننده را تکمیل کنید.');
      return;
    }
    setError(''); setNotice('');
    const first = calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl: 0 });
    setBusy(true); busyRef.current = true;
    let result;
    try {
      result = await createTitrationRun(parameters, { addedBaseVolumeMl: 0, pH: first.pH, region: first.region });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ثبت اجرای آزمایش ناموفق بود.');
      return;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    if (result.error) { setError(result.error); return; }
    setRun({ id: result.id, status: 'in_progress' });
    setSampleTransferred(false); setSampleMixed(false);
    setSceneInteractionMessage('اجرا آغاز شد. ابتدا با پیپت حجم نمونه را به ارلن منتقل کنید.');
    setObservations([{ addedBaseVolumeMl: 0, pH: first.pH, region: first.region }]);
    setRunning(false); setNotice('آزمایش آغاز و در سوابق شما ذخیره شد.');
  }

  async function addStep() {
    if (!run || busyRef.current) return;
    if (!sampleTransferred || !sampleMixed) {
      setSceneInteractionMessage('برای افزودن تیترکننده، ابتدا انتقال نمونه با پیپت و یکنواخت‌سازی با همزن را انجام دهید.');
      return;
    }
    const added = last.addedBaseVolumeMl + parameters.stepVolumeMl;
    if (added > equivalenceVolumeMl * 2.5) { setRunning(false); setNotice('حجم بیشینه این اجرای آزمایش رسید. برای ادامه، آزمایش را از نو با پارامترهای تازه آغاز کنید.'); return; }
    const point = calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl: added });
    const next = [...observations, { addedBaseVolumeMl: added, pH: point.pH, region: point.region }];
    busyRef.current = true; setBusy(true);
    let result;
    try {
      result = await updateTitrationRun(run.id, next, run.status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیره گام آزمایش ناموفق بود.');
      setRunning(false);
      return;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    if (result.error) { setError(result.error); setRunning(false); return; }
    setObservations(next); setError('');
  }

  function handleEquipmentInteract({ label }) {
    const equipment = String(label || '').toLocaleLowerCase('fa');
    if (equipment.includes('ترازو')) {
      const theoreticalMass = calculateNaOHPreparationMass({ concentrationMolL: parameters.baseConcentration, finalVolumeMl: 100 });
      setWeighingNote(`برای تهیه ۱۰۰ میلی‌لیتر NaOH با غلظت ${fmt(parameters.baseConcentration, 3)} مولار، جرم نظری NaOH خالص ${fmt(theoreticalMass, 3)} گرم است. این مقدار محاسباتی است و اصلاح خلوص/جذب رطوبت را شامل نمی‌شود.`);
      setReagentPrepared(true);
      setSceneInteractionMessage('ترازو: جرم نظری ماده برای تهیه محلول تیترکننده محاسبه شد.');
      return true;
    }
    if (equipment.includes('پیپت')) {
      if (!run) { setSceneInteractionMessage('ابتدا آزمایش را شروع کنید؛ سپس پیپت برای انتقال نمونه فعال می‌شود.'); return true; }
      if (run.status === 'completed') { setSceneInteractionMessage('این اجرا پایان یافته است؛ برای انتقال نمونه، اجرای تازه آغاز کنید.'); return true; }
      setSampleTransferred(true);
      setSceneInteractionMessage(`پیپت: ${fmt(parameters.acidVolumeMl)} میلی‌لیتر نمونه اسیدی به‌صورت شبیه‌سازی‌شده به ارلن منتقل شد.`);
      return true;
    }
    if (equipment.includes('همزن')) {
      if (!run) { setSceneInteractionMessage('ابتدا آزمایش را شروع کنید؛ سپس همزن را برای یکنواخت‌سازی نمونه به‌کار ببرید.'); return true; }
      if (!sampleTransferred) { setSceneInteractionMessage('ابتدا نمونه را با پیپت به ارلن منتقل کنید.'); return true; }
      setSampleMixed(true);
      setSceneInteractionMessage('همزن: نمونه یکنواخت شد و برای افزودن تیترکننده آماده است.');
      return true;
    }
    if (equipment.includes('ph')) {
      if (!run || !last) { setSceneInteractionMessage('پس از شروع آزمایش، pH متر می‌تواند مقدار محاسبه‌شده را نمایش دهد.'); return true; }
      if (!sampleTransferred || !sampleMixed) { setSceneInteractionMessage('برای اندازه‌گیری معتبر، ابتدا نمونه را منتقل و یکنواخت کنید.'); return true; }
      const reading = calculateStrongAcidBaseTitration({ ...parameters, addedBaseVolumeMl: last.addedBaseVolumeMl });
      setSceneInteractionMessage(`pH متر: قرائت شبیه‌سازی‌شده ${fmt(reading.pH, 3)}؛ حجم NaOH افزوده ${fmt(last.addedBaseVolumeMl, 3)} میلی‌لیتر.`);
      return true;
    }
    if (!equipment.includes('بورت')) return false;
    if (!run) {
      setSceneInteractionMessage('ابتدا آزمایش را از بخش تنظیم پارامترها شروع کنید؛ سپس با پیپت نمونه را منتقل و با همزن یکنواخت کنید.');
      return true;
    }
    if (run.status === 'completed') {
      setSceneInteractionMessage('این اجرا پایان یافته است. برای استفاده دوباره از بورت، یک اجرای تازه آغاز کنید.');
      return true;
    }
    if (busyRef.current) {
      setSceneInteractionMessage('در حال ثبت گام قبلی هستیم؛ لحظه‌ای صبر کنید.');
      return true;
    }
    setSceneInteractionMessage(`تعامل با ${label}: افزودن ${fmt(parameters.stepVolumeMl)} میلی‌لیتر NaOH به مدل محاسباتی.`);
    void addStep();
    return true;
  }

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => { void addStep(); }, 1100);
    return () => clearInterval(timer);
  });

  async function setRunStatus(status) {
    if (!run || busyRef.current) return false;
    setError(''); busyRef.current = true; setBusy(true);
    let result;
    try {
      result = await updateTitrationRun(run.id, observations, status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'به‌روزرسانی وضعیت آزمایش ناموفق بود.');
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    if (result.error) { setError(result.error); return false; }
    setRun((current) => ({ ...current, status }));
    if (status !== 'in_progress') setRunning(false);
    if (status === 'completed') setNotice('گزارش نهایی آزمایش در سوابق شما ثبت شد.');
    return true;
  }

  return <div className="lab-workbench">
    <section className="lab-control-card">
      <div className="lab-section-title"><div><span className="lab-kicker">۱ · تنظیم مواد</span><h2>پارامترهای محلول</h2></div><span className="lab-model-badge">مدل اسید و باز قوی · ۲۵°C</span></div>
      <p className="lab-model-note">اسید و باز تک‌پروتونی فرض می‌شوند؛ حجم کل در غلظت یون اضافی لحاظ می‌شود.</p>
      <div className="lab-parameter-grid">
        <label className="lab-field">غلظت اسید HCl (mol/L)<input type="number" min="0.001" max="5" step="0.01" value={parameters.acidConcentration} disabled={!!run} onChange={(event) => changeParameter('acidConcentration', event.target.value)}/></label>
        <label className="lab-field">حجم اولیه اسید (mL)<input type="number" min="1" max="250" step="1" value={parameters.acidVolumeMl} disabled={!!run} onChange={(event) => changeParameter('acidVolumeMl', event.target.value)}/></label>
        <label className="lab-field">غلظت باز NaOH (mol/L)<input type="number" min="0.001" max="5" step="0.01" value={parameters.baseConcentration} disabled={!!run} onChange={(event) => changeParameter('baseConcentration', event.target.value)}/></label>
        <label className="lab-field">حجم هر گام افزودن (mL)<input type="number" min="0.05" max="5" step="0.05" value={parameters.stepVolumeMl} disabled={!!run} onChange={(event) => changeParameter('stepVolumeMl', event.target.value)}/></label>
      </div>
      <div className="lab-reagent-summary"><span>بورت: NaOH با غلظت {fmt(parameters.baseConcentration, 3)} mol/L</span><strong>حجم نظری هم‌ارزی: {fmt(equivalenceVolumeMl)} mL</strong></div>
      <div className="lab-actions">
        {!run && <button className="lab-primary-button" onClick={begin} disabled={busy || !reagentPrepared}>شروع آزمایش</button>}
        {run && <><button className="lab-primary-button" onClick={addStep} disabled={busy || run.status === 'completed' || !sampleTransferred || !sampleMixed}>افزودن {fmt(parameters.stepVolumeMl)} mL</button>
          {!running && run.status !== 'completed' && <button className="lab-secondary-button" onClick={() => setRunning(true)} disabled={busy || !sampleTransferred || !sampleMixed}>ادامه خودکار</button>}
          {running && <button className="lab-secondary-button" onClick={() => { setRunning(false); void setRunStatus('paused'); }} disabled={busy}>توقف موقت</button>}
          {run.status === 'paused' && !running && <button className="lab-secondary-button" onClick={async () => { const resumed = await setRunStatus('in_progress'); if (resumed) setRunning(true); }} disabled={busy || !sampleTransferred || !sampleMixed}>ازسرگیری</button>}
          {run.status !== 'completed' && <button className="lab-secondary-button" onClick={() => void setRunStatus('completed')} disabled={busy}>پایان و ثبت گزارش</button>}
          <button className="lab-text-button" onClick={() => { setRun(null); setObservations([]); setRunning(false); setSampleTransferred(false); setSampleMixed(false); setNotice('آماده اجرای تازه؛ اجرای قبلی در سوابق باقی می‌ماند.'); setError(''); setSceneInteractionMessage('برای شروع، آزمایش را آغاز کنید؛ سپس نمونه را با پیپت منتقل و با همزن یکنواخت کنید.'); }}>شروع مجدد</button>
        </>}
      </div>
      {notice && <p className="lab-notice" role="status">{notice}</p>}
      {error && <p className="lab-error" role="alert">{error}</p>}
    </section>

    <section className="lab-panel lab-titration-scene-panel">
      <div className="lab-section-title"><div><span className="lab-kicker">تعامل سه‌بعدی · ابزار متصل به موتور علمی</span><h2>ایستگاه واقعی‌نمای تیتراسیون</h2></div></div>
      <p className="lab-model-note">ترازو جرم نظری NaOH را برای تهیه محلول محاسبه می‌کند؛ پیپت انتقال نمونه را ثبت می‌کند؛ همزن نمونه را یکنواخت می‌کند؛ بورت تیترکننده را گام‌به‌گام می‌افزاید و pH متر مقدار محاسبه‌شده موتور علمی را نشان می‌دهد. تعامل‌ها شبیه‌سازی آموزشی‌اند و ابزار فیزیکی را کنترل نمی‌کنند.</p>
      <div className="lab-titration-preparation" aria-label="وضعیت آماده‌سازی آزمایش">
        <div className={weighingNote.startsWith('برای تهیه') ? 'is-ready' : ''}><strong>۱ · آماده‌سازی تیترکننده</strong><span>{weighingNote}</span></div>
        <div className={sampleTransferred ? 'is-ready' : ''}><strong>۲ · انتقال نمونه با پیپت</strong><span>{sampleTransferred ? 'حجم نمونه منتقل شد.' : 'در انتظار تعامل با پیپت حجمی.'}</span></div>
        <div className={sampleMixed ? 'is-ready' : ''}><strong>۳ · یکنواخت‌سازی</strong><span>{sampleMixed ? 'نمونه یکنواخت و آماده تیتر است.' : 'پس از انتقال نمونه، همزن را فعال کنید.'}</span></div>
      </div>
      <Lab3DScene environment={titrationSceneEnvironment} onEquipmentInteract={handleEquipmentInteract} />
      <p className="lab-chart-caption" role="status">{sceneInteractionMessage}</p>
    </section>

    <div className="lab-reading-grid">
      <section className="lab-reading-card"><span>pH فعلی</span><strong>{reagentState ? fmt(reagentState.pH, 3) : '—'}</strong><small>{reagentState ? ({ before: 'پیش از هم‌ارزی', equivalence: 'نقطه هم‌ارزی', after: 'پس از هم‌ارزی' }[reagentState.region]) : 'پس از آغاز آزمایش'}</small></section>
      <section className="lab-reading-card"><span>حجم NaOH افزوده</span><strong>{last ? fmt(last.addedBaseVolumeMl) : '۰'} <small>mL</small></strong><small>حجم کل: {last ? fmt(reagentState.totalVolumeMl) : fmt(parameters.acidVolumeMl)} mL</small></section>
      <section className="lab-reading-card"><span>وضعیت اجرا</span><strong className="lab-run-status">{run ? ({ in_progress: running ? 'در حال اجرا' : 'فعال', paused: 'متوقف', completed: 'پایان‌یافته' }[run.status]) : 'آماده'}</strong><small>{observations.length ? `${fmt(observations.length, 0)} نقطه ثبت‌شده` : 'هنوز داده‌ای ثبت نشده'}</small></section>
    </div>

    <section className="lab-panel"><div className="lab-section-title"><div><span className="lab-kicker">۲ · مشاهده داده‌ها</span><h2>نمودار زنده pH</h2></div></div>
      {observations.length ? <TitrationChart observations={observations} equivalenceVolumeMl={equivalenceVolumeMl}/> : <div className="lab-empty-state">آزمایش را شروع کنید تا نقطه‌های محاسبه‌شده روی نمودار ثبت شوند.</div>}
    </section>

    {run && <section className="lab-panel"><div className="lab-section-title"><div><span className="lab-kicker">۳ · نتیجه و خطا</span><h2>گزارش آزمایش</h2></div><span className="lab-save-label">ذخیره‌شده در حساب شما</span></div>
      <div className="lab-report-grid"><div><h3>مواد و پارامترها</h3><p>{fmt(parameters.acidVolumeMl)} mL محلول HCl {fmt(parameters.acidConcentration, 3)} M؛ تیترکننده NaOH {fmt(parameters.baseConcentration, 3)} M.</p><p>حجم نظری هم‌ارزی: {fmt(equivalenceVolumeMl)} mL؛ حجم کل در آخرین داده: {fmt(reagentState.totalVolumeMl)} mL.</p></div>
      <div><h3>نتیجه‌گیری محاسباتی</h3><p>آخرین وضعیت: {reagentState.region === 'before' ? 'اسید در اضافی است' : reagentState.region === 'after' ? 'باز در اضافی است' : 'نقطه هم‌ارزی'}. pH محاسبه‌شده: {fmt(reagentState.pH, 3)}.</p><p>نقطه هم‌ارزی از برابری مول‌های اسید و باز به دست می‌آید؛ برای مشاهده داده‌های اطراف آن، افزودن را با گام کوچک انجام دهید.</p></div></div>
      <h3 className="lab-errors-title">منابع خطای آزمایش واقعی</h3><ul className="lab-errors-list"><li>خطای خواندن بورت یا عبور از نقطه هم‌ارزی در گام حجمی بزرگ</li><li>کالیبره نبودن الکترود pH و آلودگی یا باقی‌مانده محلول</li><li>تغییر دما و غیرایده‌آل بودن فعالیت یون‌ها؛ مدل حاضر محلول ایده‌آل در ۲۵°C است</li></ul>
      <div className="lab-data-table-wrap"><table className="lab-data-table"><thead><tr><th>حجم NaOH (mL)</th><th>pH</th><th>ناحیه</th></tr></thead><tbody>{observations.slice(-8).reverse().map((point, index) => <tr key={observations.length - index}><td>{fmt(point.addedBaseVolumeMl, 3)}</td><td>{fmt(point.pH, 4)}</td><td>{point.region === 'before' ? 'پیش از هم‌ارزی' : point.region === 'after' ? 'پس از هم‌ارزی' : 'هم‌ارزی'}</td></tr>)}</tbody></table></div>
    </section>}

    <section className="lab-panel"><div className="lab-section-title"><div><span className="lab-kicker">تاریخچه</span><h2>اجراهای ذخیره‌شده</h2></div></div>
      {recentRuns.length ? <div className="lab-history-list">{recentRuns.map((item) => <article key={item.id}><strong>{new Date(item.created_at).toLocaleString('fa-IR')}</strong><span>{item.status === 'completed' ? 'پایان‌یافته' : item.status === 'paused' ? 'متوقف' : 'در حال اجرا'} · {(item.observations ?? []).length} داده</span></article>)}</div> : <div className="lab-empty-state">پس از شروع آزمایش، سوابق شما اینجا نمایش داده می‌شود.</div>}
    </section>
  </div>;
}
