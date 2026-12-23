'use client';

import { useEffect, useRef, useState } from 'react';

export default function VoicePanel() {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [answer, setAnswer] = useState('');
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const recorder = useRef(null);
  const chunks = useRef([]);
  const stream = useRef(null);

  useEffect(() => () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  async function startRecording() {
    setError('');
    setAnswer('');
    setTranscript('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('مرورگر شما ضبط صدا را پشتیبانی نمی‌کند یا باید از اتصال امن استفاده کنید.');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      recorder.current = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined);
      chunks.current = [];
      recorder.current.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      recorder.current.onstop = submitRecording;
      recorder.current.start();
      setRecording(true);
    } catch {
      setError('دسترسی به میکروفون داده نشد. مجوز مرورگر را بررسی کنید.');
    }
  }

  async function submitRecording() {
    setRecording(false);
    stream.current?.getTracks().forEach((track) => track.stop());
    const blob = new Blob(chunks.current, { type: recorder.current?.mimeType || 'audio/webm' });
    if (!blob.size) { setError('صدایی ضبط نشد. دوباره تلاش کنید.'); return; }
    setBusy(true);
    try {
      const form = new FormData();
      const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
      form.append('audio', blob, `voice.${extension}`);
      form.append('history', JSON.stringify(history.slice(-10)));
      const response = await fetch('/api/voice/chat', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'پردازش صوت ناموفق بود.');
      setTranscript(data.transcript);
      setAnswer(data.response);
      setHistory((previous) => [...previous, { role: 'user', content: data.transcript }, { role: 'assistant', content: data.response }].slice(-12));
      const speech = await fetch('/api/voice/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: data.response }),
      });
      if (speech.ok) {
        const audio = await speech.blob();
        setAudioUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(audio); });
      } else {
        const issue = await speech.json().catch(() => ({}));
        setError(issue.error || 'پاسخ متنی آماده شد، اما تولید صدا انجام نشد.');
      }
    } catch (issue) {
      setError(issue.message || 'ارتباط با موتورهای محلی برقرار نشد.');
    } finally {
      setBusy(false);
    }
  }

  function stopRecording() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }

  return (
    <section className="intelligence-section" aria-labelledby="voice-assistant-title">
      <div className="intelligence-section-heading">
        <div><span className="eyebrow">PERSIAN VOICE · LOCAL AI</span><h2 id="voice-assistant-title">مکالمهٔ صوتی فارسی</h2></div>
        <span className="intelligence-state is-enabled">آزمایشی · محلی</span>
      </div>
      <p className="intelligence-muted">صدای شما با Whisper به متن تبدیل می‌شود، Qwen پاسخ می‌دهد و Piper پاسخ را با صدای فارسی می‌خواند. در این نسخه صوت ذخیره نمی‌شود.</p>
      <div className="intelligence-task-form">
        <button type="button" className="button-primary" onClick={recording ? stopRecording : startRecording} disabled={busy}>
          {recording ? 'پایان ضبط و ارسال' : busy ? 'در حال پردازش...' : 'شروع مکالمه با میکروفون'}
        </button>
        {recording && <span role="status">در حال ضبط؛ پس از پایان صحبت دکمه را بزنید.</span>}
      </div>
      {error && <div className="intelligence-notice" role="alert">{error}</div>}
      {history.length > 0 && <div className="intelligence-agent-grid">{history.map((item, index) => <article className="intelligence-agent-card" key={`${index}-${item.role}`}><span className="intelligence-agent-category">{item.role === 'user' ? 'گفتار شما' : 'هوش مرکزی'}</span><p dir="rtl">{item.content}</p>{item.role === 'assistant' && index === history.length - 1 && audioUrl && <audio controls src={audioUrl} preload="none">پخش صوت پشتیبانی نمی‌شود.</audio>}</article>)}</div>}
    </section>
  );
}
