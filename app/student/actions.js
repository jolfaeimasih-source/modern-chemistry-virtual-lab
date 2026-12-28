'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

export async function joinLearningClass(formData) {
  await requireRole(['student']);
  const joinCode = String(formData.get('joinCode') || '').trim().toUpperCase().slice(0, 20);
  if (!joinCode) throw new Error('کد عضویت کلاس را وارد کنید.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('join_learning_class', { target_join_code: joinCode });
  if (error) throw new Error(error.message);
  revalidatePath('/student');
}

export async function submitLearningAssignment(formData) {
  const claims = await requireRole(['student']);
  const assignmentId = String(formData.get('assignmentId') || '').trim();
  const responseText = String(formData.get('responseText') || '').trim().slice(0, 10000);
  if (!assignmentId || !responseText) throw new Error('پاسخ تمرین را وارد کنید.');
  const supabase = await createClient();
  const { error } = await supabase.from('learning_submissions').insert({
    assignment_id: assignmentId,
    student_user_id: claims.sub,
    response_text: responseText,
    status: 'submitted',
  });
  if (error) throw new Error(error.message);
  revalidatePath('/student');
}
