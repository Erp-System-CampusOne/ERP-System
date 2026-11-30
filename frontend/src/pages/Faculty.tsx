import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ClipboardList,
  ArrowRight,
  BookOpen,
  TrendingUp,
  Clock,
  Calendar,
  Bookmark,
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import {
  useFacultyProfile,
  useFacultyWorkload,
  useFacultyTimetable,
} from '@/features/faculty/hooks';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { safeFormatDate } from '@/lib/utils';

export default function Faculty() {
  const { data: profile, isError: profileError, refetch: refetchProfile } = useFacultyProfile();
  const { data: workload = [], isLoading: workloadLoading } = useFacultyWorkload();
  const { data: timetableData, isLoading: timetableLoading } = useFacultyTimetable();

  const totalHours = workload.reduce((acc, w) => acc + w.hoursPerWeek, 0);
  const totalStudents = workload.reduce((acc, w) => acc + (w.totalStudents || 0), 0);

  const todayName = safeFormatDate(new Date(), 'EEEE', 'Monday');
  const todayFormatted = safeFormatDate(new Date(), 'EEEE, MMMM d, yyyy', 'Today');
  const allEntries = timetableData?.entries || [];
  const todayClasses = allEntries
    .filter((entry) => entry.dayOfWeek?.toLowerCase() === todayName.toLowerCase())
    .sort((a, b) => a.period - b.period);

  if (profileError) {
    return (
      <PageShell title="Faculty Dashboard" subtitle="Academic teaching workspace">
        <ErrorState
          title="Unable to load faculty profile"
          message="Please retry or verify your session."
          onRetry={() => refetchProfile()}
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Faculty Dashboard"
      subtitle={
        profile
          ? `${profile.designation} • ${profile.department} • Emp Code: ${profile.employeeCode}`
          : 'Teaching workload, attendance & class schedule'
      }
      badge={
        profile?.campusId ? (
          <Badge variant="primarySubtle" className="font-mono">
            {profile.campusId}
          </Badge>
        ) : undefined
      }
      actions={
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-success/10 text-emerald-700 dark:text-emerald-400 font-medium text-sm">
          <TrendingUp className="w-4 h-4" />
          <span>{profile?.leaveBalance ?? 0} Leave Days Available</span>
        </div>
      }
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Weekly Hours"
            value={`${totalHours}h`}
            subtext={`${workload.length} courses assigned`}
            icon={Clock}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Total Students"
            value={totalStudents}
            subtext="Across all sections"
            icon={Users}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Classes Today"
            value={todayClasses.length}
            subtext={
              todayClasses[0]
                ? `Next: ${todayClasses[0].subjectCode} (${todayClasses[0].timeSlot})`
                : 'No classes scheduled today'
            }
            icon={Calendar}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Leave Balance"
            value={profile?.leaveBalance ?? 0}
            subtext="Days available"
            icon={Bookmark}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      <div className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Today's Schedule</CardTitle>
                <CardDescription>{todayFormatted}</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/faculty/timetable">
                  View All <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {timetableLoading ? (
                <div className="py-8 flex justify-center">
                  <Spinner />
                </div>
              ) : todayClasses.length === 0 ? (
                <EmptyState
                  icon={Calendar}
                  title="No lectures scheduled today"
                  description={`No periods assigned for ${todayName}. View your full weekly grid for other sessions.`}
                  className="py-6"
                />
              ) : (
                <div className="space-y-3">
                  {todayClasses.map((entry, idx) => (
                    <div
                      key={entry.id || `${entry.subjectCode}-${idx}`}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/30"
                    >
                      <div className="flex flex-col items-center min-w-[78px] text-xs font-mono text-muted-foreground">
                        <span>P{entry.period}</span>
                        <span>{entry.timeSlot}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {entry.subjectName || entry.subjectCode}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Section {entry.section || 'A'} • Room {entry.roomNumber || 'TBA'}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          to={`/faculty/attendance?course=${encodeURIComponent(entry.subjectCode)}&section=${encodeURIComponent(entry.section || 'A')}`}
                        >
                          Mark Attendance
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Assigned Courses</CardTitle>
                <CardDescription>Current semester workload</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/faculty/classes">
                  View All <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {workloadLoading ? (
                <div className="py-8 flex justify-center">
                  <Spinner />
                </div>
              ) : workload.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No courses allocated"
                  description="Course allocations for your account will appear here once assigned by your HOD."
                  className="py-6"
                />
              ) : (
                <div className="space-y-3">
                  {workload.slice(0, 4).map((course, idx) => (
                    <div
                      key={course.id || `${course.courseCode}-${course.section}-${idx}`}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/30"
                    >
                      <div className="p-2 rounded-lg bg-primary/10">
                        <BookOpen className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">{course.courseName}</p>
                        <p className="text-sm text-muted-foreground">
                          {course.courseCode} • Section {course.section}
                          {course.roomNumber ? ` • ${course.roomNumber}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold text-primary">
                          {course.hoursPerWeek}h
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {course.totalStudents ?? 0} students
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <QuickActionCard
              href="/faculty/attendance"
              icon={ClipboardList}
              label="Mark Attendance"
              description="Record student attendance"
            />
            <QuickActionCard
              href="/faculty/classes"
              icon={Users}
              label="My Classes"
              description="View assigned batches"
            />
            <QuickActionCard
              href="/faculty/grading"
              icon={Bookmark}
              label="Grade Entry"
              description="Submit student grades"
            />
            <QuickActionCard
              href="/faculty/leaves"
              icon={Bookmark}
              label="Leave Requests"
              description="Apply for leave"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
