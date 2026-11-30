import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Calendar,
  MapPin,
  Clock,
  Plus,
  Save,
  Download,
  Trash2,
  RotateCcw,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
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
import { useTimetables, useTimetableMutations } from '@/features/admin/hooks';
import { queryKeys } from '@/lib/queryKeys';
import { extractApiErrorMessage } from '@/lib/utils';
import {
  TIMETABLE_DAYS,
  TIMETABLE_TIME_SLOTS,
  resolveCourseFacultyId,
  countTimetableConflicts,
  exportTimetableCsv,
} from '@/lib/timetableUtils';
import type { Course, Department, Faculty, TimetableEntry } from '@/api/apiInterface';

type EnrichedFaculty = Faculty & { user?: { name?: string } };

function getFacultyDisplayName(facultyMember: EnrichedFaculty | undefined): string {
  if (!facultyMember) return 'TBA';
  return facultyMember.user?.name || facultyMember.name || facultyMember.id;
}

export interface TimetableBuilderBoardProps {
  departmentName: string;
  departmentId?: string;
  departments?: Department[];
  onDepartmentChange?: (departmentName: string) => void;
  semester: number;
  onSemesterChange: (semester: number) => void;
  section: string;
  onSectionChange: (section: string) => void;
  courses: Course[];
  faculty: Faculty[];
  headerExtra?: React.ReactNode;
}

