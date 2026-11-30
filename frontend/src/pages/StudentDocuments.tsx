import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  FileText,
  Download,
  Clock,
  CheckCircle,
  AlertCircle,
  Printer,
  FileCheck,
  GraduationCap,
  Award,
  FileSignature,
  Eye,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useStudentDocuments,
  useRequestDocument,
  useStudentProfile,
} from '@/features/student/hooks';
import { cn, extractApiErrorMessage, safeFormatDate } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import type { DocumentRequestResponse } from '@/api/apiInterface';

interface DocumentCatalogItem {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  iconBgClassName: string;
  processingTime: string;
  required: boolean;
  price?: string;
  available: boolean;
}

const DOCUMENTS: DocumentCatalogItem[] = [
  {
    id: 'bonafide',
    name: 'Bonafide Certificate',
    description: 'Official certificate confirming student enrollment and good standing',
    icon: FileCheck,
    iconBgClassName: 'bg-info text-white',
    processingTime: '2-3 working days',
    required: true,
    price: '₹50',
    available: true,
  },
  {
    id: 'id-card',
    name: 'ID Card Re-issue',
    description: 'Replacement for lost or damaged student ID card',
    icon: FileSignature,
    iconBgClassName: 'bg-primary text-primary-foreground',
    processingTime: '5-7 working days',
    required: false,
    price: '₹100',
    available: true,
  },
  {
    id: 'transcript',
    name: 'Official Transcript',
    description: 'Complete academic record with grades and credits',
    icon: FileText,
    iconBgClassName: 'bg-warning text-white',
    processingTime: '7-10 working days',
    required: false,
    price: '₹200 per copy',
    available: true,
  },
  {
    id: 'degree',
    name: 'Degree Certificate',
    description: 'Degree completion certificate for graduation',
    icon: GraduationCap,
    iconBgClassName: 'bg-success text-white',
    processingTime: '15-20 working days',
    required: false,
    price: '₹500',
    available: true,
  },
  {
    id: 'character',
    name: 'Character Certificate',
    description: 'Certificate verifying conduct and behavior during tenure',
    icon: Award,
    iconBgClassName: 'bg-info text-white',
    processingTime: '3-5 working days',
    required: false,
    price: '₹50',
    available: true,
  },
  {
    id: 'course-completion',
    name: 'Course Completion Certificate',
    description: 'Certificate for completed courses with grades',
    icon: FileCheck,
    iconBgClassName: 'bg-primary text-primary-foreground',
    processingTime: '5-7 working days',
    required: false,
    price: '₹100',
    available: true,
  },
];

