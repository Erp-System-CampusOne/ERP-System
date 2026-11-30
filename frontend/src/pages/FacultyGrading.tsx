import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Save, Download, Send, Award, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchInput } from '@/components/ui/search-input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useAssignedExaminations,
  useFacultyCourses,
  useFacultyStudents,
  useSaveDraftMarks,
  useSubmitMarksForApproval,
} from '@/features/faculty/hooks';
import { cn, extractApiErrorMessage } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import type { Course, Examination, Student } from '@/api/apiInterface';

type ScoreEntry = {
  internalScore: string;
  endSemScore: string;
};

function computeGradeFromTotal(total: number): string {
  if (total >= 90) return 'A+';
  if (total >= 85) return 'A';
  if (total >= 80) return 'A-';
  if (total >= 75) return 'B+';
  if (total >= 70) return 'B';
  if (total >= 65) return 'B-';
  if (total >= 60) return 'C+';
  if (total >= 55) return 'C';
  if (total >= 50) return 'C-';
  if (total >= 40) return 'D';
  return 'F';
}

type AssignedExamsResponse = {
  examinations?: Examination[];
  assignments?: Array<{ examination?: Examination; course?: Course }>;
  courses?: Course[];
};

export default function FacultyGrading() {
  const { data: assignedData, isLoading: loadingExams } = useAssignedExaminations();
  const { data: courses = [] } = useFacultyCourses();
  const {
    data: studentsData = [],
    isLoading: loadingStudents,
    isError: studentsError,
    refetch: refetchStudents,
  } = useFacultyStudents();

  const saveDraft = useSaveDraftMarks();
  const submitForApproval = useSubmitMarksForApproval();

  const examList = useMemo(() => {
    const raw = assignedData as AssignedExamsResponse | Examination[] | undefined;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.examinations)) return raw.examinations;
    if (Array.isArray(raw?.assignments)) {
      const seen = new Map<string, Examination>();
      raw.assignments.forEach((a) => {
        if (a.examination?.id) seen.set(a.examination.id, a.examination);
      });
      return Array.from(seen.values());
    }
    return [];
  }, [assignedData]);
  const courseList = useMemo(() => {
    const raw = assignedData as AssignedExamsResponse | undefined;
    if (Array.isArray(courses) && courses.length > 0) return courses as Course[];
    if (Array.isArray(raw?.courses) && raw.courses.length > 0) return raw.courses;
    return [];
  }, [courses, assignedData]);
  const studentsList = useMemo(
    () => (Array.isArray(studentsData) ? studentsData : []) as Student[],
    [studentsData]
  );

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [scores, setScores] = useState<Record<string, ScoreEntry>>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const activeExamId = selectedExamId || examList[0]?.id || '';
  const activeCourse =
    courseList.find((c) => c.id === selectedCourseId) || courseList[0];

  const handleScoreChange = (
    studentId: string,
    field: keyof ScoreEntry,
    value: string
  ) => {
    setScores((prev) => ({
      ...prev,
      [studentId]: {
        internalScore: prev[studentId]?.internalScore ?? '',
        endSemScore: prev[studentId]?.endSemScore ?? '',
        [field]: value,
      },
    }));
  };

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentsList.filter(
      (s) =>
        !q ||
        s.name?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q)
    );
  }, [studentsList, searchTerm]);

  const enteredResults = useMemo(() => {
    return studentsList
      .map((student) => {
        const entry = scores[student.id];
        if (!entry) return null;
        const internal = Number(entry.internalScore);
        const endSem = Number(entry.endSemScore);
        if (
          entry.internalScore.trim() === '' &&
          entry.endSemScore.trim() === ''
        ) {
          return null;
        }
        return {
          studentId: student.id,
          internalScore: Number.isFinite(internal) ? Math.min(40, Math.max(0, internal)) : 0,
          endSemScore: Number.isFinite(endSem) ? Math.min(60, Math.max(0, endSem)) : 0,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [studentsList, scores]);

  const handleSaveDraft = async () => {
    if (!activeExamId || !activeCourse) {
      toast.error('Please select an examination session and course.');
      return;
    }
    if (enteredResults.length === 0) {
      toast.error('Enter marks for at least one student before saving a draft.');
      return;
    }

    try {
      await saveDraft.mutateAsync({
        examId: activeExamId,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        results: enteredResults,
      });
      toast.success(`Saved draft marks for ${enteredResults.length} student(s).`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save draft marks.'));
    }
  };

  const handleConfirmSubmit = async () => {
    if (!activeExamId || !activeCourse) {
      toast.error('Please select an examination session and course.');
      return;
    }
    if (enteredResults.length === 0) {
      toast.error('Enter marks for at least one student before submitting.');
      return;
    }

    try {
      await submitForApproval.mutateAsync({
        examId: activeExamId,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        results: enteredResults,
      });
      toast.success(`Submitted ${enteredResults.length} student grades for HOD approval.`);
      setConfirmSubmitOpen(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to submit marks for approval.'));
    }
  };

  const handleExportCsv = () => {
    if (studentsList.length === 0) {
      toast.error('No students available to export.');
      return;
    }
    const headers = ['Roll Number', 'Student Name', 'Internal (40)', 'End Sem (60)', 'Total (100)', 'Projected Grade'];
    const rows = filteredStudents.map((s) => {
      const entry = scores[s.id];
      const internal = Number(entry?.internalScore) || 0;
      const endSem = Number(entry?.endSemScore) || 0;
      const total = internal + endSem;
      const grade =
        entry?.internalScore || entry?.endSemScore ? computeGradeFromTotal(total) : 'Pending';
      return [s.rollNumber, `"${(s.name || '').replace(/"/g, '""')}"`, internal, endSem, total, grade].join(',');
    });

    triggerTextDownload(
      `grades_${activeCourse?.code || 'course'}.csv`,
      [headers.join(','), ...rows].join('\n')
    );
    toast.success('Grade sheet exported to CSV.');
  };

  return (
    <PageShell
      title="Grade Entry"
      subtitle="Record student marks, save drafts, and submit final grades for approval"
      icon={Award}
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportCsv}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleSaveDraft}
            disabled={saveDraft.isPending || !activeExamId || !activeCourse}
          >
            {saveDraft.isPending ? (
              <Spinner size="sm" className="text-current" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Draft
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => setConfirmSubmitOpen(true)}
            disabled={submitForApproval.isPending || !activeExamId || !activeCourse}
          >
            <Send className="w-4 h-4" />
            Submit for Approval
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-1 space-y-4">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-display">Exam &amp; Course</CardTitle>
              <CardDescription>Select session and subject</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Examination Session
                </span>
                {loadingExams ? (
                  <Spinner size="sm" />
                ) : (
                  <Select value={activeExamId} onValueChange={setSelectedExamId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose examination..." />
                    </SelectTrigger>
                    <SelectContent>
                      {examList.length === 0 ? (
                        <SelectItem value="none" disabled>
                          No assigned exam sessions
                        </SelectItem>
                      ) : (
                        examList.map((exam) => (
                          <SelectItem key={exam.id} value={exam.id}>
                            {exam.title}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-border/50">
                <span className="text-xs font-medium text-muted-foreground block">
                  Subject Courses
                </span>
                {courseList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No courses assigned.</p>
                ) : (
                  <div className="space-y-1.5">
                    {courseList.map((course) => (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => setSelectedCourseId(course.id)}
                        className={cn(
                          'w-full text-left p-2.5 rounded-lg border-2 transition-all duration-200',
                          activeCourse?.id === course.id
                            ? 'border-primary bg-primary/5 shadow-xs'
                            : 'border-border/60 hover:border-primary/30 bg-card hover:bg-muted/30'
                        )}
                      >
                        <p className="font-semibold text-foreground text-sm truncate">
                          {course.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {course.code} • Sem {course.semester}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-display">Entry Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Students</span>
                <span className="font-semibold tabular-nums">{studentsList.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Marks Entered</span>
                <span className="font-semibold text-success tabular-nums">
                  {enteredResults.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Pending Entry</span>
                <span className="font-semibold text-warning tabular-nums">
                  {Math.max(0, studentsList.length - enteredResults.length)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-display">Student Grade Sheet</CardTitle>
                  <CardDescription>
                    {activeCourse
                      ? `Evaluating ${activeCourse.code} — ${activeCourse.name}`
                      : 'Select a course to evaluate marks'}
                  </CardDescription>
                </div>
                <SearchInput
                  containerClassName="sm:w-64"
                  placeholder="Search students..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onClear={() => setSearchTerm('')}
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {studentsError ? (
                <div className="p-6">
                  <ErrorState
                    asCard={false}
                    title="Failed to load student list"
                    onRetry={() => refetchStudents()}
                  />
                </div>
              ) : loadingStudents ? (
                <div className="p-4">
                  <TableSkeleton rows={5} columns={5} />
                </div>
              ) : filteredStudents.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No Students Found"
                  description="No enrolled students match your current search."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead className="w-32 text-center">Internal (40)</TableHead>
                      <TableHead className="w-32 text-center">End-Sem (60)</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((student) => {
                      const entry = scores[student.id];
                      const hasEntry =
                        Boolean(entry?.internalScore?.trim()) ||
                        Boolean(entry?.endSemScore?.trim());
                      const internalVal = Number(entry?.internalScore) || 0;
                      const endSemVal = Number(entry?.endSemScore) || 0;
                      const total = internalVal + endSemVal;
                      const grade = hasEntry ? computeGradeFromTotal(total) : '—';

                      return (
                        <TableRow key={student.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                <span className="text-xs font-semibold text-primary">
                                  {student.name
                                    ?.split(' ')
                                    .map((n) => n[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <p className="font-medium text-foreground">{student.name}</p>
                                <p className="text-xs text-muted-foreground font-mono">
                                  {student.rollNumber}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={40}
                              placeholder="0-40"
                              className="h-9 text-center font-mono"
                              value={entry?.internalScore ?? ''}
                              onChange={(e) =>
                                handleScoreChange(student.id, 'internalScore', e.target.value)
                              }
                            />
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={60}
                              placeholder="0-60"
                              className="h-9 text-center font-mono"
                              value={entry?.endSemScore ?? ''}
                              onChange={(e) =>
                                handleScoreChange(student.id, 'endSemScore', e.target.value)
                              }
                            />
                          </TableCell>
                          <TableCell className="text-center font-semibold font-mono tabular-nums">
                            {hasEntry ? total : '—'}
                          </TableCell>
                          <TableCell className="text-center">
                            {hasEntry ? (
                              <StatusBadge
                                variant={
                                  grade === 'F'
                                    ? 'destructive'
                                    : grade === 'D'
                                      ? 'warning'
                                      : 'success'
                                }
                                label={grade}
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">Pending</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        variant="default"
        title="Submit Marks for HOD Approval"
        description={
          <>
            Submit marks for <strong>{enteredResults.length}</strong> student(s) in{' '}
            <strong>{activeCourse?.name}</strong>? Submitted grades move into HOD verification.
          </>
        }
        confirmLabel="Submit Marks"
        isLoading={submitForApproval.isPending}
        onConfirm={handleConfirmSubmit}
      />
    </PageShell>
  );
}
