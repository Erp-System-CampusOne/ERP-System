import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Check, X, Save, BookOpen, Calendar, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useFacultyWorkload,
  useFacultyCourses,
  useFacultyStudents,
  useMarkAttendance,
} from '@/features/faculty/hooks';
import { cn, extractApiErrorMessage } from '@/lib/utils';
import type { Course, Student, WorkloadAssignment } from '@/api/apiInterface';

type ClassOption = {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  section: string;
  time: string;
};

export default function FacultyAttendance() {
  const { data: workload = [], isLoading: loadingWorkload } = useFacultyWorkload();
  const { data: courses = [] } = useFacultyCourses();
  const {
    data: studentsData = [],
    isLoading: loadingStudents,
    isError: studentsError,
    refetch: refetchStudents,
  } = useFacultyStudents();
  const markAttendance = useMarkAttendance();

  const classesList: ClassOption[] = useMemo(() => {
    const courseList = courses as Course[];
    if ((workload as WorkloadAssignment[]).length > 0) {
      return (workload as WorkloadAssignment[]).map((w) => {
        const matched = courseList.find((c) => c.code === w.courseCode);
        return {
          id: w.id ?? `${w.courseCode}-${w.section}`,
          courseId: matched?.id ?? w.id ?? '',
          courseCode: w.courseCode,
          courseName: w.courseName,
          section: w.section,
          time: w.hoursPerWeek ? `${w.hoursPerWeek} hrs/week` : 'Scheduled class',
        };
      });
    }
    return courseList.map((c) => ({
      id: c.id,
      courseId: c.id,
      courseCode: c.code,
      courseName: c.name,
      section: 'A',
      time: `Semester ${c.semester}`,
    }));
  }, [workload, courses]);

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [sessionDate, setSessionDate] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));
  const [period, setPeriod] = useState<string>('1');
  const [attendance, setAttendance] = useState<Record<string, 'present' | 'absent'>>({});

  const currentClass = classesList.find((c) => c.id === selectedClassId) ?? classesList[0];

  const studentRows = useMemo(() => {
    const allStudents = (Array.isArray(studentsData) ? studentsData : []) as Student[];
    if (!currentClass?.section) return allStudents;
    const sectionMatches = allStudents.filter(
      (s) => !s.section || s.section === currentClass.section
    );
    return sectionMatches.length > 0 ? sectionMatches : allStudents;
  }, [studentsData, currentClass]);

  const presentCount = studentRows.filter((s) => attendance[s.id] !== 'absent').length;
  const totalCount = studentRows.length;
  const pct = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  const handleToggle = (studentId: string) => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: (prev[studentId] ?? 'present') === 'present' ? 'absent' : 'present',
    }));
  };

  const handleMarkAll = (status: 'present' | 'absent') => {
    setAttendance((prev) => {
      const updated = { ...prev };
      studentRows.forEach((s) => {
        updated[s.id] = status;
      });
      return updated;
    });
  };

  const handleSaveAttendance = async () => {
    if (!currentClass?.courseId) {
      toast.error('Please select a course session before saving attendance.');
      return;
    }
    if (studentRows.length === 0) {
      toast.error('No students found to record attendance.');
      return;
    }

    const presentStudentIds = studentRows
      .filter((s) => (attendance[s.id] ?? 'present') === 'present')
      .map((s) => s.id);
    const absentStudentIds = studentRows
      .filter((s) => attendance[s.id] === 'absent')
      .map((s) => s.id);

    try {
      await markAttendance.mutateAsync({
        courseId: currentClass.courseId,
        section: currentClass.section || 'A',
        date: sessionDate,
        period: Number(period),
        presentStudentIds,
        absentStudentIds,
      });
      toast.success(
        `Saved attendance for ${currentClass.courseName} (${presentStudentIds.length}/${studentRows.length} present).`
      );
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save attendance.'));
    }
  };

  return (
    <PageShell
      title="Mark Attendance"
      subtitle="Record daily session attendance for your assigned courses"
      icon={BookOpen}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleMarkAll('present')}>
            All Present
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleMarkAll('absent')}>
            All Absent
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-4">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display">Select Class</CardTitle>
              <CardDescription>Choose a course &amp; session parameters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingWorkload ? (
                <CardListSkeleton count={2} />
              ) : classesList.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No Assigned Classes"
                  description="Assigned classes will appear once workload is allocated."
                />
              ) : (
                <div className="space-y-2">
                  {classesList.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={cn(
                        'w-full text-left p-3 rounded-xl border-2 transition-all duration-200',
                        currentClass?.id === cls.id
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border/60 hover:border-primary/30 bg-card hover:bg-muted/30'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                          <BookOpen className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground text-sm truncate">
                            {cls.courseName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Section {cls.section} • {cls.time}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/50">
                <div className="space-y-1.5">
                  <Label htmlFor="att-date" className="text-xs flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Date
                  </Label>
                  <Input
                    id="att-date"
                    type="date"
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Period</Label>
                  <Select value={period} onValueChange={setPeriod}>
                    <SelectTrigger>
                      <SelectValue placeholder="Period" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                        <SelectItem key={p} value={String(p)}>
                          Period {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Present Ratio</span>
                <span className="font-semibold font-mono tabular-nums text-foreground">
                  {presentCount}/{totalCount} ({pct}%)
                </span>
              </div>
              <Progress value={pct} variant={pct >= 75 ? 'success' : 'warning'} size="md" />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-display">
                    {currentClass?.courseName ?? 'No Class Selected'} – Section{' '}
                    {currentClass?.section ?? '—'}
                  </CardTitle>
                  <CardDescription>
                    {sessionDate} • Period {period} • {currentClass?.time ?? 'Scheduled class'}
                  </CardDescription>
                </div>
                <Button
                  className="gap-2 shrink-0"
                  onClick={handleSaveAttendance}
                  disabled={markAttendance.isPending || !currentClass || studentRows.length === 0}
                >
                  {markAttendance.isPending ? (
                    <Spinner size="sm" className="text-current" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Attendance
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {studentsError ? (
                <ErrorState
                  asCard={false}
                  title="Unable to load class roster"
                  onRetry={() => refetchStudents()}
                />
              ) : loadingStudents ? (
                <CardListSkeleton count={5} />
              ) : studentRows.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No Students Enrolled"
                  description="No department students matched this class roster."
                />
              ) : (
                <div className="space-y-2">
                  {studentRows.map((student) => {
                    const isPresent = (attendance[student.id] ?? 'present') === 'present';
                    return (
                      <div
                        key={student.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40 hover:border-primary/25 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <span className="text-sm font-semibold text-primary">
                              {student.name
                                ?.split(' ')
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">
                              {student.name}
                            </p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {student.rollNumber}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggle(student.id)}
                          className={cn(
                            'flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200 shrink-0',
                            isPresent
                              ? 'bg-success/10 text-success border-2 border-success/30'
                              : 'bg-destructive/10 text-destructive border-2 border-destructive/30'
                          )}
                        >
                          {isPresent ? (
                            <>
                              <Check className="w-4 h-4" /> Present
                            </>
                          ) : (
                            <>
                              <X className="w-4 h-4" /> Absent
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
