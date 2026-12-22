import { requireUser } from '../../lib/auth/guards';
import OrganizationsWorkspace from './workspace';

export default async function OrganizationsPage() {
  await requireUser();
  return <OrganizationsWorkspace />;
}
