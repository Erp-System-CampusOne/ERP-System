import { Course, Faculty, TimetableEntry } from '@/api/apiInterface';
import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Calendar, Plus, Save, Download, RotateCcw,
  Clock, MapPin, CheckCircle, AlertCircle, Loader2, Trash2
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCourses, useDepartments, useFacultyList, useTimetableMutations } from '@/features/admin/hooks';
import { getTimetables } from '@/api/apiCall';
import {
  countTimetableConflicts,
  exportTimetableCsv,
  extractApiErrorMessage,
  resolveCourseFacultyId,
} from '@/lib/timetableUtils';

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const TIME_SLOTS = [
  { period: 1, time: '09:00 - 09:55' },
  { period: 2, time: '09:55 - 10:50' },
  { period: 3, time: '10:50 - 11:45' },
  { period: 4, time: '11:45 - 12:40' },
  { period: 5, time: '01:30 - 02:25' },
  { period: 6, time: '02:25 - 03:20' },
  { period: 7, time: '03:20 - 04:15' },
];

type TimetableFaculty = Faculty & { user?: { name?: string } };

function getFacultyDisplayName(fac: TimetableFaculty): string {
  return fac.user?.name || fac.name || fac.employeeCode || fac.id;
}

function useTimetables(department: string, semester: number, section: string) {
  return useQuery({
    queryKey: ['admin', 'timetables', department, semester, section],
    queryFn: () => getTimetables({ department, semester, section }),
    enabled: Boolean(department),
  });
}

