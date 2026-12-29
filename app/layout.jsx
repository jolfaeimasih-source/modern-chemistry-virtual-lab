import './globals.css';
import Link from 'next/link';
import { createClient } from '../lib/supabase/server';

export const metadata = {
  title: 'آزمایشگاه مجازی شیمی مدرن',
  description: 'محیط آموزشی و تعاملی آزمایشگاه مجازی شیمی مدرن سپادان',
};

export default async function RootLayout({ children }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);

  return (
    <html lang="fa" dir="rtl">
      <body>
        {isSignedIn && (
          <div className="global-account-bar">
            <Link href="/dashboard" className="global-account-home">داشبورد من</Link>
            <Link href="/support" className="global-account-home">پشتیبانی</Link>
            <form action="/auth/signout" method="post">
              <button type="submit" className="global-signout-button">خروج از حساب کاربری</button>
            </form>
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
