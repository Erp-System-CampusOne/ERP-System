import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Receipt, CheckCircle2, AlertTriangle, DollarSign } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataPagination } from '@/components/shared/DataPagination';
import { useAuth } from '@/contexts/AuthContext';
import { hasAnyRole } from '@/lib/rbac';
import { extractApiErrorMessage, formatCurrency, safeFormatDate } from '@/lib/utils';
import { useLibraryFines, usePayLibraryFine } from '@/features/library/hooks';

const PAGE_SIZE = 10;

export default function LibraryFines() {
  const { user, role: activeRole } = useAuth();
  const canCollect = hasAnyRole(user, ['librarian', 'admin'], activeRole);

  const { data: fines = [], isLoading, isError, refetch } = useLibraryFines();
  type LibraryFineItem = (typeof fines)[number];
  const payFine = usePayLibraryFine();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [page, setPage] = useState(1);
  const [settlingFine, setSettlingFine] = useState<LibraryFineItem | null>(null);

  const summary = useMemo(() => {
    const unpaid = fines.filter((f) => f.status === 'unpaid');
    const paid = fines.filter((f) => f.status === 'paid');
    return {
      unpaidAmount: unpaid.reduce((acc, f) => acc + f.amount, 0),
      unpaidCount: unpaid.length,
      collectedAmount: paid.reduce((acc, f) => acc + f.amount, 0),
      collectedCount: paid.length,
    };
  }, [fines]);

  const filteredFines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fines.filter((fine) => {
      const matchesStatus = statusFilter === 'all' || fine.status === statusFilter;
      const matchesSearch =
        !q ||
        (fine.userName ?? '').toLowerCase().includes(q) ||
        (fine.reason ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [fines, statusFilter, searchQuery]);

  const paginatedFines = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredFines.slice(start, start + PAGE_SIZE);
  }, [filteredFines, page]);

  const handleSettleFine = async () => {
    if (!settlingFine) return;
    try {
      await payFine.mutateAsync(settlingFine.id);
      toast.success(`Fine of ${formatCurrency(settlingFine.amount)} marked as paid.`);
      setSettlingFine(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to process fine settlement.'));
    }
  };

  return (
    <PageShell
      title="Library Fines"
      subtitle="Review overdue penalties and collect settlements"
      icon={Receipt}
      headerContent={
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Outstanding Fines"
            value={isLoading ? '—' : formatCurrency(summary.unpaidAmount)}
            subtext={`${summary.unpaidCount} unpaid records`}
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Collected Fines"
            value={isLoading ? '—' : formatCurrency(summary.collectedAmount)}
            subtext={`${summary.collectedCount} settled records`}
            icon={DollarSign}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Total Records"
            value={isLoading ? '—' : fines.length}
            subtext="All fine entries"
            icon={Receipt}
            iconBgClassName="bg-primary text-primary-foreground"
          />
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            containerClassName="flex-1"
            placeholder="Search by borrower name or reason..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearchQuery('');
              setPage(1);
            }}
          />
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as 'all' | 'unpaid' | 'paid');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <Card className="border-2 border-border/60">
            <CardContent className="p-4">
              <TableSkeleton rows={5} columns={5} />
            </CardContent>
          </Card>
        ) : isError ? (
          <ErrorState title="Failed to load library fines" onRetry={() => refetch()} />
        ) : filteredFines.length === 0 ? (
          <EmptyState
            asCard
            icon={CheckCircle2}
            title="No library fines found"
            description="No fine records match your current filter selection."
          />
        ) : (
          <Card className="border-2 border-border/60">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Issued</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedFines.map((fine) => (
                    <TableRow key={fine.id}>
                      <TableCell className="font-medium">{fine.userName}</TableCell>
                      <TableCell className="text-muted-foreground">{fine.reason}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {safeFormatDate(fine.issuedAt, 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatCurrency(fine.amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={fine.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {fine.status === 'unpaid' && (canCollect || fine.userId === user?.id) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSettlingFine(fine)}
                          >
                            Mark Paid
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="px-4 pb-4">
                <DataPagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  totalItems={filteredFines.length}
                  onPageChange={setPage}
                  itemLabel="fines"
                />
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(settlingFine)}
        onOpenChange={(open) => {
          if (!open) setSettlingFine(null);
        }}
        variant="default"
        title="Confirm Fine Settlement"
        description={
          <>
            Record payment of{' '}
            <strong>{formatCurrency(settlingFine?.amount)}</strong> for{' '}
            <strong>{settlingFine?.userName}</strong>?
          </>
        }
        confirmLabel="Mark as Paid"
        isLoading={payFine.isPending}
        onConfirm={handleSettleFine}
      />
    </PageShell>
  );
}
