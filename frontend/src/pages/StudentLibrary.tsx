import React, { useMemo, useState } from 'react';
import {
  Library,
  BookOpen,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Clock,
} from 'lucide-react';
import { differenceInDays } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/search-input';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useStudentLibrary } from '@/features/student/hooks';
import { cn, formatCurrency, safeFormatDate } from '@/lib/utils';
import type { CirculationRecord } from '@/api/apiInterface';

function BookCard({ record }: { record: CirculationRecord }) {
  const isReturned = record.status === 'returned';
  const daysLeft = differenceInDays(new Date(record.dueDate), new Date());
  const isDueSoon = !isReturned && daysLeft <= 5 && daysLeft >= 0;
  const isOverdue = !isReturned && (record.status === 'overdue' || daysLeft < 0);

  return (
    <div className="p-4 rounded-xl border-2 border-border/60 bg-card hover:border-primary/25 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={cn(
              'p-3 rounded-xl shrink-0',
              isOverdue
                ? 'bg-destructive/10 text-destructive'
                : isReturned
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-primary/10 text-primary'
            )}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground truncate">
              {record.bookTitle || 'Library Book'}
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs sm:text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Issued: {safeFormatDate(record.issueDate, 'MMM d, yyyy')}
              </span>
              {isReturned ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Returned: {safeFormatDate(record.returnDate, 'MMM d, yyyy')}
                </span>
              ) : (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 font-medium',
                    isOverdue
                      ? 'text-destructive'
                      : isDueSoon
                        ? 'text-warning'
                        : 'text-muted-foreground'
                  )}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {isOverdue
                    ? `${Math.abs(daysLeft)} days overdue`
                    : daysLeft === 0
                      ? 'Due today'
                      : `Due in ${daysLeft} days`}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
          <StatusBadge
            status={isOverdue ? 'overdue' : record.status}
            label={isOverdue ? 'Overdue' : isReturned ? 'Returned' : 'Issued'}
          />
          {typeof record.fineAmount === 'number' && record.fineAmount > 0 && (
            <StatusBadge
              variant="warning"
              label={`Fine: ${formatCurrency(record.fineAmount)}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function StudentLibrary() {
  const { data: books = [], isLoading, isError, refetch } = useStudentLibrary();
  const [searchTerm, setSearchTerm] = useState('');

  const { borrowedBooks, overdueBooks, returnedBooks } = useMemo(() => {
    const borrowed = books.filter(
      (b: CirculationRecord) => b.status === 'issued' || b.status === 'overdue'
    );
    const overdue = borrowed.filter(
      (b: CirculationRecord) =>
        b.status === 'overdue' || differenceInDays(new Date(b.dueDate), new Date()) < 0
    );
    const returned = books.filter((b: CirculationRecord) => b.status === 'returned');
    return { borrowedBooks: borrowed, overdueBooks: overdue, returnedBooks: returned };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return books.filter((book: CirculationRecord) =>
      (book.bookTitle || '').toLowerCase().includes(q)
    );
  }, [books, searchTerm]);

  return (
    <PageShell
      title="Library"
      subtitle="Manage your borrowed books, due dates, and return history"
      icon={Library}
      headerContent={
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Currently Borrowed"
            value={isLoading ? '—' : borrowedBooks.length}
            subtext="Active library loans"
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Overdue Books"
            value={isLoading ? '—' : overdueBooks.length}
            subtext={overdueBooks.length > 0 ? 'Please return promptly' : 'No overdue items'}
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Returned History"
            value={isLoading ? '—' : returnedBooks.length}
            subtext="Completed borrowings"
            icon={CheckCircle}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      <Card className="border-2 border-border/60">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-display">Borrowed Books</CardTitle>
              <CardDescription>Track your active loans and past returns</CardDescription>
            </div>
            <SearchInput
              containerClassName="sm:w-64"
              placeholder="Search books..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClear={() => setSearchTerm('')}
            />
          </div>
        </CardHeader>
        <CardContent>
          {isError ? (
            <ErrorState
              asCard={false}
              title="Failed to load library records"
              onRetry={() => refetch()}
            />
          ) : isLoading ? (
            <CardListSkeleton count={3} />
          ) : filteredBooks.length === 0 ? (
            <EmptyState
              icon={Library}
              title="No Books Found"
              description={
                searchTerm
                  ? 'No borrowed books match your search.'
                  : 'You have not borrowed any library books yet.'
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredBooks.map((book: CirculationRecord) => (
                <BookCard key={book.id} record={book} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageShell>
  );
}
