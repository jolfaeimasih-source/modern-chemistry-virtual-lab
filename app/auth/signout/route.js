import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

export async function POST(request) {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json(
        { error: 'خروج امن از حساب انجام نشد. لطفاً دوباره تلاش کنید.' },
        { status: 503 },
      );
    }

    return NextResponse.redirect(new URL('/login', request.url), { status: 303 });
  } catch {
    return NextResponse.json(
      { error: 'سرویس خروج موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید.' },
      { status: 503 },
    );
  }
}
