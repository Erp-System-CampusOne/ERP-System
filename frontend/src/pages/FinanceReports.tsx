import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { AlertTriangle, BarChart3, Clock, DollarSign, TrendingUp } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useFeeTransactions, useFeeDefaulters } from '@/features/finance/hooks';
import { CHART_PALETTE, formatCurrency, safeFormatDate } from '@/lib/utils';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { ChartTooltip } from '@/components/shared/ChartTooltip';
import { ErrorState } from '@/components/shared/ErrorState';

export default function FinanceReports() {
  const { data: transactions, isLoading, isError, refetch } = useFeeTransactions();
  const { data: defaulters } = useFeeDefaulters();
  const [timeRange, setTimeRange] = useState<'3M' | '6M' | '1Y' | 'all'>('all');

  const filteredTransactions = React.useMemo(() => {
    if (!transactions || timeRange === 'all') return transactions || [];
    const months = timeRange === '3M' ? 3 : timeRange === '6M' ? 6 : 12;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    return transactions.filter(
      (transaction) => new Date(transaction.createdAt || transaction.paidAt || 0) >= cutoff
    );
  }, [timeRange, transactions]);

  const totalRevenue = filteredTransactions
    .filter((t) => t.status === 'success')
    .reduce((sum, t) => sum + t.amount, 0);
  const pendingAmount = filteredTransactions
    .filter((t) => t.status === 'pending')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalDue = defaulters?.reduce((sum, d) => sum + d.dueAmount, 0) || 0;
  const collectionRate = (totalRevenue / (totalRevenue + totalDue)) * 100 || 0;

  const programRevenue = React.useMemo(() => {
    const totals = new Map<string, number>();
    filteredTransactions
      .filter((transaction) => transaction.status === 'success')
      .forEach((transaction) => {
        const name = `${transaction.program || 'Unassigned'} (${transaction.quota || 'general'})`;
        totals.set(name, (totals.get(name) || 0) + transaction.amount);
      });
    return Array.from(totals, ([name, revenue]) => ({ name, revenue }));
  }, [filteredTransactions]);

  const paymentMethodData = [
    {
      name: 'UPI',
      value: filteredTransactions
        .filter((t) => t.status === 'success' && t.paymentMethod === 'UPI')
        .reduce((s, t) => s + t.amount, 0),
    },
    {
      name: 'NetBanking',
      value: filteredTransactions
        .filter((t) => t.status === 'success' && t.paymentMethod === 'NetBanking')
        .reduce((s, t) => s + t.amount, 0),
    },
    {
      name: 'Card',
      value: filteredTransactions
        .filter((t) => t.status === 'success' && t.paymentMethod?.includes('Card'))
        .reduce((s, t) => s + t.amount, 0),
    },
    {
      name: 'Challan',
      value: filteredTransactions
        .filter((t) => t.status === 'success' && t.paymentMethod === 'Challan')
        .reduce((s, t) => s + t.amount, 0),
    },
  ];

  const monthlyData = React.useMemo(() => {
    const totals = new Map<
      string,
      { month: string; sortKey: number; collections: number; pending: number }
    >();
    filteredTransactions.forEach((transaction) => {
      const rawDate = transaction.createdAt || transaction.paidAt;
      const date = rawDate ? new Date(rawDate) : null;
      if (!date || Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const row = totals.get(key) || {
        month: safeFormatDate(date, 'MMM yy', 'N/A'),
        sortKey: new Date(date.getFullYear(), date.getMonth(), 1).getTime(),
        collections: 0,
        pending: 0,
      };
      if (transaction.status === 'success') row.collections += transaction.amount;
      if (transaction.status === 'pending') row.pending += transaction.amount;
      totals.set(key, row);
    });
    return Array.from(totals.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [filteredTransactions]);

  const statusData = [
    { name: 'Paid', value: totalRevenue, color: 'hsl(var(--success))' },
    { name: 'Pending', value: pendingAmount, color: 'hsl(var(--warning))' },
    { name: 'Defaulters', value: totalDue, color: 'hsl(var(--destructive))' },
  ];

  const currencyTooltipFormatter = (value: number | string) =>
    formatCurrency(typeof value === 'number' ? value : Number(value) || 0);

  return (
    <PageShell
      title="Financial Analytics"
      subtitle="Overview of fee collections and financial performance"
      icon={BarChart3}
      actions={
        <div className="flex gap-2">
          {(['3M', '6M', '1Y', 'all'] as const).map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange(range)}
            >
              {range === 'all' ? 'All Time' : range}
            </Button>
          ))}
        </div>
      }
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Collections"
            value={formatCurrency(totalRevenue)}
            subtext="Successful payments"
            icon={DollarSign}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Pending Amount"
            value={formatCurrency(pendingAmount)}
            subtext="Awaiting confirmation"
            icon={Clock}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Defaulters Due"
            value={formatCurrency(totalDue)}
            subtext="Overdue payments"
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Collection Rate"
            value={`${collectionRate.toFixed(1)}%`}
            subtext="Overall collection efficiency"
            icon={TrendingUp}
            iconBgClassName="bg-info text-white"
          />
        </div>
      }
    >
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Spinner size="lg" />
          <span className="text-sm">Loading financial reports...</span>
        </div>
      ) : isError ? (
        <ErrorState title="Failed to load financial reports" onRetry={() => refetch()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-2 border-border/60 h-full">
            <CardHeader>
              <CardTitle className="text-lg font-display">Monthly Payment Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={(v) => `${Number(v) / 1000}k`}
                  />
                  <Tooltip content={<ChartTooltip valueFormatter={currencyTooltipFormatter} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="collections"
                    stroke="hsl(var(--success))"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    name="Collections"
                  />
                  <Line
                    type="monotone"
                    dataKey="pending"
                    stroke="hsl(var(--warning))"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    name="Pending"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60 h-full">
            <CardHeader>
              <CardTitle className="text-lg font-display">Fee Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                    labelLine={{ stroke: 'hsl(var(--muted-foreground))' }}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip valueFormatter={currencyTooltipFormatter} />} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60 h-full">
            <CardHeader>
              <CardTitle className="text-lg font-display">Revenue by Program</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={programRevenue} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={(v) => `${Number(v) / 1000}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    width={120}
                  />
                  <Tooltip content={<ChartTooltip valueFormatter={currencyTooltipFormatter} />} />
                  <Bar
                    dataKey="revenue"
                    fill={CHART_PALETTE[0]}
                    radius={[0, 4, 4, 0]}
                    name="Revenue"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60 h-full">
            <CardHeader>
              <CardTitle className="text-lg font-display">Payment Methods</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={paymentMethodData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickFormatter={(v) => `${Number(v) / 1000}k`}
                  />
                  <Tooltip content={<ChartTooltip valueFormatter={currencyTooltipFormatter} />} />
                  <Bar
                    dataKey="value"
                    fill={CHART_PALETTE[1]}
                    radius={[4, 4, 0, 0]}
                    name="Amount"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </PageShell>
  );
}
