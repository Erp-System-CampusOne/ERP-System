import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BookOpen, Plus, Pencil, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  useCourses,
  useDepartments,
  useDepartmentMutations,
  useCourseMutations,
} from '@/features/admin/hooks';
import { extractApiErrorMessage } from '@/lib/utils';
import type { Course, Department } from '@/api/apiInterface';

type CourseType = 'theory' | 'lab' | 'elective' | 'project';

export default function AdminAcademics() {
  const { data: courses = [], isLoading: coursesLoading } = useCourses();
  const { data: departments = [] } = useDepartments();
  const departmentMutations = useDepartmentMutations();
  const courseMutations = useCourseMutations();

  const [searchQuery, setSearchQuery] = useState('');

  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptForm, setDeptForm] = useState({ code: '', name: '' });
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);

  const [courseDialogOpen, setCourseDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState({
    code: '',
    name: '',
    department: '',
    semester: 1,
    credits: 3,
    type: 'theory' as CourseType,
  });

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter(
      (c) =>
        !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [courses, searchQuery]);

  const openCreateDept = () => {
    setEditingDept(null);
    setDeptForm({ code: '', name: '' });
    setDeptDialogOpen(true);
  };

  const openEditDept = (dept: Department) => {
    setEditingDept(dept);
    setDeptForm({ code: dept.code, name: dept.name });
    setDeptDialogOpen(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDept) {
        await departmentMutations.update.mutateAsync({
          id: editingDept.id,
          code: deptForm.code.trim().toUpperCase(),
          name: deptForm.name.trim(),
        });
        toast.success(`Updated department "${deptForm.name.trim()}".`);
      } else {
        await departmentMutations.create.mutateAsync({
          code: deptForm.code.trim().toUpperCase(),
          name: deptForm.name.trim(),
        });
        toast.success(`Created department "${deptForm.name.trim()}".`);
      }
      setDeptDialogOpen(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save department.'));
    }
  };

  const handleDeleteDepartment = async () => {
    if (!deletingDept) return;
    try {
      await departmentMutations.remove.mutateAsync(deletingDept.id);
      toast.success(`Deleted department "${deletingDept.name}".`);
      setDeletingDept(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete department.'));
    }
  };

  const openCreateCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      code: '',
      name: '',
      department: departments[0]?.id || '',
      semester: 1,
      credits: 3,
      type: 'theory',
    });
    setCourseDialogOpen(true);
  };

  const openEditCourse = (course: Course) => {
    setEditingCourse(course);
    setCourseForm({
      code: course.code || '',
      name: course.name || '',
      department: course.departmentId || course.department || '',
      semester: course.semester || 1,
      credits: course.credits || 3,
      type: (course.type || 'theory') as CourseType,
    });
    setCourseDialogOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCourse) {
        await courseMutations.update.mutateAsync({
          id: editingCourse.id,
          code: courseForm.code,
          name: courseForm.name.trim(),
          department: courseForm.department,
          semester: courseForm.semester,
          credits: courseForm.credits,
          type: courseForm.type,
        });
        toast.success(`Updated course "${courseForm.code}".`);
      } else {
        await courseMutations.create.mutateAsync({
          ...courseForm,
          code: courseForm.code.trim().toUpperCase(),
          name: courseForm.name.trim(),
        });
        toast.success(`Created course "${courseForm.code.trim().toUpperCase()}".`);
      }
      setCourseDialogOpen(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save course.'));
    }
  };

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    try {
      await courseMutations.remove.mutateAsync(deletingCourse.id);
      toast.success(`Deleted course "${deletingCourse.code}".`);
      setDeletingCourse(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete course.'));
    }
  };

  return (
    <PageShell
      title="Academics Management"
      subtitle="Administer academic departments, degree programs, and university courses"
      icon={BookOpen}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openCreateDept} className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Department
          </Button>
          <Button size="sm" onClick={openCreateCourse} className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Course
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <Card className="border-2 border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-lg font-display">Departments</CardTitle>
              <CardDescription>{departments.length} academic divisions</CardDescription>
            </div>
            <Link to="/admin/hod" className="text-xs text-primary font-medium hover:underline">
              Manage HODs →
            </Link>
          </CardHeader>
          <CardContent>
            {departments.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No departments configured"
                description="Add an academic department to start enrolling students and courses."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {departments.map((department) => (
                  <div
                    key={department.id}
                    className="rounded-xl border-2 border-border/60 p-4 hover:border-primary/30 transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="font-mono font-semibold">
                        {department.code}
                      </Badge>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-primary"
                          onClick={() => openEditDept(department)}
                          aria-label={`Edit ${department.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeletingDept(department)}
                          aria-label={`Delete ${department.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    <p className="font-semibold text-foreground">{department.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {department.facultyCount ?? 0} faculty • {department.studentCount ?? 0} students
                      {department.headOfDepartment ? ` • HOD: ${department.headOfDepartment}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-2 border-border/60">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-display">Course Catalog</CardTitle>
                <CardDescription>{filteredCourses.length} courses indexed</CardDescription>
              </div>
              <SearchInput
                containerClassName="sm:w-64"
                placeholder="Search code or course name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {coursesLoading ? (
              <div className="p-4">
                <TableSkeleton rows={5} columns={7} />
              </div>
            ) : filteredCourses.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No courses found"
                description="Add a course or clear your search filter."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Course Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-center">Sem</TableHead>
                    <TableHead className="text-center">Credits</TableHead>
                    <TableHead className="text-center">Type</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {course.code}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">{course.name}</p>
                        {course.facultyInstructor && (
                          <p className="text-xs text-muted-foreground">
                            {course.facultyInstructor}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{course.department}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{course.semester}</Badge>
                      </TableCell>
                      <TableCell className="text-center font-mono font-semibold">
                        {course.credits}
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge
                          variant={
                            course.type === 'lab'
                              ? 'success'
                              : course.type === 'elective'
                                ? 'warning'
                                : 'info'
                          }
                          label={(course.type || 'theory').toUpperCase()}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => openEditCourse(course)}
                            aria-label={`Edit ${course.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeletingCourse(course)}
                            aria-label={`Delete ${course.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editingDept ? 'Edit Department' : 'Create Department'}
            </DialogTitle>
            <DialogDescription>
              Specify the short code and full name of the academic department.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dept-code">Code *</Label>
              <Input
                id="dept-code"
                required
                placeholder="CSE"
                className="font-mono uppercase"
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dept-name">Department Name *</Label>
              <Input
                id="dept-name"
                required
                placeholder="Department of Computer Science"
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeptDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  departmentMutations.create.isPending ||
                  departmentMutations.update.isPending
                }
              >
                {departmentMutations.create.isPending ||
                departmentMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : editingDept ? (
                  'Save Changes'
                ) : (
                  'Create Department'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editingCourse ? 'Edit Course' : 'Add New Course'}
            </DialogTitle>
            <DialogDescription>
              Configure syllabus credits, semester placement, and delivery type.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCourse} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ac-code">Course Code *</Label>
                <Input
                  id="ac-code"
                  required
                  disabled={Boolean(editingCourse)}
                  placeholder="CS101"
                  className="font-mono uppercase"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ac-name">Course Name *</Label>
                <Input
                  id="ac-name"
                  required
                  placeholder="Intro to CS"
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                />
              </div>
              {!editingCourse && (
                <div className="space-y-1.5 col-span-2">
                  <Label>Department *</Label>
                  <Select
                    value={courseForm.department}
                    onValueChange={(val) =>
                      setCourseForm({ ...courseForm, department: val })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="ac-sem">Semester *</Label>
                <Input
                  id="ac-sem"
                  required
                  type="number"
                  min={1}
                  max={10}
                  value={courseForm.semester}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      semester: Number.parseInt(e.target.value, 10) || 1,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ac-cred">Credits *</Label>
                <Input
                  id="ac-cred"
                  required
                  type="number"
                  min={1}
                  max={10}
                  value={courseForm.credits}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      credits: Number.parseInt(e.target.value, 10) || 3,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Course Type *</Label>
                <Select
                  value={courseForm.type}
                  onValueChange={(val) =>
                    setCourseForm({ ...courseForm, type: val as CourseType })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="theory">Theory</SelectItem>
                    <SelectItem value="lab">Lab</SelectItem>
                    <SelectItem value="elective">Elective</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCourseDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  courseMutations.create.isPending || courseMutations.update.isPending
                }
              >
                {courseMutations.create.isPending || courseMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : editingCourse ? (
                  'Save Changes'
                ) : (
                  'Create Course'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingDept)}
        onOpenChange={(open) => {
          if (!open) setDeletingDept(null);
        }}
        title="Delete Department"
        description={
          <>
            Delete <strong>{deletingDept?.name}</strong>? Departments with active enrolled
            records cannot be removed.
          </>
        }
        confirmLabel="Delete Department"
        isLoading={departmentMutations.remove.isPending}
        onConfirm={handleDeleteDepartment}
      />

      <ConfirmDialog
        open={Boolean(deletingCourse)}
        onOpenChange={(open) => {
          if (!open) setDeletingCourse(null);
        }}
        title="Delete Course"
        description={
          <>
            Permanently delete course <strong>{deletingCourse?.code}</strong> –{' '}
            {deletingCourse?.name}?
          </>
        }
        confirmLabel="Delete Course"
        isLoading={courseMutations.remove.isPending}
        onConfirm={handleDeleteCourse}
      />
    </PageShell>
  );
}
