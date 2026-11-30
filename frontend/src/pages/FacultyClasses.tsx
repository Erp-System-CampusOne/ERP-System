import React from 'react';
import { BookOpen, Users, Clock, Building2, GraduationCap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useFacultyWorkload } from '@/features/faculty/hooks';

export default function FacultyClasses() {
  const { data: workload = [], isLoading, isError, refetch } = useFacultyWorkload();

  const totalHours = workload.reduce((acc, w) => acc + (w.hoursPerWeek || 0), 0);
  const totalStudents = workload.reduce((acc, w) => acc + (w.totalStudents || 0), 0);
  const distinctSections = new Set(workload.map((w) => w.section)).size;

  return (
    <PageShell
      title="My Classes"
      subtitle="View your assigned sections, teaching hours, and course workload"
      icon={BookOpen}
      headerContent={
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Courses"
            value={isLoading ? '—' : workload.length}
            subtext="Active subject assignments"
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Weekly Hours"
            value={isLoading ? '—' : `${totalHours}h`}
            subtext="Prescribed teaching load"
            icon={Clock}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Total Students"
            value={isLoading ? '—' : totalStudents}
            subtext="Across your classes"
            icon={Users}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Sections"
            value={isLoading ? '—' : distinctSections}
            subtext="Distinct student cohorts"
            icon={Building2}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      {isError ? (
        <ErrorState title="Failed to load faculty workload" onRetry={() => refetch()} />
      ) : isLoading ? (
        <CardListSkeleton count={4} />
      ) : workload.length === 0 ? (
        <EmptyState
          asCard
          icon={BookOpen}
          title="No Classes Assigned"
          description="Your course allocations will appear here once assigned by your HOD."
        />
      ) : (
        <div className="space-y-6">
          <Card className="border-2 border-border/60">
            <CardHeader>
              <CardTitle className="font-display">Assigned Courses</CardTitle>
              <CardDescription>Your current teaching assignments for this semester</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {workload.map((course, idx) => (
                <div
                  key={course.id || `${course.courseCode}-${course.section}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-muted/40 border border-border/50 hover:border-primary/25 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="p-3 rounded-xl bg-primary/10 text-primary shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">
                        {course.courseName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {course.courseCode} • Section {course.section}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground shrink-0">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {course.hoursPerWeek}h/week
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      {course.totalStudents ?? 0} students
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-4 h-4" />
                      {course.roomNumber || 'TBA'}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="font-display">Workload Distribution</CardTitle>
                <CardDescription>Weekly teaching hours by course</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {workload.map((course, idx) => (
                  <div
                    key={course.id || `wl-${idx}`}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">
                        {course.courseCode} (Sec {course.section})
                      </span>
                      <span className="text-muted-foreground font-mono">
                        {course.hoursPerWeek}h
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, (course.hoursPerWeek / 20) * 100)}
                      size="sm"
                      variant="default"
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="font-display">Student Distribution</CardTitle>
                <CardDescription>Headcount per section</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {workload.map((course, idx) => (
                  <div
                    key={course.id || `sd-${idx}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <span className="font-medium text-foreground text-sm">
                        {course.courseCode} – Section {course.section}
                      </span>
                    </div>
                    <span className="font-semibold font-mono text-foreground tabular-nums">
                      {course.totalStudents ?? 0}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </PageShell>
  );
}
