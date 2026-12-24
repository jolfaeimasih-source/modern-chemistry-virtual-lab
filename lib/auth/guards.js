import { redirect } from 'next/navigation';
import { createClient } from '../supabase/server';

export async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect('/login');
  return data.claims;
}

export async function requireRole(allowedRoles) {
  const claims = await requireUser();
  const role = claims.app_metadata?.role;
  if (!allowedRoles.includes(role)) redirect('/dashboard');
  return claims;
}

export function getRoleHome(role) {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  if (role === 'staff') return '/staff/operations';
  return '/student';
}
