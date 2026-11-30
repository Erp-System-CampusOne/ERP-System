import React from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  Users,
  GraduationCap,
  Building2,
  ArrowRight,
  Activity,
  Award,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { AddStaffDialog } from '@/components/shared/AddStaffDialog';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { QuickActionCard } from '@/components/shared/QuickActionCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  useInstitutionalOverview,
  useAcademicPerformanceAnalytics,
  usePlacementAnalytics,
} from '@/features/analytics/hooks';

export default function Analytics() {
  const {
    data: overview,
    isLoading: overviewLoading,
    isError: overviewError,
    refetch: refetchOverview,
  } = useInstitutionalOverview();
  const {
    data: academic,
    isLoading: academicLoading,
    isError: academicError,
    refetch: refetchAcademic,
  } = useAcademicPerformanceAnalytics();
  const {
    data: placementData,
    isLoading: placementLoading,
    isError: placementError,
    refetch: refetchPlacement,
  } = usePlacementAnalytics();

  // The API stores CTC in rupees; this dashboard presents it in lakhs.
  const placement = placementData
    ? {
        ...placementData,
        averageCTC: placementData.averageCTC / 100000,
        highestCTC: placementData.highestCTC / 100000,
      }
    : undefined;

  return (
    <PageShell
      title="Institutional Analytics"
      subtitle="Executive scorecard and cross-campus KPI dashboard"
      icon={BarChart3}
      actions={
        <div className="flex items-center gap-3 flex-wrap">
          <AddStaffDialog role="analytics" roleLabel="Analytics Officer" />
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-success/10 text-success text-sm font-medium border border-success/20">
            <Award className="w-4 h-4" />
            <span>NAAC: {overview?.naacGrade || 'N/A'}</span>
          </div>
        </div>
      }
      headerContent={
        overviewError ? (
          <ErrorState
            title="Unable to load institutional KPIs"
            onRetry={() => refetchOverview()}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Students"
              value={overviewLoading ? '—' : (overview?.totalStudents ?? 0).toLocaleString()}
              subtext="Enrolled across all programs"
              icon={Users}
              iconBgClassName="bg-success text-white"
            />
            <StatCard
              label="Faculty Ratio"
              value={overviewLoading ? '—' : overview?.facultyStudentRatio || 'N/A'}
              subtext={`${overview?.totalFaculty || 0} faculty members`}
              icon={GraduationCap}
              iconBgClassName="bg-info text-white"
            />
            <StatCard
              label="Placement Rate"
              value={placementLoading ? '—' : `${placement?.placementPercentage ?? 0}%`}
              subtext={`Avg CTC: ₹${(placement?.averageCTC ?? 0).toFixed(1)}L`}
              icon={TrendingUp}
              iconBgClassName="bg-primary text-primary-foreground"
            />
            <StatCard
              label="Pass Rate"
              value={academicLoading ? '—' : `${academic?.overallPassPercentage ?? 0}%`}
              subtext="Overall academic performance"
              icon={Activity}
              iconBgClassName="bg-warning text-white"
            />
          </div>
        )
      }
    >
      <div className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Placement Highlights</CardTitle>
                <CardDescription>Recruitment statistics</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/analytics/placement">
                  Details <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {placementLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner />
                </div>
              ) : placementError ? (
                <ErrorState
                  asCard={false}
                  title="Unable to load placement metrics"
                  onRetry={() => refetchPlacement()}
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                    <span className="text-sm text-muted-foreground">Placement Rate</span>
                    <span className="font-mono font-bold tabular-nums text-success">
                      {placement?.placementPercentage ?? 0}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                    <span className="text-sm text-muted-foreground">Average CTC</span>
                    <span className="font-mono font-bold tabular-nums">
                      ₹{(placement?.averageCTC ?? 0).toFixed(1)}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                    <span className="text-sm text-muted-foreground">Highest CTC</span>
                    <span className="font-mono font-bold tabular-nums">
                      ₹{(placement?.highestCTC ?? 0).toFixed(1)}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                    <span className="text-sm text-muted-foreground">Total Offers</span>
                    <span className="font-mono font-bold tabular-nums">
                      {placement?.totalOffers ?? 0}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-display">Department Performance</CardTitle>
                <CardDescription>Pass rates by department</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/analytics/academic-performance">
                  Details <ArrowRight className="ml-1 w-4 h-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {academicLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner />
                </div>
              ) : academicError ? (
                <ErrorState
                  asCard={false}
                  title="Unable to load department pass rates"
                  onRetry={() => refetchAcademic()}
                />
              ) : !academic?.departmentPassRates?.length ? (
                <EmptyState
                  icon={GraduationCap}
                  title="No department metrics yet"
                  description="Department pass rates appear once examination results are published."
                />
              ) : (
                <div className="space-y-4">
                  {academic.departmentPassRates.map((dept) => {
                    const passRate = dept.passRate ?? 0;
                    return (
                      <div key={dept.department} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-foreground">{dept.department}</span>
                          <span className="font-mono tabular-nums font-medium">{passRate}%</span>
                        </div>
                        <Progress
                          value={passRate}
                          size="sm"
                          variant={passRate >= 75 ? 'success' : passRate >= 50 ? 'warning' : 'destructive'}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">Analytics Modules</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <QuickActionCard
              href="/analytics/academic-performance"
              icon={BarChart3}
              label="Academic"
              description="Pass rates & CGPA cohorts"
              iconBgClassName="bg-info text-white"
            />
            <QuickActionCard
              href="/analytics/placement"
              icon={TrendingUp}
              label="Placement"
              description="Recruitment & CTC insights"
              iconBgClassName="bg-primary text-primary-foreground"
            />
            <QuickActionCard
              href="/analytics/financial-health"
              icon={Building2}
              label="Financial"
              description="Revenue & ledger analytics"
              iconBgClassName="bg-warning text-white"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
