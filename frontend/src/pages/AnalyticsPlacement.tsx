import React from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Award,
  DollarSign,
  ArrowLeft,
  BarChart3,
  Users,
  Target,
  Building2,
} from 'lucide-react';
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
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { ChartTooltip } from '@/components/shared/ChartTooltip';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { usePlacementAnalytics } from '@/features/analytics/hooks';
import { CHART_PALETTE } from '@/lib/utils';

export default function AnalyticsPlacement() {
  const { data: placement, isLoading, isError, refetch } = usePlacementAnalytics();

  const ctcDistribution = placement?.ctcDistribution || [];
  const companyTypeData = placement?.companyTypeDistribution || [];
  const placementTrend = placement?.placementTrend || [];
  const recruiters = placement?.topRecruiters || [];

  const totalRecruiterOffers = recruiters.reduce((sum, r) => sum + (r.offers || 0), 0);
  const peakRecruiterCTC =
    recruiters.length > 0 ? Math.max(...recruiters.map((r) => r.averageCTC || 0)) : 0;

  return (
    <PageShell
      title="Placement Analytics"
      subtitle="Recruitment statistics, top recruiters, and CTC insights"
      icon={Briefcase}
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
            label="Placement Rate"
            value={isLoading ? '—' : `${placement?.placementPercentage ?? 0}%`}
            subtext="Students placed vs eligible"
            icon={Target}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Total Offers"
            value={isLoading ? '—' : (placement?.totalOffers ?? 0)}
            subtext="Across all participating drives"
            icon={Briefcase}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Average CTC"
            value={isLoading ? '—' : `₹${((placement?.averageCTC || 0) / 100000).toFixed(1)}L`}
            subtext="Cost to company"
            icon={DollarSign}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Highest CTC"
            value={isLoading ? '—' : `₹${((placement?.highestCTC || 0) / 100000).toFixed(1)}L`}
            subtext="Top package offered"
            icon={Award}
            iconBgClassName="bg-warning text-white"
          />
        </div>
      }
    >
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <ErrorState
          title="Failed to load placement analytics"
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  CTC Distribution
                </CardTitle>
                <CardDescription>Students by salary range</CardDescription>
              </CardHeader>
              <CardContent>
                {ctcDistribution.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="No CTC buckets available"
                    description="Salary distribution will display once placement drives report offers."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={ctcDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="range" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="students" name="Students" radius={[4, 4, 0, 0]}>
                        {ctcDistribution.map((_entry, index) => (
                          <Cell
                            key={`ctc-${index}`}
                            fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Placement Trend
                </CardTitle>
                <CardDescription>Year-over-year placement statistics</CardDescription>
              </CardHeader>
              <CardContent>
                {placementTrend.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="No multi-year trend yet"
                    description="Annual placement history will populate once multi-year data exists."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={placementTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip content={<ChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="placed"
                        stroke={CHART_PALETTE[0]}
                        fill="hsl(var(--chart-1) / 0.2)"
                        strokeWidth={2}
                        name="Placed"
                      />
                      <Area
                        type="monotone"
                        dataKey="offers"
                        stroke="hsl(var(--muted-foreground))"
                        fill="hsl(var(--muted) / 0.2)"
                        strokeWidth={2}
                        name="Offers"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  Top Recruiters
                </CardTitle>
                <CardDescription>Companies with most offers</CardDescription>
              </CardHeader>
              <CardContent>
                {recruiters.length === 0 ? (
                  <EmptyState
                    icon={Building2}
                    title="No top recruiters recorded"
                    description="Recruiter rankings appear once campus drives log offers."
                  />
                ) : (
                  <div className="space-y-3">
                    {recruiters.map((company) => (
                      <div
                        key={company.name}
                        className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{company.name}</p>
                            <p className="text-sm text-muted-foreground">{company.offers} offers</p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-primary tabular-nums shrink-0">
                          ₹{company.averageCTC.toFixed(1)}L
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-primary" />
                  Company Categories
                </CardTitle>
                <CardDescription>Distribution by industry sector</CardDescription>
              </CardHeader>
              <CardContent>
                {companyTypeData.length === 0 ? (
                  <EmptyState
                    icon={Briefcase}
                    title="No sector distribution available"
                    description="Industry sector breakdown will render once recruiter categories are tagged."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <RePieChart>
                      <Pie
                        data={companyTypeData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="count"
                        label={({ name, percent = 0 }) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                        labelLine={true}
                      >
                        {companyTypeData.map((_entry, index) => (
                          <Cell
                            key={`type-${index}`}
                            fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </RePieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-2 border-border/60 bg-gradient-to-br from-success/10 to-background">
              <CardContent className="p-5">
                <p className="text-sm font-medium text-muted-foreground">Top Recruiter Offers</p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                  {totalRecruiterOffers}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Across {recruiters.length} leading employers
                </p>
              </CardContent>
            </Card>
            <Card className="border-2 border-border/60 bg-gradient-to-br from-info/10 to-background">
              <CardContent className="p-5">
                <p className="text-sm font-medium text-muted-foreground">Hiring Sectors</p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                  {companyTypeData.length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Active industry categories
                </p>
              </CardContent>
            </Card>
            <Card className="border-2 border-border/60 bg-gradient-to-br from-primary/10 to-background">
              <CardContent className="p-5">
                <p className="text-sm font-medium text-muted-foreground">Peak Recruiter Avg CTC</p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                  ₹{peakRecruiterCTC.toFixed(1)}L
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Highest average recruiter package
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </PageShell>
  );
}