export default function AdminTimetableBuilder() {
  const reduceMotion = useReducedMotion();
  const Wrapper = reduceMotion ? 'div' : motion.div;
  const RowWrapper = reduceMotion ? 'tr' : motion.tr;
  const containerProps = reduceMotion ? {} : { variants: container, initial: 'hidden' as const, animate: 'show' as const };
  const itemProps = reduceMotion ? {} : { variants: item };
  const queryClient = useQueryClient();

  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedSemester, setSelectedSemester] = useState(4);
  const [selectedSection, setSelectedSection] = useState('A');
  const [draftByScope, setDraftByScope] = useState<Record<string, TimetableEntry[]>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState<TimetableEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [periodForm, setPeriodForm] = useState({
    dayOfWeek: 'Monday',
    period: 1,
    courseId: '',
    facultyId: '',
    roomNumber: 'LH-101'
  });

  const { data: coursesData } = useCourses();
  const { data: facultyData } = useFacultyList();
  const { data: departments } = useDepartments();
  const timetableMutations = useTimetableMutations();

  const courses: Course[] = Array.isArray(coursesData) ? coursesData : [];
  const faculty: TimetableFaculty[] = Array.isArray(facultyData) ? facultyData : [];
  const departmentList = Array.isArray(departments) ? departments : [];
  const effectiveDepartment = selectedDepartment || departmentList[0]?.name || '';
  const selectedDeptObj = departmentList.find((d) => d.name === effectiveDepartment);

  const { data: timetablesData } = useTimetables(
    effectiveDepartment,
    selectedSemester,
    selectedSection,
  );

  const scopeKey = `${effectiveDepartment}::${selectedSemester}::${selectedSection}`;
  const serverEntries: TimetableEntry[] = Array.isArray(timetablesData?.entries)
    ? timetablesData.entries
    : [];
  const localEntries = draftByScope[scopeKey] ?? serverEntries;

  const deptCourses = effectiveDepartment
    ? courses.filter(
        (c) => c.department === effectiveDepartment || (selectedDeptObj?.id && c.departmentId === selectedDeptObj.id),
      )
    : courses;
  const selectableCourses = deptCourses.length > 0 ? deptCourses : courses;
  const conflictCount = countTimetableConflicts(localEntries);

  const updateScopeEntries = (updater: (current: TimetableEntry[]) => TimetableEntry[]) => {
    setDraftByScope((prev) => ({
      ...prev,
      [scopeKey]: updater(prev[scopeKey] ?? serverEntries),
    }));
  };

  const getEntry = (day: string, period: number) => {
    return localEntries.find(
      (e) => e.dayOfWeek?.toLowerCase() === day.toLowerCase() && Number(e.period) === period,
    );
  };

  const openAddModal = (day = 'Monday', period = 1) => {
    const defaultCourse = selectableCourses[0];
    const defaultFacultyId = resolveCourseFacultyId(
      defaultCourse,
      faculty,
      faculty[0]?.id || '',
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
    const fac = faculty.find((f) => f.id === periodForm.facultyId);

    if (!course || !fac) {
      toast.error('Please select both a course and a faculty instructor.');
      return;
    }
    const room = periodForm.roomNumber.trim();
    if (!room) {
      toast.error('Please enter a room number.');
      return;
    }

    const timeSlot = TIME_SLOTS.find((t) => t.period === Number(periodForm.period))?.time || '';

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
      semester: selectedSemester,
      section: selectedSection,
    };

    updateScopeEntries((prev) => [
      ...prev.filter(
        (entry) =>
          !(
            entry.dayOfWeek?.toLowerCase() === periodForm.dayOfWeek.toLowerCase() &&
            Number(entry.period) === Number(periodForm.period)
          ),
      ),
      newEntry,
    ]);
    setShowAddModal(false);
  };

  const handleSaveTimetable = async () => {
    if (!effectiveDepartment) {
      toast.error('Please select a department');
      return;
    }

    const missing = localEntries.find((e) => !e.courseId || !e.facultyId || !e.roomNumber?.trim());
    if (missing) {
      toast.error(
        `Cannot save timetable: Entry on ${missing.dayOfWeek} Period ${missing.period} is missing a course, faculty, or room assignment.`,
      );
      return;
    }

    try {
      const saved = await timetableMutations.save.mutateAsync({
        department: effectiveDepartment,
        semester: selectedSemester,
        section: selectedSection,
        entries: localEntries,
      });
      const savedEntries = Array.isArray(saved?.entries) ? saved.entries : localEntries;
      queryClient.setQueryData(
        ['admin', 'timetables', effectiveDepartment, selectedSemester, selectedSection],
        { section: selectedSection, semester: selectedSemester, entries: savedEntries },
      );
      setDraftByScope((prev) => {
        const next = { ...prev };
        delete next[scopeKey];
        return next;
      });
      toast.success('Timetable saved successfully!');
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to save timetable'));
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
        }),
      );
      toast.success(
        `Lecture "${deletingEntry.subjectCode || deletingEntry.subjectName || 'Untitled'}" (${deletingEntry.dayOfWeek} Period ${deletingEntry.period}) deleted.`,
      );
      setDeletingEntry(null);
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete lecture'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async () => {
    if (!effectiveDepartment) {
      toast.error('Please select a department first');
      return;
    }
    try {
      await exportTimetableCsv({
        department: effectiveDepartment,
        semester: selectedSemester,
        section: selectedSection,
      });
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to export timetable'));
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b-2 border-border/60 bg-gradient-to-r from-amber-500/5 via-background to-background">
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
          <Wrapper {...containerProps} className="space-y-5">
            <Wrapper {...itemProps}>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-500">
                    <Calendar className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight">Timetable Builder</h1>
                    <p className="text-sm text-muted-foreground">Create and manage class schedules</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDraftByScope((prev) => {
                        const next = { ...prev };
                        delete next[scopeKey];
                        return next;
                      });
                      toast.info('Reset unsaved changes');
                    }}
                  >
                    <RotateCcw className="w-4 h-4 mr-1" /> Reset
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExport}>
                    <Download className="w-4 h-4 mr-1" /> Export
                  </Button>
                  <Button size="sm" onClick={handleSaveTimetable} disabled={timetableMutations.save.isPending}>
                    {timetableMutations.save.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />} Save
                  </Button>
                </div>
              </div>
            </Wrapper>

            <Wrapper {...itemProps}>
              <Card className="border-2 border-border/60 bg-card">
                <CardContent className="p-4">
                  <div className="flex flex-wrap gap-4 items-end">
                    <div className="flex-1 min-w-48">
                      <Label className="mb-1.5 block">Department</Label>
                      <select
                        className="h-10 w-full rounded-lg border-2 border-input bg-background px-3 text-sm"
                        value={effectiveDepartment}
                        onChange={(e) => setSelectedDepartment(e.target.value)}
                      >
                        <option value="">Select Department</option>
                        {departmentList.map((dept) => (
                          <option key={dept.id} value={dept.name}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-28">
                      <Label className="mb-1.5 block">Semester</Label>
                      <select
                        className="h-10 w-full rounded-lg border-2 border-input bg-background px-3 text-sm"
                        value={selectedSemester}
                        onChange={(e) => setSelectedSemester(Number(e.target.value))}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>Semester {s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-24">
                      <Label className="mb-1.5 block">Section</Label>
                      <select
                        className="h-10 w-full rounded-lg border-2 border-input bg-background px-3 text-sm"
                        value={selectedSection}
                        onChange={(e) => setSelectedSection(e.target.value)}
                      >
                        {['A', 'B', 'C'].map((s) => (
                          <option key={s} value={s}>Section {s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Wrapper>

            <Wrapper {...itemProps}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Card className="border-2 border-border/60 bg-card">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-success/10">
                      <CheckCircle className="w-5 h-5 text-success" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Conflicts</p>
                      <p className="font-display text-xl font-bold">{conflictCount}</p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-2 border-border/60 bg-card">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-warning/10">
                      <AlertCircle className="w-5 h-5 text-warning" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Unassigned</p>
                      <p className="font-display text-xl font-bold">
                        {Math.max(0, DAYS.length * TIME_SLOTS.length - localEntries.length)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-2 border-border/60 bg-card">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-info/10">
                      <Clock className="w-5 h-5 text-info" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Periods</p>
                      <p className="font-display text-xl font-bold">{localEntries.length}</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </Wrapper>
          </Wrapper>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        <Card className="border-2 border-border/60 overflow-hidden">
          <CardHeader className="pb-4 border-b border-border/40">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-display">Weekly Timetable</CardTitle>
                <CardDescription>
                  {effectiveDepartment ? `${effectiveDepartment} — ` : ''}Section {selectedSection} - Semester {selectedSemester}
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => openAddModal('Monday', 1)}>
                <Plus className="w-4 h-4 mr-1" /> Add Period
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Wrapper {...containerProps}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="bg-muted/30">
                      <th className="p-3 text-left text-sm font-semibold text-muted-foreground w-24">Time</th>
                      {DAYS.map((day) => (
                        <th key={day} className="p-3 text-center text-sm font-semibold text-muted-foreground">
                          {day.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TIME_SLOTS.map((slot) => (
                      <RowWrapper key={slot.period} {...itemProps} className="border-t border-border/40">
                        <td className="p-3 text-sm">
                          <div className="font-mono text-xs text-muted-foreground">{slot.time}</div>
                          <div className="font-medium text-xs">P{slot.period}</div>
                        </td>
                        {DAYS.map((day) => {
                          const entry = getEntry(day, slot.period);
                          return (
                            <td key={`${day}-${slot.period}`} className="p-2 align-top">
                              {entry ? (
                                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 hover:border-amber-300 transition-colors group relative">
                                  <div className="flex items-start justify-between gap-1">
                                    <p className="font-medium text-xs text-foreground line-clamp-2">
                                      {entry.subjectName || entry.subjectCode}
                                    </p>
                                    <button
                                      type="button"
                                      title="Delete lecture"
                                      aria-label={`Delete ${entry.subjectName || entry.subjectCode || 'lecture'} on ${day} Period ${slot.period}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDeletingEntry(entry);
                                      }}
                                      className="opacity-60 hover:opacity-100 hover:text-destructive p-0.5 rounded transition-all shrink-0 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1">{entry.facultyName}</p>
                                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                    <MapPin className="w-3 h-3" /> {entry.roomNumber}
                                  </p>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Add period on ${day} Period ${slot.period}`}
                                  onClick={() => openAddModal(day, slot.period)}
                                  className="w-full h-16 rounded-lg border-2 border-dashed border-border/60 hover:border-primary/30 hover:bg-primary/5 transition-all flex items-center justify-center group"
                                >
                                  <Plus className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </RowWrapper>
                    ))}
                  </tbody>
                </table>
              </div>
            </Wrapper>
          </CardContent>
        </Card>

        <Card className="border-2 border-border/60 mt-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-display">Quick Legend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-amber-500" />
                <span className="text-sm text-muted-foreground">Theory</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-emerald-500" />
                <span className="text-sm text-muted-foreground">Lab</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-purple-500" />
                <span className="text-sm text-muted-foreground">Elective</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Period Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md border-2 border-border">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Add Period</DialogTitle>
            <DialogDescription>
              Schedule a lecture for {effectiveDepartment || 'the selected cohort'}, Semester {selectedSemester}, Section {selectedSection}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddPeriod} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Day</Label>
                <select
                  className="h-10 w-full mt-1.5 rounded-lg border-2 border-input bg-background px-3 text-sm"
                  value={periodForm.dayOfWeek}
                  onChange={(e) => setPeriodForm({ ...periodForm, dayOfWeek: e.target.value })}
                  required
                >
                  {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </div>
              <div>
                <Label>Period</Label>
                <select
                  className="h-10 w-full mt-1.5 rounded-lg border-2 border-input bg-background px-3 text-sm"
                  value={periodForm.period}
                  onChange={(e) => setPeriodForm({ ...periodForm, period: Number(e.target.value) })}
                  required
                >
                  {TIME_SLOTS.map((s) => <option key={s.period} value={s.period}>Period {s.period}</option>)}
                </select>
              </div>
            </div>

            <div>
              <Label>Course</Label>
              <select
                className="h-10 w-full mt-1.5 rounded-lg border-2 border-input bg-background px-3 text-sm"
                value={periodForm.courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                required
              >
                <option value="">Select Course</option>
                {selectableCourses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <Label>Faculty</Label>
              <select
                className="h-10 w-full mt-1.5 rounded-lg border-2 border-input bg-background px-3 text-sm"
                value={periodForm.facultyId}
                onChange={(e) => setPeriodForm({ ...periodForm, facultyId: e.target.value })}
                required
              >
                <option value="">Select Faculty</option>
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>{getFacultyDisplayName(f)}</option>
                ))}
              </select>
            </div>

            <div>
              <Label>Room Number</Label>
              <input
                type="text"
                className="h-10 w-full mt-1.5 rounded-lg border-2 border-input bg-background px-3 text-sm"
                value={periodForm.roomNumber}
                onChange={(e) => setPeriodForm({ ...periodForm, roomNumber: e.target.value })}
                placeholder="e.g. LH-101"
                required
              />
            </div>

            <DialogFooter className="pt-2 border-t border-border">
              <Button variant="outline" type="button" onClick={() => setShowAddModal(false)}>Cancel</Button>
              <Button type="submit">Add Period</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Lecture Confirmation Modal */}
      <Dialog
        open={Boolean(deletingEntry)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingEntry(null);
          }
        }}
      >
        <DialogContent className="max-w-md border-2 border-border">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-destructive/10 text-destructive">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="font-display text-lg">Delete Timetable Lecture</DialogTitle>
                <DialogDescription className="text-xs">
                  Remove this lecture from the class timetable
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {deletingEntry && (
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 space-y-2 text-xs">
              <div className="flex justify-between border-b border-border/40 pb-2">
                <span className="text-muted-foreground">Course</span>
                <span className="font-semibold text-foreground">{deletingEntry.subjectName || deletingEntry.subjectCode}</span>
              </div>
              <div className="flex justify-between border-b border-border/40 pb-2">
                <span className="text-muted-foreground">Schedule</span>
                <span className="font-medium text-foreground">{deletingEntry.dayOfWeek}, Period {deletingEntry.period}</span>
              </div>
              <div className="flex justify-between border-b border-border/40 pb-2">
                <span className="text-muted-foreground">Faculty</span>
                <span className="font-medium text-foreground">{deletingEntry.facultyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Room</span>
                <span className="font-mono text-primary font-medium">{deletingEntry.roomNumber}</span>
              </div>
            </div>
          )}

          <div className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>Only this lecture will be deleted. All other entries remain unaffected.</span>
          </div>

          <DialogFooter>
            <Button variant="outline" disabled={isDeleting} onClick={() => setDeletingEntry(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={isDeleting} onClick={handleConfirmDelete}>
              {isDeleting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
              Delete Lecture
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
