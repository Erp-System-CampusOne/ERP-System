import type { User } from '@/api/apiInterface';

const APPROVER_ROLE_SET = new Set([
  'admin',
  'hod',
  'management',
  'director',
  'principal',
  'super_admin',
]);

/**
 * Checks whether the current user holds an institutional superior role authorized
 * to review, approve, or reject password recovery requests.
 */
export function isApproverUser(user?: User | null, activeRole?: string): boolean {
  const normalizedRole = (activeRole || user?.role || '').toLowerCase();
  if (normalizedRole && APPROVER_ROLE_SET.has(normalizedRole)) {
    return true;
  }
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  return roles.some((r) => APPROVER_ROLE_SET.has(String(r).toLowerCase()));
}