export default function StudentDocuments() {
  const { data: profile } = useStudentProfile();
  const { data: documents = [], isError, refetch } = useStudentDocuments();
  const requestMutation = useRequestDocument();

  const [sampleDoc, setSampleDoc] = useState<DocumentCatalogItem | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const requestsList = (documents as DocumentRequestResponse[]).map((doc) => ({
    id: doc.id,
    documentName: doc.documentName,
    status: doc.status,
    requestedAt: doc.requestedAt,
    documentUrl: doc.documentUrl,
    reviewerName: doc.reviewer?.name,
  }));

  const handleRequestDocument = async (doc: DocumentCatalogItem) => {
    setSubmittingId(doc.id);
    try {
      await requestMutation.mutateAsync({
        documentName: doc.name,
        purpose: doc.description,
      });
      toast.success(`Requested "${doc.name}". You will be notified upon approval.`);
      if (sampleDoc?.id === doc.id) setSampleDoc(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, `Failed to request ${doc.name}.`));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDownloadApproved = (request: {
    documentName: string;
    requestedAt: string;
    documentUrl?: string;
    reviewerName?: string;
  }) => {
    if (request.documentUrl) {
      window.open(request.documentUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const certificateText = [
      `CAMPUSONE UNIVERSITY — OFFICIAL DOCUMENT`,
      '='.repeat(54),
      `Document    : ${request.documentName}`,
      `Issued To   : ${profile?.name || 'Registered Student'} (${profile?.rollNumber || 'N/A'})`,
      `Department  : ${profile?.department || 'N/A'}`,
      `Approved By : ${request.reviewerName || 'Head of Department'}`,
      `Issued Date : ${safeFormatDate(request.requestedAt, 'MMMM d, yyyy')}`,
      `Status      : APPROVED & VERIFIED`,
      '='.repeat(54),
    ].join('\n');

    triggerTextDownload(
      `${request.documentName.toLowerCase().replace(/\s+/g, '_')}.txt`,
      certificateText,
      'text/plain;charset=utf-8'
    );
    toast.success(`Downloaded "${request.documentName}".`);
  };

  return (
    <PageShell
      title="Documents"
      subtitle="Request official academic certificates and download approved records"
      icon={FileText}
      headerContent={
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Available Templates"
            value={DOCUMENTS.filter((d) => d.available).length}
            subtext="Official institutional certificates"
            icon={FileText}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="In Progress"
            value={requestsList.filter((r) => r.status === 'processing' || r.status === 'pending').length}
            subtext="Awaiting HOD or Registrar review"
            icon={Clock}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Total Requests"
            value={requestsList.length}
            subtext={`${requestsList.filter((r) => r.status === 'completed' || r.status === 'approved').length} ready to download`}
            icon={CheckCircle}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      <div className="space-y-8">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight mb-4">
            Request Documents
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {DOCUMENTS.map((doc) => {
              const Icon = doc.icon;
              const isSubmittingThis = requestMutation.isPending && submittingId === doc.id;
              return (
                <Card
                  key={doc.id}
                  className="border-2 border-border/60 hover:border-primary/30 transition-colors"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                    <div className="flex items-start gap-4">
                      <div className={cn('p-3 rounded-xl shrink-0', doc.iconBgClassName)}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-foreground">{doc.name}</h3>
                          {doc.required && <StatusBadge variant="destructive" label="Required" />}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{doc.description}</p>
                        <div className="flex items-center gap-3 mt-2.5 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {doc.processingTime}
                          </span>
                          {doc.price && (
                            <span className="font-medium text-primary">{doc.price}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setSampleDoc(doc)}
                      >
                        <Eye className="w-4 h-4" /> Sample Format
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => handleRequestDocument(doc)}
                        disabled={requestMutation.isPending}
                      >
                        <Printer className="w-4 h-4" />
                        {isSubmittingThis ? 'Requesting…' : 'Request'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight mb-4">
            Request History
          </h2>
          {isError ? (
            <ErrorState
              title="Failed to load document request history"
              onRetry={() => refetch()}
            />
          ) : requestsList.length === 0 ? (
            <EmptyState
              asCard
              icon={FileText}
              title="No Document Requests Yet"
              description="Submitted document applications and downloadable approvals will appear here."
            />
          ) : (
            <div className="space-y-3">
              {requestsList.map((request) => {
                const isCompleted =
                  request.status === 'completed' || request.status === 'approved';
                const isProcessing = request.status === 'processing';
                return (
                  <Card key={request.id} className="border-2 border-border/60">
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div
                          className={cn(
                            'p-2.5 rounded-xl shrink-0',
                            isCompleted
                              ? 'bg-success/10 text-success'
                              : isProcessing
                                ? 'bg-warning/10 text-warning'
                                : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {isCompleted ? (
                            <CheckCircle className="w-5 h-5" />
                          ) : isProcessing ? (
                            <Clock className="w-5 h-5" />
                          ) : (
                            <AlertCircle className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {request.documentName}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Requested on {safeFormatDate(request.requestedAt, 'MMM d, yyyy')}
                            {request.reviewerName && ` • Approved by ${request.reviewerName}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusBadge status={request.status} />
                        {isCompleted && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleDownloadApproved(request)}
                          >
                            <Download className="w-4 h-4" />
                            Download
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={Boolean(sampleDoc)}
        onOpenChange={(open) => {
          if (!open) setSampleDoc(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              Sample Format: {sampleDoc?.name}
            </DialogTitle>
            <DialogDescription>
              Preview of verified institutional template details included upon approval.
            </DialogDescription>
          </DialogHeader>

          {sampleDoc && (
            <div className="space-y-4">
              <div className="rounded-xl border-2 border-dashed border-border bg-muted/30 p-5 space-y-2 text-sm">
                <p className="font-display font-bold text-center tracking-wide uppercase text-primary">
                  CampusOne University — Office of the Registrar
                </p>
                <p className="text-center font-semibold text-foreground border-b border-border pb-2">
                  {sampleDoc.name.toUpperCase()}
                </p>
                <div className="space-y-1.5 text-muted-foreground pt-1">
                  <p>
                    <strong className="text-foreground">Student Name:</strong>{' '}
                    {profile?.name || '[Full Legal Name]'}
                  </p>
                  <p>
                    <strong className="text-foreground">Roll Number / ID:</strong>{' '}
                    {profile?.rollNumber || '[Roll No]'} ({profile?.campusId || '[Campus ID]'})
                  </p>
                  <p>
                    <strong className="text-foreground">Program & Department:</strong>{' '}
                    {profile?.department || '[Department]'} · Semester {profile?.semester ?? '—'}
                  </p>
                  <p>
                    <strong className="text-foreground">Processing Window:</strong>{' '}
                    {sampleDoc.processingTime}
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSampleDoc(null)}>
                  Close
                </Button>
                <Button
                  onClick={() => handleRequestDocument(sampleDoc)}
                  disabled={requestMutation.isPending}
                >
                  Request This Document
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
