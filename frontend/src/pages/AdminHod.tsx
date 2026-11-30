import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  Award,
  AlertCircle,
  Phone,
  Mail,
  UserX,
  RefreshCw,
  Building2,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { AddHodDialog } from '@/components/shared/AddHodDialog';
import { useInstitutionHod, useRelieveInstitutionHod } from '@/features/admin/hooks';
import { cn, extractApiErrorMessage, safeFormatDate } from '@/lib/utils';

export default function AdminHod() {
  const { data: hodData, isLoading, refetch, isFetching } = useInstitutionHod();
  const relieveMutation = useRelieveInstitutionHod();
  const [showRelieveModal, setShowRelieveModal] = useState(false);

  const activeHod = hodData?.activeHod || null;
  const departments = hodData?.departments || [];
  const history = hodData?.history || [];
  const totalFacultyCount = hodData?.totalFacultyCount || 0;
  const totalStudentCount = hodData?.totalStudentCount || 0;
  const totalCourseCount = hodData?.totalCourseCount || 0;

  const handleConfirmRelieve = async () => {
    try {
      await relieveMutation.mutateAsync();
      toast.success('Institution HOD relieved. They remain retained as faculty.');
      setShowRelieveModal(false);
      refetch();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to relieve Institution HOD.'));
    }
  };

  return (
    <PageShell
      title="Institution Head of Department"
      subtitle="Unified academic leadership overseeing departments, curricula, faculty workloads, and exam governance"
      icon={Award}
      badge={
        <Badge variant="primarySubtle" className="text-xs">
          Single Institution Role
        </Badge>
      }
      actions={
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn('w-4 h-4 mr-2', isFetching && 'animate-spin')} />
            Refresh
          </Button>
          <AddHodDialog
            triggerText={activeHod ? 'Replace / Re-appoint HOD' : '+ Appoint Institution HOD'}
            size="sm"
          />
        </div>
      }
      headerContent={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="HOD Status"
            value={activeHod ? 'Active' : 'Vacant'}
            subtext={activeHod ? activeHod.name : 'Needs appointment'}
            icon={ShieldCheck}
            iconBgClassName={activeHod ? 'bg-success text-white' : 'bg-warning text-white'}
          />
          <StatCard
            label="Academic Divisions"
            value={`${departments.length}`}
            subtext={departments.map((d) => d.code).join(' • ') || 'Active divisions'}
            icon={Building2}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Academic Faculty"
            value={totalFacultyCount}
            subtext="Teaching & research staff"
            icon={Users}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Students / Courses"
            value={`${totalStudentCount} / ${totalCourseCount}`}
            subtext="Under institutional oversight"
            icon={GraduationCap}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      <div className="space-y-8">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-60 w-full rounded-2xl" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
          </div>
        ) : activeHod ? (
          <Card className="border-2 border-border/60 bg-card shadow-xs overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-primary/80 via-primary to-primary/60" />
            <CardHeader className="pb-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <UserAvatar name={activeHod.name} size="lg" />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-2xl font-bold text-foreground">
                        {activeHod.name}
                      </h2>
                      <StatusBadge variant="success" label="Appointed" />
                    </div>
                    <p className="text-sm font-medium text-muted-foreground mt-0.5">
                      {activeHod.designation}
                      {activeHod.qualification ? ` • ${activeHod.qualification}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Institution: {activeHod.institution?.name || 'CampusOne Institute of Technology'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:border-destructive hover:text-destructive"
                    onClick={() => setShowRelieveModal(true)}
                  >
                    <UserX className="w-4 h-4 mr-2" />
                    Relieve HOD
                  </Button>
                  <AddHodDialog
                    triggerText="Replace Appointee"
                    variant="outline"
                    size="sm"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-4 rounded-2xl bg-muted/40 border border-border">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Campus ID
                  </p>
                  <p className="font-mono font-bold text-sm text-primary">
                    {activeHod.campusId || '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Employee Code
                  </p>
                  <p className="font-mono font-bold text-sm text-foreground">
                    {activeHod.employeeCode || '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Email Address
                  </p>
                  <p className="font-medium text-sm text-foreground flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{activeHod.email || '—'}</span>
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Phone
                  </p>
                  <p className="font-medium text-sm text-foreground flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    {activeHod.phone || 'N/A'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    Appointed At
                  </p>
                  <p className="font-medium text-sm text-foreground flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    {activeHod.appointedAt
                      ? safeFormatDate(activeHod.appointedAt, 'PP')
                      : 'Active'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 text-xs text-foreground flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                <span>
                  <strong>Full Institution Scope:</strong> {activeHod.name} governs all{' '}
                  {departments.length} departments, overseeing curricula, timetable scheduling,
                  document clearances, and examination marks approval.
                </span>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-2 border-dashed border-warning/50 bg-warning/5 text-center py-10">
            <CardContent className="space-y-4 max-w-lg mx-auto">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-warning/10 text-warning flex items-center justify-center">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-foreground">
                  No Active Institution HOD Appointed
                </h3>
                <p className="text-sm text-muted-foreground">
                  Appoint an executive Head of Department to oversee academic divisions,
                  document clearances, and examination approvals.
                </p>
              </div>
              <AddHodDialog triggerText="+ Appoint Institution HOD" size="sm" />
            </CardContent>
          </Card>
        )}

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-foreground">
                Academic Divisions Under HOD Oversight
              </h3>
              <p className="text-xs text-muted-foreground">
                Departments governed under institutional academic standards
              </p>
            </div>
            <Badge variant="secondary">{departments.length} Active</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => (
              <Card
                key={dept.id}
                className="border-2 border-border/70 hover:border-primary/30 transition-colors bg-card shadow-sm"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {dept.code}
                      </Badge>
                      <CardTitle className="font-display text-base font-bold mt-2">
                        {dept.name}
                      </CardTitle>
                    </div>
                    <div className="p-2 rounded-xl bg-primary/10 text-primary">
                      <Building2 className="w-4 h-4" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-muted/30 border border-border text-center">
                    <div>
                      <p className="text-xs text-muted-foreground">Faculty</p>
                      <p className="font-bold text-sm">{dept.facultyCount}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Students</p>
                      <p className="font-bold text-sm">{dept.studentCount}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Courses</p>
                      <p className="font-bold text-sm">{dept.courseCount}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/60">
                    <span>Executive Oversight:</span>
                    <span className="font-medium text-foreground">
                      {activeHod ? activeHod.name : 'Vacant'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {history.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-border">
            <h3 className="font-display text-lg font-bold text-foreground">
              Institution HOD Appointment History
            </h3>
            <Card className="border-2 border-border/60 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Appointee</TableHead>
                    <TableHead>Campus ID</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Appointed Date</TableHead>
                    <TableHead>Relieved Date</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-semibold text-foreground">
                        {record.user?.name || 'N/A'}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-primary">
                        {record.user?.campusId || '—'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.user?.email || 'N/A'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {safeFormatDate(record.appointedAt, 'PP')}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {safeFormatDate(record.relievedAt, 'PP')}
                      </TableCell>
                      <TableCell className="text-right">
                        <StatusBadge
                          variant={record.isActive ? 'success' : 'secondary'}
                          label={record.isActive ? 'Active Serving' : 'Relieved'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
        )}
      </div>

      <Dialog open={showRelieveModal} onOpenChange={setShowRelieveModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive font-display">
              <UserX className="w-5 h-5" />
              Relieve Institution Head of Department
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to relieve <strong>{activeHod?.name}</strong> from the
              Institution HOD role?
            </DialogDescription>
          </DialogHeader>

          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive space-y-1">
            <p className="font-semibold">Consequences of relieving the HOD:</p>
            <ul className="list-disc list-inside space-y-0.5 opacity-90">
              <li>The institution HOD role will become vacant until a new appointee is selected.</li>
              <li>{activeHod?.name} remains retained as faculty without executive HOD authority.</li>
              <li>Academic approvals revert to System Administrator oversight while vacant.</li>
            </ul>
          </div>

          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setShowRelieveModal(false)}
              disabled={relieveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRelieve}
              disabled={relieveMutation.isPending}
            >
              {relieveMutation.isPending && (
                <Spinner size="sm" className="text-current mr-2" />
              )}
              Confirm &amp; Relieve HOD
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
