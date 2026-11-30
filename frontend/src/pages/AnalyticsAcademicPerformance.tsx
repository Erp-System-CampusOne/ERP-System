import React from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  TrendingUp,
  AlertTriangle,
  BookOpen,
  ArrowLeft,
  BarChart3,
  Users,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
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
import { useAcademicPerformanceAnalytics } from '@/features/analytics/hooks';
import { CHART_PALETTE, cn } from '@/lib/utils';

export default function AnalyticsAcademicPerformance() {
  const { data: academic, isLoading, isError, refetch } = useAcademicPerformanceAnalytics();

  const cgpaDistribution = academic?.cgpaDistribution || [];
  const backlogData = academic?.backlogBySemester || [];
  const deptData = academic?.departmentPassRates || [];
  const toppers = academic?.toppers || [];
  const distinctionCount =
    cgpaDistribution.find((bucket) => bucket.range === '9-10')?.students || 0;

  return (
    <PageShell
      title="Academic Performance"
      subtitle="Department pass rates, CGPA distribution, and backlog analysis"
      icon={GraduationCap}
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
            label="Overall Pass Rate"
            value={isLoading ? '—' : `${academic?.overallPassPercentage ?? 0}%`}
            subtext="All departments combined"
            icon={GraduationCap}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Median CGPA"
            value={isLoading ? '—' : (academic?.medianCGPA ?? 0)}
            subtext="Student performance benchmark"
            icon={TrendingUp}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Backlog Rate"
            value={isLoading ? '—' : `${academic?.backlogRate ?? 0}%`}
            subtext="Students with active backlogs"
            icon={AlertTriangle}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Distinction"
            value={isLoading ? '—' : distinctionCount}
            subtext="CGPA 9.0 and above"
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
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
          title="Failed to load academic performance analytics"
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Department Pass Rates
                </CardTitle>
                <CardDescription>Pass percentage by department</CardDescription>
              </CardHeader>
              <CardContent>
                {deptData.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="No department pass data"
                    description="Pass rates will appear once results are recorded."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={deptData} layout="vertical" barGap={8}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                        horizontal={true}
                        vertical={false}
                      />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                      />
                      <YAxis
                        dataKey="department"
                        type="category"
                        width={120}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip valueFormatter={(val) => `${val ?? 0}%`} />
                        }
                      />
                      <Bar
                        dataKey="passRate"
                        name="Pass Rate"
                        fill={CHART_PALETTE[0]}
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 border-border/60">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  CGPA Distribution
                </CardTitle>
                <CardDescription>Student count by CGPA range</CardDescription>
              </CardHeader>
              <CardContent>
                {cgpaDistribution.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="No CGPA distribution available"
                    description="Grade distributions will populate after semester evaluation."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={cgpaDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="range" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="students" name="Students" radius={[4, 4, 0, 0]}>
                        {cgpaDistribution.map((_entry, index) => (
                          <Cell
                            key={`cgpa-${index}`}
                            fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-2 border-border/60">
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-primary" />
                Backlog Analysis by Semester
              </CardTitle>
              <CardDescription>Trend of backlogs across semesters</CardDescription>
            </CardHeader>
            <CardContent>
              {backlogData.length === 0 ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="No backlog trends recorded"
                  description="Historical semester backlog trends are not yet available."
                />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={backlogData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="semester"
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                    />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="backlogs"
                      name="Backlogs"
                      stroke="hsl(var(--destructive))"
                      fill="hsl(var(--destructive) / 0.2)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                Top Performers
              </CardTitle>
              <CardDescription>Highest CGPA students this semester</CardDescription>
            </CardHeader>
            <CardContent>
              {toppers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No leaderboard entries yet"
                  description="Top performers will be listed after grade publication."
                />
              ) : (
                <div className="space-y-3">
                  {toppers.map((student, index) => (
                    <div
                      key={student.name}
                      className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            'w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0',
                            index === 0
                              ? 'bg-warning/20 text-warning'
                              : index === 1
                                ? 'bg-info/20 text-info'
                                : index === 2
                                  ? 'bg-primary/20 text-primary'
                                  : 'bg-muted text-muted-foreground'
                          )}
                        >
                          #{index + 1}
                        </span>
                        <div>
                          <p className="font-medium text-foreground">{student.name}</p>
                          <p className="text-sm text-muted-foreground">{student.department}</p>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-lg text-primary tabular-nums">
                        {student.cgpa}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PageShell>
  );
}
