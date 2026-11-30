import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { FileCheck, Download, UploadCloud, XCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { useDocumentMutations } from '@/features/admin/hooks';
import { extractApiErrorMessage, safeFormatDate } from '@/lib/utils';
import type { DocumentQueueItem } from '@/api/apiInterface';

export interface DocumentClearancePanelProps {
  documents: DocumentQueueItem[];
  isLoading: boolean;
  initialApprovingDoc?: DocumentQueueItem | null;
  onClearInitialApprovingDoc?: () => void;
}

export function DocumentClearancePanel({
  documents,
  isLoading,
  initialApprovingDoc = null,
  onClearInitialApprovingDoc,
}: DocumentClearancePanelProps) {
  const documentMutations = useDocumentMutations();

  const [docFilter, setDocFilter] = useState<'all' | 'pending' | 'completed' | 'rejected'>('all');
  const [approvingDoc, setApprovingDoc] = useState<DocumentQueueItem | null>(null);
  const [approvalDocUrl, setApprovalDocUrl] = useState('');
  const [rejectingDoc, setRejectingDoc] = useState<DocumentQueueItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const activeApproveDoc = approvingDoc ?? initialApprovingDoc;
  const closeApproveDialog = () => {
    setApprovingDoc(null);
    onClearInitialApprovingDoc?.();
  };

  const filteredDocs = useMemo(
    () => documents.filter((d) => docFilter === 'all' || d.status === docFilter),
    [documents, docFilter]
  );

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApproveDoc) return;
    try {
      await documentMutations.approve.mutateAsync({
        id: activeApproveDoc.id,
        documentUrl: approvalDocUrl.trim() || undefined,
      });
      toast.success(`Approved and issued "${activeApproveDoc.documentName}".`);
      closeApproveDialog();
      setApprovalDocUrl('');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to approve document request.'));
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingDoc) return;
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason.');
      return;
    }
    try {
      await documentMutations.reject.mutateAsync({
        id: rejectingDoc.id,
        rejectionReason: rejectionReason.trim(),
      });
      toast.success(`Rejected "${rejectingDoc.documentName}".`);
      setRejectingDoc(null);
      setRejectionReason('');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to reject document request.'));
    }
  };

  return (
    <>
      <Card className="border-2 border-border/60 bg-card shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-display">Student Document Clearances</CardTitle>
              <CardDescription>
                Review certificate applications, attach signed document links, or return with
                feedback
              </CardDescription>
            </div>
            <Tabs
              value={docFilter}
              onValueChange={(v) => setDocFilter(v as typeof docFilter)}
            >
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="completed">Completed</TabsTrigger>
                <TabsTrigger value="rejected">Rejected</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={4} columns={6} />
            </div>
          ) : filteredDocs.length === 0 ? (
            <EmptyState
              icon={FileCheck}
              title="No document requests found"
              description="No matching certificate requests in this queue."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocs.map((doc) => {
                  const isPending = doc.status === 'pending';
                  const isCompleted = doc.status === 'completed' || doc.status === 'approved';
                  return (
                    <TableRow key={doc.id}>
                      <TableCell className="font-semibold">{doc.documentName}</TableCell>
                      <TableCell>{doc.student?.user?.name || 'Student'}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {doc.student?.rollNumber || 'N/A'}
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {doc.purpose || 'Official purpose'}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {safeFormatDate(doc.requestedAt, 'MMM d, yyyy')}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={doc.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {isPending ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => {
                                setApprovingDoc(doc);
                                setApprovalDocUrl('');
                              }}
                            >
                              Upload &amp; Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-destructive/40 text-destructive hover:bg-destructive/10"
                              onClick={() => {
                                setRejectingDoc(doc);
                                setRejectionReason('');
                              }}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : isCompleted && doc.documentUrl ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() =>
                              window.open(doc.documentUrl!, '_blank', 'noopener,noreferrer')
                            }
                          >
                            <Download className="w-3.5 h-3.5" /> View Doc
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Processed</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(activeApproveDoc)}
        onOpenChange={(open) => {
          if (!open) closeApproveDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-success" /> Approve Certificate
            </DialogTitle>
            <DialogDescription>
              Provide a signed document URL for {activeApproveDoc?.documentName}, or leave blank for
              auto-generated verification.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleApproveSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-xs space-y-1">
              <p>
                <strong>Student:</strong> {activeApproveDoc?.student?.user?.name} (
                {activeApproveDoc?.student?.rollNumber})
              </p>
              <p>
                <strong>Purpose:</strong> {activeApproveDoc?.purpose || 'Official Document'}
              </p>
              <p>
                <strong>Requested:</strong>{' '}
                {safeFormatDate(activeApproveDoc?.requestedAt, 'MMM d, yyyy')}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="docUrlInput">Signed File URL (Optional)</Label>
              <Input
                id="docUrlInput"
                placeholder="https://storage.campus.edu/certificates/doc.pdf"
                value={approvalDocUrl}
                onChange={(e) => setApprovalDocUrl(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeApproveDialog}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={documentMutations.approve.isPending}>
                {documentMutations.approve.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Approve & Issue'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectingDoc)}
        onOpenChange={(open) => {
          if (!open) setRejectingDoc(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2 text-destructive">
              <XCircle className="w-5 h-5" /> Reject Document Request
            </DialogTitle>
            <DialogDescription>
              Provide clear feedback explaining why {rejectingDoc?.documentName} is rejected.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rejectionReason">Rejection Feedback *</Label>
              <textarea
                id="rejectionReason"
                required
                rows={3}
                className="w-full rounded-lg border-2 border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="e.g. Pending library dues or missing prerequisite signature"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectingDoc(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={documentMutations.reject.isPending}
              >
                {documentMutations.reject.isPending ? (
                  <Spinner size="sm" className="text-current" />
                ) : (
                  'Confirm Rejection'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
