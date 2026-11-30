import React, { useState } from 'react';
import { toast } from 'sonner';
import { UserPlus } from 'lucide-react';
import { useStudentMutations, useDepartments } from '@/features/admin/hooks';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CredentialsResultCard } from '@/components/shared/CredentialsResultCard';
import { extractApiErrorMessage } from '@/lib/utils';

interface AddStudentDialogProps {
  defaultDepartment?: string;
  defaultDepartmentId?: string;
  className?: string;
  triggerText?: string;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function AddStudentDialog({
  defaultDepartment = '',
  defaultDepartmentId = '',
  className,
  triggerText = 'Add Student',
  variant,
  size,
}: AddStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const studentMutations = useStudentMutations();
  const { data: departments } = useDepartments();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    department: defaultDepartmentId || defaultDepartment || '',
    degree: 'B.Tech',
    semester: 1,
    batch: `${new Date().getFullYear()}-${new Date().getFullYear() + 4}`,
    section: 'A',
    feeQuota: 'general' as 'general' | 'merit' | 'management' | 'nri',
  });

  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    campusId: string;
    rollNumber: string;
    email: string;
    password: string;
  } | null>(null);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setCreatedCredentials(null);
      setForm({
        name: '',
        email: '',
        phone: '',
        department: defaultDepartmentId || defaultDepartment || '',
        degree: 'B.Tech',
        semester: 1,
        batch: `${new Date().getFullYear()}-${new Date().getFullYear() + 4}`,
        section: 'A',
        feeQuota: 'general',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetDept =
        form.department || defaultDepartmentId || defaultDepartment || departments?.[0]?.id || '';
      if (!targetDept) {
        toast.error('Please select a department before enrolling a student');
        return;
      }
      const result = await studentMutations.create.mutateAsync({
        ...form,
        department: targetDept,
      });
      setCreatedCredentials({
        name: result.name ?? form.name,
        campusId: result.credentials?.campusId || result.campusId || 'Assigned',
        rollNumber: result.rollNumber,
        email: result.email ?? form.email,
        password: result.credentials?.password || 'Provided at onboarding',
      });
      toast.success('Student enrolled successfully');
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to create student. Please verify the input values.'));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <UserPlus className="w-4 h-4 mr-2" />
          {triggerText}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Onboard New Student</DialogTitle>
          <DialogDescription>
            Register a student into the academic roster. A student account with credentials will be provisioned automatically.
          </DialogDescription>
        </DialogHeader>

        {createdCredentials ? (
          <CredentialsResultCard
            title="Student Enrolled Successfully"
            subtitle="Provide this one-time temporary password securely to the student."
            fields={[
              { label: 'Name', value: createdCredentials.name },
              { label: 'Campus ID (Login ID)', value: createdCredentials.campusId, highlight: true },
              { label: 'Roll Number', value: createdCredentials.rollNumber },
              { label: 'Contact Email', value: createdCredentials.email },
              { label: 'Temporary Password', value: createdCredentials.password, highlight: true },
            ]}
            copyText={`Student: ${createdCredentials.name}\nCampus ID (Login ID): ${createdCredentials.campusId}\nRoll Number: ${createdCredentials.rollNumber}\nContact Email: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.password}`}
            onDone={() => handleOpenChange(false)}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <Label htmlFor="stu-name">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="stu-name"
                  required
                  placeholder="e.g. Alice Johnson"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-email">
                  Institutional Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="stu-email"
                  type="email"
                  required
                  placeholder="e.g. alice@campus.edu"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-phone">Phone Number</Label>
                <Input
                  id="stu-phone"
                  placeholder="+91 98765 00000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-dept">
                  Department <span className="text-destructive">*</span>
                </Label>
                {defaultDepartment ? (
                  <Input
                    id="stu-dept"
                    disabled
                    value={defaultDepartment}
                    className="bg-muted cursor-not-allowed"
                  />
                ) : (
                  <Select
                    value={form.department || undefined}
                    onValueChange={(val) => setForm({ ...form, department: val })}
                  >
                    <SelectTrigger id="stu-dept">
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments?.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-degree">
                  Degree Program <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="stu-degree"
                  required
                  placeholder="B.Tech"
                  value={form.degree}
                  onChange={(e) => setForm({ ...form, degree: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-semester">
                  Semester <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="stu-semester"
                  required
                  type="number"
                  min="1"
                  max="10"
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: parseInt(e.target.value, 10) || 1 })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-batch">
                  Academic Batch <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="stu-batch"
                  required
                  placeholder="2024-2028"
                  value={form.batch}
                  onChange={(e) => setForm({ ...form, batch: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="stu-quota">
                  Admission Quota <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={form.feeQuota}
                  onValueChange={(val) =>
                    setForm({ ...form, feeQuota: val as 'general' | 'merit' | 'management' | 'nri' })
                  }
                >
                  <SelectTrigger id="stu-quota">
                    <SelectValue placeholder="Select Quota" />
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

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={studentMutations.create.isPending}>
                {studentMutations.create.isPending ? (
                  <>
                    <Spinner size="sm" className="text-current" />
                    Enrolling...
                  </>
                ) : (
                  'Enroll Student'
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
