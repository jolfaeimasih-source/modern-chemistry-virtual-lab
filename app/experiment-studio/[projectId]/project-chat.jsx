'use client';

import { useState } from 'react';

export default function ProjectChat({ projectId, initialMessages = [] }) {
  const [messages,setMessages] = useState(initialMessages);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function send(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;
    setDraft(''); setError(''); setBusy(true);
    const next = [...messages,{role:'user',content:message}];
    setMessages(next);
    try {
      const response = await fetch('/api/experiment-design',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,message})});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'پاسخ دستیار دریافت نشد.');
      setMessages((current)=>[...current,{role:'assistant',content:payload.answer}]);
    } catch (e) {
      setError(e.message || 'ارتباط با دستیار برقرار نشد.');
    } finally { setBusy(false); }
  }
  return <section className="finance-panel">
    <div className="finance-panel-heading"><div><span className="eyebrow">SCIENTIFIC AI ASSISTANT</span><h2>گفتگو و تکمیل طرح آزمایش</h2></div></div>
    <div className="finance-notice">دستیار ابتدا اطلاعات ناقص را می‌پرسد. تا وقتی روش با منابع معتبر و مسئول ایمنی بررسی نشده، آن را پیش‌نویس بدانید.</div>
    <div aria-live="polite" style={{display:'grid',gap:12,margin:'18px 0'}}>
      {!messages.length ? <p className="finance-empty">برای شروع، درباره هدف، مواد اولیه، تجهیزات یا محدودیت‌ها سؤال کنید. دستیار از شما سؤال‌های تکمیلی می‌پرسد.</p> : messages.map((item,index)=><article key={index} className="finance-partner-row" style={{display:'block',whiteSpace:'pre-wrap'}}>
        <strong>{item.role==='assistant'?'دستیار علمی':'شما'}</strong><p>{item.content}</p>
      </article>)}
    </div>
    {error ? <p role="alert" className="finance-empty">{error} پروژه و پیام شما باقی مانده‌اند؛ پس از در دسترس قرار گرفتن موتور هوش محلی دوباره تلاش کنید.</p> : null}
    <form onSubmit={send} className="finance-contract-form">
      <label className="finance-contract-wide">پیام شما<textarea value={draft} onChange={(e)=>setDraft(e.target.value)} rows="3" maxLength={3000} placeholder="مثلاً برای طراحی شامپو چه اطلاعاتی از من لازم داری؟"/></label>
      <div className="finance-contract-wide"><button className="submit" type="submit" disabled={busy || !draft.trim()}>{busy?'در حال دریافت پاسخ…':'ارسال پیام'}</button></div>
    </form>
  </section>;
}
