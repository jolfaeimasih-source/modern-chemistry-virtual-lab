import { requireRole } from '../../../../lib/auth/guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  await requireRole(['admin']);
  try {
    const { text } = await request.json();
    if (typeof text !== 'string' || !text.trim() || text.length > 4096) {
      return Response.json({ error: 'متن برای تبدیل به گفتار معتبر نیست.' }, { status: 400 });
    }
    const base = new URL(process.env.LOCAL_SPEECH_URL || 'http://127.0.0.1:8765');
    if (!['localhost', '127.0.0.1', '::1'].includes(base.hostname)) {
      return Response.json({ error: 'آدرس موتور گفتار باید محلی باشد.' }, { status: 500 });
    }
    const response = await fetch(new URL('/v1/audio/speech', base), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
      cache: 'no-store', signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      return Response.json({ error: detail.detail || 'تولید صدای فارسی ناموفق بود.' }, { status: 503 });
    }
    return new Response(await response.arrayBuffer(), {
      headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') return Response.json({ error: 'تولید صدا بیش از زمان مجاز طول کشید.' }, { status: 504 });
    return Response.json({ error: 'موتور گفتار فارسی در دسترس نیست.' }, { status: 503 });
  }
}
