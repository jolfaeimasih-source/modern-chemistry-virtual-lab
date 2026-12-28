'use client';

import { useEffect, useMemo, useState } from 'react';
import Lab3DScene from './lab-first-person-scene';
import { startVirtualLabSession, finishVirtualLabSession } from './actions';

const stations = [
  { id: 'bench', icon: '⚗️', title: 'میز آزمایش شیمی', subtitle: 'محیط اجرای شبیه‌سازی‌ها', detail: 'از این میز برای انتخاب آزمایش‌های آموزشی، مشاهده مراحل و بررسی نتایج شبیه‌سازی استفاده کنید.', action: 'مشاهده آزمایش‌ها', href: '/student/virtual-lab' },
  { id: 'shelf', icon: '🧪', title: 'قفسه مواد و معرف‌ها', subtitle: 'بانک اطلاعات مواد شیمیایی', detail: 'اطلاعات علمی، مشخصات مواد و نکات ایمنی را پیش از انتخاب هر ماده بررسی کنید.', action: 'ورود به بانک مواد', href: '/chemical-bank' },
  { id: 'hood', icon: '♧', title: 'هود و ایمنی', subtitle: 'راهنمای کار ایمن', detail: 'پیش از هر فعالیت، خطرها، تجهیزات حفاظت فردی، تهویه و روش دفع پسماند را بررسی کنید. این محیط صرفاً شبیه‌سازی آموزشی است.', action: 'مرور اطلاعات ایمنی', href: '/chemical-bank' },
  { id: 'instruments', icon: '📈', title: 'دستگاه‌های آنالیز', subtitle: 'آشنایی با ابزارهای اندازه‌گیری', detail: 'با اصول کار دستگاه‌های آنالیز و تفسیر داده‌های آزمایشگاهی آشنا شوید.', action: 'مشاهده ابزارها', href: '/student/virtual-lab' },
  { id: 'class', icon: '📚', title: 'کلاس و پروژه‌ها', subtitle: 'فضای یادگیری و همکاری', detail: 'فعالیت‌های آموزشی و پروژه‌های خود را از فضای سازمانی پیگیری کنید.', action: 'فضای سازمانی', href: '/organizations' },
];

