import React from 'react';
import {
  Users,
  BookOpen,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { AddStudentDialog } from '@/components/shared/AddStudentDialog';
import { AddStaffDialog } from '@/components/shared/AddStaffDialog';
import { AssignExaminerDialog } from '@/components/shared/AssignExaminerDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn, safeFormatDate } from '@/lib/utils';
import type { Course, DocumentQueueItem, Faculty } from '@/api/apiInterface';

type EnrichedFaculty = Faculty & { user?: { name?: string } };

export interface HodOverviewTabProps {
  deptName: string;
  effectiveDeptId: string;
  deptFaculty: EnrichedFaculty[];
  deptCourses: Course[];
  pendingDocs: DocumentQueueItem[];
  loadingFaculty: boolean;
  loadingDocs: boolean;
  onNavigateTab: (tab: string) => void;
  onSelectApproveDoc: (doc: DocumentQueueItem) => void;
}

export function HodOverviewTab({
  deptName,
  effectiveDeptId,
  deptFaculty,
  deptCourses,
  pendingDocs,
  loadingFaculty,
  loadingDocs,
  onNavigateTab,
  onSelectApproveDoc,
}: HodOverviewTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-2 border-border/60 bg-card md:col-span-1 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-display">Department Provisioning</CardTitle>
            <CardDescription>
              Direct onboarding with instant system credentials
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3.5 rounded-xl border-2 border-border/60 bg-muted/20 flex items-center justify-between gap-2 hover:border-primary/30 transition-colors">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Onboard Student</p>
                <p className="text-xs text-muted-foreground">Add into semester batch</p>
              </div>
              <AddStudentDialog
                defaultDepartment={deptName}
                defaultDepartmentId={effectiveDeptId}
                triggerText="Add"
                size="sm"
              />
            </div>

            <div className="p-3.5 rounded-xl border-2 border-border/60 bg-muted/20 flex items-center justify-between gap-2 hover:border-primary/30 transition-colors">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Appoint Faculty</p>
                <p className="text-xs text-muted-foreground">Add professor or lecturer</p>
              </div>
              <AddStaffDialog
                role="faculty"
                roleLabel="Faculty"
                defaultDepartmentId={effectiveDeptId}
                size="sm"
              />
            </div>

            <div className="p-3.5 rounded-xl border-2 border-border/60 bg-muted/20 flex items-center justify-between gap-2 hover:border-primary/30 transition-colors">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Appoint Examiner</p>
                <p className="text-xs text-muted-foreground">Assign exam duties</p>
              </div>
              <AssignExaminerDialog
                departmentName={deptName}
                triggerText="Assign"
                size="sm"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-border/60 bg-card md:col-span-2 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-display">
                Pending Student Document Requests
              </CardTitle>
              <CardDescription>
                Certificates awaiting review and signed document issuance
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigateTab('documents')}>
              View Queue <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            {loadingDocs ? (
              <TableSkeleton rows={3} columns={3} />
            ) : pendingDocs.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="All document requests are cleared"
                description="No pending certificate requests for this department."
              />
            ) : (
              <div className="space-y-2.5">
                {pendingDocs.slice(0, 4).map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-xl border-2 border-border/60 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {doc.documentName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Requested by {doc.student?.user?.name || 'Student'} (
                        {doc.student?.rollNumber || 'N/A'}) •{' '}
                        {safeFormatDate(doc.requestedAt, 'MMM d, yyyy')}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => onSelectApproveDoc(doc)}>
                      Upload &amp; Approve
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-2 border-border/60 bg-card shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base font-display">Faculty Teaching Allocations</CardTitle>
            <CardDescription>Instructor course coverage and weekly hours</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigateTab('faculty')}>
            Manage Workloads <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        </CardHeader>
        <CardContent>
          {loadingFaculty ? (
            <TableSkeleton rows={3} columns={3} />
          ) : deptFaculty.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No faculty members found"
              description="No teaching staff assigned to this division yet."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {deptFaculty.slice(0, 6).map((fac) => {
                const assignedCourses = deptCourses.filter((c) => c.facultyId === fac.id);
                const workloadHours = fac.weeklyWorkloadHours || assignedCourses.length * 4;
                const isOverloaded = workloadHours > 16;
                return (
                  <div
                    key={fac.id}
                    className="p-3.5 rounded-xl border-2 border-border/60 bg-muted/20 hover:border-primary/30 transition-colors"
                  >
                    <p className="text-sm font-semibold text-foreground truncate">
                      {fac.user?.name || fac.name || fac.id}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {fac.designation} • {fac.employeeCode}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> Courses: {assignedCourses.length}
                      </span>
                      <span
                        className={cn(
                          'font-semibold px-2 py-0.5 rounded-full border text-[11px]',
                          isOverloaded
                            ? 'bg-warning/10 text-warning border-warning/20'
                            : 'bg-success/10 text-success border-success/20'
                        )}
                      >
                        {workloadHours} hrs / wk
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
