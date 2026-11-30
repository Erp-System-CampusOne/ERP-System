import React from 'react';
import { TrendingUp, AlertTriangle, CheckCircle, Clock, ClipboardList } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { ProgressRing } from '@/components/shared/ProgressRing';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useStudentAttendance } from '@/features/student/hooks';
import { cn } from '@/lib/utils';
import type { AttendanceRecord } from '@/api/apiInterface';

function AttendanceRow({ record }: { record: AttendanceRecord }) {
  const percentage = record.percentage;
  const isShortage = percentage < 75;
  const variant =
    percentage >= 75 ? 'success' : percentage >= 65 ? 'warning' : 'destructive';

  return (
    <Card className="border-2 border-border/60 bg-card hover:border-primary/25 transition-colors">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground">
                {record.subjectCode}
              </span>
              <StatusBadge
                variant={isShortage ? 'destructive' : 'success'}
                label={isShortage ? 'Below 75%' : 'Good Standing'}
              />
            </div>
            <p className="font-semibold text-foreground mt-1.5">{record.subjectName}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {record.attendedClasses} / {record.totalClasses} classes attended
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="w-32 hidden sm:block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Attendance</span>
                <span
                  className={cn(
                    'font-mono font-semibold tabular-nums',
                    percentage >= 75
                      ? 'text-success'
                      : percentage >= 65
                        ? 'text-warning'
                        : 'text-destructive'
                  )}
                >
                  {percentage}%
                </span>
              </div>
              <Progress value={percentage} size="sm" variant={variant} />
            </div>
            <ProgressRing percentage={percentage} size="sm" />
          </div>
        </div>

        {isShortage && (
          <div className="mt-3 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20">
            <p className="text-xs text-destructive font-medium flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Attendance shortage! You need{' '}
              {Math.max(
                1,
                Math.ceil((75 * record.totalClasses - 100 * record.attendedClasses) / 25)
              )}{' '}
              consecutive classes to reach 75%.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function StudentAttendance() {
  const { data: attendance, isLoading, isError, refetch } = useStudentAttendance();
  const shortageSubjects = attendance?.records.filter((r) => r.percentage < 75) || [];

  return (
    <PageShell
      title="Attendance"
      subtitle="Track your subject-wise class attendance and 75% threshold standing"
      icon={ClipboardList}
      headerContent={
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Overall Percentage"
            value={isLoading ? '—' : `${attendance?.overallPercentage ?? 0}%`}
            subtext="Combined across enrolled subjects"
            icon={TrendingUp}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Classes Attended"
            value={isLoading ? '—' : (attendance?.attendedLectures ?? 0)}
            subtext="Verified present sessions"
            icon={CheckCircle}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Total Classes"
            value={isLoading ? '—' : (attendance?.totalLectures ?? 0)}
            subtext="Delivered lectures & labs"
            icon={Clock}
            iconBgClassName="bg-primary text-primary-foreground"
          />
        </div>
      }
    >
      <div className="space-y-6">
        {isError ? (
          <ErrorState
            title="Failed to load attendance"
            onRetry={() => refetch()}
          />
        ) : isLoading ? (
          <CardListSkeleton count={4} />
        ) : (
          <>
            {shortageSubjects.length > 0 && (
              <Card className="border-2 border-destructive/60 bg-destructive/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-display flex items-center gap-2 text-destructive">
                    <AlertTriangle className="w-5 h-5" />
                    Attendance Warning
                  </CardTitle>
                  <CardDescription>
                    You have {shortageSubjects.length} subject
                    {shortageSubjects.length > 1 ? 's' : ''} below the mandatory 75% attendance
                    requirement
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {shortageSubjects.map((s) => (
                      <StatusBadge
                        key={s.id}
                        variant="destructive"
                        label={`${s.subjectCode}: ${s.percentage}%`}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {!attendance?.records?.length ? (
              <EmptyState
                asCard
                icon={ClipboardList}
                title="No attendance records yet"
                description="Subject attendance breakdown will appear as faculty log sessions."
              />
            ) : (
              <div className="space-y-3">
                {attendance.records.map((record) => (
                  <AttendanceRow key={record.id} record={record} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}
