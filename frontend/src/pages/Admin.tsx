import React from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  Users,
  GraduationCap,
  BookOpen,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Bell,
  ArrowRight,
  UserCheck,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useInstitutionalMetrics,
  useNotices,
  useFeeDefaulters,
} from '@/features/admin/hooks';
import { useSystemActivity } from '@/features/analytics/hooks';
import { cn, formatCurrency, safeFormatDate } from '@/lib/utils';
import type { SystemActivity } from '@/api/apiInterface';

export default function Admin() {
  const {
    data: metrics,
    isLoading: metricsLoading,
    isError: metricsError,
    refetch: refetchMetrics,
  } = useInstitutionalMetrics();
  const { data: systemActivity } = useSystemActivity();
  const { data: defaulters } = useFeeDefaulters();
  const { data: notices } = useNotices();

  const urgentNotices = notices?.filter((n) => n.isUrgent) || [];

  return (
    <PageShell
      title="Admin Dashboard"
      subtitle="Campus operations and institutional governance overview"
      icon={ShieldCheck}
      headerContent={
        metricsError ? (
          <ErrorState
            title="Unable to load institutional metrics"
            onRetry={() => refetchMetrics()}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Students"
              value={metricsLoading ? '—' : (metrics?.totalStudents ?? 0).toLocaleString()}
              subtext="Enrolled students"
              icon={GraduationCap}
              iconBgClassName="bg-success text-white"
            />
            <StatCard
              label="Total Faculty"
              value={metricsLoading ? '—' : (metrics?.totalFaculty ?? 0)}
              subtext="Teaching staff"
              icon={Users}
              iconBgClassName="bg-info text-white"
            />
            <StatCard
              label="Fee Collection"
              value={metricsLoading ? '—' : `${metrics?.feeCollectionRate ?? 0}%`}
              subtext="Current semester"
              icon={TrendingUp}
              iconBgClassName="bg-warning text-white"
            />
            <StatCard
              label="Avg Attendance"
              value={metricsLoading ? '—' : `${metrics?.averageAttendance ?? 0}%`}
              subtext="Campus-wide average"
              icon={UserCheck}
              iconBgClassName="bg-primary text-primary-foreground"
            />
          </div>
        )
      }
    >
      <div className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-2 border-border/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-display">Recent Activity</CardTitle>
                <CardDescription>System activity and audit updates</CardDescription>
              </CardHeader>
              <CardContent>
                {!systemActivity?.length ? (
                  <EmptyState
                    icon={FileText}
                    title="No Recent Activity"
                    description="System actions and audit events will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {systemActivity.map((activity: SystemActivity) => (
                      <div
                        key={activity.id}
                        className="flex items-center gap-4 p-3 rounded-xl bg-muted/40 border border-border/40"
                      >
                        <div
                          className={cn(
                            'p-2 rounded-lg shrink-0',
                            activity.type === 'success'
                              ? 'bg-success/10 text-success'
                              : activity.type === 'warning'
                                ? 'bg-warning/10 text-warning'
                                : activity.type === 'destructive'
                                  ? 'bg-destructive/10 text-destructive'
                                  : 'bg-info/10 text-info'
                          )}
                        >
                          {activity.type === 'success' ? (
                            <GraduationCap className="w-5 h-5" />
                          ) : activity.type === 'warning' ? (
                            <AlertTriangle className="w-5 h-5" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {activity.action}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">
                            {activity.description}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-lg font-display">Fee Defaulters</CardTitle>
                  <CardDescription>Students with pending fee dues</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/finance/dues">
                    View All <ArrowRight className="ml-1 w-4 h-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {!defaulters?.length ? (
                  <EmptyState
                    icon={DollarSign}
                    title="No Pending Defaulters"
                    description="All student fee installments are up to date."
                  />
                ) : (
                  <div className="space-y-3">
                    {defaulters.slice(0, 3).map((defaulter) => (
                      <div
                        key={defaulter.studentId}
                        className="flex items-center gap-4 p-3 rounded-xl bg-destructive/5 border-l-4 border-destructive"
                      >
                        <div className="p-2 rounded-lg bg-destructive/10 shrink-0">
                          <AlertTriangle className="w-5 h-5 text-destructive" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {defaulter.name}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">
                            {defaulter.department} • Roll: {defaulter.rollNumber}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono font-semibold text-destructive tabular-nums">
                            {formatCurrency(defaulter.dueAmount)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {defaulter.daysOverdue} days overdue
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="border-2 border-border/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-display">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Departments</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {metrics?.totalDepartments ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Active Courses</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {metrics?.activeCourses ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Placement Rate</span>
                  <span className="font-mono font-semibold tabular-nums text-success">
                    {metrics?.placementRate ?? 0}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">NIRF Score</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {metrics?.nirfRankingScore ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-lg font-display">Urgent Notices</CardTitle>
                <Bell className="w-5 h-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {urgentNotices.length === 0 ? (
                  <EmptyState
                    icon={Bell}
                    title="No urgent notices"
                    description="No high-priority announcements active."
                  />
                ) : (
                  <div className="space-y-2">
                    {urgentNotices.slice(0, 3).map((notice) => (
                      <Link
                        key={notice.id}
                        to="/admin/notices"
                        className="block p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border/40"
                      >
                        <StatusBadge variant="destructive" label="Urgent" className="mb-1.5" />
                        <p className="font-medium text-sm text-foreground line-clamp-2">
                          {notice.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {safeFormatDate(notice.publishedAt, 'MMM d, yyyy')}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <QuickActionCard
              href="/admin/students"
              icon={GraduationCap}
              label="Students"
              description="Manage enrollment"
              iconBgClassName="bg-success text-white"
            />
            <QuickActionCard
              href="/admin/faculty"
              icon={Users}
              label="Faculty"
              description="Faculty directory"
              iconBgClassName="bg-info text-white"
            />
            <QuickActionCard
              href="/admin/hod"
              icon={ShieldCheck}
              label="HODs"
              description="Academic leadership"
              iconBgClassName="bg-primary text-primary-foreground"
            />
            <QuickActionCard
              href="/admin/academics"
              icon={BookOpen}
              label="Academics"
              description="Courses & departments"
              iconBgClassName="bg-warning text-white"
            />
            <QuickActionCard
              href="/admin/examinations"
              icon={FileText}
              label="Examinations"
              description="Exams & results"
              iconBgClassName="bg-primary text-primary-foreground"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
