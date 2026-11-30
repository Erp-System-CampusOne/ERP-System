import React, { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { SearchInput } from '@/components/ui/search-input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn } from '@/lib/utils';
import type { Course, Faculty } from '@/api/apiInterface';

type EnrichedFaculty = Faculty & {
  user?: { name?: string; email?: string };
};

export interface HodFacultyTabProps {
  deptName: string;
  faculty: EnrichedFaculty[];
  courses: Course[];
  isLoading: boolean;
}

export function HodFacultyTab({
  deptName,
  faculty,
  courses,
  isLoading,
}: HodFacultyTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faculty.filter((f) => {
      const displayName = f.user?.name || f.name || '';
      return (
        !q ||
        displayName.toLowerCase().includes(q) ||
        (f.designation || '').toLowerCase().includes(q)
      );
    });
  }, [faculty, searchQuery]);

  return (
    <Card className="border-2 border-border/60 bg-card shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-display">Faculty Members</CardTitle>
            <CardDescription>
              Instructors appointed to {deptName} and weekly teaching allocations
            </CardDescription>
          </div>
          <SearchInput
            containerClassName="sm:w-72"
            placeholder="Search faculty or designation..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
          />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <TableSkeleton rows={4} columns={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No faculty appointed"
            description="No faculty members matched this division or search filter."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((fac) => {
              const assignedCourses = courses.filter((c) => c.facultyId === fac.id);
              const workloadHours = fac.weeklyWorkloadHours || assignedCourses.length * 4;
              const isOverloaded = workloadHours > 16;
              return (
                <div
                  key={fac.id}
                  className="p-4 rounded-xl border-2 border-border/60 bg-card hover:border-primary/30 transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-foreground text-base truncate">
                        {fac.user?.name || fac.name || fac.id}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {fac.designation} • {fac.employeeCode}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {fac.user?.email || fac.email || 'N/A'}
                      </p>
                    </div>
                    <StatusBadge variant="success" label="Active" />
                  </div>

                  <div className="pt-2 border-t border-border/40 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Weekly Teaching Load</span>
                      <span
                        className={cn(
                          'font-bold tabular-nums',
                          isOverloaded ? 'text-warning' : 'text-primary'
                        )}
                      >
                        {workloadHours} hrs / wk
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, (workloadHours / 20) * 100)}
                      size="sm"
                      variant={isOverloaded ? 'warning' : 'default'}
                    />
                  </div>

                  <div className="text-xs">
                    <span className="font-medium text-foreground block mb-1.5">
                      Assigned Courses:
                    </span>
                    {assignedCourses.length === 0 ? (
                      <span className="text-muted-foreground italic">No courses allocated</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {assignedCourses.map((c) => (
                          <Badge key={c.id} variant="secondary" className="font-mono text-[11px]">
                            {c.code}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
