import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  User as UserIcon,
  Shield,
  Moon,
  Sun,
  Phone,
  Mail,
  Lock,
  Check,
  ArrowLeft,
  GraduationCap,
  Briefcase,
  Laptop,
  AlertTriangle,
  KeyRound,
  ArrowRight,
  Settings as SettingsIcon,
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getPendingRecoveryRequestsCount, updateUserProfile } from '@/api/apiCall';
import type { User } from '@/api/apiInterface';
import { isApproverUser } from '@/lib/approver';
import { queryKeys } from '@/lib/queryKeys';
import { extractApiErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { PageShell } from '@/components/shared/PageShell';
import { UserAvatar } from '@/components/shared/UserAvatar';

function ProfileInformationForm({
  user,
  updateUser,
}: {
  user: User | null;
  updateUser: (updatedUser: Partial<User>) => void;
}) {
  const [phone, setPhone] = useState(user?.phone || '');
  const [name, setName] = useState(user?.name || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess(false);

    const trimmedPhone = phone.trim();
    if (trimmedPhone && !/^\+?[\d\s-]{7,20}$/.test(trimmedPhone)) {
      setSaveError('Please enter a valid phone number (7-20 digits).');
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      setSaveError('Full Name cannot be empty.');
      return;
    }

    setIsSaving(true);
    try {
      const response = await updateUserProfile({
        phone: trimmedPhone || null,
        name: trimmedName,
      });

      if (response && response.success) {
        updateUser(response.user);
        setSaveSuccess(true);
        toast.success('Profile details saved');
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        setSaveError('Failed to update profile settings.');
      }
    } catch (err: unknown) {
      setSaveError(extractApiErrorMessage(err, 'An error occurred while updating profile.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="border-2 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-primary" />
          <div>
            <CardTitle className="text-lg">Profile Information</CardTitle>
            <CardDescription>Update your personal contact details</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label
                htmlFor="campusId"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Campus ID (Canonical)
              </Label>
              <div className="relative">
                <Input
                  id="campusId"
                  value={user?.campusId || ''}
                  disabled
                  className="bg-muted font-mono font-bold text-foreground cursor-not-allowed pr-8"
                />
                <Lock className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
              <p className="text-[11px] text-muted-foreground">Managed by system administration</p>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Official Email
              </Label>
              <div className="relative">
                <Input
                  id="email"
                  value={user?.email || ''}
                  disabled
                  className="bg-muted text-foreground cursor-not-allowed pr-8"
                />
                <Lock className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
              <p className="text-[11px] text-muted-foreground">Institutional communication record</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs font-semibold uppercase tracking-wider">
                Full Name
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="text-xs font-semibold uppercase tracking-wider">
                Contact Phone
              </Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
          </div>

          {saveError && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm font-medium border border-destructive/20">
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 rounded-lg bg-success/10 text-emerald-700 dark:text-emerald-400 text-sm font-medium flex items-center gap-2 border border-success/20">
              <Check className="w-4 h-4 shrink-0" />
              Profile details saved successfully.
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSaving} className="font-semibold">
              {isSaving && <Spinner size="sm" className="text-current" />}
              {isSaving ? 'Saving Changes...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { user, role, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const isApprover = isApproverUser(user, role);

  const handleThemeChange = (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme);
  };

  const { data: pendingRecoveryData } = useQuery({
    queryKey: [...queryKeys.layout.pendingRecoveryCount(), role, user?.id],
    queryFn: async () => {
      try {
        return await getPendingRecoveryRequestsCount();
      } catch {
        return { success: true, count: 0 };
      }
    },
    enabled: !!user && isApprover,
    staleTime: 10000,
  });

  const pendingCount = pendingRecoveryData?.count || 0;

  return (
    <PageShell
      title="Account Settings"
      subtitle="Manage your personal profile, institutional identity, and system preferences"
      icon={SettingsIcon}
      maxWidth="5xl"
      actions={
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back
        </Button>
      }
    >
      <div className="grid gap-6 md:grid-cols-3">
        {/* Left Column: Profile Summary & Approver Shortcut */}
        <div className="md:col-span-1 space-y-6">
          <Card className="border-2 shadow-sm overflow-hidden">
            <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-background border-b" />
            <CardContent className="pt-0 relative px-6 pb-6 text-center space-y-4">
              <div className="relative -mt-10 inline-block">
                <UserAvatar
                  name={user?.name}
                  src={user?.avatarUrl}
                  size="xl"
                  className="w-20 h-20 border-4 border-background shadow-md"
                />
              </div>

              <div>
                <h2 className="font-display text-lg font-bold text-foreground">{user?.name}</h2>
                <div className="inline-flex items-center gap-1.5 mt-1">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                    {user?.campusId}
                  </span>
                  <span className="text-xs uppercase font-semibold tracking-wider text-muted-foreground px-2 py-0.5 rounded bg-muted">
                    {user?.role}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t text-left text-xs space-y-2.5 text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate">{user?.email}</span>
                </div>
                {user?.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>{user.phone}</span>
                  </div>
                )}
                {user?.studentProfile && (
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Roll No: {user.studentProfile.rollNumber}</span>
                  </div>
                )}
                {user?.facultyProfile && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Code: {user.facultyProfile.employeeCode}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-primary/20 bg-primary/5 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 text-primary">
                <Shield className="w-4 h-4" />
                <CardTitle className="text-sm font-semibold">Institutional Governance</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground space-y-2 leading-relaxed">
              <p>
                Your account is provisioned and governed by CampusOne central administration. Core identifiers and role assignments cannot be modified by users.
              </p>
              <p className="font-medium text-foreground">
                Canonical ID: <code className="font-mono text-primary font-bold">{user?.campusId}</code>
              </p>
            </CardContent>
          </Card>

          {isApprover && (
            <Card className="border-2 border-warning/30 bg-warning/10 shadow-sm">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-semibold text-xs">
                  {pendingCount > 0 ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <KeyRound className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {pendingCount > 0
                      ? `${pendingCount} Pending Recovery Request${pendingCount > 1 ? 's' : ''}`
                      : 'Password Reset Approvals'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Review and authorize password recovery requests in the centralized Password Reset Approvals console.
                </p>
                <Button size="sm" className="w-full text-xs font-semibold gap-1.5" asChild>
                  <Link to="/password-reset-requests">
                    Open Approval Console <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Columns: Settings Forms */}
        <div className="md:col-span-2 space-y-6">
          <ProfileInformationForm key={user?.id || 'guest'} user={user} updateUser={updateUser} />

          <Card className="border-2 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Appearance & Theme</CardTitle>
                  <CardDescription>Customize interface visual presentation</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleThemeChange('light')}
                  className={`flex flex-col items-center justify-between p-4 rounded-xl border-2 transition-all text-left ${
                    theme === 'light'
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-muted-foreground/30 bg-card'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-warning/15 text-amber-600 dark:text-amber-400">
                      <Sun className="w-5 h-5" />
                    </div>
                    {theme === 'light' && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </div>
                  <div className="w-full">
                    <p className="font-semibold text-sm">Light Mode</p>
                    <p className="text-xs text-muted-foreground mt-0.5">High contrast daylight theme</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange('dark')}
                  className={`flex flex-col items-center justify-between p-4 rounded-xl border-2 transition-all text-left ${
                    theme === 'dark'
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-muted-foreground/30 bg-card'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-info/15 text-sky-600 dark:text-sky-400">
                      <Moon className="w-5 h-5" />
                    </div>
                    {theme === 'dark' && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </div>
                  <div className="w-full">
                    <p className="font-semibold text-sm">Dark Mode</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Sleek, low-light night theme</p>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Security & Sessions</CardTitle>
                  <CardDescription>Authentication and credential security policy</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl border bg-muted/30 text-xs space-y-2 text-muted-foreground">
                <div className="flex items-center justify-between text-foreground font-semibold">
                  <span>Active Session Status</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Authenticated & Protected
                  </span>
                </div>
                <p>
                  Sessions are tracked with cryptographically signed tokens. In the event of password resets or credential modifications, active sessions across all devices are atomically invalidated to preserve account integrity.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
                <span>Need to recover or reset your password?</span>
                <Button variant="outline" size="sm" onClick={() => navigate('/forgot-password')}>
                  Request Password Recovery
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
