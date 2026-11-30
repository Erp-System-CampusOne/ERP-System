import type { User } from '@/api/apiInterface';

export const APPROVER_ROLES = [
  'admin',
  'hod',
  'management',
  'director',
  'principal',
  'super_admin',
] as const;

export function getUserRoles(user?: User | null, activeRole?: string): string[] {
  const roles = new Set<string>();
  const primary = (activeRole || user?.role || '').toLowerCase();
  if (primary) roles.add(primary);
  if (Array.isArray(user?.roles)) {
    for (const r of user.roles) {
      const normalized = String(r).toLowerCase();
      if (normalized) roles.add(normalized);
    }
  }
  return Array.from(roles);
}

export function hasAnyRole(
  user: User | null | undefined,
  allowedRoles: readonly string[],
  activeRole?: string
): boolean {
  const userRoles = getUserRoles(user, activeRole);
  if (userRoles.length === 0) return false;
  const allowed = new Set(allowedRoles.map((r) => r.toLowerCase()));
  return userRoles.some((r) => allowed.has(r));
}

export interface RoutePermissionRule {
  prefix: string;
  allowedRoles: readonly string[];
}

export const ROUTE_PERMISSIONS: readonly RoutePermissionRule[] = [
  { prefix: '/student', allowedRoles: ['student'] },
  { prefix: '/faculty', allowedRoles: ['faculty', 'examiner'] },
  { prefix: '/hod', allowedRoles: ['hod', 'admin', 'super_admin'] },
  { prefix: '/admin', allowedRoles: ['admin', 'super_admin'] },
  { prefix: '/finance', allowedRoles: ['finance_officer', 'admin', 'super_admin'] },
  { prefix: '/library', allowedRoles: ['librarian', 'admin', 'super_admin'] },
  {
    prefix: '/analytics',
    allowedRoles: ['management', 'analytics', 'admin', 'hod', 'director', 'principal', 'super_admin'],
  },
  { prefix: '/password-reset-requests', allowedRoles: APPROVER_ROLES },
];

export function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
