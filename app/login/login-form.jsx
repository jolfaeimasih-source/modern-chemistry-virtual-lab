'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { signInWithFullName } from './actions';

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function handleForgotPassword() {
    if (!email.trim()) {
      setIsError(true);
      setMessage('ابتدا ایمیل حساب خود را وارد کنید.');
      return;
    }
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      const supabase = createClient();
      const redirectTo = new URL('/auth/callback?next=/auth/reset-password', window.location.origin).toString();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setMessage('اگر این ایمیل در سامانه ثبت شده باشد، لینک بازیابی رمز برای آن ارسال می‌شود. صندوق ورودی و پوشه هرزنامه را بررسی کنید.');
    } catch (error) {
      setIsError(true);
      setMessage(error?.message || 'ارسال لینک بازیابی انجام نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true); setMessage(''); setIsError(false);
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) router.replace('/dashboard');
        else setMessage('حساب شما ایجاد شد. برای فعال‌سازی، لینک ارسال‌شده به ایمیلتان را باز کنید.');
      } else {
        if (email.includes('@')) {
          const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (error) throw error;
        } else {
          const formData = new FormData();
          formData.set('fullName', email.trim());
          formData.set('password', password);
          const result = await signInWithFullName(formData);
          if (result?.error) throw new Error(result.error);
        }
        const next = searchParams.get('next');
        router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
        router.refresh();
      }
    } catch (error) {
      setIsError(true);
      setMessage(error?.message || 'خطایی رخ داد. دوباره تلاش کنید.');
    } finally { setBusy(false); }
  }

  return (
    <main className="auth-shell">
      <section className="brand-panel">
        <div className="brand-mark" aria-hidden="true">⚗</div>
        <p className="eyebrow">MODERN CHEMISTRY · SPADAN</p>
        <h1>علم را تجربه کن،<br/><span>نه فقط مطالعه.</span></h1>
        <p>به آزمایشگاه مجازی شیمی مدرن خوش آمدید؛ فضایی برای یادگیری تعاملی، تجربه آزمایش‌ها و ساختن درک عمیق‌تر از شیمی.</p>
        <div className="feature-list">
          <div className="feature"><span className="feature-icon">✦</span><span>آزمایش‌های مجازی و تعاملی</span></div>
          <div className="feature"><span className="feature-icon">◎</span><span>فضای اختصاصی مدرس و دانش‌آموز</span></div>
          <div className="feature"><span className="feature-icon">⌁</span><span>یادگیری امن با حساب کاربری شخصی</span></div>
        </div>
      </section>
      <section className="auth-card">
        <h2>{mode === 'login' ? 'خوش برگشتید' : 'ساخت حساب کاربری'}</h2>
        <p className="subheading">{mode === 'login' ? 'برای ورود به فضای آموزشی، اطلاعات خود را وارد کنید.' : 'برای شروع، مشخصات خود را وارد کنید.'}</p>
        <div className="tabs" role="tablist" aria-label="نوع ورود">
          <button type="button" className={`tab ${mode === 'login' ? 'active' : ''}`} onClick={() => {setMode('login');setMessage('');}}>ورود</button>
          <button type="button" className={`tab ${mode === 'signup' ? 'active' : ''}`} onClick={() => {setMode('signup');setMessage('');}}>ثبت‌نام</button>
        </div>
        {message && <div className={`notice ${isError ? 'error' : ''}`} role="status">{message}</div>}
        {searchParams.get('error') && <div className="notice error">تأیید ایمیل انجام نشد. لطفاً دوباره تلاش کنید.</div>}
        <form onSubmit={handleSubmit}>
          {mode === 'signup' && <div className="field"><label htmlFor="fullName">نام و نام خانوادگی</label><input id="fullName" autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} required minLength={2} placeholder="نام شما"/></div>}
          <div className="field"><label htmlFor="email">{mode === 'login' ? 'ایمیل یا نام و نام خانوادگی' : 'ایمیل'}</label><input id="email" type={mode === 'login' ? 'text' : 'email'} autoComplete={mode === 'login' ? 'username' : 'email'} value={email} onChange={e=>setEmail(e.target.value)} required placeholder={mode === 'login' ? 'نام کامل یا ایمیل' : 'name@example.com'} dir={mode === 'login' ? 'auto' : 'ltr'}/></div>
          <div className="field"><label htmlFor="password">رمز عبور</label><input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="حداقل ۸ کاراکتر" dir="ltr"/></div>
          <button className="submit" type="submit" disabled={busy}>{busy ? 'لطفاً صبر کنید…' : mode === 'login' ? 'ورود به آزمایشگاه' : 'ایجاد حساب شخصی'}</button>
        </form>
        {mode === 'login' && email.includes('@') && <button type="button" className="auth-text-button" onClick={handleForgotPassword} disabled={busy}>فراموشی رمز عبور؟ ارسال لینک بازیابی به ایمیل</button>}
        <p className="fine-print">با ثبت‌نام، حساب شما به‌صورت پیش‌فرض با نقش کاربر شخصی ساخته می‌شود. نقش مدرس و مدیر فقط توسط مدیر سامانه قابل تخصیص است.</p>
      </section>
    </main>
  );
}
