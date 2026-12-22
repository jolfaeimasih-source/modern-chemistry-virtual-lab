import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PROMPT_LENGTH = 3000;
const MODEL_DEFAULT = 'openai/gpt-oss-20b';

export async function POST(request) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (authError || !claims) {
    return NextResponse.json({ error: 'برای استفاده از این بخش ابتدا وارد شوید.' }, { status: 401 });
  }

  if (claims.app_metadata?.role !== 'admin') {
    return NextResponse.json({ error: 'دسترسی فقط برای مدیر کل مجاز است.' }, { status: 403 });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      error: 'کلید Groq هنوز در متغیرهای محرمانه محیط اجرا تنظیم نشده است.',
      code: 'GROQ_NOT_CONFIGURED',
    }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'درخواست نامعتبر است.' }, { status: 400 });
  }

  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json({
      error: `متن آزمایش باید بین ۱ تا ${MAX_PROMPT_LENGTH} نویسه باشد.`,
    }, { status: 400 });
  }

  const model = process.env.GROQ_MODEL || MODEL_DEFAULT;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'تو نمونه آزمایشی هوش مرکزی مدرن شیمی هستی. فارسی روشن و دقیق پاسخ بده. برای موضوعات شیمی و آزمایشگاه، عدم قطعیت و ملاحظات ایمنی را صریح بیان کن. هیچ اقدام خارجی، خرید، پرداخت، تغییر داده یا عملیات فیزیکی را ادعا نکن.',
          },
          { role: 'user', content: prompt },
        ],
        max_completion_tokens: 700,
        temperature: 0.2,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      return NextResponse.json({
        error: response.status === 429
          ? 'محدودیت درخواست پلن Groq رایگان موقتاً پر شده است. کمی بعد دوباره تلاش کنید.'
          : 'ارتباط با سرویس Groq ناموفق بود. تنظیمات مدل و کلید API را بررسی کنید.',
        provider_status: response.status,
      }, { status });
    }

    const answer = payload.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return NextResponse.json({ error: 'مدل پاسخ متنی معتبری برنگرداند.' }, { status: 502 });
    }

    return NextResponse.json({
      answer,
      provider: 'groq',
      model: payload.model || model,
      usage: payload.usage ? {
        prompt_tokens: payload.usage.prompt_tokens,
        completion_tokens: payload.usage.completion_tokens,
        total_tokens: payload.usage.total_tokens,
      } : null,
    });
  } catch (err) {
    const timedOut = err?.name === 'AbortError';
    return NextResponse.json({
      error: timedOut ? 'پاسخ Groq بیش از ۳۰ ثانیه طول کشید.' : 'خطا در ارتباط با Groq.',
    }, { status: timedOut ? 504 : 502 });
  } finally {
    clearTimeout(timeout);
  }
}
