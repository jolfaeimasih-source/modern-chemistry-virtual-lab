'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

const value = (formData, key, max = 2000) => String(formData.get(key) || '').trim().slice(0, max);

export async function createLearningClass(formData) {
  const claims = await requireRole(['teacher']);
  const organizationId = value(formData, 'organizationId', 50);
  const title = value(formData, 'title', 160);
  if (!organizationId || !title) throw new Error('سازمان و نام کلاس الزامی است.');
  const supabase = await createClient();
  const { data: membership, error: membershipError } = await supabase
    .from('organization_members').select('id').eq('organization_id', organizationId)
    .eq('user_id', claims.sub).eq('member_role', 'teacher').eq('membership_status', 'active').maybeSingle();
  if (membershipError || !membership) throw new Error('عضویت فعال مدرس در این سازمان یافت نشد.');
  const { error } = await supabase.from('learning_classes').insert({
    organization_id: organizationId,
    teacher_user_id: claims.sub,
    title,
    subject: value(formData, 'subject', 100) || null,
    grade_level: value(formData, 'gradeLevel', 60) || null,
    description: value(formData, 'description', 2000) || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/teacher');
}

export async function createLearningAssignment(formData) {
  const claims = await requireRole(['teacher']);
  const classId = value(formData, 'classId', 50);
  const title = value(formData, 'title', 180);
  const instructions = value(formData, 'instructions', 5000);
  const maxScore = Number(value(formData, 'maxScore', 20) || 100);
  if (!classId || !title || !Number.isFinite(maxScore) || maxScore <= 0) throw new Error('اطلاعات تکلیف معتبر نیست.');
  const dueRaw = value(formData, 'dueAt', 40);
  const supabase = await createClient();
  const { error } = await supabase.from('learning_assignments').insert({
    class_id: classId,
    title,
    instructions,
    max_score: maxScore,
    due_at: dueRaw ? new Date(dueRaw).toISOString() : null,
    status: 'published',
    created_by: claims.sub,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/teacher');
}

export async function gradeLearningSubmission(formData) {
  const claims = await requireRole(['teacher']);
  const submissionId = value(formData, 'submissionId', 50);
  const score = Number(value(formData, 'score', 20));
  const feedback = value(formData, 'feedback', 2000) || null;
  if (!submissionId || !Number.isFinite(score) || score < 0) throw new Error('نمره معتبر نیست.');
  const supabase = await createClient();
  const { data: submission, error: readError } = await supabase.from('learning_submissions')
    .select('id,assignment_id,learning_assignments(max_score)').eq('id', submissionId).maybeSingle();
  if (readError || !submission) throw new Error('پاسخ دانش‌آموز یافت نشد یا دسترسی ندارید.');
  if (score > Number(submission.learning_assignments?.max_score ?? 100)) throw new Error('نمره از سقف تعیین‌شده بیشتر است.');
  const { error } = await supabase.from('learning_submissions').update({
    status: 'graded', score, feedback, graded_by: claims.sub, graded_at: new Date().toISOString(),
  }).eq('id', submissionId);
  if (error) throw new Error(error.message);
  revalidatePath('/teacher');
}
