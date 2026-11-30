import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Calendar, Clock, BookOpen, MapPin, Download } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useFacultyTimetable } from '@/features/faculty/hooks';
import {
  TIMETABLE_DAYS,
  TIMETABLE_TIME_SLOT_LABELS,
  isTimetableDay,
  triggerTextDownload,
} from '@/lib/timetableUtils';
import { cn } from '@/lib/utils';
import type { TimetableEntry } from '@/api/apiInterface';

export default function FacultyTimetable() {
  const { data: timetable, isLoading, isError, refetch } = useFacultyTimetable();

  const todayName = format(new Date(), 'EEEE');
  const currentDay = isTimetableDay(todayName) ? todayName : null;

  const entries: TimetableEntry[] = useMemo(
    () => (Array.isArray(timetable?.entries) ? timetable.entries : []),
    [timetable]
  );

  const byDay = useMemo(() => {
    const grouped: Record<string, TimetableEntry[]> = {};
    TIMETABLE_DAYS.forEach((d) => {
      grouped[d] = entries
        .filter((e) => e.dayOfWeek === d)
        .sort((a, b) => Number(a.period) - Number(b.period));
    });
    return grouped;
  }, [entries]);

  const metrics = useMemo(() => {
    const teachingDays = TIMETABLE_DAYS.filter((d) => (byDay[d]?.length || 0) > 0).length;
    const distinctCourses = new Set(entries.map((e) => e.subjectCode)).size;
    return {
      totalClasses: entries.length,
      teachingDays,
      distinctCourses,
    };
  }, [entries, byDay]);

  const handleExportSchedule = () => {
    if (entries.length === 0) {
      toast.info('No scheduled classes available to export.');
      return;
    }
    const headers = ['Day', 'Period', 'Time Slot', 'Course Code', 'Course Name', 'Section', 'Room'];
    const rows = entries.map((e) =>
      [
        e.dayOfWeek,
        e.period,
        e.timeSlot || TIMETABLE_TIME_SLOT_LABELS[e.period] || '',
        e.subjectCode,
        `"${(e.subjectName || e.subjectCode).replace(/"/g, '""')}"`,
        e.section || '',
        e.roomNumber || 'TBA',
      ].join(',')
    );
    triggerTextDownload('faculty_timetable.csv', [headers.join(','), ...rows].join('\n'));
    toast.success('Faculty teaching schedule exported.');
  };

  return (
    <PageShell
      title="My Timetable"
      subtitle="Live weekly teaching schedule across semesters and sections"
      icon={Calendar}
      actions={
        <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportSchedule}>
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      }
      headerContent={
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Weekly Lectures"
            value={isLoading ? '—' : metrics.totalClasses}
            subtext="Total scheduled periods"
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Teaching Days"
            value={isLoading ? '—' : metrics.teachingDays}
            subtext="Active days this week"
            icon={Calendar}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Distinct Subjects"
            value={isLoading ? '—' : metrics.distinctCourses}
            subtext="Courses on schedule"
            icon={Clock}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      {isError ? (
        <ErrorState
          title="Unable to load your teaching timetable"
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card className="border-2 border-border/60 p-6 space-y-3">
          <div className="grid grid-cols-6 gap-3">
            {TIMETABLE_DAYS.map((day) => (
              <Skeleton key={day} className="h-44" />
            ))}
          </div>
        </Card>
      ) : entries.length === 0 ? (
        <EmptyState
          asCard
          icon={Calendar}
          title="No Classes Scheduled"
          description="Your teaching timetable will appear once your HOD publishes assignments."
        />
      ) : (
        <Card className="border-2 border-border/60 overflow-hidden">
          <CardHeader>
            <CardTitle className="font-display">Weekly Teaching Grid</CardTitle>
            <CardDescription>
              Synchronized directly with published departmental timetables
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <div className="min-w-[820px]">
                <div className="grid grid-cols-6 border-y border-border bg-muted/40">
                  {TIMETABLE_DAYS.map((day) => {
                    const isToday = currentDay === day;
                    return (
                      <div
                        key={day}
                        className={cn(
                          'p-3 text-center border-r border-border last:border-r-0 flex items-center justify-center gap-1.5',
                          isToday && 'bg-primary/10 text-primary'
                        )}
                      >
                        <span className="font-display text-sm font-semibold">{day}</span>
                        {isToday && (
                          <Badge className="text-[10px] px-1.5 py-0">Today</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-6 min-h-[380px]">
                  {TIMETABLE_DAYS.map((day) => {
                    const dayClasses = byDay[day] || [];
                    const isToday = currentDay === day;
                    return (
                      <div
                        key={day}
                        className={cn(
                          'border-r border-border last:border-r-0 p-2.5 space-y-2.5',
                          isToday && 'bg-primary/[0.03]'
                        )}
                      >
                        {dayClasses.length > 0 ? (
                          dayClasses.map((cls, idx) => (
                            <div
                              key={cls.id || `${day}-${cls.period}-${idx}`}
                              className="p-3 rounded-xl border-2 border-primary/25 bg-primary/5 hover:border-primary/50 transition-colors space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground font-mono">
                                <span>P{cls.period}</span>
                                <span>
                                  {cls.timeSlot || TIMETABLE_TIME_SLOT_LABELS[cls.period] || ''}
                                </span>
                              </div>
                              <p className="font-semibold text-foreground text-sm leading-tight">
                                {cls.subjectName || cls.subjectCode}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {cls.subjectCode}
                                {cls.section ? ` • Sec ${cls.section}` : ''}
                              </p>
                              <div className="flex items-center gap-1 pt-1 text-xs text-muted-foreground">
                                <MapPin className="w-3 h-3 text-primary shrink-0" />
                                <span>{cls.roomNumber || 'TBA'}</span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="h-full min-h-[160px] flex items-center justify-center">
                            <span className="text-xs text-muted-foreground/60">—</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
