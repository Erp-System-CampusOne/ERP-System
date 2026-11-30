import React, { useState } from 'react';
import { Award, Building2, CheckCircle2, Plus, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  useDepartments,
  useCreateAdminUser,
  useFacultyList,
  usePromoteFacultyToHod,
} from '@/features/admin/hooks';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import type { Faculty } from '@/api/apiInterface';

type EnrichedFaculty = Omit<Faculty, 'department'> & {
  user?: { name?: string };
  department?: string | { name?: string };
};

interface AddHodDialogProps {
  triggerText?: string;
  triggerIcon?: React.ElementType;
  className?: string;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  onSuccess?: () => void;
}

export function AddHodDialog({
  triggerText = '+ Appoint Institution HOD',
  triggerIcon: TriggerIcon = Plus,
  className,
  variant = 'default',
  size,
  onSuccess,
}: AddHodDialogProps) {
  const { user, role: activeRole } = useAuth();
  const { data: departments = [] } = useDepartments();
  const { data: facultyList = [] } = useFacultyList();
  const createAdminUser = useCreateAdminUser();
  const promoteFacultyMutation = usePromoteFacultyToHod();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'onboard' | 'promote'>('onboard');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [employeeCode, setEmployeeCode] = useState(
    () => `HOD-INST-${Math.floor(100 + Math.random() * 900)}`
  );
  const [qualification, setQualification] = useState('Ph.D.');
  const [createdCredentials, setCreatedCredentials] = useState<{
    id: string;
    password: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');

  if (!hasAnyRole(user, ['admin'], activeRole)) {
    return null;
  }

  const typedFacultyList = facultyList as EnrichedFaculty[];

  const getFacultyDeptLabel = (f: EnrichedFaculty) =>
    typeof f.department === 'string' ? f.department : f.department?.name || 'Faculty';

  const getFacultyNameLabel = (f: EnrichedFaculty) => f.user?.name || f.name;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      const res = await createAdminUser.mutateAsync({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: 'hod',
        departmentId: departments[0]?.id,
        employeeCode: employeeCode.trim(),
        qualification: qualification.trim(),
        designation: 'Institution Head of Department',
      });

      if (res.success && res.credentials) {
        setCreatedCredentials(res.credentials);
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(res.message || 'Failed to onboard Institution HOD');
      }
    } catch (error: unknown) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to onboard Institution HOD'));
    }
  };

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedFacultyId) {
      setErrorMessage('Please select a faculty member to promote.');
      return;
    }

    try {
      const res = await promoteFacultyMutation.mutateAsync(selectedFacultyId);
      if (res.success) {
        setSuccessMessage(
          res.message || 'Faculty member successfully promoted to Institution HOD.'
        );
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(res.message || 'Failed to promote faculty member.');
      }
    } catch (error: unknown) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to promote faculty member'));
    }
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setEmployeeCode(`HOD-INST-${Math.floor(100 + Math.random() * 900)}`);
    setQualification('Ph.D.');
    setCreatedCredentials(null);
    setSelectedFacultyId('');
    setErrorMessage(null);
    setSuccessMessage(null);
    setActiveTab('onboard');
  };

  const selectedFacultyObj = typedFacultyList.find((f) => f.id === selectedFacultyId);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open: boolean) => {
        setIsOpen(open);
        if (open && !employeeCode) {
          setEmployeeCode(`HOD-INST-${Math.floor(100 + Math.random() * 900)}`);
        }
        if (!open) setTimeout(resetForm, 200);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <TriggerIcon className="w-4 h-4 mr-2" />
          {triggerText}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            Appoint Institution Head of Department
          </DialogTitle>
          <DialogDescription>
            The Institution HOD serves as the single chief academic officer across all academic divisions (CSE, ECE, MECH).
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <div className="bg-destructive/10 text-destructive border border-destructive/20 p-3 rounded-lg text-sm">
            {errorMessage}
          </div>
        )}

        {successMessage ? (
          <div className="space-y-4 py-3">
            <div className="bg-success/10 text-emerald-700 dark:text-emerald-400 border border-success/20 p-4 rounded-xl flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-sm">Appointment Successful</p>
                <p className="text-xs opacity-90">{successMessage}</p>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => setIsOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : createdCredentials ? (
          <CredentialsResultCard
            title="Institution HOD Appointed & Provisioned"
            subtitle={`${name} is now the single Institution Head of Department across all divisions.`}
            fields={[
              {
                label: 'Appointed Position',
                value: 'Institution Head of Department (All Divisions)',
              },
              { label: 'Campus ID (Login ID)', value: createdCredentials.id, highlight: true },
              { label: 'Contact Email', value: email },
              {
                label: 'Temporary Password',
                value: createdCredentials.password,
                highlight: true,
              },
            ]}
            copyText={`Campus ID: ${createdCredentials.id}\nPassword: ${createdCredentials.password}\nEmail: ${email}`}
            onDone={() => setIsOpen(false)}
          />
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as 'onboard' | 'promote')}
            className="w-full"
          >
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="onboard" className="text-xs">
                <Plus className="w-3.5 h-3.5" />
                Onboard New HOD
              </TabsTrigger>
              <TabsTrigger value="promote" className="text-xs">
                <UserCheck className="w-3.5 h-3.5" />
                Promote Existing Faculty
              </TabsTrigger>
            </TabsList>

            <TabsContent value="onboard">
              <form onSubmit={handleCreate} className="space-y-3.5 py-1">
                <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 text-xs text-foreground flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    The appointed HOD will govern curricula, timetables, and document approvals across all {departments.length} departments.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="hod-name">Full Name</Label>
                    <Input
                      id="hod-name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Dr. Arthur Vance"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="hod-code">Employee Code</Label>
                    <Input
                      id="hod-code"
                      required
                      value={employeeCode}
                      onChange={(e) => setEmployeeCode(e.target.value)}
                      placeholder="e.g. HOD-INST-001"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="hod-email">Email Address</Label>
                    <Input
                      id="hod-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="arthur.vance@campus.edu"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="hod-phone">Phone Number</Label>
                    <Input
                      id="hod-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="hod-qualification">Highest Qualification</Label>
                  <Input
                    id="hod-qualification"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. Ph.D. in Computer Science & Engineering"
                  />
                </div>

                <DialogFooter className="pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createAdminUser.isPending}>
                    {createAdminUser.isPending && <Spinner size="sm" className="text-current" />}
                    Confirm & Onboard HOD
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="promote">
              <form onSubmit={handlePromote} className="space-y-4 py-1">
                <div className="p-3 rounded-xl bg-info/10 border border-info/25 text-xs text-sky-700 dark:text-sky-300 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Select an esteemed faculty member from any department and elevate them to Institution Head of Department.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="faculty-select">Select Faculty Member</Label>
                  <Select
                    value={selectedFacultyId || undefined}
                    onValueChange={setSelectedFacultyId}
                  >
                    <SelectTrigger id="faculty-select">
                      <SelectValue placeholder="Choose a Faculty Member..." />
                    </SelectTrigger>
                    <SelectContent>
                      {typedFacultyList.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {getFacultyNameLabel(f)} — {getFacultyDeptLabel(f)} ({f.employeeCode || f.designation})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedFacultyObj && (
                  <div className="p-3 bg-muted/40 rounded-xl border border-border text-xs space-y-1">
                    <p className="font-semibold text-foreground text-sm">
                      {getFacultyNameLabel(selectedFacultyObj)}
                    </p>
                    <p className="text-muted-foreground">
                      Current Department: {getFacultyDeptLabel(selectedFacultyObj)}
                    </p>
                    <p className="text-muted-foreground">
                      Designation: {selectedFacultyObj.designation || 'Professor'}
                    </p>
                    <p className="text-muted-foreground">
                      Qualification: {selectedFacultyObj.qualification || 'Ph.D.'}
                    </p>
                  </div>
                )}

                <DialogFooter className="pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={promoteFacultyMutation.isPending || !selectedFacultyId}
                  >
                    {promoteFacultyMutation.isPending && (
                      <Spinner size="sm" className="text-current" />
                    )}
                    Promote to Institution HOD
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
