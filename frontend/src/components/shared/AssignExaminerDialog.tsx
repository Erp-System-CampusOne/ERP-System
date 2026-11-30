import React, { useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  useExaminers,
  useAssignExaminerMutation,
  useExaminations,
  useCourses,
  useCreateAdminUser,
} from '@/features/admin/hooks';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CredentialsResultCard } from '@/components/shared/CredentialsResultCard';
import { hasAnyRole } from '@/lib/rbac';
import { extractApiErrorMessage } from '@/lib/utils';
import type { Course, Examination, ExaminerOption } from '@/api/apiInterface';

interface AssignExaminerDialogProps {
  departmentName?: string;
  className?: string;
  triggerText?: string;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function AssignExaminerDialog({
  departmentName,
  className,
  triggerText = 'Assign Examiner',
  variant,
  size,
}: AssignExaminerDialogProps) {
  const { user, role: activeRole } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'assign' | 'create'>('assign');

  const { data: examiners = [], isLoading: loadingExaminers } = useExaminers();
  const { data: examinations = [] } = useExaminations();
  const { data: courses = [] } = useCourses();
  const assignMutation = useAssignExaminerMutation();
  const createAdminUser = useCreateAdminUser();

  const [selectedExaminerId, setSelectedExaminerId] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assignSuccess, setAssignSuccess] = useState(false);

  const [newExaminerName, setNewExaminerName] = useState('');
  const [newExaminerEmail, setNewExaminerEmail] = useState('');
  const [newExaminerPhone, setNewExaminerPhone] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    id: string;
    password: string;
  } | null>(null);

  if (!hasAnyRole(user, ['admin', 'hod'], activeRole)) {
    return null;
  }

  const filteredCourses = departmentName
    ? courses.filter((c: Course) => c.department === departmentName)
    : courses;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExaminerId || !selectedExamId || !selectedCourseId) {
      toast.error('Please select an examiner, examination, and course');
      return;
    }

    try {
      await assignMutation.mutateAsync({
        examinerId: selectedExaminerId,
        examinationId: selectedExamId,
        courseId: selectedCourseId,
      });
      setAssignSuccess(true);
      toast.success('Examiner duty assigned');
      setTimeout(() => {
        setAssignSuccess(false);
        setIsOpen(false);
      }, 1200);
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to assign examiner'));
    }
  };

  const handleCreateExaminer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createAdminUser.mutateAsync({
        name: newExaminerName,
        email: newExaminerEmail,
        phone: newExaminerPhone,
        role: 'examiner',
      });
      if (res.success && res.credentials) {
        setCreatedCredentials(res.credentials);
        toast.success('Examiner account provisioned');
      }
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Failed to onboard examiner'));
    }
  };

  const resetForm = () => {
    setSelectedExaminerId('');
    setSelectedExamId('');
    setSelectedCourseId('');
    setAssignSuccess(false);
    setNewExaminerName('');
    setNewExaminerEmail('');
    setNewExaminerPhone('');
    setCreatedCredentials(null);
    setMode('assign');
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open: boolean) => {
        setIsOpen(open);
        if (!open) setTimeout(resetForm, 200);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <ShieldCheck className="w-4 h-4 mr-2" />
          {triggerText}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="font-display">Examiner Management</DialogTitle>
              <DialogDescription>
                Assign invigilators to exams or onboard new certified examiners
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs
          value={mode}
          onValueChange={(val) => setMode(val as 'assign' | 'create')}
          className="mt-2"
        >
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="assign">Assign Duty</TabsTrigger>
            <TabsTrigger value="create">+ Onboard Examiner</TabsTrigger>
          </TabsList>

          <TabsContent value="assign">
            {assignSuccess ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-success/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-display font-semibold text-base text-foreground">
                  Examiner Duty Assigned
                </h3>
                <p className="text-sm text-muted-foreground">
                  The invigilation assignment has been saved to the database.
                </p>
              </div>
            ) : (
              <form onSubmit={handleAssign} className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="examinerSelect">Certified Examiner</Label>
                  <Select
                    value={selectedExaminerId || undefined}
                    onValueChange={setSelectedExaminerId}
                  >
                    <SelectTrigger id="examinerSelect">
                      <SelectValue placeholder="Select an Examiner..." />
                    </SelectTrigger>
                    <SelectContent>
                      {examiners.map((ex: ExaminerOption) => (
                        <SelectItem key={ex.id} value={ex.id}>
                          {ex.name} ({ex.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {examiners.length === 0 && !loadingExaminers && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      No examiners onboarded yet. Switch to "+ Onboard Examiner" tab to create one.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="examSelect">Examination Schedule</Label>
                  <Select
                    value={selectedExamId || undefined}
                    onValueChange={setSelectedExamId}
                  >
                    <SelectTrigger id="examSelect">
                      <SelectValue placeholder="Select Examination..." />
                    </SelectTrigger>
                    <SelectContent>
                      {examinations.map((ex: Examination) => (
                        <SelectItem key={ex.id} value={ex.id}>
                          {ex.title} (Sem {ex.semester} • {ex.academicYear})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="courseSelect">Target Course</Label>
                  <Select
                    value={selectedCourseId || undefined}
                    onValueChange={setSelectedCourseId}
                  >
                    <SelectTrigger id="courseSelect">
                      <SelectValue placeholder="Select Course..." />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredCourses.map((c: Course) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.code} - {c.name} (Sem {c.semester})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={assignMutation.isPending}>
                    {assignMutation.isPending && <Spinner size="sm" className="text-current" />}
                    Confirm Assignment
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>

          <TabsContent value="create">
            {createdCredentials ? (
              <CredentialsResultCard
                title="Examiner Account Created"
                subtitle="Please record or provide these credentials to the examiner."
                fields={[
                  { label: 'Campus ID (Login ID)', value: createdCredentials.id, highlight: true },
                  { label: 'Temporary Password', value: createdCredentials.password },
                ]}
                copyText={`Campus ID: ${createdCredentials.id}\nPassword: ${createdCredentials.password}`}
                footerAction={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCreatedCredentials(null);
                      setMode('assign');
                    }}
                  >
                    Back to Assign
                  </Button>
                }
              />
            ) : (
              <form onSubmit={handleCreateExaminer} className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="examinerName">Examiner Full Name</Label>
                  <Input
                    id="examinerName"
                    required
                    value={newExaminerName}
                    onChange={(e) => setNewExaminerName(e.target.value)}
                    placeholder="e.g. Dr. Rajesh Kumar"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="examinerEmail">Examiner Email</Label>
                  <Input
                    id="examinerEmail"
                    type="email"
                    required
                    value={newExaminerEmail}
                    onChange={(e) => setNewExaminerEmail(e.target.value)}
                    placeholder="rajesh.examiner@campus.edu"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="examinerPhone">Contact Phone (Optional)</Label>
                  <Input
                    id="examinerPhone"
                    value={newExaminerPhone}
                    onChange={(e) => setNewExaminerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createAdminUser.isPending}>
                    {createAdminUser.isPending && <Spinner size="sm" className="text-current" />}
                    Create Examiner Account
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
