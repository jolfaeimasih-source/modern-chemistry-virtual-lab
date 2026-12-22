import AcceptInvitation from './accept-invitation';

export default async function AcceptInvitationPage({ searchParams }) {
  const params = await searchParams;
  return <AcceptInvitation token={params?.token || ''} />;
}
