import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import LaboratoryEnvironment from './laboratory-environment';

export default async function LaboratoryPage() {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  if (['admin', 'sales_manager'].includes(role)) redirect('/dashboard');
  const supabase = await createClient();
  const { data: activeSession } = await supabase.from('virtual_lab_sessions').select('id,station_key').eq('user_id', claims.sub).eq('status', 'active').order('started_at', { ascending: false }).limit(1).maybeSingle();
  return <LaboratoryEnvironment userEmail={claims.email ?? ''} role={role ?? 'member'} initialSessionId={activeSession?.id ?? null} initialStation={activeSession?.station_key ?? 'bench'} />;
}
