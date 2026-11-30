import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeftRight, Plus, RotateCcw, BookOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { DataPagination } from '@/components/shared/DataPagination';
import { useAuth } from '@/contexts/AuthContext';
import { hasAnyRole } from '@/lib/rbac';
import { extractApiErrorMessage, formatCurrency, safeFormatDate } from '@/lib/utils';
import {
  useCirculationRecords,
  useLibraryBooks,
  useIssueLibraryBook,
  useReturnLibraryBook,
} from '@/features/library/hooks';
import type { CirculationRecord } from '@/api/apiInterface';

const PAGE_SIZE = 10;

export default function LibraryCirculation() {
  const { user, role: activeRole } = useAuth();
  const canManage = hasAnyRole(user, ['librarian', 'admin'], activeRole);

  const { data: records = [], isLoading, isError, refetch } = useCirculationRecords();
  const { data: books = [] } = useLibraryBooks();
  const issueBook = useIssueLibraryBook();
  const returnBook = useReturnLibraryBook();

  const [tab, setTab] = useState<'active' | 'overdue' | 'returned'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [borrowerId, setBorrowerId] = useState('');
  const [durationDays, setDurationDays] = useState('14');

  const [returningRecord, setReturningRecord] = useState<CirculationRecord | null>(null);
  const [waiveFine, setWaiveFine] = useState(false);

  const availableBooks = useMemo(
    () => books.filter((b) => b.availableCopies > 0),
    [books]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((record) => {
      const matchesTab =
        tab === 'active'
          ? record.status === 'issued' || record.status === 'overdue'
          : record.status === tab;
      const matchesSearch =
        !q ||
        (record.bookTitle ?? '').toLowerCase().includes(q) ||
        (record.borrowerName ?? '').toLowerCase().includes(q) ||
        record.borrowerId.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [records, tab, searchQuery]);

  const paginatedRecords = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, page]);

  const counts = useMemo(
    () => ({
      active: records.filter((r) => r.status === 'issued' || r.status === 'overdue').length,
      overdue: records.filter((r) => r.status === 'overdue').length,
      returned: records.filter((r) => r.status === 'returned').length,
    }),
    [records]
  );

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookId || !borrowerId.trim()) {
      toast.error('Please choose an available book and enter a borrower user ID.');
      return;
    }

    const days = Number.parseInt(durationDays, 10);
    if (!Number.isInteger(days) || days < 1) {
      toast.error('Loan duration must be at least 1 day.');
      return;
    }

    try {
      await issueBook.mutateAsync({
        bookId: selectedBookId,
        borrowerId: borrowerId.trim(),
        durationDays: days,
      });
      toast.success('Book checked out successfully.');
      setIsIssueOpen(false);
      setSelectedBookId('');
      setBorrowerId('');
      setDurationDays('14');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to issue book.'));
    }
  };

  const handleConfirmReturn = async () => {
    if (!returningRecord) return;
    try {
      await returnBook.mutateAsync({
        circulationId: returningRecord.id,
        waiveFine,
      });
      toast.success(`Returned "${returningRecord.bookTitle}".`);
      setReturningRecord(null);
      setWaiveFine(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to process book return.'));
    }
  };

  return (
    <PageShell
      title="Book Circulation Desk"
      subtitle="Issue available titles, monitor due dates, and check in returns"
      icon={ArrowLeftRight}
      actions={
        canManage ? (
          <Button onClick={() => setIsIssueOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Issue Book
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Tabs
            value={tab}
            onValueChange={(value) => {
              setTab(value as 'active' | 'overdue' | 'returned');
              setPage(1);
            }}
          >
            <TabsList>
              <TabsTrigger value="active">Active Loans ({counts.active})</TabsTrigger>
              <TabsTrigger value="overdue">Overdue ({counts.overdue})</TabsTrigger>
              <TabsTrigger value="returned">Returned ({counts.returned})</TabsTrigger>
            </TabsList>
          </Tabs>

          <SearchInput
            containerClassName="sm:w-72"
            placeholder="Search book or borrower..."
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
        </div>

        {isLoading ? (
          <CardListSkeleton count={5} />
        ) : isError ? (
          <ErrorState
            title="Failed to load circulation records"
            onRetry={() => refetch()}
          />
        ) : filteredRecords.length === 0 ? (
          <EmptyState
            asCard
            icon={BookOpen}
            title={`No ${tab} circulation records`}
            description="Check another tab or adjust your search query."
          />
        ) : (
          <div className="space-y-3">
            {paginatedRecords.map((record) => (
              <Card key={record.id} className="border-2 border-border/60">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-semibold text-foreground">
                        {record.bookTitle}
                      </h3>
                      <StatusBadge status={record.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Borrower: <span className="font-medium text-foreground">{record.borrowerName}</span>
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Issued: {safeFormatDate(record.issueDate, 'MMM dd, yyyy')}</span>
                      <span>Due: {safeFormatDate(record.dueDate, 'MMM dd, yyyy')}</span>
                      {record.returnDate && (
                        <span>Returned: {safeFormatDate(record.returnDate, 'MMM dd, yyyy')}</span>
                      )}
                      {typeof record.fineAmount === 'number' && record.fineAmount > 0 && (
                        <span className="text-destructive font-medium">
                          Fine: {formatCurrency(record.fineAmount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {canManage && record.status !== 'returned' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 shrink-0"
                      onClick={() => {
                        setReturningRecord(record);
                        setWaiveFine(false);
                      }}
                    >
                      <RotateCcw className="w-4 h-4" /> Process Return
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}

            <DataPagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filteredRecords.length}
              onPageChange={setPage}
              itemLabel="records"
            />
          </div>
        )}
      </div>

      <Dialog open={isIssueOpen} onOpenChange={setIsIssueOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Issue Library Book</DialogTitle>
            <DialogDescription>
              Select an available title and specify the student or faculty borrower ID.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Book Title *</Label>
              <Select value={selectedBookId} onValueChange={setSelectedBookId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose available book..." />
                </SelectTrigger>
                <SelectContent>
                  {availableBooks.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No copies currently available
                    </SelectItem>
                  ) : (
                    availableBooks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.title} ({b.availableCopies} avail.)
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="issue-borrower">Borrower User ID *</Label>
              <Input
                id="issue-borrower"
                required
                placeholder="Paste borrower user ID..."
                value={borrowerId}
                onChange={(e) => setBorrowerId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="issue-duration">Loan Duration (Days)</Label>
              <Input
                id="issue-duration"
                type="number"
                min={1}
                max={90}
                required
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsIssueOpen(false)}
                disabled={issueBook.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={issueBook.isPending || availableBooks.length === 0}
              >
                {issueBook.isPending ? <Spinner size="sm" className="text-current" /> : 'Issue Book'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(returningRecord)}
        onOpenChange={(open) => {
          if (!open) setReturningRecord(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Confirm Book Return</DialogTitle>
            <DialogDescription>
              Check in <strong>{returningRecord?.bookTitle}</strong> borrowed by{' '}
              <strong>{returningRecord?.borrowerName}</strong>.
            </DialogDescription>
          </DialogHeader>

          {returningRecord?.status === 'overdue' && (
            <label className="flex items-center gap-2.5 rounded-lg border border-border p-3 text-sm cursor-pointer bg-muted/40">
              <input
                type="checkbox"
                checked={waiveFine}
                onChange={(e) => setWaiveFine(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <span>Waive late-return fine on check-in</span>
            </label>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReturningRecord(null)}
              disabled={returnBook.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmReturn}
              disabled={returnBook.isPending}
            >
              {returnBook.isPending ? (
                <Spinner size="sm" className="text-current" />
              ) : (
                'Confirm Return'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
