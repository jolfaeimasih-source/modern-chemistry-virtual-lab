'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/client';

export default function AcceptInvitation({ token }) {
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setUser(data.user || null));
  }, []);

  async function acceptInvitation() {
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      const supabase = createClient();
      const { data, error: acceptError } = await supabase.rpc('accept_organization_invitation', {
        target_token: token,
      });
      if (acceptError) throw acceptError;
      if (!data) throw new Error('این دعوت‌نامه منقضی شده یا دیگر معتبر نیست.');
      setMessage('عضویت شما با موفقیت فعال شد. در حال انتقال به فضای سازمانی…');
      window.location.assign('/organizations');
    } catch (err) {
      setError(true);
      setMessage(err.message || 'پذیرش دعوت‌نامه انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      <section className="welcome-card">
        <span className="eyebrow">ORGANIZATION INVITATION</span>
        <h1>پیوستن به سازمان</h1>
        {!token
          ? <p>لینک دعوت معتبر نیست یا کد دعوت در آن وجود ندارد.</p>
          : !user
            ? <>
                <p>برای پذیرش دعوت‌نامه، ابتدا با همان نشانی ایمیلی که دعوت‌نامه برای آن صادر شده وارد حساب خود شوید.</p>
                <Link className="submit" href="/login">ورود به حساب کاربری</Link>
              </>
            : <>
                <p>حساب فعلی: <strong>{user.email}</strong></p>
                <p>برای فعال شدن عضویت، دعوت‌نامه را تأیید کنید. ایمیل حساب باید با ایمیل دعوت‌شده یکسان باشد.</p>
                <button className="submit" type="button" disabled={busy} onClick={acceptInvitation}>
                  {busy ? 'در حال بررسی…' : 'پذیرش دعوت‌نامه'}
                </button>
              </>}
        {message && <div className={`notice ${error ? 'error' : ''}`} role="status">{message}</div>}
      </section>
    </main>
  );
}
