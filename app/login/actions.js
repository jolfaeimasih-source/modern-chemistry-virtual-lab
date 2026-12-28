'use server';

import { createHash } from 'node:crypto';
import { createClient } from '../../lib/supabase/server';

export async function signInWithFullName(formData) {
  const fullName = String(formData.get('fullName') || '').trim().replace(/\s+/g, ' ');
  const password = String(formData.get('password') || '');

  if (fullName.length < 2 || fullName.length > 120 || password.length < 8 || password.length > 128) {
    return { error: 'نام کامل یا رمز عبور معتبر نیست.' };
  }

  const normalizedName = fullName.normalize('NFKC').toLocaleLowerCase('fa');
  const emailHash = createHash('sha256').update(normalizedName, 'utf8').digest('hex').slice(0, 32);
  const internalEmail = `manual-${emailHash}.test@modernshimiespadan.ir`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: internalEmail, password });
  if (error) return { error: 'نام کامل یا رمز عبور اشتباه است.' };
  return { success: true };
}
