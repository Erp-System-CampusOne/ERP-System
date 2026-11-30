import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BookOpen, Plus } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { Spinner } from '@/components/ui/spinner';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { useCourseMutations } from '@/features/admin/hooks';
import { extractApiErrorMessage } from '@/lib/utils';
import type { Course, Faculty } from '@/api/apiInterface';

type EnrichedFaculty = Faculty & { user?: { name?: string } };

export interface HodCoursesTabProps {
  deptName: string;
  deptId: string;
  courses: Course[];
  faculty: EnrichedFaculty[];
  isLoading: boolean;
}

export function HodCoursesTab({
  deptName,
  deptId,
  courses,
  faculty,
  isLoading,
}: HodCoursesTabProps) {
  const courseMutations = useCourseMutations();

  const [courseSearch, setCourseSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('all');

  const [allocatingCourse, setAllocatingCourse] = useState<Course | null>(null);
  const [targetFacultyId, setTargetFacultyId] = useState('unallocated');

  const [showAddCourseModal, setShowAddCourseModal] = useState(false);
  const [newCourseForm, setNewCourseForm] = useState({
    code: '',
    name: '',
    semester: 1,
    credits: 3,
    type: 'theory' as 'theory' | 'lab' | 'elective' | 'project',
    description: '',
    facultyId: 'unassigned',
  });

  const filtered = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesSearch =
        !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
      const matchesSem = semesterFilter === 'all' || String(c.semester) === semesterFilter;
      return matchesSearch && matchesSem;
    });
  }, [courses, courseSearch, semesterFilter]);

  const handleAssignFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocatingCourse) return;
    try {
      await courseMutations.update.mutateAsync({
        id: allocatingCourse.id,
        code: allocatingCourse.code,
        name: allocatingCourse.name,
        semester: allocatingCourse.semester,
        credits: allocatingCourse.credits,
        facultyId: targetFacultyId === 'unallocated' ? undefined : targetFacultyId,
      });
      toast.success(`Updated instructor allocation for ${allocatingCourse.code}.`);
      setAllocatingCourse(null);
      setTargetFacultyId('unallocated');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to allocate faculty to course.'));
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await courseMutations.create.mutateAsync({
        code: newCourseForm.code.trim().toUpperCase(),
        name: newCourseForm.name.trim(),
        department: deptName,
        departmentId: deptId || undefined,
        semester: Number(newCourseForm.semester),
        credits: Number(newCourseForm.credits),
        type: newCourseForm.type,
        description: newCourseForm.description,
        facultyId:
          newCourseForm.facultyId === 'unassigned' ? undefined : newCourseForm.facultyId,
      });
      toast.success(`Course "${newCourseForm.code.trim().toUpperCase()}" created.`);
      setShowAddCourseModal(false);
      setNewCourseForm({
        code: '',
        name: '',
        semester: 1,
        credits: 3,
        type: 'theory',
        description: '',
        facultyId: 'unassigned',
      });
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to create course.'));
    }
  };

  return (
    <>
      <Card className="border-2 border-border/60 bg-card shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-display">Course Directory</CardTitle>
              <CardDescription>
                Allocate faculty instructors and maintain curriculum subjects
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                containerClassName="sm:w-56"
                placeholder="Search code or title..."
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                onClear={() => setCourseSearch('')}
              />
              <Select value={semesterFilter} onValueChange={setSemesterFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All Semesters" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Semesters</SelectItem>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      Semester {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => setShowAddCourseModal(true)} className="gap-1.5">
                <Plus className="w-4 h-4" /> Add Course
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={5} columns={6} />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No courses found"
              description="No courses are registered matching this filter."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Course Title</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Faculty Instructor</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((course) => {
                  const assignedFac = faculty.find((f) => f.id === course.facultyId);
                  return (
                    <TableRow key={course.id}>
                      <TableCell className="font-mono font-bold text-xs text-primary">
                        {course.code}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">
                        {course.name}
                      </TableCell>
                      <TableCell>Sem {course.semester}</TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {course.credits} Credits
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          variant={course.type === 'lab' ? 'warning' : 'info'}
                          label={(course.type || 'theory').toUpperCase()}
                        />
                      </TableCell>
                      <TableCell>
                        {assignedFac ? (
                          <span className="font-medium text-foreground">
                            {assignedFac.user?.name || assignedFac.name || assignedFac.id}
                          </span>
                        ) : (
                          <StatusBadge variant="warning" label="Unallocated" />
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAllocatingCourse(course);
                            setTargetFacultyId(course.facultyId || 'unallocated');
                          }}
                        >
                          {assignedFac ? 'Reallocate' : 'Allocate'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(allocatingCourse)}
        onOpenChange={(open) => {
          if (!open) setAllocatingCourse(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Allocate Course Faculty</DialogTitle>
            <DialogDescription>
              Assign an instructor to {allocatingCourse?.code} – {allocatingCourse?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignFaculty} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Faculty Instructor</Label>
              <Select value={targetFacultyId} onValueChange={setTargetFacultyId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose faculty member..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unallocated">None (Unallocated)</SelectItem>
                  {faculty.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.user?.name || f.name || f.id} ({f.designation})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAllocatingCourse(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={courseMutations.update.isPending}>
                {courseMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Save Allocation'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddCourseModal} onOpenChange={setShowAddCourseModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Create Department Course</DialogTitle>
            <DialogDescription>Add a new curriculum course to {deptName}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCourse} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="hod-c-code">Course Code *</Label>
                <Input
                  id="hod-c-code"
                  required
                  placeholder="CS501"
                  className="font-mono uppercase"
                  value={newCourseForm.code}
                  onChange={(e) => setNewCourseForm({ ...newCourseForm, code: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hod-c-cred">Credits *</Label>
                <Input
                  id="hod-c-cred"
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={newCourseForm.credits}
                  onChange={(e) =>
                    setNewCourseForm({ ...newCourseForm, credits: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hod-c-name">Course Name *</Label>
              <Input
                id="hod-c-name"
                required
                placeholder="Distributed Operating Systems"
                value={newCourseForm.name}
                onChange={(e) => setNewCourseForm({ ...newCourseForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Semester</Label>
                <Select
                  value={String(newCourseForm.semester)}
                  onValueChange={(val) =>
                    setNewCourseForm({ ...newCourseForm, semester: Number(val) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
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
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={newCourseForm.type}
                  onValueChange={(val) =>
                    setNewCourseForm({
                      ...newCourseForm,
                      type: val as typeof newCourseForm.type,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="theory">Theory (Lecture)</SelectItem>
                    <SelectItem value="lab">Lab (Practical)</SelectItem>
                    <SelectItem value="elective">Elective</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Initial Faculty Instructor (Optional)</Label>
              <Select
                value={newCourseForm.facultyId}
                onValueChange={(val) =>
                  setNewCourseForm({ ...newCourseForm, facultyId: val })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {faculty.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.user?.name || f.name || f.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddCourseModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={courseMutations.create.isPending}>
                {courseMutations.create.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Create Course'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
