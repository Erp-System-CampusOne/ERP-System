import React from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowLeft,
  BarChart3,
  PieChart,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from 'recharts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useFeeTransactions } from '@/features/finance/hooks';
import { useFinancialHealthAnalytics } from '@/features/analytics/hooks';
import { useInstitutionalMetrics } from '@/features/admin/hooks';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { CHART_PALETTE } from '@/lib/utils';

export default function AnalyticsFinancialHealth() {
  const { data: transactions = [] } = useFeeTransactions();
  const { data: healthData } = useFinancialHealthAnalytics();
  const { data: metrics } = useInstitutionalMetrics();

  const liveRevenueData = React.useMemo(() => {
    const byMonth = new Map<string, { month: string; revenue: number; expenses: number; sortKey: number }>();
    transactions.filter((transaction) => transaction.status === 'success').forEach((transaction) => {
      const date = new Date(transaction.paidAt || transaction.createdAt || 0);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const row = byMonth.get(key) || { month: date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), revenue: 0, expenses: 0, sortKey: date.getTime() };
      row.revenue += transaction.amount / 10000000;
      byMonth.set(key, row);
    });
    return Array.from(byMonth.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [transactions]);
  const revenueData = liveRevenueData;
  const totalRevenue = revenueData.reduce((sum, d) => sum + d.revenue, 0);
  
  const budgetUtilization = healthData?.budgetUtilization || [];
  const expenseBreakdown = healthData?.expenseBreakdown || [];
  const totalGrants = metrics?.totalResearchGrants || 0;

  const totalExpenses = expenseBreakdown.reduce((sum, e) => sum + e.value, 0) / 10000000;
  const netSurplus = totalRevenue - totalExpenses;
  const surplusPercentage = totalRevenue > 0 ? ((netSurplus / totalRevenue) * 100).toFixed(1) : '0.0';
  const totalBilled = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const successfulAmount = transactions.filter((transaction) => transaction.status === 'success').reduce((sum, transaction) => sum + transaction.amount, 0);
  const feeCollectionRate = totalBilled > 0 ? Math.round((successfulAmount / totalBilled) * 100) : 0;
  const outstandingFees = transactions.filter((transaction) => transaction.status !== 'success').reduce((sum, transaction) => sum + transaction.amount, 0) / 10000000;
  const fiscalLabel = `Recorded transactions (${transactions.length})`;
  
  const revenueBreakdown: { name: string; value: number }[] = totalRevenue > 0 ? Array.from(new Set(transactions.map((transaction) => transaction.paymentMethod).filter(Boolean))).map((method) => ({ name: method!, value: Math.round(transactions.filter((transaction) => transaction.status === 'success' && transaction.paymentMethod === method).reduce((sum, transaction) => sum + transaction.amount, 0) / (totalRevenue * 10000000) * 100) })) : [];
  const cashFlowData: { month: string; inflow: number; outflow: number }[] = [];

  return (
    <PageShell
      title="Financial Health"
      subtitle="Revenue vs expenses, budget utilization, and financial insights"
      icon={DollarSign}
      actions={
        <Button variant="outline" size="sm" asChild>
          <Link to="/analytics" className="gap-1.5">
            <ArrowLeft className="w-4 h-4" /> Back to Overview
          </Link>
        </Button>
      }
      headerContent={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Revenue"
            value={`₹${totalRevenue.toFixed(1)}Cr`}
            subtext={fiscalLabel}
            icon={DollarSign}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Total Expenses"
            value={`₹${totalExpenses.toFixed(1)}Cr`}
            subtext={totalExpenses > 0 ? 'Tracked via expense ledger' : 'Expense ledger not connected'}
            icon={TrendingDown}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Net Position"
            value={`₹${netSurplus.toFixed(1)}Cr`}
            subtext={`${surplusPercentage}% margin`}
            icon={PiggyBank}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Budget Utilization"
            value="N/A"
            subtext="Budget ledger not connected"
            icon={TrendingUp}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      <div className="space-y-8">
        <div>
          <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Revenue vs Expenses
                </CardTitle>
                <CardDescription>Monthly financial performance</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <AreaChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        border: '2px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                      formatter={(value) => [`₹${value || 0}Cr`, '']}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="hsl(var(--success))"
                      fill="hsl(var(--success) / 0.2)"
                      strokeWidth={2}
                      name="Revenue"
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      stroke="hsl(var(--destructive))"
                      fill="hsl(var(--destructive) / 0.2)"
                      strokeWidth={2}
                      name="Expenses"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-2 border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-display flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-primary" />
                    Budget Utilization by Department
                  </CardTitle>
                  <CardDescription>{budgetUtilization.length ? 'Allocated vs utilized budget' : 'No budget ledger data available'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={budgetUtilization} layout="vertical" barGap={8}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={true} vertical={false} />
                      <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `₹${v}Cr`} />
                      <YAxis dataKey="department" type="category" width={100} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '2px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`₹${value || 0}Cr`, '']}
                      />
                      <Legend />
                      <Bar dataKey="allocated" name="Allocated" fill="hsl(var(--muted))" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="utilized" name="Utilized" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-2 border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-display flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-primary" />
                    Revenue Sources
                  </CardTitle>
                  <CardDescription>Distribution of income streams</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <RePieChart>
                      <Pie
                        data={revenueBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="value"
                        label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                      {revenueBreakdown.map((_entry, index) => (
                        <Cell key={`rev-${index}`} fill={CHART_PALETTE[index % CHART_PALETTE.length]} />
                      ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '2px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`${value || 0}%`, '']}
                      />
                    </RePieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>

          <div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-2 border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-display flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-primary" />
                    Expense Breakdown
                  </CardTitle>
                  <CardDescription>{expenseBreakdown.length ? 'Major expenditure categories' : 'No expense ledger data available'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <RePieChart>
                      <Pie
                        data={expenseBreakdown}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="value"
                        label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={true}
                      >
                      {expenseBreakdown.map((_entry, index) => (
                        <Cell key={`exp-${index}`} fill={CHART_PALETTE[index % CHART_PALETTE.length]} />
                      ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '2px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`${value || 0}%`, '']}
                      />
                    </RePieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-2 border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-display flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-primary" />
                    Quarterly Cash Flow
                  </CardTitle>
                  <CardDescription>{cashFlowData.length ? 'Inflow vs outflow by quarter' : 'No cash-flow ledger data available'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={cashFlowData} barGap={8}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `₹${v}Cr`} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '2px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                        formatter={(value) => [`₹${value || 0}Cr`, '']}
                      />
                      <Legend />
                      <Bar dataKey="inflow" name="Inflow" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="outflow" name="Outflow" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>

          <div>
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border-2 border-border/60 bg-gradient-to-br from-success/10 to-background">
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Fee Collection Rate</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{feeCollectionRate}%</p>
                  <p className="mt-1 text-xs text-muted-foreground">Based on recorded fee transactions</p>
                </CardContent>
              </Card>
              <Card className="border-2 border-border/60 bg-gradient-to-br from-info/10 to-background">
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Outstanding Fees</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">₹{outstandingFees.toFixed(1)}Cr</p>
                  <p className="mt-1 text-xs text-muted-foreground">Pending or failed transactions</p>
                </CardContent>
              </Card>
              <Card className="border-2 border-border/60 bg-gradient-to-br from-primary/10 to-background">
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Research Grant</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">₹{(totalGrants / 10000000).toFixed(1)}Cr</p>
                  <p className="mt-1 text-xs text-muted-foreground">Total research grants awarded</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
    </PageShell>
  );
}
