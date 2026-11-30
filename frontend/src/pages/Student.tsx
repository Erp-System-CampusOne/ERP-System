import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  BookOpen,
  ClipboardList,
  DollarSign,
  Library,
  Calendar,
  TrendingUp,
  Bell,
  ArrowRight,
  Award,
  FileText,
  Download,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { ProgressRing } from '@/components/shared/ProgressRing';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  useStudentProfile,
  useStudentAttendance,
  useStudentCourses,
  useStudentTimetable,
  useNotices,
  useExaminations,
} from '@/features/student/hooks';
import { cn, safeFormatDate } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import type { Course, Examination, TimetableEntry } from '@/api/apiInterface';

export default function Student() {
  const { data: profile } = useStudentProfile();
  const { data: attendance } = useStudentAttendance();
  const { data: courses } = useStudentCourses();
  const { data: timetable } = useStudentTimetable();
  const { data: notices } = useNotices();
  const { data: examinations } = useExaminations();

  const todayName = format(new Date(), 'EEEE');
  const todayClasses =
    timetable?.entries
      ?.filter((e: TimetableEntry) => e.dayOfWeek === todayName)
      .sort((a, b) => a.period - b.period)
      .slice(0, 4) || [];
  const upcomingExams = (examinations?.slice(0, 3) || []) as Examination[];

  const handleDownloadHallTicket = (exam: Examination) => {
    if (!exam.hallTicketReleased) {
      toast.info(`Hall ticket for "${exam.title}" has not been released yet.`);
      return;
    }

    const lines = [
      'CAMPUSONE ERP — OFFICIAL EXAMINATION HALL TICKET',
      '='.repeat(52),
      `Examination : ${exam.title}`,
      `Schedule    : ${safeFormatDate(exam.startDate, 'MMM dd, yyyy')} - ${safeFormatDate(exam.endDate, 'MMM dd, yyyy')}`,
      `Status      : ${(exam.status || 'scheduled').toUpperCase()}`,
      '-'.repeat(52),
      `Student     : ${profile?.name || 'Registered Student'}`,
      `Campus ID   : ${profile?.campusId || 'N/A'}`,
      `Roll Number : ${profile?.rollNumber || 'N/A'}`,
      `Department  : ${profile?.department || 'N/A'}`,
      `Semester    : ${profile?.semester ?? 'N/A'} · Section ${profile?.section || 'N/A'}`,
      '='.repeat(52),
      `Generated   : ${format(new Date(), 'PPpp')}`,
    ].join('\n');

    triggerTextDownload(
      `hall_ticket_${profile?.rollNumber || 'student'}_${exam.id.slice(0, 6)}.txt`,
      lines,
      'text/plain;charset=utf-8'
    );
    toast.success(`Hall ticket downloaded for "${exam.title}".`);
  };

  return (
    <PageShell
      title={`Welcome back, ${profile?.name?.split(' ')[0] || 'Student'}`}
      subtitle={`${profile?.department || 'Department'} • Semester ${profile?.semester ?? '—'} • Section ${profile?.section || '—'}${profile?.rollNumber ? ` • Roll No: ${profile.rollNumber}` : ''}`}
      badge={
        profile?.campusId ? (
          <Badge variant="primarySubtle" className="font-mono text-xs">
            {profile.campusId}
          </Badge>
        ) : undefined
      }
      actions={
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-success/10 text-success text-sm font-medium border border-success/20">
          <Award className="w-4 h-4" />
          <span>CGPA: {profile?.cgpa ?? 'N/A'}</span>
        </div>
      }
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Overall Attendance"
            value={`${attendance?.overallPercentage ?? 0}%`}
            subtext={`${attendance?.attendedLectures ?? 0} of ${attendance?.totalLectures ?? 0} classes`}
            icon={ClipboardList}
            iconBgClassName="bg-success text-white"
            trend={
              attendance?.overallPercentage && attendance.overallPercentage >= 75
                ? 'up'
                : 'down'
            }
          />
          <StatCard
            label="Current CGPA"
            value={profile?.cgpa ?? 'N/A'}
            subtext={`Semester ${profile?.semester ?? '—'}`}
            icon={TrendingUp}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Enrolled Courses"
            value={courses?.length ?? 0}
            subtext={`${courses?.filter((c: Course) => c.type === 'lab').length ?? 0} lab courses`}
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Fee Status"
            value={profile?.feeStatus === 'paid' ? 'Paid' : 'Due'}
            subtext={profile?.feeStatus === 'paid' ? 'All fees cleared' : 'Settlement pending'}
            icon={DollarSign}
            iconBgClassName={
              profile?.feeStatus === 'paid'
                ? 'bg-success text-white'
                : 'bg-destructive text-destructive-foreground'
            }
          />
        </div>
      }
    >
      <div className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-lg font-display">Today's Schedule</CardTitle>
                  <CardDescription>{format(new Date(), 'EEEE, MMMM d, yyyy')}</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/student/timetable">
                    View All <ArrowRight className="ml-1 w-4 h-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {todayClasses.length > 0 ? (
                  <div className="space-y-3">
                    {todayClasses.map((cls: TimetableEntry, idx: number) => (
                      <div
                        key={cls.id || `${cls.period}-${idx}`}
                        className="flex items-center gap-4 p-3 rounded-xl bg-muted/40 border border-border/40"
                      >
                        <div className="flex flex-col items-center min-w-[56px]">
                          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                            Period
                          </span>
                          <span className="font-mono text-sm font-bold">{cls.period}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {cls.subjectName || cls.subjectCode}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">
                            {cls.facultyName || 'Faculty TBA'} • {cls.roomNumber || 'Room TBA'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs sm:text-sm text-muted-foreground">
                            {cls.timeSlot}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Calendar}
                    title={`No classes scheduled for ${todayName}`}
                    description="Check your full weekly timetable for all upcoming sessions."
                  />
                )}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-lg font-display">Upcoming Examinations</CardTitle>
                  <CardDescription>Examination schedules & hall tickets</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/student/exams">
                    View All <ArrowRight className="ml-1 w-4 h-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {upcomingExams.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No upcoming examinations"
                    description="Exam dates and admit cards will appear once published."
                  />
                ) : (
                  <div className="space-y-3">
                    {upcomingExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-muted/40 border-l-4 border-warning"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 rounded-lg bg-warning/10 shrink-0">
                            <FileText className="w-5 h-5 text-warning" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-foreground truncate">{exam.title}</p>
                              <StatusBadge
                                variant={exam.hallTicketReleased ? 'success' : 'secondary'}
                                label={exam.hallTicketReleased ? 'Hall Ticket Ready' : 'Not Released'}
                              />
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {safeFormatDate(exam.startDate, 'MMM d, yyyy')}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 shrink-0"
                          onClick={() => handleDownloadHallTicket(exam)}
                        >
                          <Download className="w-4 h-4" />
                          Hall Ticket
                        </Button>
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
                <CardTitle className="text-lg font-display">Attendance Overview</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                <ProgressRing percentage={attendance?.overallPercentage ?? 0} sublabel="Overall" />
                <div className="mt-4 w-full space-y-2">
                  {attendance?.records.slice(0, 4).map((record) => (
                    <div key={record.id} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground truncate max-w-[160px]">
                        {record.subjectName}
                      </span>
                      <span
                        className={cn(
                          'font-mono font-semibold tabular-nums',
                          record.percentage >= 75
                            ? 'text-success'
                            : record.percentage >= 65
                              ? 'text-warning'
                              : 'text-destructive'
                        )}
                      >
                        {record.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
                <Button variant="ghost" size="sm" className="mt-3 w-full" asChild>
                  <Link to="/student/attendance">
                    View Full Report <ArrowRight className="ml-1 w-4 h-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-lg font-display">Notices</CardTitle>
                <Bell className="w-5 h-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {!notices?.length ? (
                  <EmptyState
                    icon={Bell}
                    title="No notices"
                    description="You are all caught up with campus announcements."
                  />
                ) : (
                  <div className="space-y-2">
                    {notices.slice(0, 3).map((notice) => (
                      <Link
                        key={notice.id}
                        to="/student/notices"
                        className="block p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border/50"
                      >
                        {notice.isUrgent && (
                          <StatusBadge variant="destructive" label="Urgent" className="mb-1.5" />
                        )}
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <QuickActionCard
              href="/student/courses"
              icon={BookOpen}
              label="My Courses"
              description="View syllabus and details"
              iconBgClassName="bg-primary text-primary-foreground"
            />
            <QuickActionCard
              href="/student/attendance"
              icon={ClipboardList}
              label="Attendance"
              description="Track your class ratio"
              iconBgClassName="bg-success text-white"
            />
            <QuickActionCard
              href="/student/fees"
              icon={DollarSign}
              label="Fee Payment"
              description="Pay fees & download receipts"
              iconBgClassName="bg-info text-white"
            />
            <QuickActionCard
              href="/student/library"
              icon={Library}
              label="Library"
              description="Check borrowed books"
              iconBgClassName="bg-warning text-white"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
