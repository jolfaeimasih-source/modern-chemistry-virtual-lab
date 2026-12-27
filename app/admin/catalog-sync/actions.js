'use server';

import { redirect } from 'next/navigation';
import { requireRole } from '../../../lib/auth/guards';
import { createClient } from '../../../lib/supabase/server';

export async function syncMiksinStoreCatalog(formData) {
  await requireRole(['admin']);
  const raw = Number(formData.get('max_pages') ?? 5);
  const maxPages = [1, 2, 5, 10, 20].includes(raw) ? raw : 5;
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke('miksin-store-catalog-sync', {
    body: { max_pages: maxPages },
  });
  if (error || !data?.ok) redirect('/admin/catalog-sync?error=sync');
  redirect('/admin/catalog-sync?run_id=' + encodeURIComponent(data.run_id ?? ''));
}
