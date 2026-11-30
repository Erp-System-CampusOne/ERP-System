import type { User } from '@/api/apiInterface';
import { APPROVER_ROLES, hasAnyRole } from './rbac';

export { APPROVER_ROLES };

/**
 * Checks whether the signed-in user holds a role authorized to review and approve password resets.
 */
export function isApproverUser(user?: User | null, activeRole?: string): boolean {
  return hasAnyRole(user, APPROVER_ROLES, activeRole);
}
