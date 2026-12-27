'use server';

import { redirect } from 'next/navigation';
import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';

export async function collectArianCatalog(formData) {
  await requireRole(['admin']);
  const raw = Number(formData.get('max_pages') ?? 8);
  const maxPages = [5, 8, 12, 20].includes(raw) ? raw : 8;
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke('store-catalog-intelligence', {
    body: { action: 'collect', source_key: 'arian_tajhiz', max_pages: maxPages },
  });
  if (error || !data?.ok) redirect('/admin/catalog-sync?error=collect');
  redirect('/admin/catalog-sync?run_id=' + encodeURIComponent(data.run_id ?? ''));
}
