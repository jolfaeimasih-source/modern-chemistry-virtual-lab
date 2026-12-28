import { NextResponse } from 'next/server';
import { requireUser } from '../../../lib/auth/guards';
import { recommendLabEnvironment } from '../../../lib/laboratory/experience-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  let claims;
  try {
    claims = await requireUser();
  } catch {
    return NextResponse.json({ error: 'برای استفاده از راهنمای آزمایشگاه ابتدا وارد حساب شوید.' }, { status: 401 });
  }

  const role = claims.app_metadata?.role;
  if (['admin', 'sales_manager'].includes(role)) {
    return NextResponse.json({ error: 'این راهنما برای نقش‌های آزمایشگاهی فعال است.' }, { status: 403 });
  }

  let body;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: 'درخواست معتبر نیست.' }, { status: 400 });
  }

  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 2000) : '';
  if (!question) return NextResponse.json({ error: 'پرسش خالی است.' }, { status: 400 });

  // Server-side routing is deterministic. A cloud server cannot reach
  // Ollama on the visitor's 127.0.0.1; local inference must run in the browser.
  const environment = recommendLabEnvironment(question);
  if (environment) {
    return NextResponse.json({
      answer: `با توجه به توضیحتان، محیط پیشنهادی «${environment.title}» است. تجهیزات پایه این محیط: ${environment.equipment.join('، ')}. ${environment.safety}`,
      environment,
      routing: 'catalog',
      requiresLocalAI: true,
    });
  }

  return NextResponse.json({
    error: 'برای پاسخ هوشمند به این پرسش، موتور Ollama باید روی دستگاه شما فعال و از مرورگر قابل دسترسی باشد.',
    requiresLocalAI: true,
    routing: 'local-required',
  }, { status: 200 });
}
