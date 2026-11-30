import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  GraduationCap,
  Download,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchInput } from '@/components/ui/search-input';
import { TableSkeleton } from '@/components/ui/skeleton';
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
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { AddStudentDialog } from '@/components/shared/AddStudentDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataPagination } from '@/components/shared/DataPagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useStudentsList, useDepartments, useStudentMutations } from '@/features/admin/hooks';
import { cn, extractApiErrorMessage } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import type { Student } from '@/api/apiInterface';

const PAGE_SIZE = 10;

export default function AdminStudents() {
  const { data: students = [], isLoading, isError, refetch } = useStudentsList();
  const { data: departments = [] } = useDepartments();
  const studentMutations = useStudentMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    degree: 'B.Tech',
    semester: 1,
    batch: '',
    section: 'A',
    feeQuota: 'general' as 'management' | 'general' | 'merit' | 'nri',
  });
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.rollNumber.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q);
      const matchesDept =
        departmentFilter === 'all' || student.department === departmentFilter;
      return matchesSearch && matchesDept;
    });
  }, [students, searchQuery, departmentFilter]);

  const paginatedStudents = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, page]);

  const stats = useMemo(
    () => ({
      total: students.length,
      paid: students.filter((s) => s.feeStatus === 'paid').length,
      partial: students.filter((s) => s.feeStatus === 'partial').length,
      due: students.filter((s) => s.feeStatus === 'due').length,
    }),
    [students]
  );

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setEditForm({
      name: student.name || '',
      email: student.email || '',
      phone: student.phone || '',
      department: student.department || '',
      degree: student.degree || 'B.Tech',
      semester: student.semester || 1,
      batch: student.batch || '',
      section: student.section || 'A',
      feeQuota: student.feeQuota || 'general',
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      await studentMutations.update.mutateAsync({
        id: editingStudent.id,
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        department: editForm.department,
        degree: editForm.degree,
        batch: editForm.batch,
        semester: editForm.semester,
        section: editForm.section,
        feeQuota: editForm.feeQuota,
      });
      toast.success(`Updated "${editForm.name}".`);
      setEditingStudent(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to update student record.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    try {
      await studentMutations.remove.mutateAsync(deletingStudent.id);
      toast.success(`Removed student "${deletingStudent.name}".`);
      setDeletingStudent(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete student record.'));
    }
  };

  const handleExportCsv = () => {
    if (filteredStudents.length === 0) {
      toast.info('No student records match your current filter to export.');
      return;
    }
    const headers = ['Roll Number', 'Campus ID', 'Name', 'Email', 'Department', 'Semester', 'Section', 'CGPA', 'Fee Status'];
    const rows = filteredStudents.map((s) =>
      [
        s.rollNumber,
        s.campusId || '',
        `"${(s.name || '').replace(/"/g, '""')}"`,
        s.email,
        `"${(s.department || '').replace(/"/g, '""')}"`,
        s.semester,
        s.section || '',
        s.cgpa ?? '',
        s.feeStatus || 'due',
      ].join(',')
    );
    triggerTextDownload('students_directory.csv', [headers.join(','), ...rows].join('\n'));
    toast.success(`Exported ${filteredStudents.length} student records to CSV.`);
  };

  return (
    <PageShell
      title="Student Directory"
      subtitle="Manage student records, academic cohorts, and fee standings"
      icon={GraduationCap}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5">
            <Download className="w-4 h-4" /> Export
          </Button>
          <AddStudentDialog triggerText="Add Student" size="sm" />
        </div>
      }
      headerContent={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Students"
            value={isLoading ? '—' : stats.total}
            icon={GraduationCap}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Fee Paid"
            value={isLoading ? '—' : stats.paid}
            icon={GraduationCap}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Partial Payment"
            value={isLoading ? '—' : stats.partial}
            icon={GraduationCap}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Fee Due"
            value={isLoading ? '—' : stats.due}
            icon={GraduationCap}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
        </div>
      }
    >
      <Card className="border-2 border-border/60">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-display">All Students</CardTitle>
              <CardDescription>{filteredStudents.length} students found</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <SearchInput
                containerClassName="sm:w-64"
                placeholder="Search by name, roll, or email..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                onClear={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
              />
              <Select
                value={departmentFilter}
                onValueChange={(val) => {
                  setDepartmentFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-52">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.name}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isError ? (
            <div className="p-6">
              <ErrorState
                asCard={false}
                title="Failed to load students data"
                onRetry={() => refetch()}
              />
            </div>
          ) : isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={5} columns={7} />
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No students match your criteria"
              description="Adjust your search query or enroll a new student."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Roll No.</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-center">Sem</TableHead>
                    <TableHead className="text-center">CGPA</TableHead>
                    <TableHead className="text-center">Fee Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {student.rollNumber}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-foreground">{student.name}</span>
                          {student.campusId && (
                            <Badge variant="primarySubtle" className="font-mono text-[10px]">
                              {student.campusId}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{student.email}</p>
                      </TableCell>
                      <TableCell className="text-sm">{student.department}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{student.semester}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            'font-mono font-semibold tabular-nums',
                            (student.cgpa || 0) >= 8
                              ? 'text-success'
                              : (student.cgpa || 0) >= 6
                                ? 'text-warning'
                                : 'text-destructive'
                          )}
                        >
                          {student.cgpa?.toFixed(2) || '—'}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge status={student.feeStatus || 'due'} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => openEditModal(student)}
                            aria-label={`Edit ${student.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeletingStudent(student)}
                            aria-label={`Delete ${student.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="px-4 pb-4">
                <DataPagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  totalItems={filteredStudents.length}
                  onPageChange={setPage}
                  itemLabel="students"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(open) => {
          if (!open) setEditingStudent(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Edit Student</DialogTitle>
            <DialogDescription>
              Update enrollment, contact, or cohort information for {editingStudent?.name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-st-name">Full Name *</Label>
                <Input
                  id="edit-st-name"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-st-email">Email (Read Only)</Label>
                <Input id="edit-st-email" disabled type="email" value={editForm.email} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-st-phone">Phone Number</Label>
                <Input
                  id="edit-st-phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-st-sem">Semester *</Label>
                <Input
                  id="edit-st-sem"
                  required
                  type="number"
                  min={1}
                  max={10}
                  value={editForm.semester}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      semester: Number.parseInt(e.target.value, 10) || 1,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-st-sec">Section</Label>
                <Input
                  id="edit-st-sec"
                  value={editForm.section}
                  onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Fee Quota</Label>
                <Select
                  value={editForm.feeQuota}
                  onValueChange={(val) =>
                    setEditForm({
                      ...editForm,
                      feeQuota: val as typeof editForm.feeQuota,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="merit">Merit</SelectItem>
                    <SelectItem value="management">Management</SelectItem>
                    <SelectItem value="nri">NRI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingStudent(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={studentMutations.update.isPending}>
                {studentMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Save Changes'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        onOpenChange={(open) => {
          if (!open) setDeletingStudent(null);
        }}
        title="Delete Student Record"
        description={
          <>
            Remove <strong>{deletingStudent?.name}</strong> ({deletingStudent?.rollNumber})?
            This action cannot be undone.
          </>
        }
        confirmLabel="Delete Student"
        isLoading={studentMutations.remove.isPending}
        onConfirm={handleConfirmDelete}
      />
    </PageShell>
  );
}
