import { redirect } from 'next/navigation';
import { requireUser, getRoleHome } from '../../lib/auth/guards';

export default async function DashboardRedirectPage() {
  const claims = await requireUser();
  redirect(getRoleHome(claims.app_metadata?.role));
}
