import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth/guards';
import LaboratoryEnvironment from './laboratory-environment';

export default async function LaboratoryPage() {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  if (['admin', 'sales_manager', 'sales'].includes(role)) redirect('/dashboard');
  return <LaboratoryEnvironment userEmail={claims.email ?? ''} role={role ?? 'member'} />;
}
