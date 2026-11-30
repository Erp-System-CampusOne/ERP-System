import React, { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { AppLayout } from '@/components/shared/AppLayout';
import { getDashboardPath } from '@/lib/dashboardRoutes';
import { isApproverUser } from '@/lib/approver';
import { getUserRoles, hasAnyRole, matchesRoutePrefix, ROUTE_PERMISSIONS } from '@/lib/rbac';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, role, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const userRole = (role || user?.role || '').toLowerCase();
  const userRoles = getUserRoles(user, role);

  // HODs navigating to faculty portal routes are routed to their unified HOD command center
  if (matchesRoutePrefix(location.pathname, '/faculty') && userRoles.includes('hod')) {
    return <Navigate to="/hod" replace />;
  }

  if (
    matchesRoutePrefix(location.pathname, '/password-reset-requests') &&
    !isApproverUser(user, role)
  ) {
    const fallback = getDashboardPath(userRole);
    return <Navigate to={fallback !== location.pathname ? fallback : '/login'} replace />;
  }

  const matchedRule = ROUTE_PERMISSIONS.find((rule) =>
    matchesRoutePrefix(location.pathname, rule.prefix)
  );
  if (matchedRule && !hasAnyRole(user, matchedRule.allowedRoles, role)) {
    const fallback = getDashboardPath(userRole);
    return <Navigate to={fallback !== location.pathname ? fallback : '/login'} replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}
