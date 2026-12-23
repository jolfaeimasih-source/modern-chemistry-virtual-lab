import { requireUser } from '../../../lib/auth/guards';
import OrganizationPreviewWorkspace from './workspace';

export default async function OrganizationPreviewPage() {
  await requireUser();
  return <OrganizationPreviewWorkspace />;
}
