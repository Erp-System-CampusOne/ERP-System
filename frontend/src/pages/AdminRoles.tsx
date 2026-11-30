import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Shield,
  Save,
  Key,
  CheckCircle,
  XCircle,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SearchInput } from '@/components/ui/search-input';
import { Spinner } from '@/components/ui/spinner';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useRoles, useRoleMutations } from '@/features/admin/hooks';
import { cn, extractApiErrorMessage } from '@/lib/utils';

type Permission = {
  id: string;
  name: string;
  description: string;
  category: string;
};

type AdminRole = {
  id: string;
  name?: string;
  description?: string;
  status?: 'active' | 'inactive' | string;
  users?: number;
  permissions?: string[];
  color?: string;
};

const PERMISSIONS: Permission[] = [
  { id: 'students_view', name: 'View Students', description: 'View student profiles and details', category: 'Students' },
  { id: 'students_manage', name: 'Manage Students', description: 'Add, edit, delete student records', category: 'Students' },
  { id: 'faculty_view', name: 'View Faculty', description: 'View faculty directory and profiles', category: 'Faculty' },
  { id: 'faculty_manage', name: 'Manage Faculty', description: 'Add, edit, delete faculty records', category: 'Faculty' },
  { id: 'academics_manage', name: 'Manage Academics', description: 'Manage courses, degrees, and departments', category: 'Academics' },
  { id: 'attendance_manage', name: 'Manage Attendance', description: 'Mark and edit attendance records', category: 'Academics' },
  { id: 'grades_manage', name: 'Manage Grades', description: 'Enter and publish student grades', category: 'Academics' },
  { id: 'finance_view', name: 'View Finance', description: 'View financial reports and transactions', category: 'Finance' },
  { id: 'finance_manage', name: 'Manage Finance', description: 'Manage fee structures and payments', category: 'Finance' },
  { id: 'library_manage', name: 'Manage Library', description: 'Manage book catalog and circulation', category: 'Library' },
  { id: 'analytics_view', name: 'View Analytics', description: 'Access analytics and institutional reports', category: 'Analytics' },
];

