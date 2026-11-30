import React from 'react';
import { toast } from 'sonner';
import {
  DollarSign,
  CreditCard,
  CheckCircle,
  AlertCircle,
  Download,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useStudentFees,
  useSubmitStudentFeePayment,
  useStudentProfile,
} from '@/features/student/hooks';
import {
  cn,
  extractApiErrorMessage,
  formatCurrency,
  safeFormatDate,
} from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import type { FeeTransaction } from '@/api/apiInterface';

export default function StudentFees() {
  const { data: profile } = useStudentProfile();
  const { data: fees, isLoading, isError, refetch } = useStudentFees();
  const submitPayment = useSubmitStudentFeePayment();

  const isPaid = fees?.status === 'paid';
  const isPartial = fees?.status === 'partial';
  const paidPercentage = fees?.totalAnnualFee
    ? Math.round((fees.totalPaid / fees.totalAnnualFee) * 100)
    : 0;

  const handlePayNow = async () => {
    if (!fees?.studentId || !fees.dueBalance) return;
    try {
      await submitPayment.mutateAsync({
        studentId: fees.studentId,
        amount: fees.dueBalance,
        paymentMethod: 'UPI',
      });
      toast.success('Payment request submitted. The Finance Office will reconcile it shortly.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to submit payment request.'));
    }
  };

  const handleDownloadReceipt = (transaction: FeeTransaction) => {
    const content = [
      'CAMPUSONE ERP — OFFICIAL FEE PAYMENT RECEIPT',
      '='.repeat(54),
      `Receipt Number : ${transaction.receiptNumber}`,
      `Student Name   : ${profile?.name || 'Student'}`,
      `Roll Number    : ${profile?.rollNumber || 'N/A'}`,
      `Amount Paid    : ${formatCurrency(transaction.amount)}`,
      `Payment Method : ${transaction.paymentMethod || 'Online'}`,
      `Status         : ${transaction.status.toUpperCase()}`,
      `Transaction At : ${transaction.paidAt ? safeFormatDate(transaction.paidAt, 'MMM d, yyyy h:mm a') : 'Awaiting reconciliation'}`,
      '='.repeat(54),
    ].join('\n');

    triggerTextDownload(
      `fee_receipt_${transaction.receiptNumber || transaction.id}.txt`,
      content,
      'text/plain;charset=utf-8'
    );
    toast.success(`Downloaded receipt ${transaction.receiptNumber}.`);
  };

  return (
    <PageShell
      title="Fees & Payments"
      subtitle="View your annual fee ledger, outstanding dues, and payment receipts"
      icon={DollarSign}
      actions={
        !isPaid ? (
          <Button
            className="gap-2"
            onClick={handlePayNow}
            disabled={submitPayment.isPending || !fees?.dueBalance}
          >
            <CreditCard className="w-4 h-4" />
            {submitPayment.isPending ? 'Submitting…' : 'Pay Now'}
          </Button>
        ) : undefined
      }
      headerContent={
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard
              label="Account Status"
              value={isLoading ? '—' : isPaid ? 'Paid' : isPartial ? 'Partial' : 'Due'}
              subtext="Current academic fee standing"
              icon={isPaid ? CheckCircle : AlertCircle}
              iconBgClassName={
                isPaid
                  ? 'bg-success text-white'
                  : isPartial
                    ? 'bg-warning text-white'
                    : 'bg-destructive text-destructive-foreground'
              }
            />
            <StatCard
              label="Total Annual Fee"
              value={isLoading ? '—' : formatCurrency(fees?.totalAnnualFee)}
              subtext="Prescribed tuition & campus fee"
              icon={TrendingUp}
              iconBgClassName="bg-info text-white"
            />
            <StatCard
              label="Amount Paid"
              value={isLoading ? '—' : formatCurrency(fees?.totalPaid)}
              subtext={`${paidPercentage}% settled`}
              icon={DollarSign}
              iconBgClassName="bg-success text-white"
            />
          </div>

          {!isLoading && !isPaid && (
            <Card className="border-2 border-warning/60 bg-warning/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-display flex items-center gap-2 text-warning">
                  <AlertCircle className="w-5 h-5" />
                  Payment Due
                </CardTitle>
                <CardDescription>
                  Outstanding fee balance eligible for instant digital settlement
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Balance Due</span>
                  <span className="font-display text-xl font-bold text-warning tabular-nums">
                    {formatCurrency(fees?.dueBalance)}
                  </span>
                </div>
                <Progress value={paidPercentage} variant="warning" size="lg" />
                <p className="text-xs text-muted-foreground">{paidPercentage}% of total fee paid</p>
              </CardContent>
            </Card>
          )}
        </div>
      }
    >
      <Card className="border-2 border-border/60">
        <CardHeader>
          <CardTitle className="text-lg font-display">Payment History</CardTitle>
          <CardDescription>Your previous fee transactions and downloadable receipts</CardDescription>
        </CardHeader>
        <CardContent>
          {isError ? (
            <ErrorState
              asCard={false}
              title="Failed to load fee history"
              onRetry={() => refetch()}
            />
          ) : isLoading ? (
            <CardListSkeleton count={3} />
          ) : !fees?.transactions?.length ? (
            <EmptyState
              icon={DollarSign}
              title="No Transactions"
              description="You have not recorded any fee payments yet."
            />
          ) : (
            <div className="space-y-3">
              {fees.transactions.map((transaction: FeeTransaction) => {
                const isSuccess = transaction.status === 'success';
                return (
                  <div
                    key={transaction.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border-2 border-border/60 bg-card hover:border-primary/25 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={cn(
                          'p-3 rounded-xl shrink-0',
                          isSuccess ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {isSuccess ? (
                          <CheckCircle className="w-5 h-5" />
                        ) : (
                          <AlertCircle className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground font-mono text-sm">
                          {transaction.receiptNumber}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {transaction.paidAt
                            ? safeFormatDate(transaction.paidAt, 'MMM d, yyyy • h:mm a')
                            : 'Awaiting reconciliation'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {transaction.paymentMethod || 'Online Payment'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-left sm:text-right">
                        <p className="font-display text-lg font-bold tracking-tight tabular-nums">
                          {formatCurrency(transaction.amount)}
                        </p>
                        <StatusBadge status={transaction.status} />
                      </div>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleDownloadReceipt(transaction)}
                        title="Download payment receipt"
                        aria-label={`Download receipt ${transaction.receiptNumber}`}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </PageShell>
  );
}