export default function LaboratoryEnvironment({ userEmail, role, initialSessionId = null, initialStation = 'bench' }) {
  const [selected, setSelected] = useState(initialStation);
  const [activeEnvironment, setActiveEnvironment] = useState(null);
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionMessage, setSessionMessage] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([{ role: 'assistant', content: 'سلام! من راهنمای هوشمند آزمایشگاه مدرن شیمی هستم. بگویید در چه حوزه‌ای هستید و چه آزمایشی می‌خواهید انجام دهید تا محیط مناسب پیشنهاد شود.' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [localAiStatus, setLocalAiStatus] = useState('checking');
  const active = useMemo(() => stations.find((station) => station.id === selected) ?? stations[0], [selected]);
  const roleLinks = {
    admin: '/dashboard', sales_manager: '/dashboard', sales: '/sales',
    billing_manager: '/finance', owner: '/organizations', org_admin: '/organizations',
    lab_manager: '/lab-management', researcher: '/research', teacher: '/teacher',
    student: '/student/virtual-lab', staff: '/staff/operations', viewer: '/reports'
  };
  const activeHref = selected === 'shelf' || selected === 'hood' ? '/chemical-bank' :
    selected === 'class' ? (roleLinks[role] || '/organizations') :
    selected === 'instruments' ? (roleLinks[role] || '/chemical-bank') :
    (role === 'student' ? '/student/virtual-lab' : roleLinks[role] || '/chemical-bank');
  const activeAction = selected === 'class' ? 'ورود به کارتابل نقش' :
    selected === 'instruments' ? 'مشاهده منابع مرتبط' :
    selected === 'shelf' ? 'ورود به بانک مواد' :
    selected === 'hood' ? 'مرور اطلاعات ایمنی' : 'ورود به فضای آزمایش';


  useEffect(() => {
    let cancelled = false;
    fetch('http://127.0.0.1:11434/api/tags', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Ollama پاسخ معتبر نداد.');
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        const models = Array.isArray(data?.models) ? data.models : [];
        setLocalAiStatus(models.length ? 'ready' : 'no-model');
      })
      .catch(() => { if (!cancelled) setLocalAiStatus('unavailable'); });
    return () => { cancelled = true; };
  }, []);

  async function beginSession() {
    if (sessionBusy || sessionId) return;
    setSessionBusy(true);
    setSessionMessage('');
    try {
      const result = await startVirtualLabSession(selected);
      setSessionId(result.id);
      setSessionMessage(result.resumed ? 'جلسه فعال قبلی شما بازیابی شد.' : 'جلسه آزمایشگاه با موفقیت آغاز شد.');
    } catch (err) {
      setSessionMessage(err.message || 'شروع جلسه انجام نشد.');
    } finally {
      setSessionBusy(false);
    }
  }

  async function endSession() {
    if (sessionBusy || !sessionId) return;
    setSessionBusy(true);
    setSessionMessage('');
    try {
      await finishVirtualLabSession(sessionId);
      setSessionId(null);
      setSessionMessage('جلسه با موفقیت پایان یافت و در سوابق شما ثبت شد.');
    } catch (err) {
      setSessionMessage(err.message || 'پایان جلسه انجام نشد.');
    } finally {
      setSessionBusy(false);
    }
  }

  async function askGuide(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    setError('');
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setBusy(true);
    try {
      const response = await fetch('/api/lab-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, station: active.title, role }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'پاسخی از راهنمای آزمایشگاه دریافت نشد.');
      if (payload.environment?.stationKey) {
        setSelected(payload.environment.stationKey);
        setActiveEnvironment(payload.environment);
      }

      // Ollama runs on the visitor's own computer, so call loopback from the
      // browser instead of incorrectly asking the Vercel server to call itself.
      let answer = payload.answer || '';
      try {
        const tagsResponse = await fetch('http://127.0.0.1:11434/api/tags', { cache: 'no-store' });
        if (!tagsResponse.ok) throw new Error('Ollama در دسترس نیست.');
        const tagsPayload = await tagsResponse.json();
        const availableModels = Array.isArray(tagsPayload?.models) ? tagsPayload.models : [];
        const selectedModel = availableModels.find((item) => item.name === 'qwen3.5-4b-local') || availableModels[0];
        if (!selectedModel?.name) throw new Error('هیچ مدل زبانی در Ollama نصب نشده است.');
        const localResponse = await fetch('http://127.0.0.1:11434/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: selectedModel.name,
            stream: false,
            messages: [
              { role: 'system', content: 'تو دستیار راهنمای آزمایشگاه مجازی مدرن شیمی هستی. درباره طراحی آموزشی آزمایش سختی آب، اصول سنجش، انتخاب تجهیزات، تفسیر داده و محدودیت‌های روش توضیح بده. ابتدا ابهام‌ها را با سؤال کوتاه روشن کن. فقط شبیه‌سازی آموزشی ایمن ارائه بده؛ دستور اجرای خطرناک، ترکیب مواد ناشناخته یا دور زدن PPE نده. فعالیت عملی نیازمند SDS، دستورالعمل مصوب و نظارت مسئول آزمایشگاه است. پاسخ فارسی و دقیق باشد.' },
              { role: 'user', content: text },
            ],
            options: { temperature: 0.25, num_predict: 600 },
            keep_alive: '5m',
          }),
          cache: 'no-store',
        });
        if (!localResponse.ok) throw new Error('پاسخ موتور محلی معتبر نبود.');
        const localPayload = await localResponse.json();
        const localAnswer = localPayload?.message?.content;
        if (typeof localAnswer !== 'string' || !localAnswer.trim()) throw new Error('مدل محلی پاسخ خالی برگرداند.');
        answer = localAnswer.trim();
        setLocalAiStatus('ready');
      } catch {
        setLocalAiStatus('unavailable');
        answer = answer
          ? answer + '\\n\\nپاسخ بالا از کاتالوگ داخلی محیط آزمایشگاه تهیه شد. برای تکمیل پاسخ با هوش مصنوعی محلی، Ollama باید روی همین دستگاه نصب و اجرا باشد و دسترسی مرورگر به دامنه آزمایشگاه در OLLAMA_ORIGINS مجاز شود.'
          : 'موتور هوش محلی در دسترس نیست. Ollama باید روی همین دستگاه اجرا شود و دسترسی مرورگر به دامنه آزمایشگاه در OLLAMA_ORIGINS مجاز باشد.';
      }
      setMessages([...next, { role: 'assistant', content: answer }]);
    } catch (err) {
      setError(err.message || 'ارتباط با راهنمای محلی برقرار نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="immersive-lab-shell">
      <header className="immersive-lab-topbar">
        <a className="immersive-brand" href="/dashboard"><span>⚗</span><strong>مدرن شیمی</strong></a>
        <div className="immersive-user"><span className="lab-live-dot" /> آزمایشگاه تعاملی <span className="immersive-user-email">{userEmail}</span></div>
      </header>
      <section className="immersive-lab-heading">
        <div><span className="eyebrow">MODERN SHIMI · ADAPTIVE LAB</span><h1>آزمایشگاه مجازی شما</h1><p>محیط آزمایشگاهی متناسب با نقش، هدف و آزمایش موردنیاز شما</p></div>
        <span className="lab-model-badge">راهنمای مرکزی · محلی</span>
      </section>
      <div className="immersive-lab-layout">
        <section className="lab-scene-column">
          <div className="lab-scene lab-scene-webgl">
            <Lab3DScene onSelectStation={setSelected} environment={activeEnvironment} />
            <div className="lab-3d-station-picker" aria-label="انتخاب ایستگاه آزمایشگاه">
              <details className="lab-tool-dropdown">
                <summary>انتخاب ایستگاه <span>{active.icon} {active.title}</span></summary>
                <div className="lab-tool-dropdown-menu">
                  {stations.map((station) => <button key={station.id} type="button" className={selected === station.id ? 'is-selected' : ''} onClick={() => setSelected(station.id)}>{station.icon} {station.title}</button>)}
                </div>
              </details>
              <details className="lab-tool-dropdown">
                <summary>تجهیزات پیشنهادی <span>{activeEnvironment?.equipment?.length || 0} مورد</span></summary>
                <div className="lab-tool-dropdown-menu lab-equipment-menu">
                  {activeEnvironment?.equipment?.length
                    ? activeEnvironment.equipment.map((item, index) => <div className="lab-equipment-option" key={item + index}><span>⚙</span>{item}</div>)
                    : <p>پس از انتخاب آزمایش از راهنمای هوشمند، فهرست تجهیزات متناسب با آن نمایش داده می‌شود. برای تعامل با وسایل، آن‌ها را در محیط سه‌بعدی انتخاب کنید.</p>}
                </div>
              </details>
            </div>
          </div>
          <div className="lab-station-detail"><div className="lab-station-icon">{active.icon}</div><div className="lab-station-copy"><span className="eyebrow">{activeEnvironment ? 'محیط پیشنهادی هوشمند' : 'ایستگاه انتخاب‌شده'}</span><h2>{activeEnvironment?.title || active.title}</h2><p>{activeEnvironment ? 'تجهیزات پیشنهادی: ' + activeEnvironment.equipment.join('، ') + ' — ' + activeEnvironment.safety : active.detail}</p></div><a className="lab-primary-button" href={activeHref}>{activeAction} ←</a></div>
          <div className="lab-session-controls">
            <div><span className={sessionId ? 'lab-live-dot' : 'lab-session-idle-dot'} /> <strong>{sessionId ? 'جلسه فعال است' : 'جلسه‌ای فعال نیست'}</strong><small>{sessionId ? 'سوابق این نشست به حساب کاربری شما متصل است.' : 'برای ثبت حضور در محیط سه‌بعدی، جلسه را آغاز کنید.'}</small></div>
            {sessionId ? <button type="button" onClick={endSession} disabled={sessionBusy}>{sessionBusy ? 'در حال ثبت…' : 'پایان جلسه'}</button> : <button type="button" onClick={beginSession} disabled={sessionBusy}>{sessionBusy ? 'در حال ثبت…' : 'شروع جلسه آزمایش'}</button>}
            {sessionMessage && <p role="status">{sessionMessage}</p>}
          </div>

        </section>
        <details className="lab-guide-panel lab-guide-dropdown">
          <summary className="lab-guide-summary"><span className="lab-guide-avatar">✧</span><span><strong>راهنمای هوشمند مرکزی</strong><small>برای انتخاب آزمایش و آماده‌سازی محیط کلیک کنید</small></span><span className="lab-guide-summary-arrow">⌄</span></summary>
          <div className="lab-guide-content">
            <div className="lab-guide-heading"><div><strong>گفتگو با دستیار علمی</strong><small><span className={localAiStatus === 'ready' ? 'lab-live-dot' : 'lab-session-idle-dot'} /> {localAiStatus === 'checking' ? 'در حال بررسی موتور محلی…' : localAiStatus === 'ready' ? 'Ollama روی این دستگاه در دسترس است' : localAiStatus === 'no-model' ? 'Ollama فعال است؛ هنوز مدلی نصب نشده' : 'موتور محلی روی این دستگاه در دسترس نیست'}</small></div></div>
            <div className="lab-guide-context">محیط انتخابی فعلی: <strong>{active.title}</strong></div>
            <div className="lab-guide-messages" aria-live="polite">{messages.map((message, index) => <div key={index} className={`lab-guide-message ${message.role === 'user' ? 'from-user' : 'from-guide'}`}>{message.content}</div>)}{busy && <div className="lab-guide-message from-guide">در حال بررسی پرسش شما…</div>}</div>
            {error && <p className="lab-guide-error">{error}</p>}
            <form className="lab-guide-form" onSubmit={askGuide}><textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={2} maxLength={2000} placeholder="مثلاً می‌خواهم سختی آب را با روش تیتراسیون تعیین کنم؛ محیط مناسب را آماده کن." /><button type="submit" disabled={busy || !question.trim()}>{busy ? '…' : 'ارسال پرسش'}</button></form>
            <p className="lab-guide-footnote">پیشنهاد محیط از کاتالوگ داخلی انجام می‌شود و تکمیل پاسخ هوشمند مستقیماً از مرورگر به Ollama روی همین دستگاه متصل می‌شود. راهنما جایگزین دستورالعمل ایمنی و نظارت مسئول آزمایشگاه نیست.</p>
          </div>
        </details>
      </div>
      <footer className="immersive-lab-footer"><span>فضای آموزشی و شبیه‌سازی</span><span>فعالیت فیزیکی یا جابه‌جایی مواد در این محیط انجام نمی‌شود.</span></footer>
    </main>
  );
}
