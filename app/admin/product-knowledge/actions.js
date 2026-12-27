'use server';

import { redirect } from 'next/navigation';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

const textField = (formData, name, max = 4000) => String(formData.get(name) ?? '').trim().slice(0, max);

export async function createScientificProfile(formData) {
  const claims = await requireRole(['admin']);
  const sourceKind = textField(formData, 'source_kind', 40);
  const externalKey = textField(formData, 'external_source_key', 180);
  const canonicalName = textField(formData, 'canonical_name', 240);
  const summary = textField(formData, 'scientific_summary', 4000);
  const principle = textField(formData, 'operating_principle', 4000);
  const safety = textField(formData, 'safety_context', 4000);
  const applications = textField(formData, 'applications', 1200).split(/[،,\n]/).map((v) => v.trim()).filter(Boolean).slice(0, 30);
  const industries = textField(formData, 'industries', 1200).split(/[،,\n]/).map((v) => v.trim()).filter(Boolean).slice(0, 30);
  const allowed = ['product_catalog', 'materials_catalog', 'equipment_catalog', 'external_store'];
  if (!allowed.includes(sourceKind) || externalKey.length < 2 || canonicalName.length < 2) {
    redirect('/admin/product-knowledge?error=profile_invalid');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('scientific_product_profiles').insert({
    source_kind: sourceKind,
    external_source_key: externalKey,
    canonical_name: canonicalName,
    scientific_summary: summary || null,
    operating_principle: principle || null,
    safety_context: safety || null,
    applications,
    industries,
    created_by: claims.sub,
    verification_status: 'draft',
  });
  redirect(error ? '/admin/product-knowledge?error=profile_save' : '/admin/product-knowledge?saved=profile');
}

export async function createScientificUseCase(formData) {
  const claims = await requireRole(['admin']);
  const slug = textField(formData, 'slug', 100).toLowerCase();
  const title = textField(formData, 'title', 240);
  const summary = textField(formData, 'summary', 3000);
  const domain = textField(formData, 'application_domain', 120);
  const safety = textField(formData, 'safety_notes', 3000);
  const steps = textField(formData, 'ordered_steps', 4000).split('\n').map((v) => v.trim()).filter(Boolean).slice(0, 20);
  const allowedSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!allowedSlug.test(slug) || title.length < 2) redirect('/admin/product-knowledge?error=usecase_invalid');
  const supabase = await createClient();
  const { error } = await supabase.from('scientific_use_cases').insert({
    slug, title, summary: summary || null, application_domain: domain || null,
    safety_notes: safety || null, ordered_steps: steps, created_by: claims.sub,
    publication_status: 'draft', validation_level: 'concept',
  });
  redirect(error ? '/admin/product-knowledge?error=usecase_save' : '/admin/product-knowledge?saved=usecase');
}
