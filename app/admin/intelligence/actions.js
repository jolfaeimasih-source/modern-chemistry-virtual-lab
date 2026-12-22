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
