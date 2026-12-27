'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function checkRecoverySession() {
      const { data, error } = await supabase.auth.getUser();
      if (!active) return;
      setAuthorized(!error && Boolean(data?.user));
      setReady(true);
    }

    checkRecoverySession();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || session?.user) setAuthorized(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    setIsError(false);

    if (password.length < 8) {
      setIsError(true);
      setMessage('رمز جدید باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (password !== confirmPassword) {
      setIsError(true);
      setMessage('تکرار رمز عبور با رمز جدید مطابقت ندارد.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage('رمز عبور با موفقیت تغییر کرد. اکنون وارد حساب خود می‌شوید…');
      window.setTimeout(() => {
        router.replace('/dashboard');
        router.refresh();
      }, 900);
    } catch (error) {
      setIsError(true);
      setMessage(error?.message || 'تغییر رمز انجام نشد. لینک بازیابی ممکن است منقضی شده باشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="brand-panel">
        <div className="brand-mark" aria-hidden="true">⚗</div>
        <p className="eyebrow">MODERN CHEMISTRY · SPADAN</p>
        <h1>بازیابی <span>رمز عبور</span></h1>
        <p>برای حفظ امنیت حساب، رمز جدید را فقط در همین صفحه وارد کنید.</p>
      </section>
      <section className="auth-card">
        <h2>تعیین رمز جدید</h2>
        <p className="subheading">رمز جدید را وارد و برای تأیید، یک بار دیگر تکرار کنید.</p>
        {!ready && <div className="notice" role="status">در حال بررسی لینک بازیابی…</div>}
        {ready && !authorized && <div className="notice error">نشست بازیابی معتبر نیست یا لینک منقضی شده است. از صفحه ورود دوباره درخواست لینک بازیابی کنید.</div>}
        {message && <div className={`notice ${isError ? 'error' : ''}`} role="status">{message}</div>}
        {ready && authorized && <form onSubmit={handleSubmit}>
          <div className="field"><label htmlFor="new-password">رمز جدید</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={event => setPassword(event.target.value)} required dir="ltr" placeholder="حداقل ۸ کاراکتر"/></div>
          <div className="field"><label htmlFor="confirm-password">تکرار رمز جدید</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required dir="ltr" placeholder="رمز جدید را تکرار کنید"/></div>
          <button className="submit" type="submit" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ثبت رمز جدید و ورود'}</button>
        </form>}
        <a className="auth-back-link" href="/login">بازگشت به صفحه ورود</a>
      </section>
    </main>
  );
}
