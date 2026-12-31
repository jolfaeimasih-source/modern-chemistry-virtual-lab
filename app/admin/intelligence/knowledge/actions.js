'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createKnowledgeMemory(formData) {
  await requireRole(['admin']);
  const scope = String(formData.get('memory_scope') ?? 'global');
  const organizationId = String(formData.get('organization_id') ?? '').trim() || null;
  const userId = String(formData.get('user_id') ?? '').trim() || null;
  const memoryType = String(formData.get('memory_type') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const content = String(formData.get('content') ?? '').trim();
  const languageCode = String(formData.get('language_code') ?? 'fa').trim();
  const tags = String(formData.get('tags') ?? '').split(/[،,;؛]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 30);
  const sourceType = String(formData.get('source_type') ?? '').trim() || null;
  const sourceReference = String(formData.get('source_reference') ?? '').trim() || null;
  const confidenceText = String(formData.get('confidence') ?? '').trim();
  const confidence = confidenceText ? Number(confidenceText) : null;

  if (!['global', 'organization', 'user'].includes(scope)
      || (scope === 'global' && (organizationId || userId))
      || (scope === 'organization' && (!organizationId || !uuidPattern.test(organizationId) || userId))
      || (scope === 'user' && (!userId || !uuidPattern.test(userId) || organizationId))
      || memoryType.length < 2 || memoryType.length > 80
      || title.length < 2 || title.length > 200
      || content.length < 1 || content.length > 20000
      || !/^[a-z]{2}(-[A-Z]{2})?$/.test(languageCode)
      || (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1))) {
    redirect('/admin/intelligence/knowledge?error=invalid');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_create_ai_memory', {
    p_memory_scope: scope,
    p_organization_id: organizationId,
    p_user_id: userId,
    p_memory_type: memoryType,
    p_title: title,
    p_content: content,
    p_language_code: languageCode,
    p_tags: tags,
    p_source_type: sourceType,
    p_source_reference: sourceReference,
    p_confidence: confidence,
  });

  if (error) {
    console.error('Central knowledge intake failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=save');
  }
  revalidatePath('/admin/intelligence/knowledge');
  revalidatePath('/admin/intelligence');
  redirect('/admin/intelligence/knowledge?created=1');
}

export async function reviewKnowledgeMemory(formData) {
  await requireRole(['admin']);
  const id = String(formData.get('memory_id') ?? '').trim();
  const status = String(formData.get('knowledge_status') ?? '').trim();
  const note = String(formData.get('review_note') ?? '').trim().slice(0, 2000);
  if (!uuidPattern.test(id) || !['under_review', 'approved', 'conflicting', 'rejected'].includes(status)) {
    redirect('/admin/intelligence/knowledge?error=invalid');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_review_ai_memory', {
    p_memory_id: id,
    p_knowledge_status: status,
    p_review_note: note || null,
  });
  if (error) {
    console.error('Central knowledge review failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=review');
  }
  revalidatePath('/admin/intelligence/knowledge');
  revalidatePath('/admin/intelligence');
  redirect('/admin/intelligence/knowledge?reviewed=1');
}

export async function attachKnowledgeSource(formData) {
  await requireRole(['admin']);
  const memoryId = String(formData.get('memory_id') ?? '').trim();
  const sourceType = String(formData.get('source_type') ?? '').trim();
  const sourceReference = String(formData.get('source_reference') ?? '').trim();
  const sourceTitle = String(formData.get('source_title') ?? '').trim() || null;
  const excerpt = String(formData.get('excerpt') ?? '').trim() || null;
  const reliabilityText = String(formData.get('reliability') ?? '').trim();
  const reliability = reliabilityText ? Number(reliabilityText) : null;
  if (!uuidPattern.test(memoryId) || sourceType.length < 2 || sourceType.length > 80
      || !sourceReference || sourceReference.length > 2000
      || (reliability !== null && (!Number.isFinite(reliability) || reliability < 0 || reliability > 1))) {
    redirect('/admin/intelligence/knowledge?error=source');
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_attach_ai_memory_source', {
    p_memory_id: memoryId, p_source_type: sourceType, p_source_reference: sourceReference,
    p_source_title: sourceTitle, p_excerpt: excerpt, p_reliability: reliability,
    p_accessed_at: new Date().toISOString(),
  });
  if (error) {
    console.error('Central knowledge source attach failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=source');
  }
  revalidatePath('/admin/intelligence/knowledge');
  redirect('/admin/intelligence/knowledge?sourceAdded=1');
}

