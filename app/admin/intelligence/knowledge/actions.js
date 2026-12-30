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
