import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { FileText, Calendar, Download, Award, TrendingUp, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useStudentGrades,
  useExaminations,
  useStudentProfile,
} from '@/features/student/hooks';
import { safeFormatDate } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';

export default function StudentExams() {
  const navigate = useNavigate();
  const { data: profile } = useStudentProfile();
  const {
    data: grades = [],
    isLoading: isLoadingGrades,
    isError: gradesError,
    refetch: refetchGrades,
  } = useStudentGrades();
  const {
    data: examinations = [],
    isLoading: isLoadingExams,
    isError: examsError,
    refetch: refetchExams,
  } = useExaminations();

  const latestRecord = grades[0];
  const cgpa = latestRecord?.cgpa || 0;
  const totalCredits = latestRecord?.totalCredits || 0;
  const subjects = latestRecord?.subjects || [];

  const handleDownloadMarksheet = () => {
    if (!latestRecord || subjects.length === 0) {
      toast.info('Your semester marksheet will be available once grades are published.');
      return;
    }
    const content = [
      'CAMPUSONE ERP — PROVISIONAL SEMESTER MARKSHEET',
      '='.repeat(58),
      `Student   : ${profile?.name || 'Student'} (${profile?.rollNumber || 'N/A'})`,
      `Semester  : ${latestRecord.semester ?? profile?.semester ?? 'N/A'}`,
      `SGPA/CGPA : ${cgpa.toFixed(2)}  |  Credits: ${totalCredits}`,
      '-'.repeat(58),
      ...subjects.map(
        (s) =>
          `${s.subjectCode.padEnd(10)} ${s.subjectName.padEnd(28)} Grade: ${s.grade} (${s.gradePoint} pts, ${s.credits} cr)`
      ),
      '='.repeat(58),
      `Issued On : ${format(new Date(), 'PPpp')}`,
    ].join('\n');

    triggerTextDownload(
      `marksheet_${profile?.rollNumber || 'student'}_sem${latestRecord.semester ?? ''}.txt`,
      content,
      'text/plain;charset=utf-8'
    );
    toast.success('Semester marksheet downloaded.');
  };

  const handleDownloadTranscript = () => {
    if (grades.length === 0) {
      toast.info('No published grade records available for transcript generation.');
      return;
    }
    const content = [
      'CAMPUSONE ERP — CONSOLIDATED ACADEMIC TRANSCRIPT',
      '='.repeat(58),
      `Student    : ${profile?.name || 'Student'}`,
      `Roll No    : ${profile?.rollNumber || 'N/A'}`,
      `Department : ${profile?.department || 'N/A'}`,
      `Overall CGPA: ${cgpa.toFixed(2)}`,
      '',
      ...grades.flatMap((sem) => [
        `--- Semester ${sem.semester ?? 'N/A'} (SGPA: ${sem.sgpa ?? sem.cgpa ?? '—'}) ---`,
        ...(sem.subjects || []).map(
          (s) => `  ${s.subjectCode} | ${s.subjectName} | Grade ${s.grade} | ${s.credits} Credits`
        ),
        '',
      ]),
    ].join('\n');

    triggerTextDownload(
      `transcript_${profile?.rollNumber || 'student'}.txt`,
      content,
      'text/plain;charset=utf-8'
    );
    toast.success('Consolidated transcript downloaded.');
  };

  const handleDownloadHallTicket = () => {
    const released = examinations.filter((e) => e.hallTicketReleased);
    if (released.length === 0) {
      toast.info('Hall tickets have not been released by the Examination Cell yet.');
      return;
    }
    const exam = released[0];
    const content = [
      'CAMPUSONE ERP — EXAMINATION HALL TICKET',
      '='.repeat(52),
      `Examination : ${exam.title}`,
      `Dates       : ${safeFormatDate(exam.startDate, 'MMM dd, yyyy')} - ${safeFormatDate(exam.endDate, 'MMM dd, yyyy')}`,
      `Student     : ${profile?.name || 'Student'} (${profile?.campusId || 'N/A'})`,
      `Roll No     : ${profile?.rollNumber || 'N/A'}`,
      `Department  : ${profile?.department || 'N/A'}`,
      '='.repeat(52),
    ].join('\n');

    triggerTextDownload(
      `hall_ticket_${profile?.rollNumber || 'student'}.txt`,
      content,
      'text/plain;charset=utf-8'
    );
    toast.success(`Hall ticket downloaded for "${exam.title}".`);
  };

  const documentActions = [
    { label: 'Marksheet', icon: FileText, onClick: handleDownloadMarksheet },
    { label: 'Certificate', icon: Award, onClick: () => navigate('/student/documents') },
    { label: 'Hall Ticket', icon: CheckCircle, onClick: handleDownloadHallTicket },
    { label: 'Transcripts', icon: FileText, onClick: handleDownloadTranscript },
  ];

  return (
    <PageShell
      title="Examinations"
      subtitle="View your published grade reports, upcoming exam schedules, and admit cards"
      icon={Award}
      headerContent={
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Cumulative CGPA"
            value={isLoadingGrades ? '—' : cgpa.toFixed(2)}
            subtext="Academic performance index"
            icon={Award}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Credits Earned"
            value={isLoadingGrades ? '—' : totalCredits}
            subtext="Completed coursework credits"
            icon={TrendingUp}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Scheduled Exams"
            value={isLoadingExams ? '—' : examinations.length}
            subtext={`${examinations.filter((e) => e.hallTicketReleased).length} hall tickets released`}
            icon={Calendar}
            iconBgClassName="bg-info text-white"
          />
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-2 border-border/60">
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                Grade Report
              </CardTitle>
              <CardDescription>Current semester performance</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingGrades ? (
                <CardListSkeleton count={2} />
              ) : gradesError ? (
                <ErrorState
                  asCard={false}
                  title="Unable to load grade report"
                  onRetry={() => refetchGrades()}
                />
              ) : subjects.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No Grades Available"
                  description="Your subject grades will appear here once published."
                />
              ) : (
                <div className="space-y-3">
                  {subjects.map((subject, index) => (
                    <div
                      key={`${subject.subjectCode}-${index}`}
                      className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {subject.subjectName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {subject.subjectCode} • {subject.credits} credits
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-display text-lg font-bold text-primary">
                          {subject.grade}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {subject.gradePoint} pts
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Examination Schedule
              </CardTitle>
              <CardDescription>Upcoming and ongoing exam sessions</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingExams ? (
                <CardListSkeleton count={2} />
              ) : examsError ? (
                <ErrorState
                  asCard={false}
                  title="Unable to load examination schedule"
                  onRetry={() => refetchExams()}
                />
              ) : examinations.length === 0 ? (
                <EmptyState
                  icon={Calendar}
                  title="No Exams Scheduled"
                  description="Examination dates and hall tickets will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {examinations.map((exam) => (
                    <div
                      key={exam.id}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-border/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-warning/10 shrink-0">
                          <FileText className="w-5 h-5 text-warning" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{exam.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {safeFormatDate(exam.startDate, 'MMM d')} –{' '}
                            {safeFormatDate(exam.endDate, 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={exam.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-2 border-border/60">
          <CardHeader>
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <Download className="w-5 h-5 text-primary" />
              Official Exam & Academic Documents
            </CardTitle>
            <CardDescription>
              Download released admit cards, marksheets, or request official certificates
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {documentActions.map((doc) => (
                <Button
                  key={doc.label}
                  type="button"
                  variant="outline"
                  className="h-auto py-4 flex-col gap-2 hover:border-primary/40"
                  onClick={doc.onClick}
                >
                  <doc.icon className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium">{doc.label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