export default function AdminRoles() {
  const { data: rolesData, isLoading, isError, refetch } = useRoles();
  const roleMutations = useRoleMutations();

  const roles = useMemo(
    () => (Array.isArray(rolesData) ? rolesData : []) as AdminRole[],
    [rolesData]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [draftPermissionsByRole, setDraftPermissionsByRole] = useState<
    Record<string, string[]>
  >({});

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;

  const activePermissionsSet = useMemo(() => {
    if (!selectedRole) return new Set<string>();
    const current = draftPermissionsByRole[selectedRole.id] ?? selectedRole.permissions ?? [];
    return new Set(current);
  }, [selectedRole, draftPermissionsByRole]);

  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roles.filter(
      (role) =>
        !q ||
        role.name?.toLowerCase().includes(q) ||
        role.description?.toLowerCase().includes(q)
    );
  }, [roles, searchQuery]);

  const groupedPermissions = useMemo(() => {
    const grouped: Record<string, Permission[]> = {};
    PERMISSIONS.forEach((perm) => {
      if (!grouped[perm.category]) grouped[perm.category] = [];
      grouped[perm.category].push(perm);
    });
    return grouped;
  }, []);

  const togglePermission = (permId: string) => {
    if (!selectedRole) return;
    const next = new Set(activePermissionsSet);
    if (next.has(permId)) next.delete(permId);
    else next.add(permId);
    setDraftPermissionsByRole((prev) => ({
      ...prev,
      [selectedRole.id]: Array.from(next),
    }));
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    try {
      await roleMutations.updatePermissions.mutateAsync({
        role: selectedRole.id,
        permissions: Array.from(activePermissionsSet),
      });
      toast.success(`Saved permissions for role "${selectedRole.name || selectedRole.id}".`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save role permissions.'));
    }
  };

  return (
    <PageShell
      title="Role-Based Access Control"
      subtitle="Configure institutional permissions across student, academic, finance, and library roles"
      icon={Shield}
      headerContent={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Roles"
            value={isLoading ? '—' : roles.length}
            subtext="Defined system roles"
            icon={Shield}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Active Roles"
            value={isLoading ? '—' : roles.filter((r) => r.status === 'active').length}
            subtext="Enabled for login"
            icon={CheckCircle}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Assigned Accounts"
            value={
              isLoading ? '—' : roles.reduce((acc, r) => acc + (r.users || 0), 0)
            }
            subtext="Total mapped users"
            icon={Users}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Permission Scopes"
            value={PERMISSIONS.length}
            subtext="Granular capabilities"
            icon={Key}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      {isError ? (
        <ErrorState title="Failed to load roles & permissions" onRetry={() => refetch()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <Card className="border-2 border-border/60">
              <CardHeader className="pb-4 space-y-3">
                <div>
                  <CardTitle className="text-lg font-display">System Roles</CardTitle>
                  <CardDescription>Select a role to configure permissions</CardDescription>
                </div>
                <SearchInput
                  placeholder="Search roles..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClear={() => setSearchQuery('')}
                />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Spinner />
                  </div>
                ) : filteredRoles.length === 0 ? (
                  <EmptyState
                    icon={Shield}
                    title="No Roles Matched"
                    description="No roles match your search filter."
                  />
                ) : (
                  <div className="space-y-2">
                    {filteredRoles.map((role) => (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => setSelectedRoleId(role.id)}
                        className={cn(
                          'w-full p-3 rounded-xl border-2 text-left transition-colors',
                          selectedRole?.id === role.id
                            ? 'border-primary bg-primary/5'
                            : 'border-border/60 hover:border-primary/30'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn('p-2 rounded-lg shrink-0', role.color || 'bg-primary')}>
                            <Shield className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{role.name}</p>
                            <p className="text-xs text-muted-foreground">{role.users || 0} users</p>
                          </div>
                          {role.status === 'active' ? (
                            <CheckCircle className="w-4 h-4 text-success shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-muted-foreground shrink-0" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            {selectedRole ? (
              <Card className="border-2 border-border/60">
                <CardHeader className="pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          'p-2.5 rounded-xl shrink-0',
                          selectedRole.color || 'bg-primary'
                        )}
                      >
                        <Shield className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-lg font-display">
                          {selectedRole.name}
                        </CardTitle>
                        <CardDescription>{selectedRole.description}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Badge variant="secondary" className="gap-1 px-2.5 py-1">
                        <Users className="w-3.5 h-3.5" /> {selectedRole.users || 0} Users
                      </Badge>
                      <Button
                        size="sm"
                        onClick={handleSavePermissions}
                        disabled={roleMutations.updatePermissions.isPending}
                        className="gap-1.5"
                      >
                        {roleMutations.updatePermissions.isPending ? (
                          <Spinner size="sm" className="text-current" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        Save Permissions
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {Object.entries(groupedPermissions).map(([category, perms]) => (
                    <div key={category}>
                      <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2">
                        <Key className="w-4 h-4 text-muted-foreground" />
                        {category}
                      </h3>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {perms.map((perm) => {
                          const enabled =
                            activePermissionsSet.has(perm.id) ||
                            activePermissionsSet.has('all');
                          return (
                            <button
                              key={perm.id}
                              type="button"
                              onClick={() => togglePermission(perm.id)}
                              className={cn(
                                'flex items-center justify-between p-3 rounded-xl border-2 text-left transition-colors',
                                enabled
                                  ? 'border-primary/40 bg-primary/5'
                                  : 'border-border/60 hover:border-primary/25'
                              )}
                            >
                              <div className="flex-1 min-w-0 pr-2">
                                <p className="font-medium text-sm text-foreground">{perm.name}</p>
                                <p className="text-xs text-muted-foreground">{perm.description}</p>
                              </div>
                              <div
                                className={cn(
                                  'p-1 rounded-md shrink-0',
                                  enabled
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground'
                                )}
                              >
                                {enabled ? (
                                  <CheckCircle className="w-4 h-4" />
                                ) : (
                                  <XCircle className="w-4 h-4" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                asCard
                icon={Shield}
                title="Select a Role"
                description="Choose a system role on the left to review and edit permissions."
              />
            )}
          </div>
        </div>
      )}
    </PageShell>
  );
}