export async function recordKnowledgeConflict(formData) {
  await requireRole(['admin']);
  const memoryId = String(formData.get('memory_id') ?? '').trim();
  const conflictingMemoryId = String(formData.get('conflicting_memory_id') ?? '').trim();
  const reason = String(formData.get('reason') ?? '').trim();
  if (!uuidPattern.test(memoryId) || !uuidPattern.test(conflictingMemoryId)
      || memoryId === conflictingMemoryId || reason.length < 2 || reason.length > 2000) {
    redirect('/admin/intelligence/knowledge?error=conflict');
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_record_ai_memory_conflict', {
    p_memory_id: memoryId, p_conflicting_memory_id: conflictingMemoryId, p_reason: reason,
  });
  if (error) {
    console.error('Central knowledge conflict record failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=conflict');
  }
  revalidatePath('/admin/intelligence/knowledge');
  redirect('/admin/intelligence/knowledge?conflictAdded=1');
}

export async function resolveKnowledgeConflict(formData) {
  await requireRole(['admin']);
  const conflictId = String(formData.get('conflict_id') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim();
  const note = String(formData.get('resolution_note') ?? '').trim().slice(0, 2000);
  if (!uuidPattern.test(conflictId) || !['resolved_same', 'resolved_distinct', 'dismissed'].includes(status)) {
    redirect('/admin/intelligence/knowledge?error=conflict');
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_resolve_ai_memory_conflict', {
    p_conflict_id: conflictId, p_status: status, p_resolution_note: note || null,
  });
  if (error) {
    console.error('Central knowledge conflict resolution failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=conflict');
  }
  revalidatePath('/admin/intelligence/knowledge');
  redirect('/admin/intelligence/knowledge?conflictResolved=1');
}

