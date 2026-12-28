'use server';

import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient } from '../../lib/supabase/server';

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const testEmailPattern = /^[a-z0-9._-]+\.test@modernshimiespadan\.ir$/;

export async function signInWithFullName(formData) {
  const fullName = String(formData.get('fullName') || '').trim().replace(/\s+/g, ' ');
  const password = String(formData.get('password') || '');

  if (fullName.length < 2 || fullName.length > 120 || password.length < 8 || password.length > 128) {
    return { error: 'نام کامل یا رمز عبور معتبر نیست.' };
  }
  if (!projectUrl || !serviceKey) return { error: 'تنظیمات ورود آزمایشی روی سرور کامل نیست.' };

  const admin = createSupabaseClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const normalizedName = fullName.normalize('NFKC').toLocaleLowerCase('fa');
  const matches = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { error: 'بررسی حساب کاربری انجام نشد؛ دوباره تلاش کنید.' };
    for (const user of data.users) {
      const candidateName = String(user.user_metadata?.full_name || '').replace(/\s+/g, ' ').trim();
      if (
        testEmailPattern.test(String(user.email || '').toLowerCase()) &&
        candidateName.normalize('NFKC').toLocaleLowerCase('fa') === normalizedName
      ) matches.push(user);
    }
    if (data.users.length < 1000) break;
  }

  if (matches.length !== 1) {
    return { error: matches.length > 1
      ? 'برای این نام بیش از یک حساب آزمایشی وجود دارد؛ مدیر سامانه باید نام‌ها را یکتا کند.'
      : 'حسابی با این نام کامل پیدا نشد؛ املای نام و نام خانوادگی را بررسی کنید.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: matches[0].email, password });
  if (error) return { error: 'نام کامل یا رمز عبور اشتباه است.' };
  return { success: true };
}
