import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Users, Plus, Pencil, Trash2 } from 'lucide-react';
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
import { CredentialsResultCard } from '@/components/shared/CredentialsResultCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataPagination } from '@/components/shared/DataPagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useFacultyList, useDepartments, useFacultyMutations } from '@/features/admin/hooks';
import { cn, extractApiErrorMessage } from '@/lib/utils';
import type { Faculty, ProvisionedCredentials } from '@/api/apiInterface';

const PAGE_SIZE = 10;

const DESIGNATIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Lecturer',
  'Lab Assistant',
] as const;

type FacultyWithCreds = Faculty & {
  credentials?: ProvisionedCredentials;
  user?: { name?: string; email?: string };
};

export default function AdminFaculty() {
  const { data: faculty = [], isLoading, isError, refetch } = useFacultyList();
  const { data: departments = [] } = useDepartments();
  const facultyMutations = useFacultyMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);

  const [facultyForm, setFacultyForm] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    designation: 'Assistant Professor',
    qualification: '',
  });

  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    campusId: string;
    employeeCode: string;
    email: string;
    password: string;
  } | null>(null);

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (faculty as FacultyWithCreds[]).filter((f) => {
      const displayName = f.name || f.user?.name || '';
      const displayEmail = f.email || f.user?.email || '';
      const matchesSearch =
        !q ||
        displayName.toLowerCase().includes(q) ||
        f.employeeCode.toLowerCase().includes(q) ||
        displayEmail.toLowerCase().includes(q);
      const matchesDept = departmentFilter === 'all' || f.department === departmentFilter;
      return matchesSearch && matchesDept;
    });
  }, [faculty, searchQuery, departmentFilter]);

  const paginatedFaculty = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredFaculty.slice(start, start + PAGE_SIZE);
  }, [filteredFaculty, page]);

  const stats = useMemo(() => {
    const total = faculty.length;
    const professors = faculty.filter((f) => f.designation.includes('Professor')).length;
    const avgWorkload = Math.round(
      faculty.reduce((acc, f) => acc + (f.weeklyWorkloadHours || 0), 0) / Math.max(1, total)
    );
    return { total, professors, avgWorkload };
  }, [faculty]);

  const openAddModal = () => {
    setFacultyForm({
      name: '',
      email: '',
      phone: '',
      department: departments[0]?.id || '',
      designation: 'Assistant Professor',
      qualification: '',
    });
    setShowAddModal(true);
  };

  const openEditModal = (member: FacultyWithCreds) => {
    setEditingFaculty(member);
    setFacultyForm({
      name: member.name || member.user?.name || '',
      email: member.email || member.user?.email || '',
      phone: member.phone || '',
      department: member.department || '',
      designation: member.designation || 'Assistant Professor',
      qualification: member.qualification || '',
    });
  };

  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyForm.department) {
      toast.error('Please select a department.');
      return;
    }
    try {
      const result = (await facultyMutations.create.mutateAsync(
        facultyForm
      )) as FacultyWithCreds;
      setShowAddModal(false);
      setCreatedCredentials({
        name: result.name ?? facultyForm.name,
        campusId: result.credentials?.campusId || result.campusId || 'Assigned',
        employeeCode: result.employeeCode,
        email: result.email ?? facultyForm.email,
        password: result.credentials?.password || 'Provided securely at onboarding',
      });
      toast.success(`Onboarded "${facultyForm.name}" successfully.`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to create faculty record.'));
    }
  };

  const handleEditFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaculty) return;
    try {
      await facultyMutations.update.mutateAsync({
        id: editingFaculty.id,
        name: facultyForm.name,
        email: facultyForm.email,
        phone: facultyForm.phone,
        department: facultyForm.department,
        designation: facultyForm.designation,
        qualification: facultyForm.qualification,
      });
      toast.success(`Updated "${facultyForm.name}".`);
      setEditingFaculty(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to update faculty profile.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingFaculty) return;
    try {
      await facultyMutations.remove.mutateAsync(deletingFaculty.id);
      toast.success(`Removed "${deletingFaculty.name}".`);
      setDeletingFaculty(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete faculty member.'));
    }
  };

  return (
    <PageShell
      title="Faculty Directory"
      subtitle="Manage faculty profiles, academic designations, and teaching workloads"
      icon={Users}
      actions={
        <Button size="sm" onClick={openAddModal} className="gap-1.5">
          <Plus className="w-4 h-4" /> Add Faculty
        </Button>
      }
      headerContent={
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard
            label="Total Faculty"
            value={isLoading ? '—' : stats.total}
            icon={Users}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Professors"
            value={isLoading ? '—' : stats.professors}
            icon={Users}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Avg. Workload"
            value={isLoading ? '—' : `${stats.avgWorkload}h`}
            icon={Users}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      <Card className="border-2 border-border/60">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-display">All Faculty Members</CardTitle>
              <CardDescription>{filteredFaculty.length} members</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <SearchInput
                containerClassName="sm:w-64"
                placeholder="Search by name, code, or email..."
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
                title="Failed to load faculty directory"
                onRetry={() => refetch()}
              />
            </div>
          ) : isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={5} columns={8} />
            </div>
          ) : filteredFaculty.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No faculty members found"
              description="Adjust your filters or appoint a new faculty member."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Emp. Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead className="text-center">Qualification</TableHead>
                    <TableHead className="text-center">Workload</TableHead>
                    <TableHead className="text-center">Leave Bal.</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedFaculty.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {f.employeeCode}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-foreground">
                            {f.name || f.user?.name}
                          </span>
                          {f.campusId && (
                            <Badge variant="primarySubtle" className="font-mono text-[10px]">
                              {f.campusId}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {f.email || f.user?.email}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm">{f.department}</TableCell>
                      <TableCell>
                        <Badge variant="primarySubtle" className="text-xs">
                          {f.designation}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {f.qualification || '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            'font-mono font-semibold tabular-nums',
                            (f.weeklyWorkloadHours || 0) > 18
                              ? 'text-warning'
                              : 'text-success'
                          )}
                        >
                          {f.weeklyWorkloadHours ?? 0}h
                        </span>
                      </TableCell>
                      <TableCell className="text-center font-mono text-sm">
                        {f.leaveBalance ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => openEditModal(f)}
                            aria-label={`Edit ${f.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeletingFaculty(f)}
                            aria-label={`Delete ${f.name}`}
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
                  totalItems={filteredFaculty.length}
                  onPageChange={setPage}
                  itemLabel="faculty members"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Add New Faculty</DialogTitle>
            <DialogDescription>
              Create a faculty profile and provision temporary login credentials.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFaculty} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="add-fac-name">Full Name *</Label>
                <Input
                  id="add-fac-name"
                  required
                  placeholder="Dr. A. Sharma"
                  value={facultyForm.name}
                  onChange={(e) => setFacultyForm({ ...facultyForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-fac-email">Email *</Label>
                <Input
                  id="add-fac-email"
                  required
                  type="email"
                  placeholder="sharma@campus.edu"
                  value={facultyForm.email}
                  onChange={(e) => setFacultyForm({ ...facultyForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-fac-phone">Phone Number</Label>
                <Input
                  id="add-fac-phone"
                  placeholder="+91 9876543210"
                  value={facultyForm.phone}
                  onChange={(e) => setFacultyForm({ ...facultyForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department *</Label>
                <Select
                  value={facultyForm.department}
                  onValueChange={(val) =>
                    setFacultyForm({ ...facultyForm, department: val })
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
              <div className="space-y-1.5">
                <Label>Designation *</Label>
                <Select
                  value={facultyForm.designation}
                  onValueChange={(val) =>
                    setFacultyForm({ ...facultyForm, designation: val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGNATIONS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-fac-qual">Highest Qualification</Label>
                <Input
                  id="add-fac-qual"
                  placeholder="Ph.D. in Computer Science"
                  value={facultyForm.qualification}
                  onChange={(e) =>
                    setFacultyForm({ ...facultyForm, qualification: e.target.value })
                  }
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
              <Button type="submit" disabled={facultyMutations.create.isPending}>
                {facultyMutations.create.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Create Faculty'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingFaculty)}
        onOpenChange={(open) => {
          if (!open) setEditingFaculty(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Edit Faculty Profile</DialogTitle>
            <DialogDescription>
              Update designation, phone contact, or academic qualification.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditFaculty} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-fac-name">Full Name *</Label>
                <Input
                  id="edit-fac-name"
                  required
                  value={facultyForm.name}
                  onChange={(e) => setFacultyForm({ ...facultyForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-fac-email">Email (Read Only)</Label>
                <Input id="edit-fac-email" disabled type="email" value={facultyForm.email} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-fac-phone">Phone Number</Label>
                <Input
                  id="edit-fac-phone"
                  value={facultyForm.phone}
                  onChange={(e) => setFacultyForm({ ...facultyForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Designation *</Label>
                <Select
                  value={facultyForm.designation}
                  onValueChange={(val) =>
                    setFacultyForm({ ...facultyForm, designation: val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESIGNATIONS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-fac-qual">Highest Qualification</Label>
                <Input
                  id="edit-fac-qual"
                  value={facultyForm.qualification}
                  onChange={(e) =>
                    setFacultyForm({ ...facultyForm, qualification: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingFaculty(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={facultyMutations.update.isPending}>
                {facultyMutations.update.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Save Changes'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(createdCredentials)}
        onOpenChange={(open) => {
          if (!open) setCreatedCredentials(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Faculty Account Provisioned</DialogTitle>
            <DialogDescription>
              Share this one-time temporary password securely with {createdCredentials?.name}.
            </DialogDescription>
          </DialogHeader>
          {createdCredentials && (
            <CredentialsResultCard
              title="Faculty Profile Ready"
              fields={[
                { label: 'Name', value: createdCredentials.name },
                { label: 'Campus ID (Login ID)', value: createdCredentials.campusId, highlight: true },
                { label: 'Employee Code', value: createdCredentials.employeeCode },
                { label: 'Contact Email', value: createdCredentials.email },
                { label: 'Temporary Password', value: createdCredentials.password, highlight: true },
              ]}
              onDone={() => setCreatedCredentials(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingFaculty)}
        onOpenChange={(open) => {
          if (!open) setDeletingFaculty(null);
        }}
        title="Remove Faculty Member"
        description={
          <>
            Delete faculty record for <strong>{deletingFaculty?.name}</strong> (
            {deletingFaculty?.employeeCode})? This action cannot be undone.
          </>
        }
        confirmLabel="Delete Faculty"
        isLoading={facultyMutations.remove.isPending}
        onConfirm={handleConfirmDelete}
      />
    </PageShell>
  );
}