export async function enqueueKnowledgeCurationTask(formData) {
  await requireRole(['admin']);
  const scope = String(formData.get('memory_scope') ?? 'global');
  const organizationId = String(formData.get('organization_id') ?? '').trim() || null;
  const userId = String(formData.get('user_id') ?? '').trim() || null;
  const sourceType = String(formData.get('source_type') ?? '').trim();
  const sourceReference = String(formData.get('source_reference') ?? '').trim();
  const sourceTitle = String(formData.get('source_title') ?? '').trim().slice(0, 300);
  const rawText = String(formData.get('raw_text') ?? '').trim();
  if (!['global','organization','user'].includes(scope)
      || (scope === 'global' && (organizationId || userId))
      || (scope === 'organization' && (!organizationId || !uuidPattern.test(organizationId) || userId))
      || (scope === 'user' && (!userId || !uuidPattern.test(userId) || organizationId))
      || sourceType.length < 2 || sourceType.length > 80
      || sourceReference.length < 2 || sourceReference.length > 2000
      || rawText.length < 20 || rawText.length > 16000) {
    redirect('/admin/intelligence/knowledge?error=curation');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('enqueue_ai_task', {
    task_type: 'knowledge_curation',
    task_title: 'ساخت پیش‌نویس دانش از منبع ورودی',
    task_description: 'متن منبع را با Qwen ساختاربندی کن. خروجی فقط پیش‌نویس است و باید پیش از انتشار توسط مدیر بازبینی شود.',
    target_agent: 'scientific_intelligence',
    task_priority: 3,
    task_input: {
      memory_scope: scope,
      organization_id: organizationId,
      user_id: userId,
      source_type: sourceType,
      source_reference: sourceReference,
      source_title: sourceTitle || null,
      raw_text: rawText,
      require_human_review: true,
      publish_automatically: false,
    },
  });
  if (error) {
    console.error('Knowledge curation task enqueue failed:', error.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=curation');
  }
  revalidatePath('/admin/intelligence/knowledge');
  revalidatePath('/admin/intelligence');
  redirect('/admin/intelligence/knowledge?curationQueued=1');
}

export async function importKnowledgeCurationResult(formData) {
  await requireRole(['admin']);
  const taskId = String(formData.get('task_id') ?? '').trim();
  if (!uuidPattern.test(taskId)) redirect('/admin/intelligence/knowledge?error=curation');
  const supabase = await createClient();
  const { data: task, error: taskError } = await supabase
    .from('ai_tasks')
    .select('id,task_type,status,input_payload,result_payload')
    .eq('id', taskId)
    .maybeSingle();
  if (taskError || !task || task.task_type !== 'knowledge_curation' || task.status !== 'succeeded') {
    redirect('/admin/intelligence/knowledge?error=curation');
  }
  const input = task.input_payload || {};
  const resultText = task.result_payload?.text;
  let parsed = null;
  try {
    const first = String(resultText || '').indexOf('{');
    const last = String(resultText || '').lastIndexOf('}');
    if (first >= 0 && last > first) parsed = JSON.parse(String(resultText).slice(first, last + 1));
  } catch { parsed = null; }
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const title = clean(parsed?.title, 200);
  const content = clean(parsed?.content, 20000);
  const memoryType = clean(parsed?.memory_type, 80);
  const languageCode = clean(parsed?.language_code || 'fa', 8);
  const tags = Array.isArray(parsed?.tags) ? parsed.tags.map((tag) => clean(tag, 48)).filter(Boolean).slice(0, 30) : [];
  const confidence = Number(parsed?.confidence);
  if (title.length < 2 || !content || memoryType.length < 2
      || !/^[a-z]{2}(-[A-Z]{2})?$/.test(languageCode)
      || !Number.isFinite(confidence) || confidence < 0 || confidence > 1
      || !['global','organization','user'].includes(input.memory_scope)
      || (input.memory_scope === 'organization' && !uuidPattern.test(String(input.organization_id || '')))
      || (input.memory_scope === 'user' && !uuidPattern.test(String(input.user_id || '')))) {
    redirect('/admin/intelligence/knowledge?error=curation');
  }

  const provenanceReference = `ai_task:${taskId}`;
  const { data: existing, error: duplicateError } = await supabase
    .from('ai_memory').select('id').eq('source_type', 'qwen_knowledge_curation')
    .eq('source_reference', provenanceReference).maybeSingle();
  if (duplicateError) redirect('/admin/intelligence/knowledge?error=curation');
  if (existing?.id) redirect('/admin/intelligence/knowledge?alreadyImported=1');

  const { data: memoryId, error: createError } = await supabase.rpc('admin_create_ai_memory', {
    p_memory_scope: input.memory_scope,
    p_organization_id: input.memory_scope === 'organization' ? input.organization_id : null,
    p_user_id: input.memory_scope === 'user' ? input.user_id : null,
    p_memory_type: memoryType,
    p_title: title,
    p_content: content,
    p_language_code: languageCode,
    p_tags: tags,
    p_source_type: 'qwen_knowledge_curation',
    p_source_reference: provenanceReference,
    p_confidence: confidence,
  });
  if (createError || !memoryId) {
    if (createError?.code === '23505') {
      redirect('/admin/intelligence/knowledge?alreadyImported=1');
    }
    console.error('Qwen knowledge draft import failed:', createError?.code || 'unknown');
    redirect('/admin/intelligence/knowledge?error=curation');
  }

  const sourceReference = clean(input.source_reference, 2000);
  const sourceType = clean(input.source_type, 80);
  if (sourceReference && sourceType.length >= 2) {
    const { error: sourceError } = await supabase.rpc('admin_attach_ai_memory_source', {
      p_memory_id: memoryId,
      p_source_type: sourceType,
      p_source_reference: sourceReference,
      p_source_title: clean(input.source_title, 500) || clean(parsed?.source_title, 500) || null,
      p_excerpt: clean(parsed?.source_excerpt, 4000) || null,
      p_reliability: Number.isFinite(confidence) ? confidence : null,
      p_accessed_at: new Date().toISOString(),
    });
    if (sourceError) {
      console.error('Qwen source attachment failed:', sourceError.code || 'unknown');
      redirect('/admin/intelligence/knowledge?importedWithoutSource=1');
    }
  }
  revalidatePath('/admin/intelligence/knowledge');
  revalidatePath('/admin/intelligence');
  redirect('/admin/intelligence/knowledge?curationImported=1');
}

