import React, { useMemo, useState } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { toast } from 'sonner';
import { CalendarDays, Plus, CheckCircle2, Clock, Send } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CardListSkeleton } from '@/components/ui/skeleton';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useFacultyProfile,
  useFacultyLeaves,
  useCreateFacultyLeave,
} from '@/features/faculty/hooks';
import { extractApiErrorMessage, safeFormatDate } from '@/lib/utils';

const LEAVE_TYPES = [
  'Casual Leave',
  'Medical Leave',
  'Earned Leave',
  'Maternity Leave',
  'Academic Leave',
] as const;

export default function FacultyLeaves() {
  const { data: facultyProfile } = useFacultyProfile();
  const { data: leaves = [], isLoading, isError, refetch } = useFacultyLeaves();
  const createLeave = useCreateFacultyLeave();

  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');

  const computedDays = useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
    return Math.max(1, differenceInCalendarDays(end, start) + 1);
  }, [fromDate, toDate]);

  const summary = useMemo(() => {
    const approvedDays = leaves
      .filter((l) => l.status === 'approved')
      .reduce((acc, l) => acc + (l.days || 0), 0);
    const pendingDays = leaves
      .filter((l) => l.status === 'pending')
      .reduce((acc, l) => acc + (l.days || 0), 0);
    const usedDays = leaves
      .filter((l) => l.status !== 'rejected')
      .reduce((acc, l) => acc + (l.days || 0), 0);
    return { approvedDays, pendingDays, usedDays };
  }, [leaves]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveType || !fromDate || !toDate || !reason.trim()) {
      toast.error('Please fill in leave type, start date, end date, and reason.');
      return;
    }
    if (computedDays < 1) {
      toast.error('End date must be on or after the start date.');
      return;
    }

    try {
      await createLeave.mutateAsync({
        type: leaveType,
        fromDate,
        toDate,
        days: computedDays,
        reason: reason.trim(),
      });
      toast.success('Leave application submitted for approval.');
      setIsApplyOpen(false);
      setLeaveType('');
      setFromDate('');
      setToDate('');
      setReason('');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to submit leave request.'));
    }
  };

  return (
    <PageShell
      title="Leave Requests"
      subtitle="Apply for academic or medical leave and track approval status"
      icon={CalendarDays}
      actions={
        <Button onClick={() => setIsApplyOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Apply Leave
        </Button>
      }
      headerContent={
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Leave Balance"
            value={`${facultyProfile?.leaveBalance ?? 0} days`}
            subtext="Available annual quota"
            icon={CalendarDays}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Approved"
            value={`${summary.approvedDays} days`}
            subtext="Approved leave duration"
            icon={CheckCircle2}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Pending"
            value={`${summary.pendingDays} days`}
            subtext="Awaiting HOD decision"
            icon={Clock}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Total Requested"
            value={`${summary.usedDays} days`}
            subtext={`${leaves.length} total applications`}
            icon={CalendarDays}
            iconBgClassName="bg-primary text-primary-foreground"
          />
        </div>
      }
    >
      <Card className="border-2 border-border/60">
        <CardHeader>
          <CardTitle className="font-display">Leave History</CardTitle>
          <CardDescription>Your submitted leave applications and approval state</CardDescription>
        </CardHeader>
        <CardContent>
          {isError ? (
            <ErrorState
              asCard={false}
              title="Failed to load leave records"
              onRetry={() => refetch()}
            />
          ) : isLoading ? (
            <CardListSkeleton count={3} />
          ) : leaves.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No Leave Requests"
              description="Submit your first leave application using the Apply Leave button above."
            />
          ) : (
            <div className="space-y-3">
              {leaves.map((leave) => (
                <div
                  key={leave.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-muted/40 border border-border/50"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-foreground">{leave.type}</p>
                      <StatusBadge status={leave.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {safeFormatDate(leave.fromDate, 'MMM d, yyyy')} to{' '}
                      {safeFormatDate(leave.toDate, 'MMM d, yyyy')} ({leave.days}{' '}
                      {leave.days === 1 ? 'day' : 'days'})
                    </p>
                    <p className="text-sm text-muted-foreground">{leave.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">New Leave Application</DialogTitle>
            <DialogDescription>
              Duration is calculated automatically from your selected dates.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Leave Type *</Label>
              <Select value={leaveType} onValueChange={setLeaveType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select leave category..." />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="leave-from">From Date *</Label>
                <Input
                  id="leave-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="leave-to">To Date *</Label>
                <Input
                  id="leave-to"
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                  required
                />
              </div>
            </div>
            {computedDays > 0 && (
              <p className="text-xs font-medium text-primary">
                Calculated duration: {computedDays} {computedDays === 1 ? 'day' : 'days'}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="leave-reason">Reason *</Label>
              <textarea
                id="leave-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Briefly describe the reason for leave..."
                className="w-full min-h-[96px] rounded-lg border-2 border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                required
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsApplyOpen(false)}
                disabled={createLeave.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createLeave.isPending} className="gap-1.5">
                {createLeave.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Submit Request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
