import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  FileText,
  Plus,
  Calendar,
  Award,
  CheckCircle,
  Clock,
  Upload,
  Download,
  Edit,
  Trash2,
  BarChart3,
  Send,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchInput } from '@/components/ui/search-input';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { AssignExaminerDialog } from '@/components/shared/AssignExaminerDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useExaminations,
  useExaminationMutations,
  useExaminers,
  useCourses,
  useStudentsList,
} from '@/features/admin/hooks';
import {
  downloadAuthenticatedBlob,
  getExamStats,
  submitExamResults,
} from '@/api/apiCall';
import { extractApiErrorMessage, safeFormatDate } from '@/lib/utils';
import type { ExamStatsSummary, Examination } from '@/api/apiInterface';

export default function AdminExaminations() {
  const { data: examinations = [], isLoading, isError, refetch } = useExaminations();
  const { data: examiners = [], isLoading: loadingExaminers } = useExaminers();
  const { data: courses = [] } = useCourses();
  const { data: students = [] } = useStudentsList();
  const examinationMutations = useExaminationMutations();

  const [activeTab, setActiveTab] = useState<'schedule' | 'invigilation' | 'results'>('schedule');
  const [searchQuery, setSearchQuery] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examForm, setExamForm] = useState({
    title: '',
    academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
    semester: 1,
    startDate: '',
    endDate: '',
  });

  const [deletingExam, setDeletingExam] = useState<Examination | null>(null);
  const [releasingExam, setReleasingExam] = useState<Examination | null>(null);

  const [statsDialogExam, setStatsDialogExam] = useState<Examination | null>(null);
  const [examStats, setExamStats] = useState<ExamStatsSummary | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const [uploadingExam, setUploadingExam] = useState<Examination | null>(null);
  const [uploadCourseCode, setUploadCourseCode] = useState('');
  const [csvMarksText, setCsvMarksText] = useState('');
  const [uploadingMarks, setUploadingMarks] = useState(false);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return examinations.filter(
      (exam) =>
        !q ||
        exam.title.toLowerCase().includes(q) ||
        (exam.academicYear || '').toLowerCase().includes(q)
    );
  }, [examinations, searchQuery]);

  const stats = useMemo(
    () => ({
      totalExams: examinations.length,
      upcoming: examinations.filter((e) => e.status === 'upcoming').length,
      completed: examinations.filter((e) => e.status === 'completed').length,
      pendingResults: examinations.filter((e) => e.status === 'ongoing').length,
    }),
    [examinations]
  );

  const handleOpenAddModal = () => {
    setEditingExamId(null);
    setExamForm({
      title: '',
      academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
      semester: 1,
      startDate: '',
      endDate: '',
    });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (exam: Examination) => {
    setEditingExamId(exam.id);
    setExamForm({
      title: exam.title,
      academicYear: exam.academicYear || '',
      semester: exam.semester || 1,
      startDate: safeFormatDate(exam.startDate, 'yyyy-MM-dd', ''),
      endDate: safeFormatDate(exam.endDate, 'yyyy-MM-dd', ''),
    });
    setShowAddModal(true);
  };

  const handleCreateOrUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingExamId) {
        await examinationMutations.update.mutateAsync({ id: editingExamId, ...examForm });
        toast.success(`Updated examination "${examForm.title}".`);
      } else {
        await examinationMutations.create.mutateAsync(examForm);
        toast.success(`Created examination "${examForm.title}".`);
      }
      setShowAddModal(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save examination.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExam) return;
    try {
      await examinationMutations.remove.mutateAsync(deletingExam.id);
      toast.success(`Deleted "${deletingExam.title}".`);
      setDeletingExam(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete examination.'));
    }
  };

  const handleConfirmReleaseHallTickets = async () => {
    if (!releasingExam) return;
    try {
      await examinationMutations.releaseHallTickets.mutateAsync(releasingExam.id);
      toast.success(`Released hall tickets for "${releasingExam.title}".`);
      setReleasingExam(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to release hall tickets.'));
    }
  };

  const handleOpenStats = async (exam: Examination) => {
    setStatsDialogExam(exam);
    setExamStats(null);
    setLoadingStats(true);
    try {
      const data = await getExamStats(exam.id);
      setExamStats(data);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load examination statistics.'));
      setStatsDialogExam(null);
    } finally {
      setLoadingStats(false);
    }
  };

  const handleDownloadResultsCsv = async (exam: Examination) => {
    try {
      await downloadAuthenticatedBlob(
        `/examinations/${encodeURIComponent(exam.id)}/download-results`,
        `exam_results_${exam.id.slice(0, 8)}.csv`
      );
      toast.success(`Downloaded results CSV for "${exam.title}".`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to download examination results.'));
    }
  };

  const handleOpenUploadResults = (exam: Examination) => {
    setUploadingExam(exam);
    setUploadCourseCode(courses[0]?.code || '');
    setCsvMarksText('');
  };

  const handleSubmitUploadedMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadingExam || !uploadCourseCode) {
      toast.error('Please select a course before uploading results.');
      return;
    }

    const parsedRows: Array<{
      studentId: string;
      internalScore: number;
      endSemScore: number;
    }> = [];

    const lines = csvMarksText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const [identifierRaw, intRaw, endRaw] = line.split(',').map((s) => s.trim());
      if (!identifierRaw) continue;
      const matched = students.find(
        (s) =>
          s.id === identifierRaw ||
          s.rollNumber.toLowerCase() === identifierRaw.toLowerCase()
      );
      if (!matched) continue;
      parsedRows.push({
        studentId: matched.id,
        internalScore: Number(intRaw) || 0,
        endSemScore: Number(endRaw) || 0,
      });
    }

    if (parsedRows.length === 0) {
      toast.error(
        'Enter at least one valid line formatted as RollNumber,InternalScore,EndSemScore.'
      );
      return;
    }

    setUploadingMarks(true);
    try {
      await submitExamResults({
        id: uploadingExam.id,
        courseCode: uploadCourseCode,
        results: parsedRows,
      });
      toast.success(`Uploaded ${parsedRows.length} student result(s) for ${uploadCourseCode}.`);
      setUploadingExam(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to upload examination results.'));
    } finally {
      setUploadingMarks(false);
    }
  };

  return (
    <PageShell
      title="Examinations Cell"
      subtitle="Manage schedules, hall tickets, invigilator assignments, and result publishing"
      icon={Award}
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toast.info(
                `Reminder queued for pending evaluators across ${examinations.length} exam sessions.`
              )
            }
          >
            <Send className="w-4 h-4 mr-1.5" /> Remind Faculty
          </Button>
          <Button size="sm" onClick={handleOpenAddModal} className="gap-1.5">
            <Plus className="w-4 h-4" /> Create Exam
          </Button>
        </div>
      }
      headerContent={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Exams"
            value={isLoading ? '—' : stats.totalExams}
            icon={FileText}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Upcoming"
            value={isLoading ? '—' : stats.upcoming}
            icon={Calendar}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Completed"
            value={isLoading ? '—' : stats.completed}
            icon={CheckCircle}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Ongoing / Pending"
            value={isLoading ? '—' : stats.pendingResults}
            icon={Clock}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      {isError ? (
        <ErrorState title="Failed to load examinations data" onRetry={() => refetch()} />
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          className="space-y-6"
        >
          <TabsList>
            <TabsTrigger value="schedule">
              <Calendar className="w-4 h-4 mr-1.5" /> Schedule
            </TabsTrigger>
            <TabsTrigger value="invigilation">
              <Users className="w-4 h-4 mr-1.5" /> Invigilation
            </TabsTrigger>
            <TabsTrigger value="results">
              <Award className="w-4 h-4 mr-1.5" /> Results
            </TabsTrigger>
          </TabsList>

          <TabsContent value="schedule" className="mt-0">
            <Card className="border-2 border-border/60">
              <CardHeader className="pb-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-display">Examination Schedule</CardTitle>
                    <CardDescription>{filteredExams.length} scheduled sessions</CardDescription>
                  </div>
                  <SearchInput
                    containerClassName="sm:w-64"
                    placeholder="Search exams..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onClear={() => setSearchQuery('')}
                  />
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <CardListSkeleton count={3} />
                ) : filteredExams.length === 0 ? (
                  <EmptyState
                    icon={Calendar}
                    title="No Examinations Found"
                    description="Create a new examination session or adjust your search query."
                  />
                ) : (
                  <div className="space-y-3">
                    {filteredExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="p-4 rounded-xl border-2 border-border/60 bg-card flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-primary/30 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display font-semibold text-base text-foreground">
                              {exam.title}
                            </h3>
                            <StatusBadge status={exam.status} />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {exam.academicYear} • Semester {exam.semester}
                          </p>
                          <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {safeFormatDate(exam.startDate, 'MMM d')} –{' '}
                            {safeFormatDate(exam.endDate, 'MMM d, yyyy')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          {exam.hallTicketReleased ? (
                            <StatusBadge variant="success" label="Hall Tickets Released" />
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setReleasingExam(exam)}
                            >
                              Release Hall Tickets
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => handleOpenEditModal(exam)}
                            aria-label={`Edit ${exam.title}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={() => setDeletingExam(exam)}
                            aria-label={`Delete ${exam.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invigilation" className="mt-0">
            <Card className="border-2 border-border/60">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
                <div>
                  <CardTitle className="text-lg font-display">Invigilation &amp; Examiners</CardTitle>
                  <CardDescription>
                    Registered examiners and active course evaluation duties
                  </CardDescription>
                </div>
                <AssignExaminerDialog triggerText="+ Appoint Examiner" size="sm" />
              </CardHeader>
              <CardContent>
                {loadingExaminers ? (
                  <CardListSkeleton count={3} />
                ) : examiners.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="No Examiners Configured"
                    description="Appoint an examiner above to assign invigilation and evaluation duties."
                  />
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {examiners.map((examiner) => (
                      <div
                        key={examiner.id}
                        className="p-4 rounded-xl border-2 border-border/60 bg-card space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-foreground">{examiner.name}</p>
                            <p className="text-xs text-muted-foreground">{examiner.email}</p>
                          </div>
                          {examiner.campusId && (
                            <Badge variant="primarySubtle" className="font-mono text-xs">
                              {examiner.campusId}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Active Assignments: {examiner.examinerAssignments?.length || 0}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="results" className="mt-0">
            <Card className="border-2 border-border/60">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-display">Results Management</CardTitle>
                <CardDescription>
                  View exam analytics, batch-upload marks CSV, or export final grade sheets
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <CardListSkeleton count={3} />
                ) : examinations.length === 0 ? (
                  <EmptyState
                    icon={Award}
                    title="No Examinations Found"
                    description="Create an examination session first to manage results."
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {examinations.map((exam) => (
                      <div
                        key={exam.id}
                        className="p-4 rounded-xl border-2 border-border/60 bg-card flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display font-semibold text-foreground">
                              {exam.title}
                            </h3>
                            <StatusBadge status={exam.status} />
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {exam.academicYear} • Semester {exam.semester} • Held{' '}
                            {safeFormatDate(exam.startDate, 'MMM yyyy')}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleOpenStats(exam)}
                          >
                            <BarChart3 className="w-3.5 h-3.5" /> View Stats
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleDownloadResultsCsv(exam)}
                          >
                            <Download className="w-3.5 h-3.5" /> Export CSV
                          </Button>
                          <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleOpenUploadResults(exam)}
                          >
                            <Upload className="w-3.5 h-3.5" /> Upload Marks
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editingExamId ? 'Edit Examination' : 'Create New Examination'}
            </DialogTitle>
            <DialogDescription>
              Schedule examination window details and target semester.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateOrUpdateExam} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ex-title">Exam Title *</Label>
              <Input
                id="ex-title"
                required
                placeholder="e.g. End-Semester Spring 2026"
                value={examForm.title}
                onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-year">Academic Year *</Label>
                <Input
                  id="ex-year"
                  required
                  placeholder="2025-2026"
                  value={examForm.academicYear}
                  onChange={(e) =>
                    setExamForm({ ...examForm, academicYear: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-sem">Semester *</Label>
                <Input
                  id="ex-sem"
                  required
                  type="number"
                  min={1}
                  max={10}
                  value={examForm.semester}
                  onChange={(e) =>
                    setExamForm({
                      ...examForm,
                      semester: Number.parseInt(e.target.value, 10) || 1,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-start">Start Date *</Label>
                <Input
                  id="ex-start"
                  required
                  type="date"
                  value={examForm.startDate}
                  onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-end">End Date *</Label>
                <Input
                  id="ex-end"
                  required
                  type="date"
                  value={examForm.endDate}
                  onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  examinationMutations.create.isPending ||
                  examinationMutations.update.isPending
                }
              >
                {examinationMutations.create.isPending ||
                examinationMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Save Exam'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(statsDialogExam)}
        onOpenChange={(open) => {
          if (!open) setStatsDialogExam(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              Result Analytics: {statsDialogExam?.title}
            </DialogTitle>
            <DialogDescription>
              Summary of evaluated examination submissions.
            </DialogDescription>
          </DialogHeader>
          {loadingStats ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : examStats?.message && !examStats.totalStudents ? (
            <EmptyState
              icon={BarChart3}
              title="No Results Published Yet"
              description={examStats.message}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 py-2">
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                <p className="text-xs text-muted-foreground">Evaluated Scripts</p>
                <p className="font-display text-2xl font-bold mt-1">
                  {examStats?.totalStudents ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                <p className="text-xs text-muted-foreground">Students Passed</p>
                <p className="font-display text-2xl font-bold mt-1 text-success">
                  {examStats?.passed ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                <p className="text-xs text-muted-foreground">Pass Percentage</p>
                <p className="font-display text-2xl font-bold mt-1 text-primary">
                  {examStats?.passPercentage ?? 0}%
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                <p className="text-xs text-muted-foreground">Average Score</p>
                <p className="font-display text-2xl font-bold mt-1">
                  {examStats?.averageScore ?? 0}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatsDialogExam(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(uploadingExam)}
        onOpenChange={(open) => {
          if (!open) setUploadingExam(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              Upload Results — {uploadingExam?.title}
            </DialogTitle>
            <DialogDescription>
              Paste marks per student formatted as{' '}
              <code>RollNumber,InternalScore,EndSemScore</code> (one per line).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitUploadedMarks} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Course *</Label>
              <Select value={uploadCourseCode} onValueChange={setUploadCourseCode}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose course..." />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.code}>
                      {c.code} – {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="marks-csv">Marks Rows *</Label>
              <textarea
                id="marks-csv"
                rows={5}
                required
                placeholder={'CS2024001,34,52\nCS2024002,38,49'}
                className="w-full rounded-lg border-2 border-input bg-background p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                value={csvMarksText}
                onChange={(e) => setCsvMarksText(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadingExam(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={uploadingMarks}>
                {uploadingMarks ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Submit Results'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(releasingExam)}
        onOpenChange={(open) => {
          if (!open) setReleasingExam(null);
        }}
        variant="default"
        title="Release Examination Hall Tickets"
        description={
          <>
            Publish admit cards for <strong>{releasingExam?.title}</strong>? Enrolled students
            will immediately be able to download their hall tickets.
          </>
        }
        confirmLabel="Release Hall Tickets"
        isLoading={examinationMutations.releaseHallTickets.isPending}
        onConfirm={handleConfirmReleaseHallTickets}
      />

      <ConfirmDialog
        open={Boolean(deletingExam)}
        onOpenChange={(open) => {
          if (!open) setDeletingExam(null);
        }}
        title="Delete Examination"
        description={
          <>
            Delete examination schedule <strong>{deletingExam?.title}</strong>?
          </>
        }
        confirmLabel="Delete Examination"
        isLoading={examinationMutations.remove.isPending}
        onConfirm={handleConfirmDelete}
      />
    </PageShell>
  );
}
