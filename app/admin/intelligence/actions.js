'use server';

import { redirect } from 'next/navigation';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

export async function enqueueIntelligenceTask(formData) {
  await requireRole(['admin']);
  const taskType = String(formData.get('task_type') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const agent = String(formData.get('assigned_agent') ?? '').trim() || null;
  const priority = Number(formData.get('priority') ?? 3);

  if (taskType.length < 2 || taskType.length > 80 || title.length < 2 || title.length > 200) {
    redirect('/admin/intelligence?task_error=invalid');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('enqueue_ai_task', {
    task_type: taskType,
    task_title: title,
    task_description: description || null,
    target_agent: agent,
    task_priority: priority,
    task_input: {},
  });
  redirect(error ? '/admin/intelligence?task_error=enqueue' : '/admin/intelligence?task_queued=1');
}

export async function processIntelligenceTask(formData) {
  await requireRole(['admin']);
  const taskId = String(formData.get('task_id') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) {
    redirect('/admin/intelligence?task_error=invalid');
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    redirect('/admin/intelligence?task_error=provider_config');
  }
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
  const supabase = await createClient();
  const { data: task, error: claimError } = await supabase.rpc('claim_ai_task', { target_task_id: taskId });
  if (claimError || !task?.run_id) {
    redirect('/admin/intelligence?task_error=claim');
  }

  const prompt = [
    `نوع وظیفه: ${task.task_type}`,
    `عنوان: ${task.title}`,
    task.description ? `شرح: ${task.description}` : '',
    `ورودی ساخت‌یافته: ${JSON.stringify(task.input_payload ?? {})}`,
  ].filter(Boolean).join('\\n');

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          {
            role: 'system',
            content: 'تو دستیار هوش مرکزی آزمایشگاه مجازی شیمی مدرن هستی. به فارسی پاسخ بده مگر اینکه کاربر زبان دیگری بخواهد. فقط تحلیل، خلاصه‌سازی، برنامه‌ریزی و پیش‌نویس ارائه کن. هیچ اقدام بیرونی انجام نمی‌دهی. درباره پرداخت، خرید، تغییر مجوز، حذف داده، ارسال سفارش یا اجرای فیزیکی آزمایش تصمیم یا ادعای اجرا نکن؛ نیاز به تأیید مدیر را روشن کن. در موضوع شیمی، محدودیت‌ها و ملاحظات ایمنی را بیان کن و دستور خطرناک عملی نده.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(60000),
      cache: 'no-store',
    });

    if (!response.ok) {
      const code = response.status === 429 ? 'groq_rate_limited' : `groq_http_${response.status}`;
      const message = response.status === 429
        ? 'Groq rate limit reached. Retry after the provider limit resets.'
        : `Groq request failed with HTTP ${response.status}.`;
      await supabase.rpc('finish_ai_task', {
        target_task_id: taskId,
        target_run_id: task.run_id,
        succeeded: false,
        output: {},
        failure_code: code,
        failure_message: message,
      });
      redirect('/admin/intelligence?task_error=provider');
    }

    const payload = await response.json();
    const text = payload?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      await supabase.rpc('finish_ai_task', {
        target_task_id: taskId,
        target_run_id: task.run_id,
        succeeded: false,
        output: {},
        failure_code: 'groq_empty_response',
        failure_message: 'Groq returned no text content.',
      });
      redirect('/admin/intelligence?task_error=provider');
    }

    const { error: finishError } = await supabase.rpc('finish_ai_task', {
      target_task_id: taskId,
      target_run_id: task.run_id,
      succeeded: true,
      output: {
        text: text.slice(0, 12000),
        provider: 'groq',
        model: payload.model || model,
        generated_at: new Date().toISOString(),
      },
      failure_code: null,
      failure_message: null,
    });
    redirect(finishError ? '/admin/intelligence?task_error=finish' : '/admin/intelligence?task_completed=1');
  } catch {
    await supabase.rpc('finish_ai_task', {
      target_task_id: taskId,
      target_run_id: task.run_id,
      succeeded: false,
      output: {},
      failure_code: 'groq_network_error',
      failure_message: 'Groq could not be reached or the request timed out.',
    });
    redirect('/admin/intelligence?task_error=network');
  }
}
