'use client';

import { useMemo, useState } from 'react';

const stations = [
  { id: 'bench', icon: '⚗️', title: 'میز آزمایش شیمی', subtitle: 'محیط اجرای شبیه‌سازی‌ها', detail: 'از این میز برای انتخاب آزمایش‌های آموزشی، مشاهده مراحل و بررسی نتایج شبیه‌سازی استفاده کنید.', action: 'مشاهده آزمایش‌ها', href: '/student/virtual-lab' },
  { id: 'shelf', icon: '🧪', title: 'قفسه مواد و معرف‌ها', subtitle: 'بانک اطلاعات مواد شیمیایی', detail: 'اطلاعات علمی، مشخصات مواد و نکات ایمنی را پیش از انتخاب هر ماده بررسی کنید.', action: 'ورود به بانک مواد', href: '/chemical-bank' },
  { id: 'hood', icon: '♧', title: 'هود و ایمنی', subtitle: 'راهنمای کار ایمن', detail: 'پیش از هر فعالیت، خطرها، تجهیزات حفاظت فردی، تهویه و روش دفع پسماند را بررسی کنید. این محیط صرفاً شبیه‌سازی آموزشی است.', action: 'مرور اطلاعات ایمنی', href: '/chemical-bank' },
  { id: 'instruments', icon: '📈', title: 'دستگاه‌های آنالیز', subtitle: 'آشنایی با ابزارهای اندازه‌گیری', detail: 'با اصول کار دستگاه‌های آنالیز و تفسیر داده‌های آزمایشگاهی آشنا شوید.', action: 'مشاهده ابزارها', href: '/student/virtual-lab' },
  { id: 'class', icon: '📚', title: 'کلاس و پروژه‌ها', subtitle: 'فضای یادگیری و همکاری', detail: 'فعالیت‌های آموزشی و پروژه‌های خود را از فضای سازمانی پیگیری کنید.', action: 'فضای سازمانی', href: '/organizations' },
];

export default function LaboratoryEnvironment({ userEmail, role }) {
  const [selected, setSelected] = useState('bench');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([{ role: 'assistant', content: 'سلام! من راهنمای هوشمند آزمایشگاه مدرن شیمی هستم. یک ایستگاه را انتخاب کنید یا درباره مفاهیم، تجهیزات و ایمنی آزمایشگاه سؤال بپرسید.' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useMemo(() => stations.find((station) => station.id === selected) ?? stations[0], [selected]);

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
      if (!response.ok) throw new Error(payload.error || 'پاسخی از موتور هوش مرکزی دریافت نشد.');
      setMessages([...next, { role: 'assistant', content: payload.answer }]);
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
        <div><span className="eyebrow">MODERN SHIMI · VIRTUAL CAMPUS</span><h1>آزمایشگاه مجازی شما</h1><p>یک محیط مشترک برای یادگیری، شبیه‌سازی و دریافت راهنمایی علمی</p></div>
        <span className="lab-model-badge">راهنمای مرکزی · محلی</span>
      </section>
      <div className="immersive-lab-layout">
        <section className="lab-scene-column">
          <div className="lab-scene" aria-label="نمای سه‌بعدی تعاملی آزمایشگاه">
            <div className="lab-scene-ceiling-light" />
            <div className="lab-scene-backwall"><div className="lab-window"><span /><span /><span /></div><div className="lab-wall-sign">MODERN SHIMI LAB <small>LEARN · EXPLORE · DISCOVER</small></div><div className="lab-wall-shelf"><i /><i /><i /><i /><i /></div></div>
            <div className="lab-scene-sidewall" />
            <div className="lab-scene-floor"><span className="lab-floor-grid" /></div>
            <button className={`lab-object lab-object-bench ${selected === 'bench' ? 'is-selected' : ''}`} onClick={() => setSelected('bench')} aria-label="میز آزمایش"><span className="lab-object-top" /><span className="lab-object-body" /><span className="lab-flask flask-one">⚗</span><span className="lab-flask flask-two">🧪</span><b>میز آزمایش</b></button>
            <button className={`lab-object lab-object-shelf ${selected === 'shelf' ? 'is-selected' : ''}`} onClick={() => setSelected('shelf')} aria-label="قفسه مواد"><span className="lab-shelf-frame"><i>🧪</i><i>⚗</i><i>🧴</i><i>🧪</i></span><b>مواد شیمیایی</b></button>
            <button className={`lab-object lab-object-hood ${selected === 'hood' ? 'is-selected' : ''}`} onClick={() => setSelected('hood')} aria-label="هود ایمنی"><span className="lab-hood-frame"><i /><i /><i /></span><b>هود ایمنی</b></button>
            <button className={`lab-object lab-object-instruments ${selected === 'instruments' ? 'is-selected' : ''}`} onClick={() => setSelected('instruments')} aria-label="دستگاه‌های آنالیز"><span className="lab-instrument">◫<small>pH · UV</small></span><b>آنالیز</b></button>
            <button className={`lab-object lab-object-class ${selected === 'class' ? 'is-selected' : ''}`} onClick={() => setSelected('class')} aria-label="کلاس و پروژه"><span className="lab-class-icon">▤</span><b>کلاس و پروژه</b></button>
            <div className="lab-scene-caption"><span className="lab-live-dot" /> برای انتخاب هر بخش روی آن کلیک کنید</div>
          </div>
          <div className="lab-station-detail"><div className="lab-station-icon">{active.icon}</div><div className="lab-station-copy"><span className="eyebrow">ایستگاه انتخاب‌شده</span><h2>{active.title}</h2><p>{active.detail}</p></div><a className="lab-primary-button" href={active.href}>{active.action} ←</a></div>
          <div className="lab-station-shortcuts">{stations.map((station) => <button key={station.id} className={selected === station.id ? 'is-active' : ''} onClick={() => setSelected(station.id)}><span>{station.icon}</span>{station.title}</button>)}</div>
        </section>
        <aside className="lab-guide-panel">
          <div className="lab-guide-heading"><div className="lab-guide-avatar">✧</div><div><strong>راهنمای هوشمند مرکزی</strong><small><span className="lab-live-dot" /> متصل به موتور محلی در صورت فعال بودن Ollama</small></div></div>
          <div className="lab-guide-context">ایستگاه فعلی: <strong>{active.title}</strong></div>
          <div className="lab-guide-messages" aria-live="polite">{messages.map((message, index) => <div key={index} className={`lab-guide-message ${message.role === 'user' ? 'from-user' : 'from-guide'}`}>{message.content}</div>)}{busy && <div className="lab-guide-message from-guide">در حال بررسی پرسش شما…</div>}</div>
          {error && <p className="lab-guide-error">{error}</p>}
          <form className="lab-guide-form" onSubmit={askGuide}><textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={2} maxLength={2000} placeholder="مثلاً این دستگاه چه کاربردی دارد؟" /><button type="submit" disabled={busy || !question.trim()}>{busy ? '…' : 'ارسال پرسش'}</button></form>
          <p className="lab-guide-footnote">پاسخ‌گویی هوشمند از طریق سرویس محلی انجام می‌شود؛ اگر Ollama روی همین دستگاه فعال نباشد، پیام خطای اتصال نمایش داده می‌شود. راهنما جایگزین دستورالعمل ایمنی و نظارت مسئول آزمایشگاه نیست.</p>
        </aside>
      </div>
      <footer className="immersive-lab-footer"><span>فضای آموزشی و شبیه‌سازی</span><span>فعالیت فیزیکی یا جابه‌جایی مواد در این محیط انجام نمی‌شود.</span></footer>
    </main>
  );
}
