import React from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  Building2,
  CreditCard,
  FileText,
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useFeeTransactions, useFeeDefaulters } from '@/features/finance/hooks';
import { formatCompactCurrency, formatCurrency, cn } from '@/lib/utils';
import { AddStaffDialog } from '@/components/shared/AddStaffDialog';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';

export default function Finance() {
  const {
    data: transactions,
    isLoading: txLoading,
    isError: txError,
    refetch: refetchTx,
  } = useFeeTransactions();
  const {
    data: defaulters,
    isLoading: defLoading,
    isError: defError,
    refetch: refetchDef,
  } = useFeeDefaulters();

  const totalCollected =
    transactions?.filter((t) => t.status === 'success').reduce((acc, t) => acc + t.amount, 0) || 0;
  const totalPending =
    transactions?.filter((t) => t.status === 'pending').reduce((acc, t) => acc + t.amount, 0) || 0;
  const totalDefaulters = defaulters?.reduce((acc, d) => acc + d.dueAmount, 0) || 0;
  const collectionRate =
    totalCollected + totalDefaulters > 0
      ? (totalCollected / (totalCollected + totalDefaulters)) * 100
      : 0;

  return (
    <PageShell
      title="Finance Office"
      subtitle="Fee management and financial operations"
      icon={DollarSign}
      actions={<AddStaffDialog role="finance_officer" roleLabel="Finance Officer" />}
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Collected"
            value={formatCompactCurrency(totalCollected, 'L')}
            subtext={`${transactions?.filter((t) => t.status === 'success').length || 0} successful transactions`}
            icon={DollarSign}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Pending Payments"
            value={formatCompactCurrency(totalPending, 'L')}
            subtext={`${transactions?.filter((t) => t.status === 'pending').length || 0} pending`}
            icon={TrendingUp}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Fee Defaulters"
            value={formatCompactCurrency(totalDefaulters, 'L')}
            subtext={`${defaulters?.length || 0} students`}
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Collection Rate"
            value={`${collectionRate.toFixed(1)}%`}
            subtext="Of total fee expected"
            icon={Building2}
            iconBgClassName="bg-info text-white"
          />
        </div>
      }
    >
      <div className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Recent Transactions</CardTitle>
                <CardDescription>Latest fee payments</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/finance/transactions">
                  View All <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {txLoading ? (
                <div className="py-8 flex justify-center">
                  <Spinner />
                </div>
              ) : txError ? (
                <ErrorState
                  asCard={false}
                  title="Failed to load transactions"
                  onRetry={() => refetchTx()}
                />
              ) : !transactions || transactions.length === 0 ? (
                <EmptyState
                  icon={CreditCard}
                  title="No transactions recorded"
                  description="Fee payments will appear here once processed."
                  className="py-6"
                />
              ) : (
                <div className="space-y-3">
                  {transactions.slice(0, 5).map((txn) => (
                    <div key={txn.id} className="flex items-center gap-4 p-3 rounded-lg bg-muted/30">
                      <div
                        className={cn(
                          'p-2 rounded-lg shrink-0',
                          txn.status === 'success'
                            ? 'bg-success/10 text-emerald-600 dark:text-emerald-400'
                            : txn.status === 'pending'
                              ? 'bg-warning/10 text-amber-600 dark:text-amber-400'
                              : 'bg-destructive/10 text-destructive'
                        )}
                      >
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {txn.studentName || 'Unknown Student'}
                        </p>
                        <p className="text-sm text-muted-foreground font-mono truncate">
                          {txn.paymentMethod || 'N/A'} • {txn.receiptNumber}
                        </p>
                      </div>
                      <div className="text-right space-y-1 shrink-0">
                        <p className="font-mono font-semibold tabular-nums">
                          {formatCurrency(txn.amount)}
                        </p>
                        <StatusBadge status={txn.status} className="text-[10px]" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Fee Defaulters</CardTitle>
                <CardDescription>Students with pending dues</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/finance/dues">
                  View All <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {defLoading ? (
                <div className="py-8 flex justify-center">
                  <Spinner />
                </div>
              ) : defError ? (
                <ErrorState
                  asCard={false}
                  title="Failed to load defaulters"
                  onRetry={() => refetchDef()}
                />
              ) : !defaulters || defaulters.length === 0 ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="No pending defaulters"
                  description="All enrolled students are up to date on tuition dues."
                  className="py-6"
                />
              ) : (
                <div className="space-y-3">
                  {defaulters.slice(0, 5).map((defaulter) => (
                    <div
                      key={defaulter.studentId}
                      className="flex items-center gap-4 p-3 rounded-lg bg-destructive/5 border-l-4 border-destructive"
                    >
                      <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">{defaulter.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {defaulter.department} • {defaulter.daysOverdue} days overdue
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-semibold text-destructive tabular-nums">
                          {formatCurrency(defaulter.dueAmount)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <QuickActionCard
              href="/finance/structures"
              icon={DollarSign}
              label="Fee Structures"
              description="Configure fee schedules"
            />
            <QuickActionCard
              href="/finance/dues"
              icon={AlertTriangle}
              label="Fee Dues"
              description="Defaulters list & notices"
            />
            <QuickActionCard
              href="/finance/transactions"
              icon={FileText}
              label="Transactions"
              description="Payment ledger & approvals"
            />
            <QuickActionCard
              href="/finance/reports"
              icon={TrendingUp}
              label="Reports"
              description="Financial analytics"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
