'use client';

import { useState } from 'react';

export default function ProviderTest() {
  const [prompt, setPrompt] = useState('سلام. خودت را معرفی کن و توضیح بده در مدرن شیمی چه کمکی می‌توانی به یک آزمایشگاه دانشگاهی بکنی.');
  const [answer, setAnswer] = useState('');
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function runTest(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setAnswer('');
    setUsage(null);
    try {
      const response = await fetch('/api/admin/intelligence/test-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'درخواست ناموفق بود.');
      setAnswer(result.answer);
      setUsage(result.usage);
    } catch (err) {
      setError(err.message || 'خطای ناشناخته');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="intelligence-section" style={{ marginTop: 24 }}>
      <div className="intelligence-section-heading">
        <div><span className="eyebrow">LLM PROVIDER · GROQ</span><h2>آزمایش اتصال هوش مرکزی</h2></div>
        <span className="intelligence-state is-enabled">API آزمایشی</span>
      </div>
      <p className="intelligence-muted">این ابزار فقط برای مدیر کل فعال است و یک درخواست محدود به Groq می‌فرستد؛ کلید API هرگز به مرورگر ارسال نمی‌شود.</p>
      <form onSubmit={runTest}>
        <label className="field">
          <span>پیام آزمایشی</span>
          <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={3000} rows={4} required />
        </label>
        <button className="submit" type="submit" disabled={loading || !prompt.trim()}>
          {loading ? 'در حال دریافت پاسخ…' : 'ارسال درخواست آزمایشی به Groq'}
        </button>
      </form>
      {error && <div className="intelligence-notice" role="alert">{error}</div>}
      {answer && <div className="intelligence-agent-card" style={{ marginTop: 16 }}>
        <h3>پاسخ مدل</h3><p style={{ whiteSpace: 'pre-wrap' }}>{answer}</p>
        {usage && <small>توکن ورودی: {usage.prompt_tokens ?? '—'} · خروجی: {usage.completion_tokens ?? '—'} · مجموع: {usage.total_tokens ?? '—'}</small>}
      </div>}
    </section>
  );
}
