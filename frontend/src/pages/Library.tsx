import React from 'react';
import { Link } from 'react-router-dom';
import {
  Library as LibraryIcon,
  BookOpen,
  BookMarked,
  AlertTriangle,
  Receipt,
  ArrowRight,
  ArrowLeftRight,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { AddStaffDialog } from '@/components/shared/AddStaffDialog';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useLibraryBooks,
  useCirculationRecords,
  useLibraryFines,
} from '@/features/library/hooks';
import { formatCurrency, safeFormatDate } from '@/lib/utils';

export default function Library() {
  const {
    data: books,
    isLoading: booksLoading,
    isError: booksError,
    refetch: refetchBooks,
  } = useLibraryBooks();
  const {
    data: circulation,
    isLoading: circLoading,
    isError: circError,
    refetch: refetchCirc,
  } = useCirculationRecords();
  const {
    data: fines,
    isLoading: finesLoading,
    isError: finesError,
    refetch: refetchFines,
  } = useLibraryFines();

  const totalTitles = books?.length || 0;
  const totalCopies = books?.reduce((acc, b) => acc + (b.totalCopies ?? 0), 0) || 0;
  const availableCopies = books?.reduce((acc, b) => acc + b.availableCopies, 0) || 0;

  const activeCirculations =
    circulation?.filter((c) => c.status === 'issued' || c.status === 'overdue') || [];
  const overdueCount = circulation?.filter((c) => c.status === 'overdue').length || 0;

  const unpaidFines = fines?.filter((f) => f.status === 'unpaid') || [];
  const unpaidTotal = unpaidFines.reduce((acc, f) => acc + f.amount, 0);

  return (
    <PageShell
      title="Library Services"
      subtitle="Book catalog, circulation desk, and fine management"
      icon={LibraryIcon}
      actions={<AddStaffDialog role="librarian" roleLabel="Librarian" />}
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Catalog"
            value={booksLoading ? '—' : totalCopies.toLocaleString()}
            subtext={`${totalTitles} titles · ${availableCopies} available`}
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Active Loans"
            value={circLoading ? '—' : activeCirculations.length}
            subtext="Currently checked out"
            icon={BookMarked}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Overdue Books"
            value={circLoading ? '—' : overdueCount}
            subtext={overdueCount > 0 ? 'Requires follow-up' : 'All returns on schedule'}
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Unpaid Fines"
            value={finesLoading ? '—' : formatCurrency(unpaidTotal)}
            subtext={`${unpaidFines.length} pending ${unpaidFines.length === 1 ? 'record' : 'records'}`}
            icon={Receipt}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-2 border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-lg font-display">Active Circulation</CardTitle>
              <CardDescription>Recent books currently on loan</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/library/circulation">
                Manage Desk <ArrowRight className="ml-1 w-4 h-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {circLoading ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : circError ? (
              <ErrorState
                asCard={false}
                title="Unable to load circulation records"
                onRetry={() => refetchCirc()}
              />
            ) : activeCirculations.length === 0 ? (
              <EmptyState
                icon={BookMarked}
                title="No active loans"
                description="All checked-out books have been returned."
              />
            ) : (
              <div className="space-y-3">
                {activeCirculations.slice(0, 5).map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-foreground truncate">
                        {record.bookTitle}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {record.borrowerName} · Due {safeFormatDate(record.dueDate, 'MMM dd, yyyy')}
                      </p>
                    </div>
                    <StatusBadge status={record.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display">Quick Actions</CardTitle>
              <CardDescription>Navigate directly to library workflows</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <QuickActionCard
                href="/library/catalog"
                icon={BookOpen}
                label="Browse & Manage Catalog"
                description={`${totalTitles} book titles indexed across racks`}
                iconBgClassName="bg-primary text-primary-foreground"
              />
              <QuickActionCard
                href="/library/circulation"
                icon={ArrowLeftRight}
                label="Issue & Return Desk"
                description="Check out books or settle overdue returns"
                iconBgClassName="bg-info text-white"
              />
              <QuickActionCard
                href="/library/fines"
                icon={Receipt}
                label="Fine Settlement"
                description={`${unpaidFines.length} unpaid fines totaling ${formatCurrency(unpaidTotal)}`}
                iconBgClassName="bg-warning text-white"
              />
            </CardContent>
          </Card>

          {booksError && (
            <ErrorState
              title="Unable to load catalog metrics"
              onRetry={() => refetchBooks()}
            />
          )}
          {finesError && (
            <ErrorState
              title="Unable to load fine summary"
              onRetry={() => refetchFines()}
            />
          )}
        </div>
      </div>
    </PageShell>
  );
}
