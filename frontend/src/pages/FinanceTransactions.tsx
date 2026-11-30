import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  FileText,
  Landmark,
  Printer,
  Smartphone,
  TrendingUp,
  Wallet,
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
import { SearchInput } from '@/components/ui/search-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useFeeTransactions, useUpdateFeeTransactionStatus } from '@/features/finance/hooks';
import { extractApiErrorMessage, formatCurrency, safeFormatDate } from '@/lib/utils';
import { triggerTextDownload } from '@/lib/timetableUtils';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { DataPagination } from '@/components/shared/DataPagination';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { FeeTransaction } from '@/api/apiInterface';

const PAGE_SIZE = 10;

function PaymentMethodIcon({ method }: { method?: string }) {
  switch (method) {
    case 'UPI':
      return <Smartphone className="w-5 h-5" />;
    case 'NetBanking':
      return <Landmark className="w-5 h-5" />;
    case 'CreditCard':
    case 'DebitCard':
      return <CreditCard className="w-5 h-5" />;
    case 'Challan':
      return <FileText className="w-5 h-5" />;
    default:
      return <Wallet className="w-5 h-5" />;
  }
}

export default function FinanceTransactions() {
  const { data: transactions, isLoading, isError, refetch } = useFeeTransactions();
  const updateStatus = useUpdateFeeTransactionStatus();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [receiptTxn, setReceiptTxn] = useState<FeeTransaction | null>(null);
  const [rejectTarget, setRejectTarget] = useState<FeeTransaction | null>(null);

  const filteredTransactions =
    transactions?.filter((t) => {
      const matchesSearch =
        (t.studentName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.receiptNumber.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchesMethod = methodFilter === 'all' || t.paymentMethod === methodFilter;
      return matchesSearch && matchesStatus && matchesMethod;
    }) || [];

  const totalAmount = filteredTransactions.reduce((sum, t) => sum + t.amount, 0);
  const successCount = filteredTransactions.filter((t) => t.status === 'success').length;
  const successRate =
    filteredTransactions.length > 0
      ? Math.round((successCount / filteredTransactions.length) * 100)
      : 0;

  const methods = [
    ...new Set(transactions?.map((t) => t.paymentMethod).filter(Boolean) as string[]),
  ];
  const statuses = ['success', 'pending', 'failed'];

  const paginated = filteredTransactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const settleTransaction = async (id: string, status: 'success' | 'failed') => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(
        status === 'success' ? 'Payment approved and settled' : 'Payment marked as failed'
      );
      setRejectTarget(null);
    } catch (error: unknown) {
      toast.error(extractApiErrorMessage(error, 'Unable to reconcile payment.'));
    }
  };

  const handleDownloadReceipt = (txn: FeeTransaction) => {
    const receiptText = [
      'CAMPUSONE ERP — OFFICIAL FEE RECEIPT',
      '======================================',
      `Receipt No : ${txn.receiptNumber}`,
      `Student    : ${txn.studentName || 'N/A'}`,
      `Program    : ${txn.program || 'N/A'} (${txn.quota || 'general'})`,
      `Amount     : ${formatCurrency(txn.amount)}`,
      `Method     : ${txn.paymentMethod || 'N/A'}`,
      `Status     : ${txn.status.toUpperCase()}`,
      `Date       : ${safeFormatDate(txn.paidAt || txn.createdAt, 'dd MMM yyyy, hh:mm a', 'Awaiting reconciliation')}`,
    ].join('\n');
    triggerTextDownload(`receipt_${txn.receiptNumber}.txt`, receiptText, 'text/plain;charset=utf-8');
    toast.success(`Downloaded receipt ${txn.receiptNumber}`);
  };

  return (
    <PageShell
      title="Payment Ledger"
      subtitle="View, reconcile, and issue receipts for fee transactions"
      icon={CreditCard}
      headerContent={
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Transactions"
              value={filteredTransactions.length}
              icon={FileText}
              iconBgClassName="bg-primary text-primary-foreground"
            />
            <StatCard
              label="Total Amount"
              value={formatCurrency(totalAmount)}
              icon={DollarSign}
              iconBgClassName="bg-info text-white"
            />
            <StatCard
              label="Successful"
              value={successCount}
              icon={CheckCircle2}
              iconBgClassName="bg-success text-white"
            />
            <StatCard
              label="Success Rate"
              value={`${successRate}%`}
              icon={TrendingUp}
              iconBgClassName="bg-warning text-white"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              containerClassName="flex-1"
              placeholder="Search by student name or receipt number..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              onClear={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
            />
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-44 bg-background">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {statuses.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={methodFilter}
              onValueChange={(val) => {
                setMethodFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-44 bg-background">
                <SelectValue placeholder="All Methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                {methods.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Spinner size="lg" />
          <span className="text-sm">Loading transactions...</span>
        </div>
      ) : isError ? (
        <ErrorState title="Failed to load transactions" onRetry={() => refetch()} />
      ) : filteredTransactions.length === 0 ? (
        <EmptyState
          asCard
          icon={CreditCard}
          title="No transactions found"
          description="No payment records matched your search and status filters."
        />
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {paginated.map((transaction) => (
              <Card
                key={transaction.id}
                className="border-2 border-border/60 hover:shadow-md transition-shadow"
              >
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <PaymentMethodIcon method={transaction.paymentMethod} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {transaction.studentName || 'Unknown'}
                        </p>
                        <p className="text-sm text-muted-foreground font-mono truncate">
                          {transaction.receiptNumber}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4 flex-wrap">
                      <div className="text-left sm:text-right">
                        <p className="text-xs text-muted-foreground">
                          {safeFormatDate(
                            transaction.paidAt,
                            'dd MMM yyyy, hh:mm a',
                            'Awaiting reconciliation'
                          )}
                        </p>
                        <p className="text-sm font-medium">{transaction.paymentMethod || 'N/A'}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="text-lg font-bold font-display tabular-nums">
                          {formatCurrency(transaction.amount)}
                        </p>
                        <StatusBadge status={transaction.status} />
                      </div>
                      <div className="flex gap-2">
                        {transaction.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              disabled={updateStatus.isPending}
                              onClick={() => settleTransaction(transaction.id, 'success')}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updateStatus.isPending}
                              onClick={() => setRejectTarget(transaction)}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReceiptTxn(transaction)}
                        >
                          Receipt
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <DataPagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={filteredTransactions.length}
            onPageChange={setCurrentPage}
            itemLabel="transactions"
          />
        </div>
      )}

      <Dialog open={Boolean(receiptTxn)} onOpenChange={(open) => !open && setReceiptTxn(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Payment Receipt</DialogTitle>
            <DialogDescription>Official fee transaction breakdown</DialogDescription>
          </DialogHeader>
          {receiptTxn && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Receipt Number</span>
                <span className="font-mono font-semibold">{receiptTxn.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Student</span>
                <span className="font-semibold">{receiptTxn.studentName || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-bold text-primary tabular-nums">
                  {formatCurrency(receiptTxn.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method</span>
                <span>{receiptTxn.paymentMethod || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <StatusBadge status={receiptTxn.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Timestamp</span>
                <span>
                  {safeFormatDate(
                    receiptTxn.paidAt || receiptTxn.createdAt,
                    'dd MMM yyyy, hh:mm a',
                    'Awaiting reconciliation'
                  )}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiptTxn(null)}>
              Close
            </Button>
            {receiptTxn && (
              <Button onClick={() => handleDownloadReceipt(receiptTxn)} className="gap-1.5">
                <Printer className="w-4 h-4" />
                Download Receipt
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Reject Pending Payment"
        description={
          rejectTarget
            ? `Mark receipt ${rejectTarget.receiptNumber} (${formatCurrency(rejectTarget.amount)} by ${rejectTarget.studentName || 'Student'}) as failed?`
            : ''
        }
        confirmLabel="Mark as Failed"
        isLoading={updateStatus.isPending}
        onConfirm={async () => {
          if (rejectTarget) {
            await settleTransaction(rejectTarget.id, 'failed');
          }
        }}
      />
    </PageShell>
  );
}
