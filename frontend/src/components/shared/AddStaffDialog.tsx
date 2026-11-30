import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useCreateAdminUser } from '@/features/admin/hooks';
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
import { CredentialsResultCard } from '@/components/shared/CredentialsResultCard';
import { hasAnyRole } from '@/lib/rbac';
import { extractApiErrorMessage } from '@/lib/utils';
import { Plus } from 'lucide-react';

interface AddStaffDialogProps {
  role: string;
  roleLabel: string;
  className?: string;
  defaultDepartmentId?: string;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function AddStaffDialog({
  role,
  roleLabel,
  className,
  defaultDepartmentId,
  variant,
  size,
}: AddStaffDialogProps) {
  const { user, role: activeRole } = useAuth();
  const createAdminUser = useCreateAdminUser();
  const [isOpen, setIsOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    id: string;
    password: string;
  } | null>(null);

  if (!hasAnyRole(user, ['admin', 'hod'], activeRole)) {
    return null;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createAdminUser.mutateAsync({
        name,
        email,
        phone,
        role,
        ...(defaultDepartmentId ? { departmentId: defaultDepartmentId } : {}),
      });
      if (res.success && res.credentials) {
        setCreatedCredentials(res.credentials);
        toast.success(`${roleLabel} account provisioned successfully`);
      }
    } catch (error: unknown) {
      toast.error(extractApiErrorMessage(error, `Failed to create ${roleLabel} account`));
    }
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setCreatedCredentials(null);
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
          <Plus className="w-4 h-4 mr-2" />
          Add {roleLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add New {roleLabel}</DialogTitle>
          <DialogDescription>
            {createdCredentials
              ? 'Account created successfully. Please copy and share these credentials securely.'
              : `Create a new ${roleLabel} account. A unique Campus ID and temporary password will be generated.`}
          </DialogDescription>
        </DialogHeader>

        {createdCredentials ? (
          <CredentialsResultCard
            title="Account Provisioned"
            subtitle="The user will be prompted to set a personal password on first sign-in."
            fields={[
              { label: 'Campus ID (Login ID)', value: createdCredentials.id, highlight: true },
              { label: 'Temporary Password', value: createdCredentials.password },
            ]}
            copyText={`Campus ID: ${createdCredentials.id}\nPassword: ${createdCredentials.password}`}
            onDone={() => setIsOpen(false)}
            doneLabel="Close"
          />
        ) : (
          <form onSubmit={handleCreate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="staff-name">Full Name</Label>
              <Input
                id="staff-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="staff-email">Email</Label>
              <Input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="john@campus.edu"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="staff-phone">Phone Number</Label>
              <Input
                id="staff-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createAdminUser.isPending}>
                {createAdminUser.isPending && <Spinner size="sm" className="text-current" />}
                Create Account
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
