import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  KeyRound,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  Mail,
  Building2,
  Calendar,
  ShieldCheck,
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import {
  listRecoveryRequests,
  approveRecoveryRequest,
  rejectRecoveryRequest,
} from '@/api/apiCall';
import type { PasswordRecoveryRequestRecord } from '@/api/apiInterface';
import { isApproverUser } from '@/lib/approver';
import { queryKeys } from '@/lib/queryKeys';
import { cn, extractApiErrorMessage, safeFormatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/search-input';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { DataPagination } from '@/components/shared/DataPagination';

const PAGE_SIZE = 10;

export default function PasswordResetRequests() {
  const { user, role } = useAuth();
  const queryClient = useQueryClient();

  const isAuthorized = isApproverUser(user, role);

  const [filterStatus, setFilterStatus] = useState<string>('pending_approval');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedRequestForApprove, setSelectedRequestForApprove] =
    useState<PasswordRecoveryRequestRecord | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('');

  const [selectedRequestForReject, setSelectedRequestForReject] =
    useState<PasswordRecoveryRequestRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [generatedResetLink, setGeneratedResetLink] = useState<{
    url: string;
    campusId: string;
    name?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: queryKeys.recovery.list(filterStatus, debouncedSearch),
    queryFn: () =>
      listRecoveryRequests({
        status: filterStatus,
        search: debouncedSearch,
      }),
    enabled: isAuthorized,
    staleTime: 10000,
    refetchInterval: 15000,
  });

  const requests: PasswordRecoveryRequestRecord[] = data?.requests || [];
  const paginatedRequests = requests.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const pendingCount =
    data?.summary?.pending ??
    requests.filter((r) => r.status === 'pending_approval' || r.status === 'pending').length;
  const approvedCount =
    data?.summary?.approved ??
    requests.filter(
      (r) => r.status === 'approved' || r.status === 'reset_link_sent' || r.status === 'completed'
    ).length;
  const rejectedCount =
    data?.summary?.rejected ?? requests.filter((r) => r.status === 'rejected').length;
  const totalCount = data?.summary?.total ?? requests.length;

  const invalidateRecoveryCaches = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.recovery.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.layout.pendingRecoveryCount() });
    queryClient.invalidateQueries({ queryKey: queryKeys.layout.pendingRecoveryRequests() });
  };

  const approveMutation = useMutation({
    mutationFn: async ({
      id,
      notes,
    }: {
      id: string;
      notes?: string;
      campusId: string;
      name?: string;
    }) => approveRecoveryRequest(id, notes),
    onSuccess: (res, variables) => {
      invalidateRecoveryCaches();

      if (res.resetLink) {
        setGeneratedResetLink({
          url: res.resetLink,
          campusId: variables.campusId,
          name: variables.name,
        });
      }

      toast.success(res.message || `Approved password recovery request for ${variables.campusId}.`);
      setSelectedRequestForApprove(null);
      setApprovalNotes('');
    },
    onError: (err: unknown) => {
      toast.error(extractApiErrorMessage(err, 'Failed to approve recovery request.'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) =>
      rejectRecoveryRequest(id, reason),
    onSuccess: (res) => {
      invalidateRecoveryCaches();
      toast.success(res.message || 'Recovery request rejected.');
      setSelectedRequestForReject(null);
      setRejectionReason('');
    },
    onError: (err: unknown) => {
      toast.error(extractApiErrorMessage(err, 'Failed to reject recovery request.'));
    },
  });

  const handleCopyLink = async () => {
    if (!generatedResetLink?.url) return;
    try {
      await navigator.clipboard.writeText(generatedResetLink.url);
      setCopiedLink(true);
      toast.success('Reset link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      toast.error('Unable to copy link');
    }
  };

  if (!isAuthorized) {
    return (
      <PageShell title="Password Reset Requests" icon={KeyRound}>
        <Card className="max-w-2xl mx-auto border-destructive/30 bg-destructive/5 text-center p-8">
          <ShieldAlert className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-bold text-destructive mb-2">Access Restricted</h2>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            You are not authorized to view or review password recovery requests. This portal is restricted to Department Heads, Management, and System Administrators.
          </p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Password Reset Requests"
      subtitle="Review, approve, or reject institutional password recovery requests according to organizational hierarchy."
      icon={KeyRound}
      actions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="gap-1.5"
        >
          <RefreshCw className={cn('w-4 h-4', isFetching && 'animate-spin')} />
          {isFetching ? 'Refreshing...' : 'Refresh'}
        </Button>
      }
      headerContent={
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card
            className={cn(
              'cursor-pointer transition-all hover:border-primary/50',
              filterStatus === 'pending_approval' &&
                'border-warning bg-warning/5 ring-1 ring-warning/20'
            )}
            onClick={() => {
              setFilterStatus('pending_approval');
              setCurrentPage(1);
            }}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Pending Review</p>
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                  {pendingCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-warning/15 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Clock className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            className={cn(
              'cursor-pointer transition-all hover:border-primary/50',
              filterStatus === 'approved' && 'border-success bg-success/5 ring-1 ring-success/20'
            )}
            onClick={() => {
              setFilterStatus('approved');
              setCurrentPage(1);
            }}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Approved</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {approvedCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-success/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            className={cn(
              'cursor-pointer transition-all hover:border-primary/50',
              filterStatus === 'rejected' &&
                'border-destructive bg-destructive/5 ring-1 ring-destructive/20'
            )}
            onClick={() => {
              setFilterStatus('rejected');
              setCurrentPage(1);
            }}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Rejected</p>
                <p className="text-2xl font-bold text-destructive mt-0.5 tabular-nums">
                  {rejectedCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-destructive/15 flex items-center justify-center text-destructive">
                <XCircle className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            className={cn(
              'cursor-pointer transition-all hover:border-primary/50',
              filterStatus === 'all' && 'border-primary bg-primary/5 ring-1 ring-primary/20'
            )}
            onClick={() => {
              setFilterStatus('all');
              setCurrentPage(1);
            }}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total Requests</p>
                <p className="text-2xl font-bold text-foreground mt-0.5 tabular-nums">
                  {totalCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <KeyRound className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      }
    >
      <div className="space-y-6">
        {generatedResetLink && (
          <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Single-Use Reset Link Generated (SMTP Not Configured)
                </h4>
                <p className="text-xs text-amber-700/90 dark:text-amber-400/90 leading-relaxed">
                  Outbound SMTP is not configured in this environment. You may securely copy this 15-minute link and provide it to{' '}
                  <span className="font-semibold">
                    {generatedResetLink.name || generatedResetLink.campusId}
                  </span>
                  :
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <Input
                    readOnly
                    value={generatedResetLink.url}
                    className="font-mono text-xs bg-background/80 h-8"
                  />
                  <Button
                    size="sm"
                    onClick={handleCopyLink}
                    className="h-8 shrink-0 gap-1.5 text-xs"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => setGeneratedResetLink(null)}
                aria-label="Dismiss reset link notice"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Tabs
            value={filterStatus}
            onValueChange={(val) => {
              setFilterStatus(val);
              setCurrentPage(1);
            }}
          >
            <TabsList className="overflow-x-auto">
              <TabsTrigger value="pending_approval" className="text-xs">
                Pending
              </TabsTrigger>
              <TabsTrigger value="approved" className="text-xs">
                Approved
              </TabsTrigger>
              <TabsTrigger value="rejected" className="text-xs">
                Rejected
              </TabsTrigger>
              <TabsTrigger value="all" className="text-xs">
                All Requests
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <SearchInput
            containerClassName="sm:w-72"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search name or COID..."
            className="h-9 text-xs"
          />
        </div>

        <Card className="border-2 border-border/60 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Spinner size="lg" />
              <p className="text-sm font-medium">Loading recovery requests...</p>
            </div>
          ) : isError ? (
            <ErrorState
              asCard={false}
              title="Failed to load recovery requests"
              message={extractApiErrorMessage(
                error,
                'An unexpected error occurred communicating with the server.'
              )}
              onRetry={() => refetch()}
            />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No Requests Found"
              description={
                debouncedSearch
                  ? `No requests matching "${debouncedSearch}".`
                  : filterStatus === 'pending_approval'
                    ? 'All pending password reset requests have been reviewed.'
                    : 'No password recovery records found for the selected status.'
              }
              action={
                debouncedSearch
                  ? { label: 'Clear Search', onClick: () => setSearchQuery('') }
                  : undefined
              }
            />
          ) : (
            <div>
              <div className="divide-y divide-border">
                <div className="hidden lg:grid grid-cols-12 px-6 py-3 bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <div className="col-span-3">Requester</div>
                  <div className="col-span-2">Department</div>
                  <div className="col-span-2">Masked Email</div>
                  <div className="col-span-2">Submitted Date</div>
                  <div className="col-span-1 text-center">Status</div>
                  <div className="col-span-2 text-right">Actions</div>
                </div>

                {paginatedRequests.map((reqItem) => {
                  const isPending = reqItem.status === 'pending_approval';
                  const isSelf = user?.id === reqItem.targetUserId;

                  return (
                    <div
                      key={reqItem.id}
                      className={cn(
                        'p-4 sm:p-6 transition-colors hover:bg-muted/30 flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-0 lg:items-center',
                        isPending && 'bg-warning/[0.03]'
                      )}
                    >
                      <div className="lg:col-span-3 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-foreground">
                            {reqItem.targetUser?.name || 'Unknown User'}
                          </span>
                          {isSelf && (
                            <StatusBadge status="pending" className="text-[10px]">
                              Your Request
                            </StatusBadge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                            {reqItem.targetUser?.campusId || reqItem.campusId}
                          </span>
                          <span className="text-[11px] capitalize px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                            {reqItem.targetUser?.role || 'User'}
                          </span>
                        </div>
                      </div>

                      <div className="lg:col-span-2 text-xs text-muted-foreground flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                        <span className="truncate">
                          {reqItem.department || reqItem.targetUser?.department || 'Institution-Wide'}
                        </span>
                      </div>

                      <div className="lg:col-span-2 text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{reqItem.maskedEmail || reqItem.targetUser?.maskedEmail || '******'}</span>
                      </div>

                      <div className="lg:col-span-2 text-xs text-muted-foreground space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                          <span>{safeFormatDate(reqItem.createdAt, 'MMM d, yyyy')}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground/70 pl-5">
                          {safeFormatDate(reqItem.createdAt, 'h:mm a')}
                        </div>
                      </div>

                      <div className="lg:col-span-1 flex lg:justify-center">
                        <StatusBadge status={reqItem.status} />
                      </div>

                      <div className="lg:col-span-2 flex items-center lg:justify-end gap-2 pt-2 lg:pt-0 border-t border-border/60 lg:border-t-0">
                        {isPending ? (
                          isSelf ? (
                            <span className="text-xs text-muted-foreground italic">
                              Self-approval prohibited
                            </span>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs border-success/40 text-emerald-700 dark:text-emerald-400 hover:bg-success/10 font-medium"
                                onClick={() => setSelectedRequestForApprove(reqItem)}
                              >
                                <Check className="w-3.5 h-3.5 mr-1" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs border-destructive/40 text-destructive hover:bg-destructive/10 font-medium"
                                onClick={() => setSelectedRequestForReject(reqItem)}
                              >
                                <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                              </Button>
                            </>
                          )
                        ) : (
                          <div className="text-right">
                            <p className="text-[11px] text-muted-foreground">
                              {reqItem.reviewedAt
                                ? `Reviewed ${safeFormatDate(reqItem.reviewedAt, 'MMM d, h:mm a')}`
                                : 'Reviewed'}
                            </p>
                            {reqItem.approverUser?.name && (
                              <p className="text-[10px] text-muted-foreground/70 font-mono">
                                by {reqItem.approverUser.name}
                              </p>
                            )}
                            {reqItem.reviewNotes && (
                              <p className="text-[10px] text-muted-foreground italic truncate max-w-[180px]">
                                &ldquo;{reqItem.reviewNotes}&rdquo;
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-6 pb-4">
                <DataPagination
                  page={currentPage}
                  pageSize={PAGE_SIZE}
                  totalItems={requests.length}
                  onPageChange={setCurrentPage}
                  itemLabel="requests"
                />
              </div>
            </div>
          )}
        </Card>

        <Dialog
          open={Boolean(selectedRequestForApprove)}
          onOpenChange={(open) => {
            if (!open && !approveMutation.isPending) {
              setSelectedRequestForApprove(null);
            }
          }}
        >
          <DialogContent className="max-w-md border border-border">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-success/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <DialogTitle className="font-display text-base">Confirm Approval</DialogTitle>
                  <DialogDescription className="text-xs">
                    Issue a single-use password reset token
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {selectedRequestForApprove && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted/40 p-3.5 border border-border/80 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Requester:</span>
                    <span className="font-semibold text-foreground">
                      {selectedRequestForApprove.targetUser?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Campus ID:</span>
                    <span className="font-mono font-semibold">
                      {selectedRequestForApprove.campusId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Department:</span>
                    <span>
                      {selectedRequestForApprove.department ||
                        selectedRequestForApprove.targetUser?.department ||
                        'Institution-Wide'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Registered Email:</span>
                    <span className="font-mono">
                      {selectedRequestForApprove.maskedEmail || selectedRequestForApprove.email}
                    </span>
                  </div>
                  {selectedRequestForApprove.reason && (
                    <div className="pt-1 border-t border-border/60">
                      <span className="text-muted-foreground block mb-0.5">Stated Reason:</span>
                      <span className="italic text-foreground">
                        &ldquo;{selectedRequestForApprove.reason}&rdquo;
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-xs text-muted-foreground space-y-1">
                  <p>
                    Approving this request generates a secure, single-use, 15-minute recovery token and dispatches the reset link directly to the requester&apos;s registered email address.
                  </p>
                  <p className="font-medium text-foreground">
                    The reset link is never sent to the approver.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="approveNotes" className="text-xs font-semibold">
                    Approval Notes (Optional)
                  </Label>
                  <Input
                    id="approveNotes"
                    value={approvalNotes}
                    onChange={(e) => setApprovalNotes(e.target.value)}
                    placeholder="e.g., Verified identity with department records"
                    className="text-xs h-9"
                  />
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedRequestForApprove(null)}
                    disabled={approveMutation.isPending}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      approveMutation.mutate({
                        id: selectedRequestForApprove.id,
                        notes: approvalNotes,
                        campusId: selectedRequestForApprove.campusId,
                        name: selectedRequestForApprove.targetUser?.name,
                      })
                    }
                    disabled={approveMutation.isPending}
                    className="text-xs font-semibold"
                  >
                    {approveMutation.isPending ? (
                      <>
                        <Spinner size="sm" className="text-current" />
                        Approving...
                      </>
                    ) : (
                      'Confirm & Send Reset Link'
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(selectedRequestForReject)}
          onOpenChange={(open) => {
            if (!open && !rejectMutation.isPending) {
              setSelectedRequestForReject(null);
            }
          }}
        >
          <DialogContent className="max-w-md border border-border">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
                <div>
                  <DialogTitle className="font-display text-base text-destructive">
                    Reject Recovery Request
                  </DialogTitle>
                  <DialogDescription className="text-xs">
                    Record rejection reason in institutional audit logs
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {selectedRequestForReject && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  You are about to reject the password recovery request for{' '}
                  <span className="font-semibold text-foreground">
                    {selectedRequestForReject.targetUser?.name} (
                    {selectedRequestForReject.campusId})
                  </span>
                  .
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="rejectReason" className="text-xs font-semibold">
                    Rejection Reason (Recorded in Audit Log)
                  </Label>
                  <Input
                    id="rejectReason"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g., Identity could not be verified by department head"
                    className="text-xs h-9"
                  />
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedRequestForReject(null)}
                    disabled={rejectMutation.isPending}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      rejectMutation.mutate({
                        id: selectedRequestForReject.id,
                        reason: rejectionReason,
                      })
                    }
                    disabled={rejectMutation.isPending}
                    className="text-xs font-semibold"
                  >
                    {rejectMutation.isPending ? (
                      <>
                        <Spinner size="sm" className="text-current" />
                        Rejecting...
                      </>
                    ) : (
                      'Confirm Rejection'
                    )}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </PageShell>
  );
}