export function TimetableBuilderBoard({
  departmentName,
  departmentId,
  departments = [],
  onDepartmentChange,
  semester,
  onSemesterChange,
  section,
  onSectionChange,
  courses,
  faculty,
  headerExtra,
}: TimetableBuilderBoardProps) {
  const queryClient = useQueryClient();
  const timetableMutations = useTimetableMutations();

  const { data: timetablesData, isLoading } = useTimetables(
    departmentName,
    semester,
    section
  );

  const [draftByScope, setDraftByScope] = useState<Record<string, TimetableEntry[]>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState<TimetableEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [periodForm, setPeriodForm] = useState({
    dayOfWeek: 'Monday',
    period: 1,
    courseId: '',
    facultyId: '',
    roomNumber: 'LH-101',
  });

  const typedFaculty = faculty as EnrichedFaculty[];
  const scopeKey = `${departmentName}::${semester}::${section}`;

  const serverEntries: TimetableEntry[] = useMemo(() => {
    const rawEntries = (timetablesData?.entries || []) as TimetableEntry[];
    if (!Array.isArray(rawEntries)) return [];
    return rawEntries.map((entry: TimetableEntry) => {
      const courseId =
        entry.courseId ||
        courses.find((c) => c.code === entry.subjectCode || c.name === entry.subjectName)?.id ||
        '';
      const matchedCourse = courseId ? courses.find((c) => c.id === courseId) : undefined;
      const facultyId =
        entry.facultyId ||
        matchedCourse?.facultyId ||
        typedFaculty.find((f) => getFacultyDisplayName(f) === entry.facultyName)?.id ||
        '';
      return { ...entry, courseId, facultyId };
    });
  }, [timetablesData, courses, typedFaculty]);

  const localEntries = draftByScope[scopeKey] ?? serverEntries;

  const selectableCourses = useMemo(() => {
    if (!departmentName) return courses;
    const matched = courses.filter(
      (c) =>
        c.department === departmentName ||
        (departmentId && c.departmentId === departmentId)
    );
    return matched.length > 0 ? matched : courses;
  }, [courses, departmentName, departmentId]);

  const conflictCount = useMemo(
    () => countTimetableConflicts(localEntries),
    [localEntries]
  );

  const updateScopeEntries = (updater: (current: TimetableEntry[]) => TimetableEntry[]) => {
    setDraftByScope((prev) => ({
      ...prev,
      [scopeKey]: updater(prev[scopeKey] ?? serverEntries),
    }));
  };

  const getEntry = (day: string, period: number) =>
    localEntries.find(
      (e) =>
        e.dayOfWeek?.toLowerCase() === day.toLowerCase() &&
        Number(e.period) === period
    );

  const openAddModal = (day = 'Monday', period = 1) => {
    const defaultCourse = selectableCourses[0];
    const defaultFacultyId = resolveCourseFacultyId(
      defaultCourse,
      faculty,
      faculty[0]?.id || ''
    );
    setPeriodForm({
      dayOfWeek: day,
      period,
      courseId: defaultCourse?.id || '',
      facultyId: defaultFacultyId,
      roomNumber: 'LH-101',
    });
    setShowAddModal(true);
  };

  const handleCourseChange = (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    const nextFacultyId = resolveCourseFacultyId(course, faculty, periodForm.facultyId);
    setPeriodForm((prev) => ({
      ...prev,
      courseId,
      facultyId: nextFacultyId,
    }));
  };

  const handleAddPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === periodForm.courseId);
    const fac = typedFaculty.find((f) => f.id === periodForm.facultyId);
    if (!course || !fac) {
      toast.error('Please select both a course and a faculty instructor.');
      return;
    }
    const room = periodForm.roomNumber.trim();
    if (!room) {
      toast.error('Please enter a room number.');
      return;
    }

    const timeSlot =
      TIMETABLE_TIME_SLOTS.find((t) => t.period === Number(periodForm.period))?.time || '';

    const newEntry: TimetableEntry = {
      dayOfWeek: periodForm.dayOfWeek as TimetableEntry['dayOfWeek'],
      period: Number(periodForm.period),
      courseId: course.id,
      facultyId: fac.id,
      roomNumber: room,
      subjectCode: course.code,
      subjectName: course.name,
      facultyName: getFacultyDisplayName(fac),
      timeSlot,
      semester,
      section,
    };

    updateScopeEntries((prev) => [
      ...prev.filter(
        (entry) =>
          !(
            entry.dayOfWeek?.toLowerCase() === periodForm.dayOfWeek.toLowerCase() &&
            Number(entry.period) === Number(periodForm.period)
          )
      ),
      newEntry,
    ]);
    setShowAddModal(false);
  };

  const handleSaveTimetable = async () => {
    if (!departmentName) {
      toast.error('Please select a department first.');
      return;
    }
    const missing = localEntries.find(
      (e) => !e.courseId || !e.facultyId || !e.roomNumber?.trim()
    );
    if (missing) {
      toast.error(
        `Entry on ${missing.dayOfWeek} Period ${missing.period} is missing a course, faculty, or room assignment.`
      );
      return;
    }

    try {
      const saved = await timetableMutations.save.mutateAsync({
        department: departmentName,
        semester,
        section,
        entries: localEntries,
      });
      const savedEntries = Array.isArray(saved?.entries) ? saved.entries : localEntries;
      queryClient.setQueryData(
        queryKeys.admin.timetables(departmentName, semester, section),
        { section, semester, entries: savedEntries }
      );
      setDraftByScope((prev) => {
        const next = { ...prev };
        delete next[scopeKey];
        return next;
      });
      toast.success('Timetable saved successfully!');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save timetable.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingEntry) return;
    setIsDeleting(true);
    try {
      if (deletingEntry.id) {
        await timetableMutations.deleteEntry.mutateAsync(deletingEntry.id);
      }
      updateScopeEntries((prev) =>
        prev.filter((e) => {
          if (deletingEntry.id && e.id) return e.id !== deletingEntry.id;
          return !(
            e.dayOfWeek?.toLowerCase() === deletingEntry.dayOfWeek?.toLowerCase() &&
            Number(e.period) === Number(deletingEntry.period)
          );
        })
      );
      toast.success(
        `Lecture "${deletingEntry.subjectCode || deletingEntry.subjectName || 'Untitled'}" deleted.`
      );
      setDeletingEntry(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete lecture.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async () => {
    if (!departmentName) {
      toast.error('Please select a department first.');
      return;
    }
    try {
      await exportTimetableCsv({
        department: departmentName,
        semester,
        section,
      });
      toast.success('Timetable CSV exported.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to export timetable.'));
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-border/60 bg-card">
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap gap-3 items-end">
              {onDepartmentChange && departments.length > 0 && (
                <div className="min-w-52 space-y-1.5">
                  <Label className="text-xs">Department</Label>
                  <Select value={departmentName} onValueChange={onDepartmentChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.name}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="w-36 space-y-1.5">
                <Label className="text-xs">Semester</Label>
                <Select
                  value={String(semester)}
                  onValueChange={(val) => onSemesterChange(Number(val))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        Semester {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-32 space-y-1.5">
                <Label className="text-xs">Section</Label>
                <Select value={section} onValueChange={onSectionChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Section" />
                  </SelectTrigger>
                  <SelectContent>
                    {['A', 'B', 'C'].map((s) => (
                      <SelectItem key={s} value={s}>
                        Section {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {headerExtra}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setDraftByScope((prev) => {
                    const next = { ...prev };
                    delete next[scopeKey];
                    return next;
                  });
                  toast.info('Reverted unsaved changes.');
                }}
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleExport}
              >
                <Download className="w-4 h-4" /> Export CSV
              </Button>
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={handleSaveTimetable}
                disabled={timetableMutations.save.isPending}
              >
                {timetableMutations.save.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Timetable
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-2 border-border/60 bg-card">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-success/10 text-success">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Conflicts</p>
              <p className="font-display text-xl font-bold tabular-nums">{conflictCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-2 border-border/60 bg-card">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-warning/10 text-warning">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Open Slots</p>
              <p className="font-display text-xl font-bold tabular-nums">
                {Math.max(
                  0,
                  TIMETABLE_DAYS.length * TIMETABLE_TIME_SLOTS.length - localEntries.length
                )}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-2 border-border/60 bg-card">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-info/10 text-info">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Scheduled Periods</p>
              <p className="font-display text-xl font-bold tabular-nums">
                {localEntries.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-2 border-border/60 overflow-hidden">
        <CardHeader className="pb-4 border-b border-border/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Weekly Master Schedule
              </CardTitle>
              <CardDescription>
                {departmentName ? `${departmentName} — ` : ''}Semester {semester} · Section{' '}
                {section}
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => openAddModal('Monday', 1)} className="gap-1.5">
              <Plus className="w-4 h-4" /> Add Period
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/60">
                    <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground w-28">
                      Period
                    </th>
                    {TIMETABLE_DAYS.map((day) => (
                      <th
                        key={day}
                        className="p-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        {day.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {TIMETABLE_TIME_SLOTS.map((slot) => (
                    <tr key={slot.period}>
                      <td className="p-3 text-xs bg-muted/20">
                        <div className="font-bold font-mono text-foreground">P{slot.period}</div>
                        <div className="text-[11px] font-mono text-muted-foreground">
                          {slot.time}
                        </div>
                      </td>
                      {TIMETABLE_DAYS.map((day) => {
                        const entry = getEntry(day, slot.period);
                        return (
                          <td
                            key={`${day}-${slot.period}`}
                            className="p-2 align-top border-l border-border/30"
                          >
                            {entry ? (
                              <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/25 hover:border-primary/50 transition-colors group">
                                <div className="flex items-start justify-between gap-1">
                                  <p className="font-semibold text-xs text-foreground line-clamp-2">
                                    {entry.subjectCode || entry.subjectName}
                                  </p>
                                  <button
                                    type="button"
                                    title="Delete lecture"
                                    aria-label={`Delete ${entry.subjectName || entry.subjectCode || 'lecture'} on ${day} Period ${slot.period}`}
                                    onClick={() => setDeletingEntry(entry)}
                                    className="opacity-70 hover:opacity-100 hover:text-destructive p-0.5 rounded transition-opacity shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                  {entry.subjectName}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {entry.facultyName}
                                </p>
                                <p className="text-[11px] text-primary font-medium flex items-center gap-1 mt-1">
                                  <MapPin className="w-3 h-3 shrink-0" /> {entry.roomNumber || 'TBA'}
                                </p>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Add period on ${day} Period ${slot.period}`}
                                onClick={() => openAddModal(day, slot.period)}
                                className="w-full h-16 rounded-xl border-2 border-dashed border-border/60 hover:border-primary/40 hover:bg-primary/5 transition-colors flex items-center justify-center group"
                              >
                                <Plus className="w-4 h-4 text-muted-foreground opacity-40 group-hover:opacity-100 transition-opacity" />
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Schedule Lecture Period</DialogTitle>
            <DialogDescription>
              {departmentName || 'Selected cohort'} · Semester {semester} · Section {section}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddPeriod} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Day *</Label>
                <Select
                  value={periodForm.dayOfWeek}
                  onValueChange={(val) => setPeriodForm({ ...periodForm, dayOfWeek: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMETABLE_DAYS.map((day) => (
                      <SelectItem key={day} value={day}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Period *</Label>
                <Select
                  value={String(periodForm.period)}
                  onValueChange={(val) =>
                    setPeriodForm({ ...periodForm, period: Number(val) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMETABLE_TIME_SLOTS.map((s) => (
                      <SelectItem key={s.period} value={String(s.period)}>
                        P{s.period} ({s.time})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Course *</Label>
              <Select value={periodForm.courseId} onValueChange={handleCourseChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select course..." />
                </SelectTrigger>
                <SelectContent>
                  {selectableCourses.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No courses available
                    </SelectItem>
                  ) : (
                    selectableCourses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code} – {c.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Faculty Instructor *</Label>
              <Select
                value={periodForm.facultyId}
                onValueChange={(val) => setPeriodForm({ ...periodForm, facultyId: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select faculty..." />
                </SelectTrigger>
                <SelectContent>
                  {typedFaculty.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No faculty available
                    </SelectItem>
                  ) : (
                    typedFaculty.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {getFacultyDisplayName(f)} ({f.designation})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tt-room">Room Number *</Label>
              <Input
                id="tt-room"
                required
                placeholder="LH-101"
                value={periodForm.roomNumber}
                onChange={(e) => setPeriodForm({ ...periodForm, roomNumber: e.target.value })}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Add Period</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deletingEntry)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingEntry(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2 text-destructive">
              <Trash2 className="w-5 h-5" /> Delete Timetable Lecture
            </DialogTitle>
            <DialogDescription>
              Only this scheduled period will be removed from the timetable.
            </DialogDescription>
          </DialogHeader>

          {deletingEntry && (
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 space-y-2 text-xs">
              <div className="flex justify-between border-b border-border/40 pb-1.5">
                <span className="text-muted-foreground">Course</span>
                <span className="font-semibold text-foreground">
                  {deletingEntry.subjectName || deletingEntry.subjectCode}
                </span>
              </div>
              <div className="flex justify-between border-b border-border/40 pb-1.5">
                <span className="text-muted-foreground">Schedule</span>
                <span className="font-medium text-foreground">
                  {deletingEntry.dayOfWeek}, Period {deletingEntry.period}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Room</span>
                <span className="font-mono text-primary font-medium">
                  {deletingEntry.roomNumber}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeletingEntry(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? (
                <Spinner size="sm" className="text-current" />
              ) : (
                'Delete Lecture'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
